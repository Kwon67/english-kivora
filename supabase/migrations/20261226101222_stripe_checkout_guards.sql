-- Keep historical ledger entries readable. Only Stripe may create new billing records.
CREATE UNIQUE INDEX IF NOT EXISTS billing_one_pending_stripe_checkout
  ON public.billing_checkout_sessions(user_id)
  WHERE provider = 'stripe' AND status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS billing_one_owner_per_stripe_customer
  ON public.billing_provider_links(provider_customer_id)
  WHERE provider = 'stripe' AND provider_customer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_stripe_provider()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.provider <> 'stripe' THEN
    RAISE EXCEPTION 'Unsupported billing provider';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_stripe_provider() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER stripe_sessions_only BEFORE INSERT OR UPDATE OF provider ON public.billing_checkout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_stripe_provider();
CREATE TRIGGER stripe_events_only BEFORE INSERT OR UPDATE OF provider ON public.billing_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_stripe_provider();
CREATE TRIGGER stripe_links_only BEFORE INSERT OR UPDATE OF provider ON public.billing_provider_links
  FOR EACH ROW EXECUTE FUNCTION public.enforce_stripe_provider();

-- A concurrent deletion must not orphan a payable checkout. A completed event
-- retains proof of acceptance even when deleting the user cascades to sessions.
CREATE OR REPLACE FUNCTION public.protect_stripe_checkout()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.provider = 'stripe' AND OLD.status = 'pending' THEN
      RAISE EXCEPTION 'Resolve pending checkout before deletion';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.provider = 'stripe' AND NEW.status = 'completed' AND OLD.status = 'pending' THEN
    UPDATE public.billing_events SET metadata = metadata || jsonb_build_object(
      'terms', OLD.metadata->'terms', 'privacy', OLD.metadata->'privacy',
      'acceptedAt', OLD.metadata->'acceptedAt', 'amount', OLD.metadata->'amount',
      'priceId', OLD.metadata->'priceId', 'recurring', OLD.metadata->'recurring'
    ) WHERE provider = 'stripe' AND provider_checkout_id = NEW.provider_checkout_id
      AND user_id = NEW.user_id AND event_type IN (
        'checkout.session.completed', 'checkout.session.async_payment_succeeded', 'kivora.checkout_reconciled'
      );
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_stripe_checkout() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_stripe_checkout BEFORE DELETE OR UPDATE OF status ON public.billing_checkout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.protect_stripe_checkout();

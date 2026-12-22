import { toast, type ExternalToast } from 'sonner'
import { bounce } from '@/lib/celebrate'
import { placeNotice } from '@/lib/noticePlacement'

type NotifyOptions = Pick<ExternalToast, 'description'>
type Kind = 'success' | 'error'

/** Long enough to read twice at an easy pace; something that went wrong waits a little longer. */
export function noticeDuration(kind: Kind, text: string) {
  const reading = 2400 + text.length * 60
  return Math.min(9000, Math.max(kind === 'error' ? 5500 : 3800, reading))
}

function open(kind: Kind, message: string, options?: NotifyOptions) {
  const description = typeof options?.description === 'string' ? options.description : ''
  // The same notice twice in a row refreshes the one on screen, with a small nudge, instead of piling up.
  const id = `${kind}:${message}`
  const onScreen = toast.getToasts()
  if (onScreen.some((item) => item.id === id)) bounce(document.querySelector(`[data-testid="${CSS.escape(id)}"]`))
  // The first one decides the place; a different one stacks on it.
  if (onScreen.length === 0) placeNotice(message.length + description.length)
  return toast[kind](message, {
    ...options,
    id,
    testId: id,
    duration: noticeDuration(kind, message + description),
  })
}

export const notify = {
  success: (msg: string, options?: NotifyOptions) => open('success', msg, options),
  error: (msg: string, options?: NotifyOptions) => open('error', msg, options),
  loading: (msg: string, options?: NotifyOptions) => toast.loading(msg, options),
  dismiss: () => toast.dismiss(),
}

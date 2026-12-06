import { NextResponse } from 'next/server'
import { getCefrLevelLabel, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'
import { configureWebPush } from '@/features/notifications/lib/pushNotifications'
import { ensureDailyPlan } from '@/features/study/lib/ensureDailyPlan'
import { createAdminClient } from '@/lib/supabase/server'
import { getAppDateString } from '@/lib/timezone'
import type { Tables } from '@/types/database.types'
import { isPersonalLearningEnabled, processPersonalLearningJob } from '@/features/learning/lib/personalLearning'
import type { SupabaseClient } from '@supabase/supabase-js'
import { classifyPushSendError, getPushStatusCode } from '@/features/notifications/lib/pushSendErrors'
import { brandAsset } from '@/lib/brandAssets'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 180

/**
 * Horário: `0 10 * * *` no `vercel.json` — 10:00 UTC, que é 07:00 em `APP_TIME_ZONE`
 * (America/Sao_Paulo, UTC−3).
 *
 * A Vercel agenda cron em UTC, sempre. A primeira versão disto usava `0 8 * * *` pensando em
 * "oito da manhã" e caía às 05:00 locais — e como esta rota DISPARA PUSH, isso significaria
 * acordar todo mundo de madrugada. No plano Hobby ainda há uma janela flexível de até uma hora,
 * então o alcance real é 07:00–08:00 local, que é civil.
 *
 * Ao mexer neste horário, converta para o fuso do app antes de commitar, e lembre que o resto do
 * projeto já segue essa convenção: due-review às 11:00 UTC (08:00 local), streak às 23:00 UTC
 * (20:00 local). Nenhum cron que notifica deve cair antes das 07:00 locais.
 *
 * Quem abre o app antes disso não fica sem plano: `/home` chama `ensureDailyPlanForUser` sob
 * demanda, então o cron cobre quem NÃO abriu — que é exatamente quem a notificação quer alcançar.
 */

type PushSubscriptionRow = Tables<'push_subscriptions'>

function isAuthorized(request: Request) {
  const expected = process.env.CRON_SECRET?.trim()
  if (!expected) return false

  const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
  const header = request.headers.get('x-cron-secret')?.trim()

  return bearer === expected || header === expected
}

/**
 * A notificação fala o nível do aluno, não o nome do pack.
 *
 * "Seu treino de A1 chegou" diz a ele que o site sabe onde ele está; o nome de
 * um pack que ele nunca escolheu não diz nada. É a mesma razão de o plano
 * existir: a decisão saiu das mãos dele, então a mensagem precisa mostrar o
 * critério por trás dela.
 */
function buildPlanMessage(level: LearnerCefrLevel, count: number): string {
  const label = getCefrLevelLabel(level).toLowerCase()
  const activities = count === 1 ? '1 atividade' : `${count} atividades`

  return `Seu plano de hoje tem ${activities} no nível ${level} (${label}).`
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY ausente' }, { status: 500 })
  }

  const today = getAppDateString()

  const activeSince = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const profiles: {id:string}[] = []
  for (let offset = 0; ; offset += 1000) {
    const result = await supabase.from('profiles').select('id')
      .or(`last_seen_at.gte.${activeSince},created_at.gte.${activeSince}`)
      .order('id').range(offset, offset + 999)
    if (result.error) return NextResponse.json({ error: 'Não foi possível consultar os membros ativos.' }, { status: 500 })
    profiles.push(...(result.data ?? []))
    if ((result.data?.length ?? 0) < 1000) break
  }

  const { data: subscriptions } = await supabase
    .from('push_subscriptions')
    .select('*')
    .eq('enabled', true)

  const subscriptionsByUser = new Map<string, PushSubscriptionRow[]>()
  for (const row of (subscriptions || []) as PushSubscriptionRow[]) {
    const items = subscriptionsByUser.get(row.user_id) || []
    items.push(row)
    subscriptionsByUser.set(row.user_id, items)
  }

  const webpush = configureWebPush()

  let planned = 0
  let skipped = 0
  let notified = 0
  let failed = 0

  for (const profile of profiles || []) {
    const userId = profile.id as string

    let result
    try { result = await ensureDailyPlan(supabase as unknown as Parameters<typeof ensureDailyPlan>[0], userId) }
    catch { failed++; continue }

    if (!result.created) {
      skipped++
      continue
    }

    planned++

    for (const row of subscriptionsByUser.get(userId) || []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: row.endpoint,
            expirationTime: row.expiration_time ? new Date(row.expiration_time).getTime() : null,
            keys: { p256dh: row.p256dh, auth: row.auth },
          },
          JSON.stringify({
            title: 'Kivora Inglês',
            body: buildPlanMessage(result.level, result.activities.length),
            icon: brandAsset('/pwa-192x192.png'),
            badge: brandAsset('/notification-badge-96.png'),
            url: '/home',
            tag: `daily-plan-${today}`,
          })
        )
        notified++
      } catch (sendError) {
        const statusCode = getPushStatusCode(sendError)
        const failure = classifyPushSendError(sendError)

        if (failure === 'gone') {
          await supabase.from('push_subscriptions').delete().eq('id', row.id)
          continue
        }

        if (failure === 'vapid_mismatch') {
          // Inscrição criada com outra chave VAPID: para de tentar até o app reinscrever.
          await supabase
            .from('push_subscriptions')
            .update({ enabled: false, updated_at: new Date().toISOString() })
            .eq('id', row.id)
          console.warn('Push desativado: chave VAPID diferente da inscrição', { subscriptionId: row.id })
          continue
        }

        console.error('Erro ao notificar plano do dia', { userId, statusCode })
      }
    }
  }

  // Recover queued members in bounded batches, without starting work outside today.
  // Every job still has its per-member quota and fenced lease. A bad member cannot abort the others.
  let processed = 0
  if (isPersonalLearningEnabled()) {
    const jobs = await (supabase as unknown as SupabaseClient).from('personal_learning_jobs')
      .select('id').eq('plan_date', today)
      .in('status', ['queued', 'failed', 'generating', 'audio'])
      .lt('attempts', 3).lte('next_attempt_at', new Date().toISOString())
      .order('created_at', { ascending: true }).limit(6)
    if (jobs.error) failed++
    const started = Date.now()
    for (let offset = 0; offset < (jobs.data?.length ?? 0) && Date.now() - started < 90000; offset += 3) {
      const results = await Promise.allSettled(jobs.data!.slice(offset, offset + 3).map(job => processPersonalLearningJob(job.id as string)))
      processed += results.filter(r => r.status === 'fulfilled').length
      failed += results.filter(r => r.status === 'rejected').length
    }
  }

  return NextResponse.json({ success: true, planned, skipped, notified, failed, processed, date: today })
}

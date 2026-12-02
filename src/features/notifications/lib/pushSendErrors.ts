// Classifica falhas do web-push para os crons decidirem o que fazer com a inscrição.
// 404/410: o navegador descartou a inscrição, então ela pode ser apagada.
// 403: o serviço de push recusou nossa chave VAPID (ex.: a inscrição foi criada com
// um par de chaves antigo). Desativamos em vez de apagar, porque o cliente se
// reinscreve com a chave atual e o upsert volta a ligar a linha.

export type PushSendFailure = 'gone' | 'vapid_mismatch' | 'other'

export function getPushStatusCode(error: unknown): number | null {
  if (
    typeof error === 'object' &&
    error &&
    'statusCode' in error &&
    typeof (error as { statusCode?: unknown }).statusCode === 'number'
  ) {
    return (error as { statusCode: number }).statusCode
  }

  return null
}

export function classifyPushSendError(error: unknown): PushSendFailure {
  const statusCode = getPushStatusCode(error)

  if (statusCode === 404 || statusCode === 410) return 'gone'
  if (statusCode === 403) return 'vapid_mismatch'
  return 'other'
}

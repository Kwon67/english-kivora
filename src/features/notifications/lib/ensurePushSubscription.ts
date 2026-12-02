// Só roda no navegador.
// O navegador guarda a inscrição presa à chave VAPID usada no subscribe().
// Se a chave do servidor mudou, getSubscription() continua devolvendo a inscrição
// velha e todo envio volta 403. Aqui trocamos ela por uma nova com a chave atual.

export function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = `${base64String}${padding}`.replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index)
  }

  return outputArray
}

function sameKey(current: ArrayBuffer | null | undefined, expected: Uint8Array) {
  // Navegador que não expõe a chave: não dá pra comparar, mantém a inscrição.
  if (!current) return true

  const bytes = new Uint8Array(current)
  if (bytes.length !== expected.length) return false

  return bytes.every((value, index) => value === expected[index])
}

export type EnsuredPushSubscription = {
  subscription: PushSubscription
  // Endpoint da inscrição antiga que foi trocada, para desativar no banco.
  replacedEndpoint: string | null
}

export async function ensurePushSubscription(
  registration: ServiceWorkerRegistration,
  publicVapidKey: string,
  { createIfMissing }: { createIfMissing: boolean }
): Promise<EnsuredPushSubscription | null> {
  const applicationServerKey = urlBase64ToUint8Array(publicVapidKey)
  const existing = await registration.pushManager.getSubscription()

  if (existing && sameKey(existing.options?.applicationServerKey, applicationServerKey)) {
    return { subscription: existing, replacedEndpoint: null }
  }

  if (!existing && !createIfMissing) return null

  let replacedEndpoint: string | null = null
  if (existing) {
    replacedEndpoint = existing.endpoint
    await existing.unsubscribe().catch(() => false)
  }

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  })

  return { subscription, replacedEndpoint }
}

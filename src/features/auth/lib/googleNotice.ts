/** What the sign-in screens say when a trip to Google does not end in a session. */
export const googleNotices = {
  cancelled: 'Você saiu da tela do Google antes de terminar. É só tentar de novo quando quiser.',
  failed: 'Não deu para entrar com o Google agora. Tente de novo ou use seu e-mail.',
  off: 'O acesso com Google ainda está sendo ligado. Por enquanto, use seu e-mail.',
  busy: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  inApp: 'O Google não funciona dentro deste aplicativo. Abra o Kivora no Safari ou no Chrome, ou use seu e-mail.',
} as const

export type GoogleNotice = keyof typeof googleNotices

/** Only the two endings the callback can report are accepted from the address bar. */
export function parseGoogleNotice(value: unknown): GoogleNotice | null {
  return value === 'cancelled' || value === 'failed' ? value : null
}

/** Google refuses sign-in inside the browsers that Instagram, Facebook, TikTok and similar apps embed. */
export function isInAppBrowser(userAgent: string) {
  return /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|LinkedInApp|Snapchat|\bLine\//i.test(userAgent)
}

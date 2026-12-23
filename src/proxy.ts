import { NextResponse, type NextRequest } from 'next/server'
/** TELA DE TESTE: sem login e sem banco. ?tela=vazio|pro|admin troca os dados inventados. */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/tts') && request.method === 'POST') return new Promise(r => setTimeout(() => r(NextResponse.json({ ok: true })), 1500)) as any
  if (request.method !== 'GET' && !request.headers.get('next-action')) return NextResponse.json({ ok: true })
  const t = request.nextUrl.searchParams.get('tela')
  const h = new Headers(request.headers)
  if (t !== null) h.set('cookie', `tela=${t.replace(/\W/g, '')}`)
  const r = NextResponse.next({ request: { headers: h } })
  if (t !== null) r.cookies.set('tela', t.replace(/\W/g, ''))
  return r
}
export const config = { matcher: ['/((?!_next|images|brand|audio|.*\\..*).*)'] }

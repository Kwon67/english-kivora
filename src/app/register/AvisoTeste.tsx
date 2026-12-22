'use client'
/* TELA DE TESTE: dispara avisos por ?aviso=ok|okd|erro|longo|dois|repete */
import { useEffect } from 'react'
import { toast } from 'sonner'
import { notify } from '@/lib/toast'
export default function AvisoTeste() {
  useEffect(() => {
    const kind = new URLSearchParams(location.search).get('aviso'); if (!kind) return
    const fire = () => {
      if (kind === 'ok') notify.success('Área de foco limpa com sucesso.')
      if (kind === 'okd' || kind === 'dois') notify.success('Tudo pronto', { description: 'Sua jornada no Kivora começa agora.' })
      if (kind === 'erro' || kind === 'dois') setTimeout(() => notify.error('Não foi possível abrir a lição. Tente novamente.'), kind === 'dois' ? 900 : 0)
      if (kind === 'longo') notify.success('Pasta "Expressões para viagem e aeroporto" criada. Mova packs para ela ou crie um novo pack nessa pasta.')
      if (kind === 'tipos') { toast.info('Você está vendo uma informação.'); }
      if (kind === 'warn') { toast.warning('Este é um alerta.'); }
      if (kind === 'load') { toast.loading('Salvando') }
    }
    const a = setTimeout(fire, 3500); const b = setInterval(fire, 3000)
    if (kind === 'dois') clearInterval(b)
    return () => { clearTimeout(a); clearInterval(b) }
  }, [])
  return null
}

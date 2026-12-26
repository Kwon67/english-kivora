import 'server-only'
import { contactEmail } from './publicSite'

export function supplier() {
  const name = process.env.SELLER_NAME?.trim()
  const address = process.env.SELLER_ADDRESS?.trim()
  const document = process.env.SELLER_DOCUMENT?.toUpperCase().replace(/[.\s/-]/g, '')
  if (!name || !address || !document || !/^(?:\d{11}|[A-Z0-9]{12}\d{2})$/.test(document)) return null
  return [name, (document.length === 11 ? 'CPF ' : 'CNPJ ') + document, address, contactEmail].join(' · ')
}

export function supplierNotice() {
  return supplier() ?? 'Kivora English · ' + contactEmail + '. Novas assinaturas reais indisponíveis.'
}

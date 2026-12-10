import {
  AudioLines, BedDouble, BookOpen, Briefcase, Bus, CalendarDays, Car, CircleHelp, Clapperboard, Clock, CloudSun, Coffee,
  Dumbbell, Globe, GraduationCap, Handshake, Hash, Headset, Heart, HeartPulse, House, Mail, MapPin, MessageCircle,
  MessagesSquare, Palette, PawPrint, Phone, Pill, Plane, Scale, Shirt, ShoppingBag, ShoppingCart, Siren, Smartphone, Smile,
  SpellCheck, Stethoscope, Users, Utensils, Wallet, Zap, type LucideIcon,
} from 'lucide-react'

/**
 * Ícone que representa o assunto de uma lição, pack ou situação, lido do nome.
 * O site não usa números nem quadrados coloridos nas listas: cada item mostra o ícone do seu assunto, solto.
 */
const RULES: Array<[RegExp, LucideIcon]> = [
  [/blitz/, Zap],
  [/cafe|coffee/, Coffee],
  [/supermercado|mercado/, ShoppingCart],
  [/compra|troca|devolu|loja/, ShoppingBag],
  [/comida|bebida|restaurante|cozinh|receita|refei/, Utensils],
  [/aeroporto|aviao|voo|ferias|viage|airport/, Plane],
  [/hotel|hosped/, BedDouble],
  [/carro|taxi/, Car],
  [/transporte|onibus|metro|locomov/, Bus],
  [/direc|perdi|\brua\b|cidade|lugar|onde as coisas/, MapPin],
  [/casa|comodo/, House],
  [/animal|animais|bicho/, PawPrint],
  [/famil/, Users],
  [/e-mail|email/, Mail],
  [/atendimento|cliente/, Headset],
  [/negocia|concord|discord|ponto de vista|opini/, Scale],
  [/trabalho|profiss|emprego|entrevista|reuniao|negocio/, Briefcase],
  [/banco|dinheiro|preco|pagamento/, Wallet],
  [/numero|dezena|onze|zero a|treze|trinta/, Hash],
  [/telefone|ligac/, Phone],
  [/tempo la fora|clima/, CloudSun],
  [/emergencia|socorro/, Siren],
  [/farmacia|remedio/, Pill],
  [/consulta|medic/, Stethoscope],
  [/corpo|sintoma|mal-estar|saude/, HeartPulse],
  [/roupa|tamanho/, Shirt],
  [/\bcores\b|\bformas\b/, Palette],
  [/pais|paises|nacionalidade/, Globe],
  [/esporte|academia/, Dumbbell],
  [/filme|serie|musica|hobb|tempo livre/, Clapperboard],
  [/encontro|namor/, Heart],
  [/sinto|sentimento|gosto|humor/, Smile],
  [/cumpriment|despedida|primeiro contato|conhecendo|apresenta|como voce esta|cortesia/, Handshake],
  [/pergunta/, CircleHelp],
  [/\bsons?\b|entonac|forca|pronun|contrac|-ed\b/, AudioLines],
  [/tecnologia|celular|online/, Smartphone],
  [/sala de aula|instruc|escola|estud/, GraduationCap],
  [/hora|horario|rotina|manha|meu dia/, Clock],
  [/\bdias?\b|\bmes(es)?\b|\bdatas?\b|calendario|agend|\bplanos?\b|convite|programa/, CalendarDays],
  [/desculp|conselho|conversa|historia|contando|aconteceu/, MessagesSquare],
  [/fala|dizer|dizendo|respost/, MessageCircle],
]

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function topicIcon(name: string | null | undefined, category?: string | null): LucideIcon {
  // "dia a dia" quer dizer cotidiano, não calendário.
  const text = normalize(`${name ?? ''}`).replace(/dia a dia/g, '')
  for (const [pattern, icon] of RULES) if (pattern.test(text)) return icon
  const group = normalize(category ?? '')
  if (group.includes('gramat')) return SpellCheck
  if (group.includes('viagem')) return Plane
  if (group.includes('negocio')) return Briefcase
  if (group.includes('convers')) return MessagesSquare
  return BookOpen
}

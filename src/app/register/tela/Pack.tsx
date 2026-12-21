'use client'
import { useState } from 'react'
import Step from '@/features/onboarding/components/OnboardingStarterPackStep'
import type { RankedStarterPack } from '@/features/onboarding/lib/suggestStarterPack'
const packs = [
  { id: '1', name: 'Primeiras frases', description: 'Cumprimentar, se apresentar e pedir o básico.', level: 'A1', matchReason: 'Combina com conversa' },
  { id: '2', name: 'No aeroporto', description: 'Do check-in ao portão de embarque.', level: 'A1', matchReason: 'Combina com viagem' },
  { id: '3', name: 'Pedindo comida', description: 'Cardápio, pedido e conta.', level: 'A1', matchReason: 'Combina com viagem' },
] as unknown as RankedStarterPack[]
export default function Pack() {
  const [id, setId] = useState('1')
  return <Step character="capivara" packs={packs} recommended={packs[0]} selectedPackId={id} loading={false} isLoadingPacks={false} showStarterSuggestion onSelectPack={setId} onBack={() => {}} onAssign={() => {}} onSkip={() => {}} />
}

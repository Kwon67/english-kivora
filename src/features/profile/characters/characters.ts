/** Kivora's own characters: the only pictures a profile can use. Add one here and draw it in characterArt.tsx. */
export const KIVORA_CHARACTERS = [
  { id: 'panda', name: 'Bambu', animal: 'o panda' },
  { id: 'capivara', name: 'Capi', animal: 'a capivara' },
  { id: 'tucano', name: 'Tuca', animal: 'o tucano' },
  { id: 'raposa', name: 'Rubi', animal: 'a raposa' },
  { id: 'axolote', name: 'Lolô', animal: 'o axolote' },
  { id: 'gato', name: 'Miso', animal: 'o gato' },
  { id: 'sapo', name: 'Brejo', animal: 'o sapo' },
  { id: 'pinguim', name: 'Gelo', animal: 'o pinguim' },
  { id: 'lhama', name: 'Lina', animal: 'a lhama' },
  { id: 'polvo', name: 'Tinta', animal: 'o polvo' },
  { id: 'onca', name: 'Pinta', animal: 'a onça' },
  { id: 'preguica', name: 'Zeca', animal: 'a preguiça' },
] as const

export type KivoraCharacterId = (typeof KIVORA_CHARACTERS)[number]['id']

export function isKivoraCharacterId(value: unknown): value is KivoraCharacterId {
  return KIVORA_CHARACTERS.some((character) => character.id === value)
}

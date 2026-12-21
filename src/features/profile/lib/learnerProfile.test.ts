import { describe, expect, it } from 'vitest'
import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import { KIVORA_CHARACTERS } from '@/features/profile/characters/characters'
import { normalizeProfileName, readLearnerProfile, suggestCharacter, suggestProfileName } from './learnerProfile'

describe('profile names', () => {
  it('keeps real names and tidies the spaces', () => {
    expect(normalizeProfileName('  Ana   Júlia ')).toBe('Ana Júlia')
    expect(normalizeProfileName("D'Ávila-Souza Jr.")).toBe("D'Ávila-Souza Jr.")
    expect(normalizeProfileName('李小龙')).toBe('李小龙')
  })
  it('refuses what is not a name', () => {
    for (const value of ['', '   ', '<b>x</b>', 'https://a.b', 'a'.repeat(25), '\u202Eabc', null, 7, {}]) {
      expect(normalizeProfileName(value)).toBeNull()
    }
  })
})

describe('reading a profile from the account', () => {
  it('returns what was saved', () => {
    expect(readLearnerProfile({ kivora_profile: { name: 'Bruce', character: 'panda' } })).toEqual({ name: 'Bruce', character: 'panda' })
  })
  it('ignores Google pictures, unknown characters and broken data', () => {
    const empty = { name: null, character: null }
    expect(readLearnerProfile({ avatar_url: 'https://lh3.example/x', name: 'Bruce' })).toEqual(empty)
    expect(readLearnerProfile({ kivora_profile: { name: '<i>', character: 'https://evil.example' } })).toEqual(empty)
    for (const value of [null, undefined, {}, { kivora_profile: 'x' }, { kivora_profile: null }]) expect(readLearnerProfile(value)).toEqual(empty)
  })
})

describe('starting suggestions', () => {
  it('prefers the saved name, then the Google first name, then a chosen username', () => {
    expect(suggestProfileName({ kivora_profile: { name: 'Bru' }, full_name: 'Ana Souza' }, 'x')).toBe('Bru')
    expect(suggestProfileName({ full_name: 'Ana Souza' }, 'ana_1')).toBe('Ana')
    expect(suggestProfileName({}, 'bruce')).toBe('bruce')
    expect(suggestProfileName({}, 'membro_9f2c')).toBe('')
    expect(suggestProfileName(undefined, null)).toBe('')
  })
  it('gives each account the same character every time', () => {
    const id = 'aa34114b-a9ed-4b13-b317-cc9a5a169687'
    expect(suggestCharacter(id)).toBe(suggestCharacter(id))
  })
  it('has a drawing for every character', () => {
    expect(Object.keys(CHARACTER_ART).sort()).toEqual(KIVORA_CHARACTERS.map((c) => c.id).sort())
  })
})

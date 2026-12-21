'use client'

import { useId } from 'react'
import CharacterAvatar from './CharacterAvatar'
import CharacterLife from './CharacterLife'
import { KIVORA_CHARACTERS, type KivoraCharacterId } from '@/features/profile/characters/characters'
import { PROFILE_NAME_MAX } from '@/features/profile/lib/learnerProfile'

type ProfileFieldsProps = {
  name: string
  character: KivoraCharacterId
  nameError?: string
  disabled?: boolean
  onName: (name: string) => void
  onCharacter: (character: KivoraCharacterId) => void
}

/** The profile's two choices, shared by the first-run step and the profile page. */
export default function ProfileFields({ name, character, nameError, disabled = false, onName, onCharacter }: ProfileFieldsProps) {
  const id = useId()
  const picked = KIVORA_CHARACTERS.find((item) => item.id === character) ?? KIVORA_CHARACTERS[0]

  return (
    <>
      <div className="kv-profile-card">
        {/* The key replays the small jump and the character's own act each time another one takes the stage. */}
        <span data-ob-guide><CharacterLife key={character} className="kv-life" idle entrance="signature" entranceDelay={0.7}><CharacterAvatar character={character} className="kv-avatar--stage" /></CharacterLife></span>
        <div className="kv-profile-id" data-ob-item>
          <p className="kv-profile-name">{name.trim() || 'Seu nome'}</p>
          <p className="kv-profile-with"><strong lang="en" key={character}>Hi! I’m {picked.name}.</strong>{picked.name}, {picked.animal}</p>
        </div>
      </div>

      <div data-ob-item>
        <label className="gm-label" htmlFor={`${id}-name`}>Como você quer ser chamado?</label>
        <input
          id={`${id}-name`}
          className="gm-field kv-profile-field"
          value={name}
          onChange={(event) => onName(event.target.value)}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="given-name"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="done"
          disabled={disabled}
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? `${id}-error` : undefined}
          data-testid="profile-name"
        />
        {nameError && <p id={`${id}-error`} role="alert" className="gm-feedback" data-state="error">{nameError}</p>}
      </div>

      <fieldset className="gm-ob-fieldset kv-cast" data-ob-item disabled={disabled}>
        <legend>Escolha seu personagem</legend>
        <div className="kv-cast-grid">
          {KIVORA_CHARACTERS.map((item) => (
            <label key={item.id} className="kv-cast-option">
              <input
                type="radio"
                name={`${id}-character`}
                value={item.id}
                checked={item.id === character}
                onChange={() => onCharacter(item.id)}
                data-testid={`profile-character-${item.id}`}
              />
              <CharacterAvatar character={item.id} />
              <span className="kv-cast-name">{item.name}<span className="sr-only">, {item.animal}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  )
}

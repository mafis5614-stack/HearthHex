// @ts-nocheck
import { useState } from 'react'
import './CharacterSheet.css'
import DndCharacterSheet from './DndCharacterSheet'

export default function CharacterSheet({
  player,
  onClose,
  onSave,
  onUpdateCampaignState,
  saving = false,
  saveMessage = '',
}) {
  const [character, setCharacter] = useState({
    name: player?.character || '',
    race: '',
    class: '',
    level: 1,
    hp: 10,
    maxHp: 10,
    ac: 10,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
  })

  const cc = player?.campaignCharacter || null

  if (cc) {
    return (
      <div className="character-sheet">
        <header className="character-sheet-header">
          <div>
            <small>DM VIEW / CHARACTER SHEET (READ-ONLY)</small>
            <h2>
              {player.name} — {player.character || 'Karakter'}
            </h2>
          </div>

          <button type="button" onClick={onClose}>
            ✕
          </button>
        </header>

        <DndCharacterSheet
          character={cc.characters}
          campaignState={cc.current_state}
          onUpdateCampaignState={
            onUpdateCampaignState
              ? patch => onUpdateCampaignState(player.id, patch)
              : undefined
          }
          saving={saving}
          saveMessage={saveMessage}
          isDm
          readOnly
        />
      </div>
    )
  }

  if (player?.userId) {
    return (
      <div className="character-sheet">
        <header className="character-sheet-header">
          <div>
            <small>DM VIEW / CHARACTER SHEET</small>
            <h2>{player.name}</h2>
          </div>

          <button type="button" onClick={onClose}>
            ✕
          </button>
        </header>

        <p>
          Pemain ini belum memilih karakter dari Library-nya. Minta pemain
          membuka Campaign di sisi Player untuk memilih karakter terlebih dahulu.
        </p>
      </div>
    )
  }

  const getModifier = score => {
    const modifier = Math.floor((score - 10) / 2)
    return modifier >= 0 ? `+${modifier}` : modifier
  }

  const updateField = (field, value) => {
    setCharacter(prev => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSave = event => {
    event.preventDefault()
    onSave?.(character)
  }

  return (
    <div className="character-sheet">
      <header className="character-sheet-header">
        <div>
          <small>HEARTH &amp; HEX / CHARACTER</small>
          <h2>Character Sheet</h2>
        </div>

        <button type="button" onClick={onClose}>
          ✕
        </button>
      </header>

      <form onSubmit={handleSave}>
        <div className="character-basic-info">
          <label>
            Nama Karakter
            <input
              value={character.name}
              onChange={e => updateField('name', e.target.value)}
              placeholder="Nama karakter..."
            />
          </label>

          <label>
            Race
            <input
              value={character.race}
              onChange={e => updateField('race', e.target.value)}
              placeholder="Contoh: Elf"
            />
          </label>

          <label>
            Class
            <input
              value={character.class}
              onChange={e => updateField('class', e.target.value)}
              placeholder="Contoh: Paladin"
            />
          </label>

          <label>
            Level
            <input
              type="number"
              min="1"
              max="20"
              value={character.level}
              onChange={e => updateField('level', Number(e.target.value))}
            />
          </label>
        </div>

        <div className="character-combat-info">
          <h3>Combat Statistics</h3>

          <div className="character-combat-grid">
            <label>
              Current HP
              <input
                type="number"
                min="0"
                value={character.hp}
                onChange={e => updateField('hp', Number(e.target.value))}
              />
            </label>

            <label>
              Max HP
              <input
                type="number"
                min="1"
                value={character.maxHp}
                onChange={e => updateField('maxHp', Number(e.target.value))}
              />
            </label>

            <label>
              Armor Class
              <input
                type="number"
                min="0"
                value={character.ac}
                onChange={e => updateField('ac', Number(e.target.value))}
              />
            </label>
          </div>
        </div>

        <div className="character-abilities">
          <h3>Ability Scores</h3>

          <div className="character-ability-grid">
            {[
              ['strength', 'STR'],
              ['dexterity', 'DEX'],
              ['constitution', 'CON'],
              ['intelligence', 'INT'],
              ['wisdom', 'WIS'],
              ['charisma', 'CHA'],
            ].map(([key, label]) => (
              <label key={key}>
                <span>{label}</span>

                <strong className="ability-modifier">
                  {getModifier(character[key])}
                </strong>

                <input
                  type="number"
                  min="1"
                  max="30"
                  value={character[key]}
                  onChange={e => updateField(key, Number(e.target.value))}
                />
              </label>
            ))}
          </div>
        </div>

        <button type="submit">Simpan Karakter</button>
      </form>
    </div>
  )
}
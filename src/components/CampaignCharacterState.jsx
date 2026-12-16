import { useState } from 'react'
import {
  buildInitialCampaignState,
  buildNormalizedFields,
  getAbilityModNumber,
  parseHitDieFromTotal,
} from '../lib/characterSheetUtils'

const PRESET_CONDITIONS = [
  'Concentrating',
  'Blinded',
  'Charmed',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
]

export default function CampaignCharacterState({
  campaignCharacter,
  onUpdateCampaignState,
  saving = false,
  saveMessage = '',
}) {
  const [selectedCondition, setSelectedCondition] = useState('Concentrating')
  const [customCondition, setCustomCondition] = useState('')
  const [restMessage, setRestMessage] = useState('')
  const [showAllSlotLevels, setShowAllSlotLevels] = useState(false)
  if (!campaignCharacter) return null

  const charState = buildInitialCampaignState(campaignCharacter)
  const characterInfo = campaignCharacter.characters || {}
  const rawPayload = characterInfo.character_data || {}
  const data = rawPayload.characterData || {}
  const formFields = buildNormalizedFields(rawPayload.formFields || {})
  const baseIdentity = data.identity || {}
  const displayName = baseIdentity.name?.trim() || characterInfo.name || 'Karakter'
  const classText = String(baseIdentity.class || formFields['CLASS  LEVEL'] || '').toLowerCase()
  const conMod = getAbilityModNumber(data.abilityScores?.constitution)
  const hitDie = parseHitDieFromTotal(formFields.Total)

  function updatePatch(patch) {
    setRestMessage('')
    onUpdateCampaignState?.(patch)
  }

  function adjustHp(delta) {
    const maxHp = Math.max(0, charState.maxHp)
    const nextHp = Math.max(
      0,
      Math.min(maxHp || charState.hp + delta, charState.hp + delta)
    )
    updatePatch({ hp: nextHp })
  }

  function setHpDirect(value) {
    const parsed = Number.parseInt(value, 10)
    const nextHp = Number.isNaN(parsed) ? 0 : Math.max(0, parsed)
    updatePatch({ hp: nextHp })
  }

  function setTempHpDirect(value) {
    const parsed = Number.parseInt(value, 10)
    const nextTemp = Number.isNaN(parsed) ? 0 : Math.max(0, parsed)
    updatePatch({ tempHp: nextTemp })
  }

  function handleShortRest() {
    const roll = Math.floor(Math.random() * hitDie.sides) + 1
    const healAmount = Math.max(1, roll + conMod)
    const maxHp = Math.max(0, charState.maxHp)
    const nextHp = Math.min(maxHp || charState.hp + healAmount, charState.hp + healAmount)
    const isWarlock = classText.includes('warlock')

    if (isWarlock) {
      const nextSlots = {}
      for (let lvl = 1; lvl <= 9; lvl++) {
        const slot = charState.spellSlots[lvl] || { max: 0, used: 0 }
        nextSlots[lvl] = { max: slot.max, used: 0 }
      }
      onUpdateCampaignState?.({ hp: nextHp, spellSlots: nextSlots })
      setRestMessage(
        `Short Rest: lempar 1${hitDie.label} (${roll}) ${conMod >= 0 ? `+${conMod}` : conMod} = +${healAmount} HP, plus Pact Spell Slots pulih!`
      )
    } else {
      onUpdateCampaignState?.({ hp: nextHp })
      setRestMessage(
        `Short Rest: lempar 1${hitDie.label} (${roll}) ${conMod >= 0 ? `+${conMod}` : conMod} = +${healAmount} HP.`
      )
    }
  }

  function handleLongRest() {
    const nextSlots = {}
    for (let lvl = 1; lvl <= 9; lvl++) {
      const slot = charState.spellSlots[lvl] || { max: 0, used: 0 }
      nextSlots[lvl] = { max: slot.max, used: 0 }
    }
    onUpdateCampaignState?.({
      hp: charState.maxHp,
      tempHp: 0,
      spellSlots: nextSlots,
    })
    setRestMessage('Long Rest selesai: HP penuh, Temp HP 0, dan semua Spell Slots pulih!')
  }

  function addCondition(label) {
    const clean = (label || '').trim()
    if (!clean || charState.conditions.includes(clean)) return
    updatePatch({ conditions: [...charState.conditions, clean] })
  }

  function removeCondition(label) {
    updatePatch({
      conditions: charState.conditions.filter(item => item !== label),
    })
  }

  function updateSpellSlot(level, patch) {
    const prevSlot = charState.spellSlots[level] || { max: 0, used: 0 }
    const nextMax = Math.max(0, patch.max ?? prevSlot.max)
    const nextUsed = Math.max(0, Math.min(nextMax, patch.used ?? prevSlot.used))
    updatePatch({
      spellSlotsCustomized:
        patch.max !== undefined ? true : charState.spellSlotsCustomized,
      spellSlots: {
        ...charState.spellSlots,
        [level]: { max: nextMax, used: nextUsed },
      },
    })
  }

  return (
    <div className="player-campaign-card">
      <small>KONTROL CAMPAIGN · {displayName.toUpperCase()}</small>
      <h3>Hit Points &amp; Rest</h3>
      <p>
        HP: <strong>{charState.hp}</strong> / {charState.maxHp}
        {' · '}
        Temp HP: <strong>{charState.tempHp}</strong>
      </p>

      <div>
        <button type="button" onClick={() => adjustHp(-5)}>-5</button>{' '}
        <button type="button" onClick={() => adjustHp(-1)}>-1</button>{' '}
        <button type="button" onClick={() => adjustHp(1)}>+1</button>{' '}
        <button type="button" onClick={() => adjustHp(5)}>+5</button>{' '}
        <button type="button" onClick={() => updatePatch({ hp: charState.maxHp })}>
          Full HP
        </button>
      </div>

      <div>
        <button type="button" onClick={handleShortRest}>
          Short Rest (+1{hitDie.label})
        </button>{' '}
        <button type="button" onClick={handleLongRest}>
          Long Rest (Pulihkan Semua)
        </button>
      </div>

      {restMessage && <p>{restMessage}</p>}

      <div>
        <label>
          Ubah HP:{' '}
          <input
            type="number"
            min="0"
            value={charState.hp}
            onChange={event => setHpDirect(event.target.value)}
          />
        </label>{' '}
        <label>
          Temp HP:{' '}
          <input
            type="number"
            min="0"
            value={charState.tempHp}
            onChange={event => setTempHpDirect(event.target.value)}
          />
        </label>
      </div>

      <div>
        <h3>Kondisi</h3>
        {charState.conditions.length === 0 ? (
          <p>Tidak ada kondisi aktif.</p>
        ) : (
          <div>
            {charState.conditions.map(cond => (
              <button
                key={cond}
                type="button"
                onClick={() => removeCondition(cond)}
              >
                {cond} ×
              </button>
            ))}
          </div>
        )}

        <div>
          <select
            value={selectedCondition}
            onChange={event => setSelectedCondition(event.target.value)}
          >
            {PRESET_CONDITIONS.map(cond => (
              <option key={cond} value={cond}>
                {cond}
              </option>
            ))}
          </select>{' '}
          <button
            type="button"
            onClick={() => addCondition(selectedCondition)}
          >
            + Kondisi
          </button>
        </div>

        <div>
          <input
            type="text"
            value={customCondition}
            onChange={event => setCustomCondition(event.target.value)}
            placeholder="Kondisi lain..."
          />{' '}
          <button
            type="button"
            onClick={() => {
              addCondition(customCondition)
              setCustomCondition('')
            }}
          >
            Tambah
          </button>
        </div>
      </div>

      <div>
        <h3>Spell Slots</h3>
        <button
          type="button"
          onClick={() => setShowAllSlotLevels(prev => !prev)}
        >
          {showAllSlotLevels ? 'Sembunyikan Level Kosong' : 'Atur Max Slot (Lv 1–9)'}
        </button>

        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(level => {
          const slot = charState.spellSlots[level] || { max: 0, used: 0 }
          if (!showAllSlotLevels && slot.max === 0) return null
          const remaining = Math.max(0, slot.max - slot.used)

          return (
            <div key={level}>
              <span>
                Level {level}: Sisa <strong>{remaining}</strong> / {slot.max}
              </span>{' '}
              <button
                type="button"
                onClick={() => updateSpellSlot(level, { max: slot.max - 1 })}
              >
                Max -
              </button>{' '}
              <button
                type="button"
                onClick={() => updateSpellSlot(level, { max: slot.max + 1 })}
              >
                Max +
              </button>
              {slot.max > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    disabled={remaining === 0}
                    onClick={() =>
                      updateSpellSlot(level, { used: slot.used + 1 })
                    }
                  >
                    Pakai 1
                  </button>{' '}
                  <button
                    type="button"
                    disabled={slot.used === 0}
                    onClick={() =>
                      updateSpellSlot(level, { used: slot.used - 1 })
                    }
                  >
                    Pulihkan 1
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>

      {saving && <p>Menyimpan perubahan...</p>}
      {!saving && saveMessage && <p>{saveMessage}</p>}
    </div>
  )
}
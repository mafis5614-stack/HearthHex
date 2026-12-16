
import { useEffect, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'

import './CharacterPdfImporter.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

export default function CharacterPdfImporter({ onImport, resetToken }) {
  const [fileName, setFileName] = useState('')
  const [characterData, setCharacterData] = useState(null)
  const [extractedText, setExtractedText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

    useEffect(() => {
    setFileName('')
    setCharacterData(null)
    setExtractedText('')
    setError('')
  }, [resetToken])

  async function handleFileChange(event) {
    const file = event.target.files?.[0]

    if (!file) return

    if (file.type !== 'application/pdf') {
      setError('File harus berformat PDF.')
      return
    }

    setLoading(true)
    setError('')
    setExtractedText('')
setCharacterData(null)
setFileName(file.name)

    try {
      const buffer = await file.arrayBuffer()

      const pdf = await pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
      }).promise

      let fullText = ''
const allFormFields = {}
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber)
        const content = await page.getTextContent()
const annotations = await page.getAnnotations()
annotations.forEach(item => {
  if (item.fieldName) {
    allFormFields[item.fieldName] = item.fieldValue ?? ''
  }
})
const formValues = annotations
  .filter(item => item.fieldName)
  .map(item => `${item.fieldName}: ${item.fieldValue ?? ''}`)
  .join('\n')

fullText += `\n\n--- FORM FIELDS HALAMAN ${pageNumber} ---\n`
fullText += formValues
        
const positionedItems = content.items
  .filter(item => item.str?.trim())
  .map(item => ({
    text: item.str.trim(),
    x: item.transform?.[4] ?? 0,
    y: item.transform?.[5] ?? 0,
  }))
  .sort((a, b) => b.y - a.y || a.x - b.x)

const lines = []

for (const item of positionedItems) {
  let line = lines.find(
    existing => Math.abs(existing.y - item.y) < 2.5
  )

  if (!line) {
    line = { y: item.y, items: [] }
    lines.push(line)
  }

  line.items.push(item)
}

const pageText = lines
  .sort((a, b) => b.y - a.y)
  .map(line =>
    line.items
      .sort((a, b) => a.x - b.x)
      .map(item => item.text)
      .join(' | ')
  )
  .join('\n')

fullText += `\n\n--- HALAMAN ${pageNumber} ---\n\n`
fullText += pageText
      }        

const getNumber = (value) => {
  const number = Number.parseInt(
    String(value ?? '').replace(/[^\d-]/g, ''),
    10
  )

  return Number.isNaN(number) ? null : number
}

const characterData = {
  identity: {
    name: allFormFields.CharacterName || '',
    class: allFormFields['CLASS  LEVEL'] || '',
    species: allFormFields.RACE || '',
    background: allFormFields.BACKGROUND || '',
  },

  abilityScores: {
    strength: getNumber(allFormFields.STR),
    dexterity: getNumber(allFormFields.DEX),
    constitution: getNumber(allFormFields.CON),
    intelligence: getNumber(allFormFields.INT),
    wisdom: getNumber(allFormFields.WIS),
    charisma: getNumber(allFormFields.CHA),
  },

  combat: {
    armorClass: getNumber(allFormFields.AC),
    maxHP: getNumber(allFormFields.MaxHP),
    currentHP: getNumber(allFormFields.CurrentHP),
    initiative: getNumber(allFormFields.Init),
    proficiencyBonus: getNumber(allFormFields.ProfBonus),
    speed: allFormFields.Speed || '',
  },

  spellcasting: {
  ability: allFormFields.spellCastingAbility0 || '',
  saveDC: getNumber(allFormFields.spellSaveDC0),
  attackBonus: getNumber(allFormFields.spellAtkBonus0),
},

skills: [
  'Acrobatics',
  'Animal',
  'Arcana',
  'Athletics',
  'Deception',
  'History',
  'Insight',
  'Intimidation',
  'Investigation',
  'Medicine',
  'Nature',
  'Perception',
  'Performance',
  'Persuasion',
  'Religion',
  'SleightofHand',
  'Stealth',
  'Survival',
].map(name => ({
  name,
  bonus: getNumber(allFormFields[name]),
  proficient: Boolean(allFormFields[`${name}Prof`]),
})),

weapons: Array.from({ length: 20 }, (_, i) => ({
  name: allFormFields[i === 0 ? 'Wpn Name' : `Wpn Name ${i + 1}`] || '',
  attackBonus: getNumber(allFormFields[i === 0 ? 'Wpn1 AtkBonus' : `Wpn${i + 1} AtkBonus`]),
  damage: allFormFields[i === 0 ? 'Wpn1 Damage' : `Wpn${i + 1} Damage`] || '',
})).filter(item => item.name),

equipment: Array.from({ length: 100 }, (_, i) => ({
  name: allFormFields[`Eq Name${i}`] || '',
  quantity: getNumber(allFormFields[`Eq Qty${i}`]),
  weight: allFormFields[`Eq Weight${i}`] || '',
})).filter(item => item.name),

spells: Array.from({ length: 100 }, (_, i) => ({
  name: allFormFields[`spellName${i}`] || '',
  source: allFormFields[`spellSource${i}`] || '',
  prepared: allFormFields[`spellPrepared${i}`] || '',
  castingTime: allFormFields[`spellCastingTime${i}`] || '',
  range: allFormFields[`spellRange${i}`] || '',
  duration: allFormFields[`spellDuration${i}`] || '',
})).filter(item => item.name),
}
      if (!fullText.trim()) {
        throw new Error('Tidak ditemukan teks dalam PDF.')
      }

      setExtractedText(fullText)
console.log('HEARTH HEX CHARACTER DATA:', characterData)
    setCharacterData(characterData) 
      onImport?.({
  fileName: file.name,
  extractedText: fullText,
  formFields: allFormFields,
  characterData,
})
    } catch (err) {
      console.error('Gagal membaca PDF:', err)
      setError(err.message || 'Gagal membaca PDF.')
    }

    setLoading(false)
  }

  return (
    <div className="character-pdf-importer">
      <h2>Import Character Sheet</h2>

      <p>
        Unggah Character Sheet PDF dari D&D Beyond.
      </p>

      <label className="character-pdf-upload">
        <span>📄 Pilih Character Sheet PDF</span>

        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
        />
      </label>

      {fileName && <p>File: {fileName}</p>}

      {loading && <p>Sedang membaca PDF...</p>}

      {error && (
        <p className="character-pdf-error">
          {error}
        </p>
      )}
      {characterData && (
        <div className="character-pdf-result">
          <h3>Character Data Preview</h3>

          <h2>{characterData.identity.name}</h2>
          <p>
            {characterData.identity.class} ·
            {characterData.identity.species} ·
            {characterData.identity.background}
          </p>

          
<h3>Ability Scores</h3>

<div className="ability-score-grid">
  <div className="ability-score-card">
    <span>STR</span>
    <strong>{characterData.abilityScores.strength}</strong>
  </div>

  <div className="ability-score-card">
    <span>DEX</span>
    <strong>{characterData.abilityScores.dexterity}</strong>
  </div>

  <div className="ability-score-card">
    <span>CON</span>
    <strong>{characterData.abilityScores.constitution}</strong>
  </div>

  <div className="ability-score-card">
    <span>INT</span>
    <strong>{characterData.abilityScores.intelligence}</strong>
  </div>

  <div className="ability-score-card">
    <span>WIS</span>
    <strong>{characterData.abilityScores.wisdom}</strong>
  </div>

  <div className="ability-score-card">
    <span>CHA</span>
    <strong>{characterData.abilityScores.charisma}</strong>
  </div>
</div>
          

<h3>Combat Stats</h3>

<div className="combat-stats-grid">
  <div className="combat-stat-card">
    <span>Armor Class</span>
    <strong>{characterData.combat.armorClass ?? '-'}</strong>
    <small>AC</small>
  </div>

  <div className="combat-stat-card">
    <span>Hit Points</span>
    <strong>{characterData.combat.maxHP ?? '-'}</strong>
    <small>Maximum HP</small>
  </div>

  <div className="combat-stat-card">
    <span>Initiative</span>
    <strong>
      {characterData.combat.initiative > 0 ? '+' : ''}
      {characterData.combat.initiative ?? '-'}
    </strong>
    <small>Initiative Bonus</small>
  </div>

  <div className="combat-stat-card">
    <span>Proficiency</span>
    <strong>
      {characterData.combat.proficiencyBonus > 0 ? '+' : ''}
      {characterData.combat.proficiencyBonus ?? '-'}
    </strong>
    <small>Proficiency Bonus</small>
  </div>

  <div className="combat-stat-card">
    <span>Movement</span>
    <strong>{characterData.combat.speed || '-'}</strong>
    <small>Movement Speed</small>
  </div>
</div>

<h3>Skills</h3>

<div className="skills-grid">
  {characterData.skills.map((skill) => (
    <div
      key={skill.name}
      className={`skill-card ${skill.proficient ? 'proficient' : ''}`}
    >
      <span>{skill.name}</span>
      <strong>
        {skill.bonus > 0 ? '+' : ''}
        {skill.bonus ?? '-'}
      </strong>
    </div>
  ))}
</div>


          <h3>Weapons ({characterData.weapons.length})</h3>
          {characterData.weapons.map((weapon, index) => (
            <p key={index}>
              {weapon.name} — {weapon.attackBonus} — {weapon.damage}
            </p>
          ))}

          <h3>Equipment ({characterData.equipment.length})</h3>
          {characterData.equipment.map((item, index) => (
            <p key={index}>
              {item.name} × {item.quantity}
            </p>
          ))}

          <h3>Spells ({characterData.spells.length})</h3>
          {characterData.spells.map((spell, index) => (
            <p key={index}>
              {spell.name} — {spell.source}
            </p>
          ))}
        </div>
      )}
{extractedText && (
  <details className="extracted-text-details">
    <summary>Lihat teks hasil ekstraksi PDF (Debug)</summary>

    <div className="character-pdf-result">
      <h3>PDF berhasil dibaca</h3>
      <p>
        Teks berhasil diekstrak. Berikut hasil pembacaannya:
      </p>

      <textarea
        value={extractedText}
        readOnly
        rows={12}
      />
    </div>
    </details>
)}
    </div>
  )
}
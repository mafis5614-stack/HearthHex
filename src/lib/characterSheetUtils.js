import rawEquipmentCatalog from '../data/equipment.json'

export const SRD_EQUIPMENT = (
  Array.isArray(rawEquipmentCatalog)
    ? rawEquipmentCatalog
    : Object.values(rawEquipmentCatalog || {}).flat()
).filter(item => item && typeof item.name === 'string')

const CONTAINER_REGEX =
  /\b(backpack|quiver|pouch|bag of holding|sack|chest|case|pack|saddlebags|barrel|basket)\b/i

export function isContainerItem(name = '') {
  return CONTAINER_REGEX.test(String(name))
}

export function getContainerSlots(inventory = []) {
  const totals = {}
  inventory.forEach(item => {
    if (isContainerItem(item?.name)) {
      const key = String(item.name).trim().toLowerCase()
      totals[key] = (totals[key] || 0) + 1
    }
  })

  const seen = {}
  return inventory
    .map((item, idx) => {
      if (!isContainerItem(item?.name)) return null
      const cleanName = String(item.name).trim()
      const lower = cleanName.toLowerCase()
      seen[lower] = (seen[lower] || 0) + 1
      const occ = seen[lower]
      const total = totals[lower]
      return {
        index: idx,
        item,
        key: `${lower}::${occ}`,
        legacyKey: occ === 1 ? lower : null,
        label: total > 1 ? `${cleanName} #${occ}` : cleanName,
      }
    })
    .filter(Boolean)
}

export function findSrdCatalogItem(name = '') {
  const clean = String(name || '').trim().toLowerCase()
  if (!clean) return null

  const exact = SRD_EQUIPMENT.find(item => item.name.toLowerCase() === clean)
  if (exact) return exact

  const withArmor = SRD_EQUIPMENT.find(
    item => item.name.toLowerCase() === `${clean} armor`
  )
  if (withArmor) return withArmor

  return null
}

export function enrichInventoryItem(item) {
  if (!item) return item
  const match = findSrdCatalogItem(item.name)
  if (!match) return item

  return {
    ...item,
    category: item.category || match.category || '',
    weaponType: item.weaponType || match.weaponType || '',
    damage: item.damage || match.damage || '',
    properties:
      Array.isArray(item.properties) && item.properties.length > 0
        ? item.properties
        : Array.isArray(match.properties)
          ? match.properties
          : [],
    mastery: item.mastery || match.mastery || '',
    armorType: item.armorType || match.armorType || '',
    armorClass: item.armorClass || match.armorClass || '',
    stealth: item.stealth || match.stealth || '',
    strength: item.strength || match.strength || '',
    weight: item.weight || (match.weight && match.weight !== '—' ? match.weight : ''),
  }
}

export function buildNormalizedFields(formFields = {}) {
  const normalized = {}
  for (const [key, value] of Object.entries(formFields || {})) {
    const trimmed = key.trim()
    if (!(trimmed in normalized) || (normalized[trimmed] === '' && value !== '')) {
      normalized[trimmed] = value
    }
  }
  return normalized
}

export function getAbilityModNumber(score) {
  if (typeof score !== 'number' || Number.isNaN(score)) return 0
  return Math.floor((score - 10) / 2)
}

export function formatModifier(score) {
  if (typeof score !== 'number' || Number.isNaN(score)) return '-'
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : `${mod}`
}

export function formatSigned(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '-'
  return value >= 0 ? `+${value}` : `${value}`
}

export function parseClassAndLevel(rawClassLevel = '') {
  const clean = String(rawClassLevel || '').trim()
  if (!clean) return { classText: '-', levelText: '-' }

  const matches = [...clean.matchAll(/\b(\d+)\b/g)]
  if (matches.length === 0) {
    return { classText: clean, levelText: '-' }
  }

  const totalLevel = matches.reduce(
    (sum, match) => sum + Number.parseInt(match[1], 10),
    0
  )

  return {
    classText: clean,
    levelText: String(totalLevel),
  }
}

export function parseHitDieFromTotal(totalField = '') {
  const match = String(totalField || '').match(/(\d+)\s*d\s*(\d+)/i)
  if (!match) return { count: 1, sides: 8, label: 'd8' }
  return {
    count: Number.parseInt(match[1], 10) || 1,
    sides: Number.parseInt(match[2], 10) || 8,
    label: `d${match[2]}`,
  }
}

export function parseProficiencyLevel(raw) {
  const val = String(raw ?? '').trim().toUpperCase()
  if (!val || val === 'OFF' || val === 'NO' || val === 'FALSE' || val === '0') {
    return 'none'
  }
  if (val === 'E' || val.includes('EXP')) return 'expertise'
  if (val === 'H' || val.includes('HALF')) return 'half'
  return 'proficient'
}

export function formatBonusValue(raw, fallbackNumber = null) {
  const clean = String(raw ?? '').trim()
  if (clean) return clean
  if (typeof fallbackNumber === 'number' && !Number.isNaN(fallbackNumber)) {
    return fallbackNumber >= 0 ? `+${fallbackNumber}` : `${fallbackNumber}`
  }
  return '-'
}

export function getProficiencyBadge(level) {
  if (level === 'expertise') return { symbol: 'E', badgeClass: 'ddb-badge-exp', badgeText: 'EXP' }
  if (level === 'proficient') return { symbol: '●', badgeClass: 'ddb-badge-prof', badgeText: 'PROF' }
  if (level === 'half') return { symbol: '½', badgeClass: 'ddb-badge-half', badgeText: 'HALF' }
  return { symbol: '', badgeClass: '', badgeText: '' }
}

export function extractPdfWeapons(formFields = {}, fallbackWeapons = []) {
  const fromFields = []
  for (let i = 1; i <= 20; i++) {
    const nameKey = i === 1 ? 'Wpn Name' : `Wpn Name ${i}`
    const name = String(formFields[nameKey] || '').trim()
    if (!name) continue

    const atk = String(formFields[`Wpn${i} AtkBonus`] || '').trim()
    const dmg = String(formFields[`Wpn${i} Damage`] || '').trim()
    const notes = String(
      formFields[`Wpn Notes ${i}`] || formFields[`Wpn${i} Notes`] || ''
    ).trim()

    fromFields.push({ name, atk, dmg, notes })
  }

  if (fromFields.length > 0) return fromFields

  return (Array.isArray(fallbackWeapons) ? fallbackWeapons : [])
    .map(w => ({
      name: w.name || '',
      atk:
        typeof w.attackBonus === 'number'
          ? w.attackBonus >= 0
            ? `+${w.attackBonus}`
            : `${w.attackBonus}`
          : '',
      dmg: w.damage || '',
      notes: w.notes || '',
    }))
    .filter(w => w.name)
}

export function extractPdfEquipment(formFields = {}, fallbackEquipment = []) {
  const fromFields = []
  for (let i = 0; i < 100; i++) {
    const name = String(formFields[`Eq Name${i}`] || '').trim()
    if (!name) continue

    const rawQty = String(formFields[`Eq Qty${i}`] ?? '').trim()
    const parsedQty = Number.parseInt(rawQty, 10)
    const quantity = Number.isNaN(parsedQty) ? rawQty || 1 : parsedQty
    const weight = String(formFields[`Eq Weight${i}`] || '').trim()

    fromFields.push(enrichInventoryItem({ name, quantity, weight }))
  }

  if (fromFields.length > 0) return fromFields

  return (Array.isArray(fallbackEquipment) ? fallbackEquipment : [])
    .map(item =>
      enrichInventoryItem({
        name: item.name || '',
        quantity: item.quantity ?? 1,
        weight: item.weight || '',
      })
    )
    .filter(item => item.name)
}

function isWeaponProficient(item, proficienciesLang = '') {
  const text = String(proficienciesLang || '').toLowerCase()
  if (!text) return true

  const wpnType = String(item.weaponType || '').toLowerCase()
  if (wpnType.includes('simple') && text.includes('simple weapons')) return true
  if (wpnType.includes('martial') && text.includes('martial weapons')) return true
  if (text.includes(String(item.name || '').toLowerCase())) return true
  if (!wpnType && (text.includes('simple weapons') || text.includes('martial weapons'))) {
    return true
  }
  return false
}

function formatDamageWithAbility(rawDamage, abilityMod) {
  const clean = String(rawDamage || '').trim()
  if (!clean) return ''
  const match = clean.match(/^(\d+d\d+|\d+)\s*(.*)$/i)
  if (!match) return clean

  const diceOrBase = match[1]
  const rest = match[2] ? ` ${match[2]}` : ''
  if (abilityMod === 0) return `${diceOrBase}${rest}`
  const sign = abilityMod > 0 ? `+${abilityMod}` : `${abilityMod}`
  return `${diceOrBase}${sign}${rest}`
}

export function buildCampaignActionWeapons(
  inventory = [],
  pdfWeapons = [],
  abilityScores = {},
  profBonus = 0,
  proficienciesLang = ''
) {
  if (!Array.isArray(inventory)) return []

  const pdfByName = new Map(
    pdfWeapons.map(w => [String(w.name || '').trim().toLowerCase(), w])
  )
  const strMod = getAbilityModNumber(abilityScores.strength)
  const dexMod = getAbilityModNumber(abilityScores.dexterity)
  const prof = typeof profBonus === 'number' ? profBonus : 0

  return inventory
    .map(enrichInventoryItem)
    .filter(item => {
      if (!item || (item.quantity ?? 1) <= 0) return false
      if (!item.equipped) return false
      const lower = String(item.name || '').trim().toLowerCase()
      const matchesPdf = pdfByName.has(lower)
      return item.category === 'weapon' || Boolean(item.damage) || matchesPdf
    })
    .map(item => {
      const lower = String(item.name || '').trim().toLowerCase()
      const pdfMatch = pdfByName.get(lower)

      if (pdfMatch && !item.fromSrdSearch) {
        return {
          name: item.name,
          atk: pdfMatch.atk,
          dmg: pdfMatch.dmg,
          notes: pdfMatch.notes,
          fromInventory: false,
        }
      }

            const props = Array.isArray(item.properties) ? item.properties : []
      const wpnType = String(item.weaponType || '')
      const statType = String(item.statType || 'auto').toLowerCase()
      const isRanged = wpnType.toLowerCase().includes('ranged')
      const isFinesse = props.some(p => p.toLowerCase().includes('finesse'))

      let abilityMod
      let statLabel = ''
      if (statType === 'strength') {
        abilityMod = strMod
        statLabel = 'Stat: STR'
      } else if (statType === 'dexterity') {
        abilityMod = dexMod
        statLabel = 'Stat: DEX'
      } else if (statType === 'finesse') {
        abilityMod = Math.max(strMod, dexMod)
        statLabel = 'Stat: Finesse'
      } else if (statType === 'intelligence') {
        abilityMod = getAbilityModNumber(abilityScores.intelligence)
        statLabel = 'Stat: INT'
      } else if (statType === 'wisdom') {
        abilityMod = getAbilityModNumber(abilityScores.wisdom)
        statLabel = 'Stat: WIS'
      } else if (statType === 'charisma') {
        abilityMod = getAbilityModNumber(abilityScores.charisma)
        statLabel = 'Stat: CHA'
      } else if (statType === 'none') {
        abilityMod = 0
        statLabel = 'Tanpa Stat'
      } else {
        abilityMod = isRanged
          ? dexMod
          : isFinesse
            ? Math.max(strMod, dexMod)
            : strMod
      }

      const magicBonus = Number.parseInt(String(item.magicBonus ?? 0), 10) || 0
      const totalMod = abilityMod + magicBonus
      const proficient = isWeaponProficient(item, proficienciesLang)
      const atkTotal = totalMod + (proficient ? prof : 0)
      const atk = atkTotal >= 0 ? `+${atkTotal}` : `${atkTotal}`
      const dmg = formatDamageWithAbility(item.damage, totalMod)
      const noteParts = [
        wpnType || null,
        statLabel || null,
        magicBonus !== 0 ? `Magic ${magicBonus > 0 ? `+${magicBonus}` : magicBonus}` : null,
        ...props,
        item.mastery ? `Mastery: ${item.mastery}` : null,
        !proficient ? 'Belum Proficient' : null,
      ].filter(Boolean)


      return {
        name: item.name,
        atk,
        dmg,
        notes: noteParts.join(', '),
        fromInventory: true,
      }
    })
}

export function computeArmorClass({
  inventory = null,
  abilityScores = {},
  pdfArmorClass = null,
  featuresText = '',
  proficienciesLang = '',
}) {
  const dexMod = getAbilityModNumber(abilityScores.dexterity)
  const basePdfAc = typeof pdfArmorClass === 'number' ? pdfArmorClass : 10 + dexMod

  if (!Array.isArray(inventory)) {
    return {
      ac: typeof pdfArmorClass === 'number' ? pdfArmorClass : 10 + dexMod,
      note: 'AC PDF',
      warnings: [],
    }
  }

  const enriched = inventory
    .map(enrichInventoryItem)
    .filter(item => item && (item.quantity ?? 1) > 0 && item.equipped)

  const bodyArmor = enriched.find(
    item =>
      item.category === 'armor' &&
      item.armorType &&
      item.armorType !== 'Shield'
  )
  const shield = enriched.find(
    item =>
      item.armorType === 'Shield' ||
      String(item.name || '').trim().toLowerCase() === 'shield'
  )

  const warnings = []
  const profText = String(proficienciesLang || '').toLowerCase()
  const strScore = typeof abilityScores.strength === 'number' ? abilityScores.strength : 10

  let computedAc
  let noteParts = []

  if (bodyArmor) {
    const baseNum = Number.parseInt(String(bodyArmor.armorClass || ''), 10) || 10
    const aType = String(bodyArmor.armorType || '')

    if (aType === 'Light Armor') {
      computedAc = baseNum + dexMod
      if (profText && !profText.includes('light armor')) {
        warnings.push('Belum proficient Light Armor')
      }
    } else if (aType === 'Medium Armor') {
      computedAc = baseNum + Math.min(dexMod, 2)
      if (profText && !profText.includes('medium armor')) {
        warnings.push('Belum proficient Medium Armor')
      }
    } else {
      computedAc = baseNum
      if (profText && !profText.includes('heavy armor')) {
        warnings.push('Belum proficient Heavy Armor')
      }
    }

    if (bodyArmor.stealth === 'Disadvantage') {
      warnings.push('Stealth Disadvantage')
    }
    if (bodyArmor.strength) {
      const reqStr = Number.parseInt(String(bodyArmor.strength).replace(/[^\d]/g, ''), 10)
      if (!Number.isNaN(reqStr) && strScore < reqStr) {
        warnings.push(`Butuh ${bodyArmor.strength}`)
      }
    }

        const armorMagic = Number.parseInt(String(bodyArmor.magicBonus ?? 0), 10) || 0
    if (armorMagic !== 0) {
      computedAc += armorMagic
    }
    noteParts.push(
      armorMagic !== 0
        ? `${bodyArmor.name} (${armorMagic > 0 ? `+${armorMagic}` : armorMagic})`
        : bodyArmor.name
    )
  } else {
    const hasUnarmoredDefense = String(featuresText || '')
      .toLowerCase()
      .includes('unarmored defense')
    computedAc = hasUnarmoredDefense ? basePdfAc : 10 + dexMod
    noteParts.push(hasUnarmoredDefense ? 'Unarmored Defense' : 'Tanpa Armor')
  }

  if (shield) {
    const shieldMagic = Number.parseInt(String(shield.magicBonus ?? 0), 10) || 0
    const shieldTotal = 2 + shieldMagic
    computedAc += shieldTotal
    noteParts.push(`Shield +${shieldTotal}`)
    if (profText && !profText.includes('shields')) {
      warnings.push('Belum proficient Shield')
    }
  }

  enriched.forEach(item => {
    if (item.category === 'armor' || item.category === 'weapon') return
    const rawBonus = String(item.armorClass || '').trim()
    if (/^[+-]\d+$/.test(rawBonus)) {
      const bonusVal = Number.parseInt(rawBonus, 10)
      if (!Number.isNaN(bonusVal) && bonusVal !== 0) {
        computedAc += bonusVal
        noteParts.push(`${item.name} (${bonusVal > 0 ? `+${bonusVal}` : bonusVal})`)
      }
    }
  })


  return {
    ac: computedAc,
    note: noteParts.join(' + '),
    warnings,
  }
}

function parseLevelFromSpellHeader(headerText = '') {
  const clean = String(headerText || '').trim()
  if (!clean) return null
  if (/cantrip/i.test(clean)) return 0
  const match = clean.match(/(\d+)\s*(?:st|nd|rd|th)?\s*level/i)
  if (match) return Number.parseInt(match[1], 10)
  return null
}

function parseSlotMaxFromHeader(slotText = '') {
  const match = String(slotText || '').match(/(\d+)\s*slots?/i)
  return match ? Number.parseInt(match[1], 10) : 0
}

export function extractPdfSpellData(
  formFields = {},
  extractedText = '',
  fallbackSpells = [],
  fallbackSpellcasting = {}
) {
  const spellcastingClasses = [0, 1, 2]
    .map(idx => ({
      className: String(formFields[`spellCastingClass${idx}`] || '').trim(),
      ability: String(formFields[`spellCastingAbility${idx}`] || '').trim(),
      saveDC: String(formFields[`spellSaveDC${idx}`] || '').trim(),
      atkBonus: String(formFields[`spellAtkBonus${idx}`] || '').trim(),
    }))
    .filter(item => item.className || item.ability || item.saveDC || item.atkBonus)

  if (
    spellcastingClasses.length === 0 &&
    (fallbackSpellcasting?.ability ||
      fallbackSpellcasting?.saveDC != null ||
      fallbackSpellcasting?.attackBonus != null)
  ) {
    spellcastingClasses.push({
      className: '',
      ability: fallbackSpellcasting.ability || '',
      saveDC:
        fallbackSpellcasting.saveDC != null
          ? String(fallbackSpellcasting.saveDC)
          : '',
      atkBonus:
        fallbackSpellcasting.attackBonus != null
          ? fallbackSpellcasting.attackBonus >= 0
            ? `+${fallbackSpellcasting.attackBonus}`
            : `${fallbackSpellcasting.attackBonus}`
          : '',
    })
  }

  const slotsByLevel = {}
  const headerLabelsByLevel = {}

  for (let h = 0; h < 20; h++) {
    const headerVal = String(formFields[`spellHeader${h}`] || '').trim()
    const slotVal = String(formFields[`spellSlotHeader${h}`] || '').trim()
    if (!headerVal) continue

    const level = parseLevelFromSpellHeader(headerVal)
    if (level === null) continue

    const cleanLabel = headerVal.replace(/^=+\s*|\s*=+$/g, '').trim()
    if (!headerLabelsByLevel[level]) {
      headerLabelsByLevel[level] = cleanLabel
    }
    if (level >= 1 && level <= 9) {
      const parsedMax = parseSlotMaxFromHeader(slotVal)
      if (parsedMax > 0) {
        slotsByLevel[level] = Math.max(slotsByLevel[level] || 0, parsedMax)
      }
    }
  }

  const spellLevelByIndex = {}
  let currentLevel = null
  const lines = String(extractedText || '').split(/\r?\n/)
  for (const line of lines) {
    const headerMatch = line.match(/^spellHeader\d+\s*:\s*(.+)$/i)
    if (headerMatch) {
      const lvl = parseLevelFromSpellHeader(headerMatch[1])
      if (lvl !== null) currentLevel = lvl
      continue
    }
    const nameMatch = line.match(/^spellName(\d+)\s*:\s*(.+)$/i)
    if (nameMatch && currentLevel !== null) {
      const idx = Number.parseInt(nameMatch[1], 10)
      if (!(idx in spellLevelByIndex)) {
        spellLevelByIndex[idx] = currentLevel
      }
    }
  }

  const spells = []
  for (let i = 0; i < 100; i++) {
    const name = String(
      formFields[`spellName${i}`] || formFields[`SpellName${i}`] || ''
    ).trim()
    if (!name) continue

    const preparedRaw = String(formFields[`spellPrepared${i}`] || '').trim().toUpperCase()
    const source = String(
      formFields[`spellSource${i}`] || formFields[`SpellSource${i}`] || ''
    ).trim()
    const saveHit = String(
      formFields[`spellSaveHit${i}`] || formFields[`SaveHit${i}`] || ''
    ).trim()
    const castingTime = String(
      formFields[`spellCastingTime${i}`] || formFields[`CastingTime${i}`] || ''
    ).trim()
    const range = String(formFields[`spellRange${i}`] || '').trim()
    const components = String(formFields[`spellComponents${i}`] || '').trim()
    const duration = String(formFields[`spellDuration${i}`] || '').trim()
    const page = String(formFields[`spellPage${i}`] || '').trim()
    const notes = String(formFields[`spellNotes${i}`] || '').trim()

    spells.push({
      id: `spell-${i}`,
      name: name.replace(/\s*\[R\]\s*$/i, '').trim(),
      isRitual: /\[R\]/i.test(name),
      isConcentration: /concentration/i.test(duration),
      level: i in spellLevelByIndex ? spellLevelByIndex[i] : null,
      prepared: preparedRaw === 'P',
      source,
      saveHit: saveHit === '--' ? '' : saveHit,
      castingTime,
      range,
      components,
      duration,
      page,
      notes,
    })
  }

  if (spells.length === 0 && Array.isArray(fallbackSpells)) {
    fallbackSpells.forEach((s, idx) => {
      if (!s?.name) return
      spells.push({
        id: `fb-spell-${idx}`,
        name: s.name.replace(/\s*\[R\]\s*$/i, '').trim(),
        isRitual: /\[R\]/i.test(s.name),
        isConcentration: /concentration/i.test(s.duration || ''),
        level: null,
        prepared: String(s.prepared || '').toUpperCase() === 'P',
        source: s.source || '',
        saveHit: '',
        castingTime: s.castingTime || '',
        range: s.range || '',
        components: '',
        duration: s.duration || '',
        page: '',
        notes: '',
      })
    })
  }

  return {
    spellcastingClasses,
    slotsByLevel,
    headerLabelsByLevel,
    spells,
  }
}

export function buildInitialCampaignState(campaignCharacter) {
  const saved = campaignCharacter?.current_state || {}
  const rawPayload = campaignCharacter?.characters?.character_data || {}
  const baseData = rawPayload.characterData || {}
  const formFields = buildNormalizedFields(rawPayload.formFields || {})
  const combat = baseData.combat || {}
  const abilityScores = baseData.abilityScores || {}

  const baseMaxHp = typeof combat.maxHP === 'number' ? combat.maxHP : 0
  const baseCurrentHp =
    typeof combat.currentHP === 'number' ? combat.currentHP : baseMaxHp

  const pdfSpellData = extractPdfSpellData(
    formFields,
    rawPayload.extractedText || '',
    baseData.spells,
    baseData.spellcasting
  )

  const defaultSlots = {}
  for (let lvl = 1; lvl <= 9; lvl++) {
    const existing = saved.spellSlots?.[lvl]
    const pdfMax = pdfSpellData.slotsByLevel[lvl] || 0
    const useExistingMax =
      saved.spellSlotsCustomized || (existing?.max && existing.max > 0)
    const max = useExistingMax
      ? Number.isFinite(existing?.max)
        ? existing.max
        : 0
      : pdfMax
    const used = Number.isFinite(existing?.used)
      ? Math.min(max, Math.max(0, existing.used))
      : 0
    defaultSlots[lvl] = { max, used }
  }

  let initialInventory
  if (Array.isArray(saved.inventory)) {
    initialInventory = saved.inventory.map(enrichInventoryItem)
  } else {
    initialInventory = autoOrganizeInventory(
      extractPdfEquipment(formFields, baseData.equipment),
      { formFields, baseData, abilityScores, combat }
    )
  }

  return {
    hp: typeof saved.hp === 'number' ? saved.hp : baseCurrentHp,
    maxHp: typeof saved.maxHp === 'number' ? saved.maxHp : baseMaxHp,
    tempHp: typeof saved.tempHp === 'number' ? saved.tempHp : 0,
    spellSlots: defaultSlots,
    heroicInspiration:
      typeof saved.heroicInspiration === 'boolean'
        ? saved.heroicInspiration
        : (() => {
            const rawInsp = String(formFields.Inspiration || '').trim().toUpperCase()
            return rawInsp !== '' && rawInsp !== 'OFF' && rawInsp !== 'NO'
          })(),
    spellSlotsCustomized: Boolean(saved.spellSlotsCustomized),
    customSpells: Array.isArray(saved.customSpells) ? saved.customSpells : [],
    conditions: Array.isArray(saved.conditions) ? saved.conditions : [],
    campaignNotes: typeof saved.campaignNotes === 'string' ? saved.campaignNotes : '',
    inventory: initialInventory,
  }
}

export function parseGroupedTextBlocks(rawText = '') {
  const clean = String(rawText || '').trim()
  if (!clean) return []

  const regex = /===\s*([^=\n]+?)\s*===/g
  const matches = [...clean.matchAll(regex)]
  if (matches.length === 0) {
    return [{ title: 'Umum', body: clean }]
  }

  const blocks = []
  const leading = clean.slice(0, matches[0].index).trim()
  if (leading) {
    blocks.push({ title: 'Umum', body: leading })
  }

  for (let i = 0; i < matches.length; i++) {
    const title = matches[i][1].trim()
    const start = matches[i].index + matches[i][0].length
    const end = i + 1 < matches.length ? matches[i + 1].index : clean.length
    const body = clean.slice(start, end).trim()
    if (body) {
      blocks.push({ title, body })
    }
  }

  return blocks
}

export function parseFeatureItems(bodyText = '') {
  const clean = String(bodyText || '').trim()
  if (!clean) return []

  const parts = clean
    .split(/(?:^|\n)\s*\*\s+|\s+\*\s+(?=[A-Z0-9])/g)
    .map(p => p.trim())
    .filter(Boolean)

  if (parts.length <= 1 && !clean.startsWith('*')) {
    return [{ title: '', source: '', description: clean }]
  }

  return parts.map(entry => {
    const bulletMatch = entry.match(/^([^•\n]+?)\s*•\s*([^\s]+(?:\s+\d+)?)\s*(.*)$/s)
    if (bulletMatch) {
      return {
        title: bulletMatch[1].trim(),
        source: bulletMatch[2].trim(),
        description: bulletMatch[3].trim(),
      }
    }

    const firstLineEnd = entry.indexOf('\n')
    if (firstLineEnd > 0) {
      return {
        title: entry.slice(0, firstLineEnd).trim(),
        source: '',
        description: entry.slice(firstLineEnd + 1).trim(),
      }
    }

    return {
      title: entry.length <= 70 ? entry : '',
      source: '',
      description: entry.length <= 70 ? '' : entry,
    }
  })
}

export function extractPdfFeaturesAndProfile(formFields = {}) {
  const rawFeatures = [1, 2, 3, 4, 5, 6]
    .map(n => String(formFields[`FeaturesTraits${n}`] || '').trim())
    .filter(Boolean)
    .join('\n')

  const featureSections = parseGroupedTextBlocks(rawFeatures).map(block => ({
    title: block.title,
    items: parseFeatureItems(block.body),
  }))

  const proficiencySections = parseGroupedTextBlocks(
    formFields.ProficienciesLang || ''
  )

  const profileFields = [
    { label: 'Ukuran (Size)', value: formFields.SIZE },
    { label: 'Alignment', value: formFields.Alignment },
    { label: 'Personality Traits', value: formFields.PersonalityTraits },
    { label: 'Ideals', value: formFields.Ideals },
    { label: 'Bonds', value: formFields.Bonds },
    { label: 'Flaws', value: formFields.Flaws },
    { label: 'Allies & Organizations', value: formFields.Allies || formFields.Organizations },
    { label: 'Backstory', value: formFields.Backstory },
  ]
    .map(item => ({
      label: item.label,
      value: String(item.value || '').trim(),
    }))
    .filter(item => item.value)

  const notes = [1, 2, 3]
    .map(n => String(formFields[`AdditionalNotes${n}`] || '').trim())
    .filter(Boolean)

  return {
    featureSections,
    proficiencySections,
    profileFields,
    notes,
  }
}
const WORN_GEAR_REGEX =
  /\b(cloak|boots|gloves|gauntlets|bracers|belt|girdle|helm|helmet|hat|circlet|crown|diadem|periapt|medallion|brooch|mantle|robe|vest|pauldrons|greaves|sandals|slippers)\s+of\b/i
const AMMO_BOLT_REGEX = /\b(crossbow\s+bolts?|bolts?)\b/i
const AMMO_QUIVER_REGEX = /\b(arrows?|blowgun\s+needles?|needles?|sling\s+bullets?|bullets?)\b/i
const SCROLL_CASE_REGEX = /\b(spell\s+scroll|scroll\s+of|scroll|parchment|map)\b/i
const POUCH_ITEM_REGEX =
  /\b(potion|elixir|philter|antitoxin|oil\s+of|alchemist's\s+fire|acid|holy\s+water|poison|thieves'\s+tools|disguise\s+kit|forgery\s+kit|herbalism\s+kit|poisoner's\s+kit|tinker's\s+tools|healer's\s+kit|lock|magnifying\s+glass|mirror|signal\s+whistle|whistle|caltrops|ball\s+bearings|chalk|ink|sealing\s+wax|soap|perfume|component\s+pouch|arcane\s+focus|druidic\s+focus|holy\s+symbol|crystal|orb|rod|wand|totem|sprig\s+of\s+mistletoe|yew\s+wand|gem|diamond|ruby|emerald|sapphire|pearl|ring|amulet|trinket|dice|playing\s+card|dragonchess|three-dragon\s+ante)\b/i
const BACKPACK_ITEM_REGEX =
  /\b(rations?|waterskin|bedroll|blanket|tent|torch|torches|lantern|lamp|oil|tinderbox|flint\s+and\s+steel|rope|crowbar|hammer|pitons?|grappling\s+hook|mess\s+kit|cooking\s+utensils|clothes|costume|robes|vestments|book|spellbook|journal|diary|manacles|chain|shovel|pick|pole|ladder|ram|spyglass|climber's\s+kit|hunting\s+trap|vial|flask|jug|pitcher|whetstone|candle|bell|block\s+and\s+tackle|bucket|pot|pan)\b/i

export function autoOrganizeInventory(
  rawItems = [],
  { formFields = {}, baseData = {}, abilityScores = {}, combat = {} } = {}
) {
  const items = (Array.isArray(rawItems) ? rawItems : []).map(enrichInventoryItem)
  const containerSlots = getContainerSlots(items)
  const findSlotKey = regex =>
    containerSlots.find(s => regex.test(s.item?.name || ''))?.key || ''

  const quiverKey = findSlotKey(/\bquiver\b/i)
  const boltCaseKey = findSlotKey(/\b(bolt\s+case|crossbow\s+bolt)\b/i) || quiverKey
  const mapCaseKey = findSlotKey(/\b(map|scroll)\b.*\bcase\b|\bcase\b.*\b(map|scroll)\b|\bcase\b/i)
  const pouchKey = findSlotKey(/\bpouch\b/i)
  const backpackKey = findSlotKey(/\b(backpack|bag\s+of\s+holding|pack|sack)\b/i)

  const pdfWeapons = extractPdfWeapons(formFields, baseData.weapons)
  const pdfWeaponNames = new Set(
    pdfWeapons.map(w => String(w.name || '').trim().toLowerCase()).filter(Boolean)
  )
  const dexMod = getAbilityModNumber(abilityScores.dexterity)
  const pdfAc = typeof combat.armorClass === 'number' ? combat.armorClass : null
  const hasShield = items.some(
    it => it?.armorType === 'Shield' || /\bshield\b/i.test(String(it?.name || ''))
  )

  let autoEquippedArmor = false
  let autoEquippedShield = false

  return items.map(item => {
    const name = String(item?.name || '').trim()
    const lower = name.toLowerCase()
    let equipped = Boolean(item?.equipped)

    if (!equipped && !isContainerItem(name)) {
      if (pdfWeaponNames.has(lower)) {
        equipped = true
      } else if (!autoEquippedArmor && item.category === 'armor' && item.armorType !== 'Shield') {
        const baseNum = Number.parseInt(String(item.armorClass || ''), 10) || 10
        const expectedAc =
          item.armorType === 'Light Armor'
            ? baseNum + dexMod
            : item.armorType === 'Medium Armor'
              ? baseNum + Math.min(dexMod, 2)
              : baseNum
        if (pdfAc === null || expectedAc === pdfAc || (hasShield && expectedAc + 2 === pdfAc)) {
          equipped = true
          autoEquippedArmor = true
        }
      } else if (!autoEquippedShield && (item.armorType === 'Shield' || /\bshield\b/i.test(lower))) {
        if (pdfAc === null || autoEquippedArmor || 10 + dexMod + 2 === pdfAc) {
          equipped = true
          autoEquippedShield = true
        }
      } else if (WORN_GEAR_REGEX.test(name)) {
        equipped = true
      }
    }

    if (isContainerItem(name)) {
      return { ...item, equipped: false, container: '' }
    }
    if (equipped) {
      return { ...item, equipped: true, container: '' }
    }
    if (item.container) {
      return { ...item, equipped: false }
    }

    let container = ''
    if (AMMO_BOLT_REGEX.test(name)) {
      container = boltCaseKey || backpackKey || ''
    } else if (AMMO_QUIVER_REGEX.test(name) || item.category === 'ammunition') {
      container = /\bsling\s+bullets?\b/i.test(name)
        ? pouchKey || quiverKey || backpackKey || ''
        : quiverKey || backpackKey || ''
    } else if (SCROLL_CASE_REGEX.test(name)) {
      container = mapCaseKey || backpackKey || ''
    } else if (POUCH_ITEM_REGEX.test(name)) {
      container = pouchKey || backpackKey || ''
    } else if (BACKPACK_ITEM_REGEX.test(name)) {
      container = backpackKey || ''
    }

    return { ...item, equipped: false, container }
  })
}

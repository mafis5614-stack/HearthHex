import { useEffect, useRef, useState } from 'react'
import './DndCharacterSheet.css'
import SrdSpellModal from './SrdSpellModal'
import SheetCategoryNav, {
  DEFAULT_CATEGORIES,
  loadCategoryOrder,
  saveCategoryOrder,
} from './SheetCategoryNav'
import {
  SRD_EQUIPMENT,
  buildCampaignActionWeapons,
  buildInitialCampaignState,
  buildNormalizedFields,
  computeArmorClass,
  autoOrganizeInventory,
  extractPdfEquipment,
  extractPdfFeaturesAndProfile,
  extractPdfSpellData,
  extractPdfWeapons,
  formatBonusValue,
  formatModifier,
  formatSigned,
  getAbilityModNumber,
  getContainerSlots,
  getProficiencyBadge,
  isContainerItem,
  parseClassAndLevel,
  parseHitDieFromTotal,
  parseProficiencyLevel,
  findSrdCatalogItem,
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

const ABILITY_LIST = [
  ['strength', 'STR'],
  ['dexterity', 'DEX'],
  ['constitution', 'CON'],
  ['intelligence', 'INT'],
  ['wisdom', 'WIS'],
  ['charisma', 'CHA'],
]

const SAVING_THROWS = [
  { key: 'strength', label: 'STR', full: 'Strength', profKey: 'StrProf', valueKey: 'ST Strength' },
  { key: 'dexterity', label: 'DEX', full: 'Dexterity', profKey: 'DexProf', valueKey: 'ST Dexterity' },
  { key: 'constitution', label: 'CON', full: 'Constitution', profKey: 'ConProf', valueKey: 'ST Constitution' },
  { key: 'intelligence', label: 'INT', full: 'Intelligence', profKey: 'IntProf', valueKey: 'ST Intelligence' },
  { key: 'wisdom', label: 'WIS', full: 'Wisdom', profKey: 'WisProf', valueKey: 'ST Wisdom' },
  { key: 'charisma', label: 'CHA', full: 'Charisma', profKey: 'ChaProf', valueKey: 'ST Charisma' },
]

const SKILL_LIST = [
  { key: 'Acrobatics', label: 'Acrobatics', ability: 'DEX', profKeys: ['AcrobaticsProf'] },
  { key: 'Animal', label: 'Animal Handling', ability: 'WIS', profKeys: ['AnimalHandlingProf', 'AnimalProf'] },
  { key: 'Arcana', label: 'Arcana', ability: 'INT', profKeys: ['ArcanaProf'] },
  { key: 'Athletics', label: 'Athletics', ability: 'STR', profKeys: ['AthleticsProf'] },
  { key: 'Deception', label: 'Deception', ability: 'CHA', profKeys: ['DeceptionProf'] },
  { key: 'History', label: 'History', ability: 'INT', profKeys: ['HistoryProf'] },
  { key: 'Insight', label: 'Insight', ability: 'WIS', profKeys: ['InsightProf'] },
  { key: 'Intimidation', label: 'Intimidation', ability: 'CHA', profKeys: ['IntimidationProf'] },
  { key: 'Investigation', label: 'Investigation', ability: 'INT', profKeys: ['InvestigationProf'] },
  { key: 'Medicine', label: 'Medicine', ability: 'WIS', profKeys: ['MedicineProf'] },
  { key: 'Nature', label: 'Nature', ability: 'INT', profKeys: ['NatureProf'] },
  { key: 'Perception', label: 'Perception', ability: 'WIS', profKeys: ['PerceptionProf'] },
  { key: 'Performance', label: 'Performance', ability: 'CHA', profKeys: ['PerformanceProf'] },
  { key: 'Persuasion', label: 'Persuasion', ability: 'CHA', profKeys: ['PersuasionProf'] },
  { key: 'Religion', label: 'Religion', ability: 'INT', profKeys: ['ReligionProf'] },
  { key: 'SleightofHand', label: 'Sleight of Hand', ability: 'DEX', profKeys: ['SleightOfHandProf', 'SleightofHandProf'] },
  { key: 'Stealth', label: 'Stealth', ability: 'DEX', profKeys: ['StealthProf'] },
  { key: 'Survival', label: 'Survival', ability: 'WIS', profKeys: ['SurvivalProf'] },
]

export default function DndCharacterSheet({
  character,
  campaignState,
  onUpdateCampaignState,
  saving = false,
  saveMessage = '',
  readOnly = false,
  isDm = false,
}) {
  const [categoryOrder, setCategoryOrder] = useState(() => loadCategoryOrder())
  const [activeSection, setActiveSection] = useState(() => loadCategoryOrder()[0] || 'abilities')
  const [categoryPopupOpen, setCategoryPopupOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [newItemName, setNewItemName] = useState('')
  const [newItemQty, setNewItemQty] = useState(1)
  const [itemNotice, setItemNotice] = useState('')
  const [selectedDetail, setSelectedDetail] = useState(null)
  const [activeHeaderModal, setActiveHeaderModal] = useState(null)
  const [isHeaderCompact, setIsHeaderCompact] = useState(false)
  const [selectedCondition, setSelectedCondition] = useState('Concentrating')
  const [customCondition, setCustomCondition] = useState('')
  const [restMessage, setRestMessage] = useState('')
  const [showAllSlotLevels, setShowAllSlotLevels] = useState(false)
  const [srdSpellModalOpen, setSrdSpellModalOpen] = useState(false)
  const [hbSpellModalOpen, setHbSpellModalOpen] = useState(false)
  const [hbSpellError, setHbSpellError] = useState("")
  const [hbSpellForm, setHbSpellForm] = useState({
    name: "",
    level: 0,
    school: "Evocation",
    castingTime: "1 Action",
    range: "60 ft.",
    duration: "Instantaneous",
    components: "V, S",
    saveHit: "",
    prepared: true,
    isConcentration: false,
    isRitual: false,
    description: "",
  })
  const [notesDraft, setNotesDraft] = useState(campaignState?.campaignNotes || '')
  const headerRef = useRef(null)
  const touchStartRef = useRef(null)

  useEffect(() => {
    setNotesDraft(campaignState?.campaignNotes || '')
  }, [character?.id, campaignState?.campaignNotes])

  useEffect(() => {
    const el = headerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const scrolledPastTop =
          !entry.isIntersecting && entry.boundingClientRect.bottom < 20
        setIsHeaderCompact(scrolledPastTop)
      },
      { threshold: 0.05 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [character?.id])

  if (!character) return null

  const rawPayload = character.character_data || {}
  const data = rawPayload.characterData || {}
  const formFields = buildNormalizedFields(rawPayload.formFields || {})
  const identity = data.identity || {}
  const combat = data.combat || {}
  const abilityScores = data.abilityScores || {}
  const parsedSkillsByName = Object.fromEntries(
    (Array.isArray(data.skills) ? data.skills : []).map(item => [item.name, item])
  )

  const saveModifiersText = String(formFields.SaveModifiers || '').trim()
  const defensesText = String(formFields.Defenses || '').trim()
  const additionalSensesText = String(formFields.AdditionalSenses || '').trim()
  const proficienciesLangText = String(formFields.ProficienciesLang || '').trim()
  const featuresAllText = [1, 2, 3, 4, 5, 6]
    .map(n => String(formFields[`FeaturesTraits${n}`] || '').trim())
    .filter(Boolean)
    .join('\n')

  const customSkills = [1, 2, 3]
    .map(num => ({
      name: String(formFields[`CustomSkill${num}`] || '').trim(),
      bonus: String(formFields[`Custom Skill Bonus ${num}`] || '').trim(),
      profLevel: parseProficiencyLevel(formFields[`CustomProf${num}`]),
    }))
    .filter(item => item.name)

  const displayName =
    identity.name?.trim() ||
    formFields.CharacterName?.trim() ||
    character.name ||
    'Karakter'

  const rawClassLevel =
    identity.class?.trim() ||
    formFields['CLASS  LEVEL']?.trim() ||
    formFields['CLASS LEVEL']?.trim() ||
    ''

  const { classText, levelText } = parseClassAndLevel(rawClassLevel)
  const species = identity.species?.trim() || formFields.RACE?.trim() || ''
  const background =
    identity.background?.trim() || formFields.BACKGROUND?.trim() || ''

  const subtitleParts = [
    classText !== '-' ? classText : null,
    species || null,
    background || null,
  ].filter(Boolean)

  const baseMaxHp = typeof combat.maxHP === 'number' ? combat.maxHP : null
  const baseCurrentHp =
    typeof combat.currentHP === 'number' ? combat.currentHP : baseMaxHp

  const maxHp =
    typeof campaignState?.maxHp === 'number' ? campaignState.maxHp : baseMaxHp
  const currentHp =
    typeof campaignState?.hp === 'number' ? campaignState.hp : baseCurrentHp
  const tempHp =
    typeof campaignState?.tempHp === 'number' ? campaignState.tempHp : 0

  const speed = combat.speed?.trim() || formFields.Speed?.trim() || '-'

  const isCampaignMode = Boolean(campaignState && onUpdateCampaignState && !readOnly)
  const canManageHomebrew = Boolean(isDm && campaignState && onUpdateCampaignState)
  const initializedCampaignState = campaignState
    ? buildInitialCampaignState({ characters: character, current_state: campaignState })
    : null

  const equipmentItems = initializedCampaignState
    ? initializedCampaignState.inventory
    : autoOrganizeInventory(extractPdfEquipment(formFields, data.equipment), { formFields, baseData: data, abilityScores, combat })

  const acResult = computeArmorClass({
    inventory: initializedCampaignState ? equipmentItems : null,
    abilityScores,
    pdfArmorClass: combat.armorClass,
    featuresText: featuresAllText,
    proficienciesLang: proficienciesLangText,
  })

  const pdfWeapons = extractPdfWeapons(formFields, data.weapons)
  const actionTexts = [1, 2, 3]
    .map(num => String(formFields[`Actions${num}`] || '').trim())
    .filter(Boolean)

  const weapons = initializedCampaignState
    ? buildCampaignActionWeapons(
        equipmentItems,
        pdfWeapons,
        abilityScores,
        combat.proficiencyBonus,
        proficienciesLangText
      )
    : pdfWeapons

  const containerSlots = getContainerSlots(equipmentItems)
  const regularItems = equipmentItems.filter(item => !isContainerItem(item.name))
  const validContainerKeys = new Set()
  containerSlots.forEach(slot => {
    validContainerKeys.add(slot.key)
    if (slot.legacyKey) validContainerKeys.add(slot.legacyKey)
  })

  const looseItems = regularItems.filter(item => {
    const target = String(item.container || '').trim().toLowerCase()
    return !target || !validContainerKeys.has(target)
  })
  const equippedLooseItems = looseItems.filter(item => item.equipped === true)
  const otherLooseItems = looseItems.filter(item => item.equipped !== true)

  const currencies = ['PP', 'GP', 'EP', 'SP', 'CP'].map(code => ({
    code,
    value: String(formFields[code] ?? '').trim(),
  }))
  const hasCurrencies = currencies.some(c => c.value !== '')

  const weightCarried = String(formFields['Weight Carried'] || '').trim()
  const encumberedLimit = String(formFields.Encumbered || '').trim()
  const pushDragLift = String(formFields.PushDragLift || '').trim()

  const itemQuery = newItemName.trim().toLowerCase()
  const matchedSrdItems = itemQuery
    ? SRD_EQUIPMENT.filter(item =>
        item.name.toLowerCase().includes(itemQuery)
      ).slice(0, 8)
    : []

  async function saveInventory(nextInventory) {
    if (!onUpdateCampaignState) return
    await onUpdateCampaignState({ inventory: nextInventory })
  }

  async function addInventoryItem(name, weight = '', catalogItem = null) {
    const clean = (name || '').trim()
    if (!clean) return
    const qty = Math.max(1, Number.parseInt(newItemQty, 10) || 1)
    const cleanWeight = weight && weight !== '—' ? weight : ''
    const isEquipable =
      catalogItem?.category === 'weapon' || catalogItem?.category === 'armor'
    const extraMeta = catalogItem
      ? {
          category: catalogItem.category || '',
          weaponType: catalogItem.weaponType || '',
          damage: catalogItem.damage || '',
          properties: Array.isArray(catalogItem.properties)
            ? catalogItem.properties
            : [],
          mastery: catalogItem.mastery || '',
          armorType: catalogItem.armorType || '',
          armorClass: catalogItem.armorClass || '',
          stealth: catalogItem.stealth || '',
          strength: catalogItem.strength || '',
          equipped: isEquipable,
          fromSrdSearch: true,
        }
      : {}

    const existingIndex = equipmentItems.findIndex(
      item => (item.name || '').trim().toLowerCase() === clean.toLowerCase()
    )

    const nextInventory =
      existingIndex >= 0
        ? equipmentItems.map((item, idx) =>
            idx === existingIndex
              ? {
                  ...item,
                  ...extraMeta,
                  quantity: (item.quantity ?? 0) + qty,
                  weight: item.weight || cleanWeight,
                }
              : item
          )
        : [
            ...equipmentItems,
            { name: clean, quantity: qty, weight: cleanWeight, ...extraMeta },
          ]

    await saveInventory(nextInventory)
    setItemNotice(`✓ ${clean} (×${qty}) ditambahkan ke Inventory.`)
    setNewItemName('')
    setNewItemQty(1)
  }

  function handleAddManualItem(event) {
    event.preventDefault()
    const clean = newItemName.trim()
    if (!clean) return
    const exactMatch = findSrdCatalogItem(clean)
    addInventoryItem(
      exactMatch?.name || clean,
      exactMatch?.weight || '',
      exactMatch || null
    )
  }

  function updateItemQuantity(index, delta) {
    const nextInventory = equipmentItems.map((item, i) =>
      i === index
        ? { ...item, quantity: Math.max(0, (item.quantity ?? 1) + delta) }
        : item
    )
    saveInventory(nextInventory)
  }

  function removeItem(index) {
    const nextInventory = equipmentItems.filter((_, i) => i !== index)
    saveInventory(nextInventory)
  }

  function toggleItemEquipped(index) {
    const target = equipmentItems[index]
    if (!target) return
    const nextEquipped = !target.equipped
    const targetIsBodyArmor =
      target.category === 'armor' &&
      target.armorType &&
      target.armorType !== 'Shield'
    const targetIsShield =
      target.armorType === 'Shield' ||
      String(target.name || '').trim().toLowerCase() === 'shield'

    const nextInventory = equipmentItems.map((item, i) => {
      if (i === index) return { ...item, equipped: nextEquipped }
      if (nextEquipped && targetIsBodyArmor) {
        const isOtherBodyArmor =
          item.category === 'armor' &&
          item.armorType &&
          item.armorType !== 'Shield'
        if (isOtherBodyArmor) return { ...item, equipped: false }
      }
      if (nextEquipped && targetIsShield) {
        const isOtherShield =
          item.armorType === 'Shield' ||
          String(item.name || '').trim().toLowerCase() === 'shield'
        if (isOtherShield) return { ...item, equipped: false }
      }
      return item
    })

    saveInventory(nextInventory)
  }

  function setItemContainer(index, containerKey) {
    const nextInventory = equipmentItems.map((item, i) =>
      i === index ? { ...item, container: containerKey } : item
    )
    saveInventory(nextInventory)
  }

  const rawSpellData = extractPdfSpellData(formFields, rawPayload.extractedText || '', data.spells, data.spellcasting)
  const customSpells = Array.isArray(campaignState?.customSpells) ? campaignState.customSpells : []
  const spellData = { ...rawSpellData, spells: [...rawSpellData.spells, ...customSpells] }
  async function handleAddSrdSpell(sp) {
    if (!onUpdateCampaignState || !sp) return
    if (spellData.spells.some(s => String(s.name || '').trim().toLowerCase() === sp.name.trim().toLowerCase())) return
    const newSpell = { id: `srd-${sp.id || Date.now()}`, name: sp.name, level: Number(sp.level) || 0, prepared: true, isConcentration: Boolean(sp.is_concentration), isRitual: Boolean(sp.is_ritual), castingTime: sp.casting_time || '', range: sp.range || '', duration: sp.duration || '', components: sp.components || '', saveHit: sp.save_hit || '', source: sp.source || 'SRD 5e', notes: [sp.school ? `School: ${sp.school}` : '', sp.description || '', sp.higher_levels ? `Higher Levels: ${sp.higher_levels}` : ''].filter(Boolean).join('\n\n'), isCustomSrd: true }
    await onUpdateCampaignState({ customSpells: [...customSpells, newSpell] })
  }
  async function handleRemoveCustomSpell(spellId) {
    if (!onUpdateCampaignState) return
    await onUpdateCampaignState({ customSpells: customSpells.filter(s => s.id !== spellId) })
  }

  async function handleCreateHomebrewSpell(e) {
    e.preventDefault()
    if (!onUpdateCampaignState) return
    const cleanName = hbSpellForm.name.trim()
    if (!cleanName) {
      setHbSpellError("Nama mantra wajib diisi.")
      return
    }
    if (spellData.spells.some(s => String(s.name || "").trim().toLowerCase() === cleanName.toLowerCase())) {
      setHbSpellError("Mantra dengan nama tersebut sudah ada di daftar.")
      return
    }
    const newSpell = {
      id: `hb-${Date.now()}`,
      name: cleanName,
      level: Number(hbSpellForm.level) || 0,
      prepared: Boolean(hbSpellForm.prepared),
      isConcentration: Boolean(hbSpellForm.isConcentration),
      isRitual: Boolean(hbSpellForm.isRitual),
      castingTime: hbSpellForm.castingTime.trim(),
      range: hbSpellForm.range.trim(),
      duration: hbSpellForm.duration.trim(),
      components: hbSpellForm.components.trim(),
      saveHit: hbSpellForm.saveHit.trim(),
      source: "Homebrew",
      notes: [
        hbSpellForm.school ? `School: ${hbSpellForm.school}` : "",
        hbSpellForm.description.trim(),
      ].filter(Boolean).join("\n\n"),
      isCustomSrd: true,
    }
    await onUpdateCampaignState({ customSpells: [...customSpells, newSpell] })
    setHbSpellForm({
      name: "",
      level: 0,
      school: "Evocation",
      castingTime: "1 Action",
      range: "60 ft.",
      duration: "Instantaneous",
      components: "V, S",
      saveHit: "",
      prepared: true,
      isConcentration: false,
      isRitual: false,
      description: "",
    })
    setHbSpellError("")
    setHbSpellModalOpen(false)
  }

  const spellLevelsPresent = Array.from(
    new Set([
      ...spellData.spells.map(s => s.level),
      ...Object.keys(spellData.slotsByLevel).map(n => Number(n)),
      ...(initializedCampaignState
        ? Object.entries(initializedCampaignState.spellSlots)
            .filter(([, slot]) => (slot?.max || 0) > 0)
            .map(([lvl]) => Number(lvl))
        : []),
    ])
  ).sort((a, b) => {
    if (a === null) return 1
    if (b === null) return -1
    return a - b
  })

  function getSpellLevelTitle(level) {
    if (level === 0) return 'Cantrips (At Will)'
    if (level === null) return 'Spells'
    if (spellData.headerLabelsByLevel[level]) {
      return spellData.headerLabelsByLevel[level]
    }
    return `Level ${level}`
  }

const activeConditions = initializedCampaignState
    ? initializedCampaignState.conditions
    : []
  const heroicInspiration = initializedCampaignState
    ? initializedCampaignState.heroicInspiration
    : false
  const conMod = getAbilityModNumber(abilityScores.constitution)
  const hitDie = parseHitDieFromTotal(formFields.Total)

  function adjustHp(delta) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const maxVal = Math.max(0, initializedCampaignState.maxHp)
    const nextHp = Math.max(
      0,
      Math.min(maxVal || initializedCampaignState.hp + delta, initializedCampaignState.hp + delta)
    )
    onUpdateCampaignState({ hp: nextHp, _activityNote: `Short Rest (+${healAmount} HP)`, _activityTone: 'heal' })
  }

  function setHpDirect(value) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const parsed = Number.parseInt(value, 10)
    onUpdateCampaignState({ hp: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
  }

  function setTempHpDirect(value) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const parsed = Number.parseInt(value, 10)
    onUpdateCampaignState({ tempHp: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
  }

  function toggleInspiration() {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    onUpdateCampaignState({ heroicInspiration: !heroicInspiration })
  }

  function addCondition(label) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const clean = (label || '').trim()
    if (!clean || activeConditions.includes(clean)) return
    onUpdateCampaignState({ conditions: [...activeConditions, clean], _activityNote: `terkena status: ${clean}`, _activityTone: 'dmg' })
  }

  function removeCondition(label) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    onUpdateCampaignState({
      conditions: activeConditions.filter(item => item !== label),
      _activityNote: `melepas status: ${label}`,
      _activityTone: 'heal',
    })
  }

  function handleShortRest() {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const roll = Math.floor(Math.random() * hitDie.sides) + 1
    const healAmount = Math.max(1, roll + conMod)
    const maxVal = Math.max(0, initializedCampaignState.maxHp)
    const nextHp = Math.min(
      maxVal || initializedCampaignState.hp + healAmount,
      initializedCampaignState.hp + healAmount
    )
    const isWarlock = rawClassLevel.toLowerCase().includes('warlock')

    if (isWarlock) {
      const nextSlots = {}
      for (let lvl = 1; lvl <= 9; lvl++) {
        const slot = initializedCampaignState.spellSlots[lvl] || { max: 0, used: 0 }
        nextSlots[lvl] = { max: slot.max, used: 0 }
      }
      onUpdateCampaignState({ hp: nextHp, spellSlots: nextSlots, _activityNote: `Short Rest (+${healAmount} HP & Pact Slots pulih)`, _activityTone: 'heal' })
      setRestMessage(
        `Short Rest: 1${hitDie.label} (${roll}) ${conMod >= 0 ? `+${conMod}` : conMod} = +${healAmount} HP & Pact Slots pulih!`
      )
    } else {
      onUpdateCampaignState({ hp: nextHp })
      setRestMessage(
        `Short Rest: 1${hitDie.label} (${roll}) ${conMod >= 0 ? `+${conMod}` : conMod} = +${healAmount} HP.`
      )
    }
  }

  function handleLongRest() {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const nextSlots = {}
    for (let lvl = 1; lvl <= 9; lvl++) {
      const slot = initializedCampaignState.spellSlots[lvl] || { max: 0, used: 0 }
      nextSlots[lvl] = { max: slot.max, used: 0 }
    }
    onUpdateCampaignState({
      hp: initializedCampaignState.maxHp,
      tempHp: 0,
      spellSlots: nextSlots,
      _activityNote: 'Long Rest selesai (HP penuh & semua Spell Slots pulih)',
      _activityTone: 'heal',
    })
    setRestMessage('Long Rest selesai: HP penuh, Temp HP 0, dan semua Spell Slots pulih!')
  }

  function handleUpdateMaxSlot(level, deltaMax) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const prev = initializedCampaignState.spellSlots[level] || { max: 0, used: 0 }
    const nextMax = Math.max(0, prev.max + deltaMax)
    const nextUsed = Math.min(prev.used, nextMax)
    onUpdateCampaignState({
      spellSlotsCustomized: true,
      spellSlots: {
        ...initializedCampaignState.spellSlots,
        [level]: { max: nextMax, used: nextUsed },
      },
    })
  }

  function handleUseOrRestoreSlot(level, deltaUsed) {
    if (!initializedCampaignState || !onUpdateCampaignState) return
    const prev = initializedCampaignState.spellSlots[level] || { max: 0, used: 0 }
    const nextUsed = Math.max(0, Math.min(prev.max, prev.used + deltaUsed))
    const remaining = Math.max(0, prev.max - nextUsed)
    const note = deltaUsed > 0
      ? `menggunakan Spell Slot Lv.${level} (sisa ${remaining}/${prev.max})`
      : `memulihkan Spell Slot Lv.${level} (sisa ${remaining}/${prev.max})`
    onUpdateCampaignState({
      spellSlots: {
        ...initializedCampaignState.spellSlots,
        [level]: { max: prev.max, used: nextUsed },
      },
      _activityNote: note,
      _activityTone: 'info',
    })
  }

  const profileData = extractPdfFeaturesAndProfile(formFields)
  const totalFeatureItems = profileData.featureSections.reduce(
    (sum, sec) => sum + sec.items.length,
    0
  )

  const speedParts = speed !== '-'
    ? speed.split(',').map(s => s.trim()).filter(Boolean)
    : []

  const categoryCounts = {
    actions: weapons.length,
    inventory: equipmentItems.length,
    spells: spellData.spells.length,
    features: totalFeatureItems,
  }

  function handleReorderCategories(nextOrder) {
    setCategoryOrder(nextOrder)
    saveCategoryOrder(nextOrder)
  }

  function handleResetCategoryOrder() {
    const defaultIds = DEFAULT_CATEGORIES.map(c => c.id)
    setCategoryOrder(defaultIds)
    saveCategoryOrder(defaultIds)
  }

  function handleTouchStart(event) {
    const touch = event.touches?.[0]
    if (!touch) return
    const vw = window.innerWidth || 360
    if (touch.clientX < 12 || touch.clientX > vw - 12) {
      touchStartRef.current = null
      return
    }
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    }
  }

  function handleTouchEnd(event) {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start) return
    const touch = event.changedTouches?.[0]
    if (!touch) return

    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    const dt = Date.now() - start.time

    if (dt > 900) return
    if (Math.abs(dx) < 35) return
    if (Math.abs(dx) < Math.abs(dy) * 1.15) return
    const idx = categoryOrder.indexOf(activeSection)
    if (idx === -1) return

    if (dx < 0 && idx < categoryOrder.length - 1) {
      setActiveSection(categoryOrder[idx + 1])
    } else if (dx > 0 && idx > 0) {
      setActiveSection(categoryOrder[idx - 1])
    }
  }

  const activeIndex = categoryOrder.indexOf(activeSection)
  const prevCatId = activeIndex > 0 ? categoryOrder[activeIndex - 1] : null
  const nextCatId =
    activeIndex >= 0 && activeIndex < categoryOrder.length - 1
      ? categoryOrder[activeIndex + 1]
      : null
  const catLabelMap = Object.fromEntries(
    DEFAULT_CATEGORIES.map(c => [c.id, c.label])
  )

  function openItemDetail(item) {
    const idx = equipmentItems.indexOf(item)
    setSelectedDetail({
      type: 'item',
      index: idx,
      title: item.name,
      subtitle: item.armorType || item.weaponType || item.category || 'Perlengkapan',
      badges: [
        item.equipped ? 'EQUIPPED' : null,
        item.mastery ? `Mastery: ${item.mastery}` : null,
      ].filter(Boolean),
      fields: [
        { label: 'Jumlah', value: `×${item.quantity ?? 1}` },
        { label: 'Berat', value: item.weight && item.weight !== '--' ? item.weight : '-' },
        ...(item.damage ? [{ label: 'Damage', value: item.damage }] : []),
        ...(item.armorClass ? [{ label: 'Armor Class', value: item.armorClass }] : []),
      ],
      description: [
        Array.isArray(item.properties) && item.properties.length > 0
          ? `Properti: ${item.properties.join(', ')}`
          : '',
        item.stealth ? `Stealth: ${item.stealth}` : '',
        item.strength ? `Syarat: ${item.strength}` : '',
      ]
        .filter(Boolean)
        .join('\n') || 'Klik tutup atau kelola item langsung dari sini.',
    })
  }

  const liveDetailItem =
    selectedDetail?.type === 'item' && selectedDetail.index >= 0
      ? equipmentItems[selectedDetail.index] || null
      : null

  const showAbilities = activeSection === 'abilities'
  const showSkills = activeSection === 'skills'
  const showActions = activeSection === 'actions'
  const showInventory = activeSection === 'inventory'
  const showSpells = activeSection === 'spells'
  const showDefenses = activeSection === 'defenses'
  const showFeatures = activeSection === 'features'
  const showProficiencies = activeSection === 'proficiencies'
  const showBackground = activeSection === 'background'
  const showNotes = activeSection === 'notes'
  const showExtras = activeSection === 'extras'
  return (
    <section className="ddb-sheet">
      {isHeaderCompact && (
        <div className="ddb-sticky-bar">
          <span className="ddb-sticky-name">{displayName}</span>
          <div className="ddb-sticky-metrics">
            {isCampaignMode ? (
              <button
                type="button"
                className="ddb-sticky-pill"
                onClick={() => setActiveHeaderModal('hp')}
              >
                HP {currentHp ?? '-'}/{maxHp ?? '-'}
                {tempHp > 0 ? `+${tempHp}` : ''}
              </button>
            ) : (
              <span className="ddb-sticky-pill">
                HP {currentHp ?? '-'}/{maxHp ?? '-'}
              </span>
            )}
            <span className="ddb-sticky-pill">AC {acResult.ac ?? '-'}</span>
            <span className="ddb-sticky-pill">
              Init {formatSigned(combat.initiative)}
            </span>
            <button
              type="button"
              className="ddb-sticky-pill"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              title="Kembali ke atas"
            >
              ↑
            </button>
          </div>
        </div>
      )}

      <div ref={headerRef}>
        <header className="ddb-header-banner">
          <div>
            <span className="ddb-eyebrow">CHARACTER SHEET</span>
            <h2 className="ddb-char-name">{displayName}</h2>
            <p className="ddb-char-subtitle">
              {subtitleParts.length > 0
                ? subtitleParts.join(' · ')
                : 'Belum ada detail kelas / ras'}
            </p>
          </div>

          <div className="ddb-level-badge">
            <span>LVL</span>
            <strong>{levelText}</strong>
          </div>
        </header>

        {(isCampaignMode || heroicInspiration || activeConditions.length > 0) && (
          <div className="ddb-header-actions">
            {isCampaignMode ? (
              <button
                type="button"
                className={`ddb-insp-btn ${heroicInspiration ? 'active' : ''}`}
                onClick={toggleInspiration}
              >
                {heroicInspiration ? '★ Inspiration: ON' : '☆ Inspiration: OFF'}
              </button>
            ) : (
              heroicInspiration && (
                <span className="ddb-insp-btn active">★ Inspiration</span>
              )
            )}

            {isCampaignMode && (
              
              <button
                type="button"
                className="ddb-rest-btn"
                onClick={() => {
                  setRestMessage('')
                  setActiveHeaderModal('rest')
                }}
              >
                Rest
              </button>
            )}

            {activeConditions.map(cond =>
              isCampaignMode ? (
                <button
                  key={cond}
                  type="button"
                  className="ddb-cond-chip"
                  onClick={() => removeCondition(cond)}
                >
                  {cond} ×
                </button>
              ) : (
                <span key={cond} className="ddb-cond-chip">
                  {cond}
                </span>
              )
            )}

            {isCampaignMode && (
              <button
                type="button"
                className="ddb-insp-btn"
                onClick={() => setActiveHeaderModal('conditions')}
              >
                + Kondisi
              </button>
            )}
          </div>
        )}

        <div className="ddb-vitals-grid">
          {isCampaignMode ? (
            <button
              type="button"
              className="ddb-vital-card ddb-vital-hp ddb-vital-btn"
              onClick={() => setActiveHeaderModal('hp')}
            >
              <span className="ddb-vital-label">Hit Points (Tap)</span>
              <strong className="ddb-vital-value">
                {currentHp ?? '-'} / {maxHp ?? '-'}
              </strong>
              {tempHp > 0 && (
                <span className="ddb-vital-sub">+{tempHp} Temp HP</span>
              )}
            </button>
          ) : (
            <div className="ddb-vital-card ddb-vital-hp">
              <span className="ddb-vital-label">Hit Points</span>
              <strong className="ddb-vital-value">
                {currentHp ?? '-'} / {maxHp ?? '-'}
              </strong>
              {tempHp > 0 && (
                <span className="ddb-vital-sub">+{tempHp} Temp HP</span>
              )}
            </div>
          )}

        <div className="ddb-vital-card">
          <span className="ddb-vital-label">Armor Class</span>
          <strong className="ddb-vital-value">{acResult.ac ?? '-'}</strong>
          <span className="ddb-vital-sub">{acResult.note}</span>
          {acResult.warnings.length > 0 && (
            <span className="ddb-ac-warning">
              {acResult.warnings.join(' · ')}
            </span>
          )}
        </div>

        <div className="ddb-vital-card">
          <span className="ddb-vital-label">Speed</span>
          <strong className="ddb-vital-value">{speed}</strong>
          <span className="ddb-vital-sub">Movement</span>
        </div>

        <div className="ddb-vital-card">
          <span className="ddb-vital-label">Initiative</span>
          <strong className="ddb-vital-value">
            {formatSigned(combat.initiative)}
          </strong>
          <span className="ddb-vital-sub">Bonus</span>
        </div>

        <div className="ddb-vital-card">
          <span className="ddb-vital-label">Proficiency</span>
          <strong className="ddb-vital-value">
            {formatSigned(combat.proficiencyBonus)}
          </strong>
          <span className="ddb-vital-sub">Bonus</span>
        </div>
      </div>

    </div>

      {isCampaignMode && (saving || saveMessage) && (
        <div className="ddb-save-status">
          {saving ? 'Menyimpan...' : saveMessage}
        </div>
      )}

      <SheetCategoryNav
        categoryOrder={categoryOrder}
        activeCategory={activeSection}
        onSelectCategory={setActiveSection}
        onReorderCategories={handleReorderCategories}
        onResetOrder={handleResetCategoryOrder}
        counts={categoryCounts}
        popupOpen={categoryPopupOpen}
        onOpenPopup={() => setCategoryPopupOpen(true)}
        onClosePopup={() => setCategoryPopupOpen(false)}
      />

      <div className="ddb-desktop-grid">
      <div
        className="ddb-swipe-body"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
      {showAbilities && (
        <>
          <div className="ddb-abilities-section">
            <h3 className="ddb-section-title">Ability Scores</h3>

            <div className="ddb-abilities-grid">
              {ABILITY_LIST.map(([key, label]) => {
                const score = abilityScores[key]
                return (
                  <div key={key} className="ddb-ability-card">
                    <span className="ddb-ability-label">{label}</span>
                    <strong className="ddb-ability-mod">
                      {formatModifier(score)}
                    </strong>
                    <span className="ddb-ability-score">
                      {typeof score === 'number' ? score : '-'}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="ddb-section">
            <h3 className="ddb-section-title">Saving Throws</h3>

            <div className="ddb-saves-grid">
              {SAVING_THROWS.map(save => {
                const profLevel = parseProficiencyLevel(formFields[save.profKey])
                const profInfo = getProficiencyBadge(profLevel)
                const hasDirectAdv =
                  saveModifiersText.toLowerCase().includes(save.full.toLowerCase()) &&
                  saveModifiersText.toLowerCase().includes('advantage')
                const bonusText = formatBonusValue(
                  formFields[save.valueKey],
                  typeof abilityScores[save.key] === 'number'
                    ? Math.floor((abilityScores[save.key] - 10) / 2)
                    : null
                )

                return (
                  <div
                    key={save.key}
                    className={`ddb-save-card ${profLevel !== 'none' ? 'is-proficient' : ''}`}
                  >
                    <div className="ddb-save-left">
                      <span className={`ddb-prof-dot ${profLevel}`}>
                        {profInfo.symbol}
                      </span>
                      <span className="ddb-save-label">{save.label}</span>
                      {hasDirectAdv && (
                        <span className="ddb-badge ddb-badge-adv">ADV</span>
                      )}
                    </div>
                    <strong className="ddb-save-bonus">{bonusText}</strong>
                  </div>
                )
              })}
            </div>

            {(saveModifiersText || defensesText) && (
              <div className="ddb-notes-stack">
                {saveModifiersText && (
                  <div className="ddb-note-box">
                    {saveModifiersText.toLowerCase().includes('advantage') && (
                      <span className="ddb-badge ddb-badge-adv">ADV</span>
                    )}
                    <span>{saveModifiersText}</span>
                  </div>
                )}
                {defensesText && (
                  <div className="ddb-note-box">
                    <span className="ddb-badge ddb-badge-prof">DEF</span>
                    <span>{defensesText}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="ddb-section">
            <h3 className="ddb-section-title">Senses</h3>

            {(formFields.Passive1 || formFields.Passive2 || formFields.Passive3) && (
              <div className="ddb-senses-grid">
                <div className="ddb-sense-card">
                  <span>Passive Perception</span>
                  <strong>{formFields.Passive1 || '-'}</strong>
                </div>
                <div className="ddb-sense-card">
                  <span>Passive Insight</span>
                  <strong>{formFields.Passive2 || '-'}</strong>
                </div>
                <div className="ddb-sense-card">
                  <span>Passive Investigation</span>
                  <strong>{formFields.Passive3 || '-'}</strong>
                </div>
              </div>
            )}

            {additionalSensesText && (
              <div className="ddb-notes-stack">
                <div className="ddb-note-box">
                  <span className="ddb-badge ddb-badge-prof">SENSE</span>
                  <span>{additionalSensesText}</span>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {showSkills && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Skills</h3>
          <div className="ddb-skills-list">
              {SKILL_LIST.map(skill => {
                const rawProf = skill.profKeys
                  .map(k => formFields[k])
                  .find(v => String(v ?? '').trim() !== '')
                const fallbackSkill = parsedSkillsByName[skill.key]
                const profLevel =
                  parseProficiencyLevel(rawProf) !== 'none'
                    ? parseProficiencyLevel(rawProf)
                    : fallbackSkill?.proficient
                      ? 'proficient'
                      : 'none'
                const profInfo = getProficiencyBadge(profLevel)
                const advKey = String(
                  formFields[`${skill.key}Adv`] ||
                    formFields[`${skill.key}Advantage`] ||
                    ''
                ).trim()
                const hasAdv =
                  advKey !== '' &&
                  advKey.toUpperCase() !== 'OFF' &&
                  advKey.toUpperCase() !== 'NO'
                const abilityLabel =
                  String(formFields[`${skill.key}Mod`] || '').trim() ||
                  skill.ability
                const bonusText = formatBonusValue(
                  formFields[skill.key],
                  fallbackSkill?.bonus
                )

                return (
                  <div
                    key={skill.key}
                    className={`ddb-skill-row ${profLevel !== 'none' ? 'is-highlighted' : ''}`}
                  >
                    <div className="ddb-skill-left">
                      <span className={`ddb-prof-dot ${profLevel}`}>
                        {profInfo.symbol}
                      </span>
                      <span className="ddb-skill-name">{skill.label}</span>
                      <span className="ddb-skill-ability">{abilityLabel}</span>
                    </div>

                    <div className="ddb-skill-right">
                      {profInfo.badgeText && (
                        <span className={`ddb-badge ${profInfo.badgeClass}`}>
                          {profInfo.badgeText}
                        </span>
                      )}
                      {hasAdv && (
                        <span className="ddb-badge ddb-badge-adv">ADV</span>
                      )}
                      <strong className="ddb-skill-bonus">{bonusText}</strong>
                    </div>
                  </div>
                )
              })}

              {customSkills.map((skill, idx) => {
                const profInfo = getProficiencyBadge(skill.profLevel)
                return (
                  <div
                    key={`custom-${idx}`}
                    className={`ddb-skill-row ${skill.profLevel !== 'none' ? 'is-highlighted' : ''}`}
                  >
                    <div className="ddb-skill-left">
                      <span className={`ddb-prof-dot ${skill.profLevel}`}>
                        {profInfo.symbol}
                      </span>
                      <span className="ddb-skill-name">{skill.name}</span>
                      <span className="ddb-skill-ability">CUSTOM</span>
                    </div>

                    <div className="ddb-skill-right">
                      {profInfo.badgeText && (
                        <span className={`ddb-badge ${profInfo.badgeClass}`}>
                          {profInfo.badgeText}
                        </span>
                      )}
                      <strong className="ddb-skill-bonus">
                    {skill.bonus || '-'}
                  </strong>
                </div>
              </div>
            )
          })}
          </div>
        </div>
      )}
      {showActions && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Actions &amp; Attacks</h3>

          {weapons.length === 0 ? (
            <p className="ddb-empty-note">
              {isCampaignMode
                ? 'Belum ada senjata yang dipakai. Buka Equipment → Manage Inventory lalu klik "Pakai" pada senjata.'
                : 'Tidak ada daftar senjata pada PDF ini.'}
            </p>
          ) : (
            <div className="ddb-weapons-list">
              {weapons.map((weapon, idx) => (
                <div
                  key={`${weapon.name}-${idx}`}
                  className="ddb-weapon-card ddb-clickable-card"
                  onClick={() =>
                    setSelectedDetail({
                      type: 'weapon',
                      title: weapon.name,
                      subtitle: weapon.fromInventory ? 'Senjata dari Inventory' : 'Senjata Karakter',
                      badges: weapon.fromInventory ? ['INV'] : [],
                      fields: [
                        { label: 'Attack / Hit', value: weapon.atk || '-' },
                        { label: 'Damage', value: weapon.dmg || '-' },
                      ],
                      description: weapon.notes || 'Tidak ada catatan tambahan.',
                    })
                  }
                >
                  <div className="ddb-weapon-top">
                    <h4 className="ddb-weapon-name">
                      {weapon.name}{' '}
                      {weapon.fromInventory && (
                        <span className="ddb-badge ddb-badge-inv">INV</span>
                      )}
                    </h4>
                    <div className="ddb-weapon-stats">
                      {weapon.atk && (
                        <span className="ddb-atk-pill">Hit {weapon.atk}</span>
                      )}
                    </div>
                  </div>
                  {weapon.dmg && (
                    <p className="ddb-dmg-line">Damage: {weapon.dmg}</p>
                  )}
                  {weapon.notes && (
                    <p className="ddb-weapon-notes">{weapon.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {actionTexts.map((text, idx) => (
            <div key={idx} className="ddb-action-text-card">
              {text}
            </div>
          ))}
        </div>
      )}
      {showInventory && (
        <div className="ddb-section">
          <div className="ddb-section-header-row">
            <h3 className="ddb-section-title">
              Equipment &amp; Inventory ({equipmentItems.length})
            </h3>
            {isCampaignMode && (
              <button
                type="button"
                className={`ddb-manage-btn ${manageOpen ? 'active' : ''}`}
                onClick={() => setManageOpen(prev => !prev)}
              >
                {manageOpen ? 'Tutup Manage' : 'Manage Inventory'}
              </button>
            )}
          </div>

          {isCampaignMode && manageOpen && (
            <div className="ddb-manage-panel">
              <form className="ddb-manage-form" onSubmit={handleAddManualItem}>
                <input
                  type="text"
                  className="ddb-manage-input"
                  value={newItemName}
                  onChange={event => {
                    setNewItemName(event.target.value)
                    setItemNotice('')
                  }}
                  placeholder="Cari item SRD (Dagger, Shield, Plate)..."
                />
                <input
                  type="number"
                  min="1"
                  className="ddb-manage-qty"
                  value={newItemQty}
                  onChange={event => setNewItemQty(event.target.value)}
                />
                <button type="submit" className="ddb-manage-submit">
                  Tambah Manual
                </button>
              </form>

              {itemNotice && <p className="ddb-notice-text">{itemNotice}</p>}

              {matchedSrdItems.length > 0 && (
                <div className="ddb-srd-results">
                  <small>Klik item SRD untuk langsung ditambahkan:</small>
                  {matchedSrdItems.map(item => (
                    <div key={item.id || item.name} className="ddb-srd-item">
                      <div>
                        <strong>{item.name}</strong>
                        <div>
                          {[
                            item.armorType || item.weaponType || item.category,
                            item.damage || (item.armorClass ? `AC ${item.armorClass}` : ''),
                            item.weight,
                            item.cost,
                          ]
                            .filter(val => val && val !== '—')
                            .join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ddb-srd-add-btn"
                        onClick={() =>
                          addInventoryItem(item.name, item.weight || '', item)
                        }
                      >
                        + Tambah
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {equipmentItems.length > 0 && (
                <div className="ddb-manage-list">
                  <small>Kelola Item Dimiliki ({equipmentItems.length}):</small>
                  {equipmentItems.map((item, index) => (
                    <div
                      key={`${item.name}-${index}`}
                      className="ddb-manage-item-row"
                    >
                      <span className="ddb-equipment-name">
                        {item.name} ×{item.quantity ?? 1}
                      </span>
                      <div className="ddb-manage-controls">
                        <button
                          type="button"
                          className="ddb-mini-btn"
                          onClick={() => updateItemQuantity(index, -1)}
                        >
                          -
                        </button>
                        <button
                          type="button"
                          className="ddb-mini-btn"
                          onClick={() => updateItemQuantity(index, 1)}
                        >
                          +
                        </button>
                        {!isContainerItem(item.name) && (
                          <button
                            type="button"
                            className={`ddb-mini-btn ${item.equipped ? 'equipped' : ''}`}
                            onClick={() => toggleItemEquipped(index)}
                          >
                            {item.equipped ? 'Dipakai ✓' : 'Pakai'}
                          </button>
                        )}
                        {!isContainerItem(item.name) && containerSlots.length > 0 && (
                          <select
                            className="ddb-mini-select"
                            value={
                              containerSlots.some(c => c.key === item.container)
                                ? item.container
                                : containerSlots.find(
                                    c =>
                                      item.container &&
                                      c.legacyKey ===
                                        String(item.container).trim().toLowerCase()
                                  )?.key || ''
                            }
                            onChange={event =>
                              setItemContainer(index, event.target.value)
                            }
                          >
                            <option value="">Di luar tas</option>
                            {containerSlots.map(slot => (
                              <option key={slot.key} value={slot.key}>
                                {slot.label}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          className="ddb-mini-btn danger"
                          onClick={() => removeItem(index)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasCurrencies && (
            <div className="ddb-currency-grid">
              {currencies.map(coin => (
                <div key={coin.code} className="ddb-currency-card">
                  <span>{coin.code}</span>
                  <strong>{coin.value || '0'}</strong>
                </div>
              ))}
            </div>
          )}

          {(weightCarried || encumberedLimit || pushDragLift) && (
            <div className="ddb-encumbrance-row">
              {weightCarried && (
                <span>
                  Berat: <strong>{weightCarried}</strong>
                </span>
              )}
              {encumberedLimit && (
                <span>
                  Encumbered: <strong>{encumberedLimit}</strong>
                </span>
              )}
              {pushDragLift && (
                <span>
                  Push/Drag/Lift: <strong>{pushDragLift}</strong>
                </span>
              )}
            </div>
          )}

          {equipmentItems.length === 0 ? (
            <p className="ddb-empty-note">Belum ada equipment tersimpan.</p>
          ) : (
            <>
              {equippedLooseItems.length > 0 && (
                <div>
                  <p className="ddb-sub-heading">Sedang Dipakai (Equipped)</p>
                  <div className="ddb-equipment-list" style={{ marginBottom: 12 }}>
                    {equippedLooseItems.map((item, idx) => (
                      <div
                        key={`eq-${item.name}-${idx}`}
                        className="ddb-equipment-row ddb-clickable-card"
                        onClick={() => openItemDetail(item)}
                      >
                        <span className="ddb-equipment-name">
                          {item.name}{' '}
                          <span className="ddb-badge ddb-badge-equipped">EQUIPPED</span>
                        </span>
                        <div className="ddb-equipment-meta">
                          {item.weight && item.weight !== '--' && (
                            <span>{item.weight}</span>
                          )}
                          <span className="ddb-qty-pill">
                            ×{item.quantity ?? 1}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {containerSlots.length > 0 && (
                <div>
                  <p className="ddb-sub-heading">Penyimpanan (Containers)</p>
                  <div className="ddb-containers-list">
                    {containerSlots.map(slot => {
                      const nestedItems = regularItems.filter(item => {
                        const target = String(item.container || '').trim().toLowerCase()
                        return (
                          target === slot.key ||
                          (slot.legacyKey && target === slot.legacyKey)
                        )
                      })

                      return (
                        <div key={slot.key} className="ddb-container-box">
                          <div className="ddb-container-header">
                            <h4 className="ddb-container-title">
                              📦 {slot.label}
                            </h4>
                            <div className="ddb-equipment-meta">
                              {slot.item.weight && slot.item.weight !== '--' && (
                                <span>{slot.item.weight}</span>
                              )}
                              <span className="ddb-qty-pill">
                                ×{slot.item.quantity ?? 1}
                              </span>
                            </div>
                          </div>

                          {nestedItems.length === 0 ? (
                            <p className="ddb-container-empty">
                              Belum ada item ditaruh di dalam {slot.label}.
                            </p>
                          ) : (
                            <div className="ddb-container-items">
                              {nestedItems.map((item, idx) => (
                                <div
                                  key={`${item.name}-${idx}`}
                                  className="ddb-equipment-row ddb-clickable-card"
                                  onClick={() => openItemDetail(item)}
                                >
                                  <span className="ddb-equipment-name">
                                    {item.name}{' '}
                                    {item.equipped && (
                                      <span className="ddb-badge ddb-badge-equipped">
                                        EQUIPPED
                                      </span>
                                    )}
                                  </span>
                                  <div className="ddb-equipment-meta">
                                    {item.weight && item.weight !== '--' && (
                                      <span>{item.weight}</span>
                                    )}
                                    <span className="ddb-qty-pill">
                                      ×{item.quantity ?? 1}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {otherLooseItems.length > 0 && (
                <div>
                  <p className="ddb-sub-heading">Perlengkapan Lainnya</p>
                  <div className="ddb-equipment-list">
                    {otherLooseItems.map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="ddb-equipment-row ddb-clickable-card"
                        onClick={() => openItemDetail(item)}
                      >
                        <span className="ddb-equipment-name">{item.name}</span>
                        <div className="ddb-equipment-meta">
                          {item.weight && item.weight !== '--' && (
                            <span>{item.weight}</span>
                          )}
                          <span className="ddb-qty-pill">
                            ×{item.quantity ?? 1}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {showSpells && (
        <div className="ddb-section">
          <div className="ddb-section-header-row">
            <h3 className="ddb-section-title">
              Spells &amp; Spellcasting ({spellData.spells.length})
            </h3>
            {(isCampaignMode || canManageHomebrew) && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {isCampaignMode && (
                <>
                  <button
                    type="button"
                    className={`ddb-manage-btn ${showAllSlotLevels ? 'active' : ''}`}
                    onClick={() => setShowAllSlotLevels(prev => !prev)}
                  >
                    {showAllSlotLevels ? 'Tutup Max Slot' : 'Atur Max Slot'}
                  </button>
                  <button type="button" className="ddb-manage-btn" onClick={() => setSrdSpellModalOpen(true)}>+ Tambah Spell SRD</button>
                </>
              )}
              {canManageHomebrew && (
                <button type="button" className="ddb-manage-btn" onClick={() => { setHbSpellError(""); setHbSpellModalOpen(true) }}>+ Homebrew</button>
              )}
              </div>
            )}
          </div>

          {isCampaignMode && showAllSlotLevels && initializedCampaignState && (
            <div className="ddb-slot-editor-box">
              <small>Atur jumlah slot maksimal per level (Lv 1–9):</small>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(lvl => {
                const s = initializedCampaignState.spellSlots[lvl] || { max: 0, used: 0 }
                return (
                  <div key={lvl} className="ddb-slot-editor-row">
                    <span>Level {lvl}: <strong>{s.max}</strong> slot</span>
                    <div className="ddb-manage-controls">
                      <button
                        type="button"
                        className="ddb-mini-btn"
                        onClick={() => handleUpdateMaxSlot(lvl, -1)}
                      >
                        -
                      </button>
                      <button
                        type="button"
                        className="ddb-mini-btn"
                        onClick={() => handleUpdateMaxSlot(lvl, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {spellData.spellcastingClasses.map((sc, idx) => (
            <div key={idx} className="ddb-spellcast-grid">
              <div className="ddb-spellcast-card">
                <span>Ability {sc.className ? `(${sc.className})` : ''}</span>
                <strong>{sc.ability || '-'}</strong>
              </div>
              <div className="ddb-spellcast-card">
                <span>Spell Save DC</span>
                <strong>{sc.saveDC || '-'}</strong>
              </div>
              <div className="ddb-spellcast-card">
                <span>Spell Attack</span>
                <strong>{sc.atkBonus || '-'}</strong>
              </div>
            </div>
          ))}

          {spellData.spells.length === 0 ? (
            <p className="ddb-empty-note">Tidak ada spell pada PDF ini.</p>
          ) : (
            spellLevelsPresent.map(level => {
              const levelSpells = spellData.spells.filter(s => s.level === level)
              const campaignSlot =
                level >= 1 && level <= 9 && initializedCampaignState
                  ? initializedCampaignState.spellSlots[level]
                  : null
              const maxSlots =
                campaignSlot?.max ?? spellData.slotsByLevel[level] ?? 0
              const usedSlots = campaignSlot?.used ?? 0
              const remainingSlots = Math.max(0, maxSlots - usedSlots)

              if (levelSpells.length === 0 && maxSlots === 0) return null

              return (
                <div key={`spell-lvl-${String(level)}`} className="ddb-spell-group">
                  <div className="ddb-spell-group-header">
                    <h4 className="ddb-spell-group-title">
                      {getSpellLevelTitle(level)}
                    </h4>

                    {level >= 1 && maxSlots > 0 && (
                      <div className="ddb-slot-controls">
                        <div className="ddb-slot-pips">
                          {Array.from({ length: maxSlots }).map((_, pipIdx) => (
                            <span
                              key={pipIdx}
                              className={`ddb-slot-pip ${pipIdx >= remainingSlots ? 'used' : ''}`}
                            />
                          ))}
                        </div>
                        <small>
                          {remainingSlots}/{maxSlots}
                        </small>
                        {isCampaignMode && (
                          <>
                            <button
                              type="button"
                              className="ddb-mini-btn"
                              disabled={remainingSlots === 0}
                              onClick={() => handleUseOrRestoreSlot(level, 1)}
                            >
                              Pakai
                            </button>
                            <button
                              type="button"
                              className="ddb-mini-btn"
                              disabled={usedSlots === 0}
                              onClick={() => handleUseOrRestoreSlot(level, -1)}
                            >
                              +1
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="ddb-spell-list">
                    {levelSpells.map(spell => (
                      <div
                        key={spell.id}
                        className="ddb-spell-card ddb-clickable-card"
                      >
                        <button
                          type="button"
                          className="ddb-spell-top"
                          onClick={() =>
                            setSelectedDetail({
                              type: 'spell',
                              title: spell.name,
                              subtitle: getSpellLevelTitle(spell.level),
                              badges: [
                                spell.prepared ? 'PREP' : null,
                                spell.isConcentration ? 'CONC' : null,
                                spell.isRitual ? 'RITUAL' : null,
                              ].filter(Boolean),
                              fields: [
                                { label: 'Casting Time', value: spell.castingTime || '-' },
                                { label: 'Range', value: spell.range || '-' },
                                { label: 'Duration', value: spell.duration || '-' },
                                { label: 'Components', value: spell.components || '-' },
                                ...(spell.saveHit
                                  ? [{ label: 'Save / Hit', value: spell.saveHit }]
                                  : []),
                                ...(spell.source
                                  ? [{ label: 'Sumber', value: spell.source }]
                                  : []),
                              ],
                              description: [spell.notes, spell.page ? `Ref: ${spell.page}` : '']
                                .filter(Boolean)
                                .join('\n') || 'Tap untuk menutup detail mantra.',
                            })
                          }
                        >
                          <div className="ddb-spell-name-wrap">
                            <span className="ddb-spell-name">{spell.name}</span>
                            {spell.prepared && (
                              <span className="ddb-badge ddb-badge-prof">PREP</span>
                            )}
                            {spell.isConcentration && (
                              <span className="ddb-badge ddb-badge-conc">CONC</span>
                            )}
                            {spell.isRitual && (
                              <span className="ddb-badge ddb-badge-ritual">RITUAL</span>
                            )}
                          </div>

                          <div className="ddb-spell-meta-right">
                            {spell.castingTime && <span>{spell.castingTime}</span>}
                            {spell.saveHit && (
                              <span className="ddb-atk-pill">{spell.saveHit}</span>
                            )}
                            <span>›</span>
                          </div>
                        </button>
                        {isCampaignMode && ((level >= 1 && maxSlots > 0) || spell.isCustomSrd) && (
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "6px", padding: "0 10px 8px" }}>
                            {level >= 1 && maxSlots > 0 && (
                              <button type="button" className="ddb-mini-btn" disabled={remainingSlots === 0} onClick={() => handleUseOrRestoreSlot(level, 1)}>
                                {remainingSlots === 0 ? "Slot Habis" : `Cast (Lv ${level})`}
                              </button>
                            )}
                            {spell.isCustomSrd && (
                              <button type="button" className="ddb-mini-btn" style={{ color: "#f87171", borderColor: "#7f1d1d" }} onClick={() => handleRemoveCustomSpell(spell.id)}>
                                Hapus
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {showFeatures && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Features &amp; Traits</h3>

          {profileData.featureSections.length === 0 ? (
            <p className="ddb-empty-note">Tidak ada fitur tersimpan pada PDF ini.</p>
          ) : (
            profileData.featureSections.map((section, sIdx) => (
              <div key={`${section.title}-${sIdx}`} className="ddb-feature-group">
                <div className="ddb-spell-group-header">
                  <h4 className="ddb-spell-group-title">{section.title}</h4>
                </div>
                <div className="ddb-feature-list">
                  {section.items.map((item, iIdx) => (
                    <div
                      key={iIdx}
                      className="ddb-feature-card ddb-clickable-card"
                      onClick={() =>
                        setSelectedDetail({
                          type: 'feature',
                          title: item.title || section.title,
                          subtitle: section.title,
                          badges: item.source ? [item.source] : [],
                          fields: [],
                          description: item.description || item.title || '-',
                        })
                      }
                    >
                      {(item.title || item.source) && (
                        <div className="ddb-weapon-top">
                          <span className="ddb-feature-title">
                            {item.title || 'Feature'}
                          </span>
                          {item.source && (
                            <span className="ddb-feature-source">
                              {item.source}
                            </span>
                          )}
                        </div>
                      )}
                      {item.description && (
                        <p className="ddb-feature-desc">{item.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          </div>
      )}

      {showDefenses && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Speed &amp; Defenses</h3>

          <p className="ddb-sub-heading">Movement Speed</p>
          {speedParts.length === 0 ? (
            <p className="ddb-empty-note">-</p>
          ) : (
            <div className="ddb-prof-grid">
              {speedParts.map((part, idx) => (
                <div key={idx} className="ddb-prof-box">
                  <strong>Speed {speedParts.length > 1 ? idx + 1 : ''}</strong>
                  <p>{part}</p>
                </div>
              ))}
            </div>
          )}

          <p className="ddb-sub-heading" style={{ marginTop: 12 }}>
            Armor Class &amp; Defenses
          </p>
          <div className="ddb-feature-list">
            <div className="ddb-feature-card">
              <span className="ddb-feature-title">
                Armor Class: {acResult.ac ?? '-'} ({acResult.note})
              </span>
              {acResult.warnings.length > 0 && (
                <p className="ddb-feature-desc">
                  Peringatan: {acResult.warnings.join(' · ')}
                </p>
              )}
            </div>

            <div className="ddb-feature-card">
              <span className="ddb-feature-title">Defenses / Resistances / Immunities</span>
              <p className="ddb-feature-desc">
                {defensesText || 'Tidak ada catatan resistance/immunity khusus pada PDF.'}
              </p>
            </div>

            {saveModifiersText && (
              <div className="ddb-feature-card">
                <span className="ddb-feature-title">Saving Throw Modifiers</span>
                <p className="ddb-feature-desc">{saveModifiersText}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {showProficiencies && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Proficiencies &amp; Training</h3>
          {profileData.proficiencySections.length === 0 ? (
            <p className="ddb-empty-note">Tidak ada daftar proficiency pada PDF ini.</p>
          ) : (
            <div className="ddb-prof-grid">
              {profileData.proficiencySections.map((sec, idx) => (
                <div key={`${sec.title}-${idx}`} className="ddb-prof-box">
                  <strong>{sec.title}</strong>
                  <p>{sec.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showBackground && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Background &amp; Character Info</h3>
          <div className="ddb-feature-list">
            <div className="ddb-feature-card">
              <span className="ddb-feature-title">Species &amp; Background</span>
              <p className="ddb-feature-desc">
                {[species || '-', background || '-'].join(' · ')}
              </p>
            </div>
            {profileData.profileFields.length === 0 ? (
              <p className="ddb-empty-note">
                Tidak ada detail personality/backstory tambahan pada PDF.
              </p>
            ) : (
              profileData.profileFields.map((field, idx) => (
                <div key={idx} className="ddb-feature-card">
                  <span className="ddb-feature-title">{field.label}</span>
                  <p className="ddb-feature-desc">{field.value}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {showNotes && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Notes</h3>

          {profileData.notes.length > 0 && (
            <div className="ddb-feature-list" style={{ marginBottom: 12 }}>
              {profileData.notes.map((note, idx) => (
                <div key={`note-${idx}`} className="ddb-feature-card">
                  <span className="ddb-feature-title">
                    Catatan PDF {profileData.notes.length > 1 ? idx + 1 : ''}
                  </span>
                  <p className="ddb-feature-desc">{note}</p>
                </div>
              ))}
            </div>
          )}

          {isCampaignMode ? (
            <div>
              <p className="ddb-sub-heading">Catatan Campaign Pribadi</p>
              <textarea
                rows={5}
                className="ddb-notes-textarea"
                value={notesDraft}
                onChange={event => setNotesDraft(event.target.value)}
                placeholder="Tulis catatan sesi, petunjuk quest, atau pengingat karakter..."
              />
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="ddb-srd-add-btn"
                  onClick={() =>
                    onUpdateCampaignState?.({ campaignNotes: notesDraft })
                  }
                >
                  Simpan Catatan
                </button>
              </div>
            </div>
          ) : (
            profileData.notes.length === 0 && (
              <p className="ddb-empty-note">Belum ada catatan tersimpan.</p>
            )
          )}
        </div>
      )}

      {showExtras && (
        <div className="ddb-section">
          <h3 className="ddb-section-title">Extras &amp; Creatures</h3>
          <div className="ddb-feature-card">
            <span className="ddb-feature-title">
              Companion, Familiar, Wild Shape &amp; Mount
            </span>
            <p className="ddb-feature-desc">
              Kategori ini disiapkan untuk menautkan makhluk pendamping dari Library
              DM saat tabel Creatures (Fase 3–4) dibangun.
            </p>
          </div>
        </div>
      )}

    <div className="ddb-swipe-nav-footer">
        <button
          type="button"
          className="ddb-mini-btn"
          disabled={!prevCatId}
          onClick={() => prevCatId && setActiveSection(prevCatId)}
        >
          ‹ {prevCatId ? catLabelMap[prevCatId] : 'Awal'}
        </button>
        <span>Geser kiri/kanan untuk pindah</span>
        <button
          type="button"
          className="ddb-mini-btn"
          disabled={!nextCatId}
          onClick={() => nextCatId && setActiveSection(nextCatId)}
        >
          {nextCatId ? catLabelMap[nextCatId] : 'Akhir'} ›
        </button>
      </div>
      </div>

      <div
        className={`ddb-detail-backdrop ${selectedDetail ? 'is-open' : ''}`}
        onClick={() => setSelectedDetail(null)}
      />

      <aside className={`ddb-detail-panel ${selectedDetail ? 'is-open' : ''}`}>
        {!selectedDetail ? (
          <div>
            <h3 className="ddb-section-title">Detail Panel</h3>
            <p className="ddb-empty-note">
              Klik senjata, item inventory, mantra, atau fitur di sebelah kiri
              untuk melihat detail lengkapnya di sini.
            </p>
          </div>
        ) : (
          <div>
            <div className="ddb-modal-header">
              <div>
                <h3>{liveDetailItem ? liveDetailItem.name : selectedDetail.title}</h3>
                {selectedDetail.subtitle && (
                  <small style={{ color: '#b9aa91' }}>
                    {selectedDetail.subtitle}
                  </small>
                )}
              </div>
              <button
                type="button"
                className="ddb-mini-btn"
                onClick={() => setSelectedDetail(null)}
              >
                ✕
              </button>
            </div>

            {selectedDetail.badges?.length > 0 && (
              <div className="ddb-detail-badges">
                {(liveDetailItem
                  ? [
                      liveDetailItem.equipped ? 'EQUIPPED' : null,
                      liveDetailItem.mastery ? `Mastery: ${liveDetailItem.mastery}` : null,
                    ].filter(Boolean)
                  : selectedDetail.badges
                ).map(b => (
                  <span key={b} className="ddb-badge ddb-badge-prof">
                    {b}
                  </span>
                ))}
              </div>
            )}

            {selectedDetail.fields?.length > 0 && (
              <div className="ddb-detail-fields">
                {selectedDetail.fields.map((f, idx) => (
                  <div key={idx} className="ddb-detail-field-box">
                    <span>{f.label}</span>
                    <strong>
                      {liveDetailItem && f.label === 'Jumlah'
                        ? `×${liveDetailItem.quantity ?? 1}`
                        : f.value}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            <p className="ddb-detail-desc">{selectedDetail.description}</p>

            {liveDetailItem && isCampaignMode && (
              <div className="ddb-modal-btn-row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="ddb-mini-btn"
                  onClick={() => updateItemQuantity(selectedDetail.index, -1)}
                >
                  Qty -1
                </button>
                <button
                  type="button"
                  className="ddb-mini-btn"
                  onClick={() => updateItemQuantity(selectedDetail.index, 1)}
                >
                  Qty +1
                </button>
                {!isContainerItem(liveDetailItem.name) && (
                  <button
                    type="button"
                    className={`ddb-mini-btn ${liveDetailItem.equipped ? 'equipped' : ''}`}
                    onClick={() => toggleItemEquipped(selectedDetail.index)}
                  >
                    {liveDetailItem.equipped ? 'Dipakai ✓' : 'Pakai'}
                  </button>
                )}
                <button
                  type="button"
                  className="ddb-mini-btn danger"
                  onClick={() => {
                    removeItem(selectedDetail.index)
                    setSelectedDetail(null)
                  }}
                >
                  Hapus Item
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
      </div>

      {isCampaignMode && activeHeaderModal && (
        <div
          className="ddb-modal-backdrop"
          onClick={() => setActiveHeaderModal(null)}
        >
          <div
            className="ddb-modal-card"
            onClick={event => event.stopPropagation()}
          >
            {activeHeaderModal === 'hp' && (
              <>
                <div className="ddb-modal-header">
                  <h3>Hit Points · {displayName}</h3>
                  <button
                    type="button"
                    className="ddb-mini-btn"
                    onClick={() => setActiveHeaderModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <p>
                  HP: <strong>{currentHp ?? 0}</strong> / {maxHp ?? 0}
                  {' · '}
                  Temp HP: <strong>{tempHp}</strong>
                </p>
                
                <div className="ddb-modal-inputs">
                  <label>
                    Current HP
                    <input
                      type="number"
                      min="0"
                      value={currentHp ?? 0}
                      onChange={event => setHpDirect(event.target.value)}
                    />
                  </label>
                  <label>
                    Temp HP
                    <input
                      type="number"
                      min="0"
                      value={tempHp}
                      onChange={event => setTempHpDirect(event.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {activeHeaderModal === 'rest' && (
              <>
                <div className="ddb-modal-header">
                  <h3>Istirahat (Rest)</h3>
                  <button
                    type="button"
                    className="ddb-mini-btn"
                    onClick={() => setActiveHeaderModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <p>
                  Short Rest melempar 1{hitDie.label} + CON mod ({conMod >= 0 ? `+${conMod}` : conMod}).
                  Long Rest memulihkan HP penuh, Temp HP 0, dan semua Spell Slot.
                </p>
                <div className="ddb-modal-btn-row">
                  <button type="button" className="ddb-rest-btn" onClick={handleShortRest}>
                    Short Rest (+1{hitDie.label})
                  </button>
                  <button type="button" className="ddb-srd-add-btn" onClick={handleLongRest}>
                    Long Rest (Pulihkan Semua)
                  </button>
                </div>
                {restMessage && <p className="ddb-notice-text">{restMessage}</p>}
              </>
            )}

            {activeHeaderModal === 'conditions' && (
              <>
                <div className="ddb-modal-header">
                  <h3>Kelola Kondisi</h3>
                  <button
                    type="button"
                    className="ddb-mini-btn"
                    onClick={() => setActiveHeaderModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <div className="ddb-modal-btn-row">
                  {activeConditions.length === 0 ? (
                    <small>Tidak ada kondisi aktif.</small>
                  ) : (
                    activeConditions.map(cond => (
                      <button
                        key={cond}
                        type="button"
                        className="ddb-cond-chip"
                        onClick={() => removeCondition(cond)}
                      >
                        {cond} ×
                      </button>
                    ))
                  )}
                </div>
                <div className="ddb-manage-form">
                  <select
                    className="ddb-manage-input"
                    value={selectedCondition}
                    onChange={event => setSelectedCondition(event.target.value)}
                  >
                    {PRESET_CONDITIONS.map(cond => (
                      <option key={cond} value={cond}>
                        {cond}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="ddb-manage-submit"
                    onClick={() => addCondition(selectedCondition)}
                  >
                    + Kondisi
                  </button>
                </div>
                <div className="ddb-manage-form" style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    className="ddb-manage-input"
                    value={customCondition}
                    onChange={event => setCustomCondition(event.target.value)}
                    placeholder="Kondisi lain..."
                  />
                  <button
                    type="button"
                    className="ddb-srd-add-btn"
                    onClick={() => {
                      addCondition(customCondition)
                      setCustomCondition('')
                    }}
                  >
                    Tambah
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    
      <SrdSpellModal open={srdSpellModalOpen} onClose={() => setSrdSpellModalOpen(false)} existingNames={spellData.spells.map(s => s.name)} onAddSpell={handleAddSrdSpell} />

      {canManageHomebrew && hbSpellModalOpen && (
        <div
          onClick={() => setHbSpellModalOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "14px" }}
        >
          <form
            onClick={e => e.stopPropagation()}
            onSubmit={handleCreateHomebrewSpell}
            style={{ width: "100%", maxWidth: "460px", maxHeight: "88vh", overflowY: "auto", background: "#1B1B1B", border: "1px solid rgba(246, 246, 246, 0.14)", borderRadius: "14px", padding: "16px", color: "#F6F6F6", display: "flex", flexDirection: "column", gap: "10px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "16px", color: "#FFCB74" }}>✦ Buat Homebrew Spell</strong>
              <button type="button" onClick={() => setHbSpellModalOpen(false)} style={{ background: "transparent", border: "none", color: "#9E9E9E", fontSize: "18px", cursor: "pointer" }}>✕</button>
            </div>

            {hbSpellError && (
              <div style={{ padding: "8px 10px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", border: "1px solid #ef4444", color: "#fca5a5", fontSize: "13px" }}>
                {hbSpellError}
              </div>
            )}

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
              <span>Nama Mantra *</span>
              <input type="text" placeholder="Contoh: Arcane Spark" value={hbSpellForm.name} onChange={e => setHbSpellForm(f => ({ ...f, name: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>Level</span>
                <select value={hbSpellForm.level} onChange={e => setHbSpellForm(f => ({ ...f, level: Number(e.target.value) }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }}>
                  <option value={0}>Cantrip (Lv 0)</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => <option key={l} value={l}>Level {l}</option>)}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>School</span>
                <select value={hbSpellForm.school} onChange={e => setHbSpellForm(f => ({ ...f, school: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }}>
                  {["Evocation", "Abjuration", "Conjuration", "Divination", "Enchantment", "Illusion", "Necromancy", "Transmutation"].map(sc => (
                    <option key={sc} value={sc}>{sc}</option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>Casting Time</span>
                <input type="text" placeholder="1 Action" value={hbSpellForm.castingTime} onChange={e => setHbSpellForm(f => ({ ...f, castingTime: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>Range</span>
                <input type="text" placeholder="60 ft." value={hbSpellForm.range} onChange={e => setHbSpellForm(f => ({ ...f, range: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>Duration</span>
                <input type="text" placeholder="Instantaneous" value={hbSpellForm.duration} onChange={e => setHbSpellForm(f => ({ ...f, duration: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
                <span>Components</span>
                <input type="text" placeholder="V, S" value={hbSpellForm.components} onChange={e => setHbSpellForm(f => ({ ...f, components: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
              <span>Save / Attack / Damage</span>
              <input type="text" placeholder="Contoh: DEX Save / 2d6 Fire" value={hbSpellForm.saveHit} onChange={e => setHbSpellForm(f => ({ ...f, saveHit: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
            </label>

            <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", fontSize: "13px", color: "#9E9E9E", padding: "2px 0" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={hbSpellForm.prepared} onChange={e => setHbSpellForm(f => ({ ...f, prepared: e.target.checked }))} />
                Prepared
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={hbSpellForm.isConcentration} onChange={e => setHbSpellForm(f => ({ ...f, isConcentration: e.target.checked }))} />
                Concentration
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={hbSpellForm.isRitual} onChange={e => setHbSpellForm(f => ({ ...f, isRitual: e.target.checked }))} />
                Ritual
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "#9E9E9E" }}>
              <span>Deskripsi Efek</span>
              <textarea rows={3} placeholder="Tulis efek dan aturan mantra..." value={hbSpellForm.description} onChange={e => setHbSpellForm(f => ({ ...f, description: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "#111111", color: "#F6F6F6", fontSize: "14px", boxSizing: "border-box" }} />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
              <button type="button" onClick={() => setHbSpellModalOpen(false)} style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid rgba(246, 246, 246, 0.14)", background: "transparent", color: "#9E9E9E", cursor: "pointer" }}>
                Batal
              </button>
              <button type="submit" style={{ padding: "8px 14px", borderRadius: "8px", border: "none", background: "#FFCB74", color: "#111111", fontWeight: 700, cursor: "pointer" }}>
                Simpan Spell
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
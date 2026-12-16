// @ts-nocheck
import { useEffect, useState } from 'react'
import CampaignWorkspace from '../pages/CampaignWorkspace'
import { supabase } from '../lib/supabase'
import CreateCampaignModal from '../components/CreateCampaignModal'
import SendItemModal from '../components/SendItemModal'
import HomebrewItemFields, {
  DEFAULT_HOMEBREW_ITEM_FORM,
} from '../components/HomebrewItemFields'
import MapUploadModal, { mapRowFromDb } from '../components/MapUploadModal'
import equipmentData from '../data/equipment.json'
import './DMLayout.css'

function mapCampaign(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    system: row.system,
    createdAt: row.created_at,
    inviteCode: row.invite_code,
  }
}

const mapCreatureFromDb = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type || 'Monster',
  size: row.size || '',
  armorClass: row.armor_class || '',
  hp: row.hp || '',
  speed: row.speed || '',
  description: row.description || '',
  source: row.source || 'Homebrew',
  stats: row.stats || {},
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

const mapItemFromDb = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category || 'gear',
  weaponType: row.weapon_type || '',
  armorType: row.armor_type || '',
  statType: row.stat_type || 'auto',
  damage: row.damage || '',
  armorClass: row.armor_class || '',
  magicBonus: Number.parseInt(String(row.magic_bonus ?? 0), 10) || 0,
  mastery: row.mastery || '',
  properties: Array.isArray(row.properties) ? row.properties : [],
  stealth: row.stealth || '',
  strength: row.strength || '',
  rarity: row.rarity || 'Common',
  requiresAttunement: Boolean(row.requires_attunement),
  weight: row.weight || '',
  cost: row.cost || '',
  description: row.description || '',
  source: row.source || 'Homebrew',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

const getLegacyCreatures = () => {
  try {
    const raw = JSON.parse(localStorage.getItem('hearthhex_creatures') || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function DMLayout({ onBack }) {
  const [activePage, setActivePage] = useState(() => localStorage.getItem('hearthhex_dm_page') || 'campaigns')
  const [selectedCampaign, setSelectedCampaignState] = useState(null)
  const setSelectedCampaign = (camp) => {
    setSelectedCampaignState(camp)
    try {
      if (camp?.id) localStorage.setItem('hearthhex_dm_campaign_id', String(camp.id))
      else localStorage.removeItem('hearthhex_dm_campaign_id')
    } catch {}
  }
  useEffect(() => {
    try { localStorage.setItem('hearthhex_dm_page', activePage) } catch {}
  }, [activePage])
  const [copiedCodeId, setCopiedCodeId] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [maps, setMaps] = useState([])
  const [showMapModal, setShowMapModal] = useState(false)
  const [editingMap, setEditingMap] = useState(null)
  const [previewMap, setPreviewMap] = useState(null)

  const [creatures, setCreatures] = useState([])
  const [legacyCreaturesCount, setLegacyCreaturesCount] = useState(() => getLegacyCreatures().length)
  const [isMigratingCreatures, setIsMigratingCreatures] = useState(false)
  const [campaigns, setCampaigns] = useState([])
  const [campaignPlayerCounts, setCampaignPlayerCounts] = useState({})

  const [equipmentFilter, setEquipmentFilter] = useState('all')
  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [compendiumSearch, setCompendiumSearch] = useState('')
  const [compendiumTypeFilter, setCompendiumTypeFilter] = useState('all')
  const [homebrewKind, setHomebrewKind] = useState('creatures')
  const [homebrewItems, setHomebrewItems] = useState([])
  const [itemToSend, setItemToSend] = useState(null)
  const [homebrewItemForm, setHomebrewItemForm] = useState({ ...DEFAULT_HOMEBREW_ITEM_FORM })
  const [editingHomebrewItemId, setEditingHomebrewItemId] = useState(null)
  const [showHomebrewItemForm, setShowHomebrewItemForm] = useState(false)
  const [showCompendiumForm, setShowCompendiumForm] = useState(false)
  const [editingCreatureId, setEditingCreatureId] = useState(null)
  const [compendiumForm, setCompendiumForm] = useState({
    name: '', type: 'Monster', size: '', armorClass: '', hp: '', speed: '', description: '',
  })

  useEffect(() => {
    async function loadAll() {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) return

      const [campRes, mapRes, creatureRes, itemRes] = await Promise.all([
        supabase.from('campaigns').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
        supabase.from('maps').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('creatures').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('items').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      ])

      if (!campRes.error) {
        const list = (campRes.data || []).map(mapCampaign)
        setCampaigns(list)
        const savedId = localStorage.getItem('hearthhex_dm_campaign_id')
        if (savedId) {
          const found = list.find(c => String(c.id) === String(savedId))
          if (found) setSelectedCampaignState(found)
        }
      }
      if (!mapRes.error) setMaps((mapRes.data || []).map(mapRowFromDb))
      if (!creatureRes.error) setCreatures((creatureRes.data || []).map(mapCreatureFromDb))
      if (!itemRes.error) setHomebrewItems((itemRes.data || []).map(mapItemFromDb))
    }
    loadAll()
  }, [])

  useEffect(() => {
    async function loadPlayerCounts() {
      if (campaigns.length === 0) {
        setCampaignPlayerCounts({})
        return
      }
      const counts = {}
      await Promise.all(
        campaigns.map(async (campaign) => {
          const { count, error } = await supabase
            .from('campaign_members')
            .select('*', { count: 'exact', head: true })
            .eq('campaign_id', campaign.id)
            .eq('role', 'player')
          counts[campaign.id] = error ? 0 : (count || 0)
        })
      )
      setCampaignPlayerCounts(counts)
    }
    loadPlayerCounts()
  }, [campaigns])

  const resetHomebrewItemForm = () => {
    setHomebrewItemForm({ ...DEFAULT_HOMEBREW_ITEM_FORM })
    setEditingHomebrewItemId(null)
    setShowHomebrewItemForm(false)
  }

  const saveHomebrewItem = async (event) => {
    event.preventDefault()
    const name = homebrewItemForm.name.trim()
    if (!name) return

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return alert('Sesi login tidak ditemukan.')

    const cat = homebrewItemForm.category || 'gear'
    const payload = {
      name,
      category: cat,
      weapon_type: cat === 'weapon' ? homebrewItemForm.weaponType || 'Martial Melee' : '',
      armor_type: cat === 'armor' ? homebrewItemForm.armorType || 'Light Armor' : '',
      stat_type: cat === 'weapon' ? homebrewItemForm.statType || 'auto' : 'auto',
      damage: cat === 'weapon' ? homebrewItemForm.damage.trim() : '',
      armor_class: cat !== 'weapon' ? homebrewItemForm.armorClass.trim() : '',
      magic_bonus: cat === 'weapon' || cat === 'armor' ? Number.parseInt(String(homebrewItemForm.magicBonus ?? 0), 10) || 0 : 0,
      mastery: cat === 'weapon' ? homebrewItemForm.mastery || '' : '',
      properties: cat === 'weapon' && Array.isArray(homebrewItemForm.properties) ? homebrewItemForm.properties : [],
      stealth: cat === 'armor' ? homebrewItemForm.stealth || '' : '',
      strength: cat === 'armor' ? homebrewItemForm.strength.trim() : '',
      rarity: homebrewItemForm.rarity || 'Common',
      requires_attunement: Boolean(homebrewItemForm.requiresAttunement),
      weight: homebrewItemForm.weight.trim(),
      cost: homebrewItemForm.cost.trim(),
      description: homebrewItemForm.description.trim(),
      updated_at: new Date().toISOString(),
    }

    if (editingHomebrewItemId !== null) {
      const { data, error } = await supabase
        .from('items').update(payload).eq('id', editingHomebrewItemId).eq('user_id', user.id).select().single()
      if (error) return alert('Gagal menyimpan perubahan item.')
      setHomebrewItems(prev => prev.map(entry => entry.id === editingHomebrewItemId ? mapItemFromDb(data) : entry))
    } else {
      const { data, error } = await supabase
        .from('items').insert({ ...payload, user_id: user.id, source: 'Homebrew' }).select().single()
      if (error) return alert('Gagal membuat item Homebrew.')
      setHomebrewItems(prev => [mapItemFromDb(data), ...prev])
    }
    resetHomebrewItemForm()
  }

  const editHomebrewItem = (item) => {
    setHomebrewItemForm({
      ...DEFAULT_HOMEBREW_ITEM_FORM,
      name: item.name || '',
      category: item.category || 'gear',
      weaponType: item.weaponType || 'Martial Melee',
      armorType: item.armorType || 'Light Armor',
      statType: item.statType || 'auto',
      damage: item.damage || '',
      armorClass: item.armorClass || '',
      magicBonus: Number.parseInt(String(item.magicBonus ?? 0), 10) || 0,
      mastery: item.mastery || '',
      properties: Array.isArray(item.properties) ? item.properties : [],
      stealth: item.stealth || '',
      strength: item.strength || '',
      rarity: item.rarity || 'Common',
      requiresAttunement: Boolean(item.requiresAttunement),
      weight: item.weight || '',
      cost: item.cost || '',
      description: item.description || '',
    })
    setEditingHomebrewItemId(item.id)
    setShowHomebrewItemForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteHomebrewItem = async (item) => {
    if (!window.confirm(`Hapus item "${item.name}"?`)) return
    const { error } = await supabase.from('items').delete().eq('id', item.id)
    if (error) return alert('Gagal menghapus item.')
    setHomebrewItems(prev => prev.filter(entry => entry.id !== item.id))
  }

  const resetCompendiumForm = () => {
    setCompendiumForm({ name: '', type: 'Monster', size: '', armorClass: '', hp: '', speed: '', description: '' })
    setEditingCreatureId(null)
    setShowCompendiumForm(false)
  }

  const saveCompendiumCreature = async (event) => {
    event.preventDefault()
    const name = compendiumForm.name.trim()
    if (!name) return alert('Nama Monster atau NPC wajib diisi.')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return alert('Sesi login tidak ditemukan.')

    const payload = {
      name,
      type: compendiumForm.type,
      size: compendiumForm.size.trim(),
      armor_class: compendiumForm.armorClass.trim(),
      hp: compendiumForm.hp.trim(),
      speed: compendiumForm.speed.trim(),
      description: compendiumForm.description.trim(),
      updated_at: new Date().toISOString(),
    }

    if (editingCreatureId !== null) {
      const { data, error } = await supabase
        .from('creatures').update(payload).eq('id', editingCreatureId).eq('user_id', user.id).select().single()
      if (error) return alert('Gagal menyimpan perubahan.')
      setCreatures(prev => prev.map(c => c.id === editingCreatureId ? mapCreatureFromDb(data) : c))
    } else {
      const { data, error } = await supabase
        .from('creatures').insert({ ...payload, user_id: user.id, source: 'Homebrew' }).select().single()
      if (error) return alert('Gagal membuat creature baru.')
      setCreatures(prev => [mapCreatureFromDb(data), ...prev])
    }
    resetCompendiumForm()
  }

  const editCompendiumCreature = (creature) => {
    setCompendiumForm({
      name: creature.name || '',
      type: creature.type || 'Monster',
      size: creature.size || '',
      armorClass: creature.armorClass || '',
      hp: creature.hp ?? '',
      speed: creature.speed || '',
      description: creature.description || '',
    })
    setEditingCreatureId(creature.id)
    setShowCompendiumForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteCompendiumCreature = async (creature) => {
    if (!window.confirm(`Hapus "${creature.name}"?`)) return
    const { error } = await supabase.from('creatures').delete().eq('id', creature.id)
    if (error) return alert('Gagal menghapus creature.')
    setCreatures(prev => prev.filter(item => item.id !== creature.id))
  }

  const handleMapSaved = (savedMap, isEdit) => {
    if (isEdit) {
      setMaps(prev => prev.map(item => (item.id === savedMap.id ? savedMap : item)))
    } else {
      setMaps(prev => [savedMap, ...prev])
    }
  }

  const resolveMapStoragePath = (map) => {
    if (map?.storagePath) return map.storagePath
    const match = String(map?.imageUrl || '').match(/\/storage\/v1\/object\/public\/maps\/([^?]+)/)
    return match ? decodeURIComponent(match[1]) : ''
  }

  const deleteMap = async (map) => {
    if (!window.confirm(`Hapus peta "${map.name}"?`)) return
    const { error } = await supabase.from('maps').delete().eq('id', map.id)
    if (error) return alert('Gagal menghapus peta: ' + error.message)
    const targetPath = resolveMapStoragePath(map)
    if (targetPath) {
      await supabase.storage.from('maps').remove([targetPath])
    }
    setMaps(prev => prev.filter(item => item.id !== map.id))
  }

  const cleanupOrphanMapStorage = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return alert('Sesi login tidak ditemukan.')
    const { data: files, error } = await supabase.storage.from('maps').list(user.id, { limit: 200 })
    if (error) return alert('Gagal memindai storage: ' + error.message)
    const activePaths = new Set(maps.map(resolveMapStoragePath).filter(Boolean))
    const orphans = (files || [])
      .filter(f => f && f.name && f.id)
      .map(f => `${user.id}/${f.name}`)
      .filter(path => !activePaths.has(path))
    if (orphans.length === 0) return alert('Storage sudah bersih! Tidak ada file sampah.')
    if (!window.confirm(`Ditemukan ${orphans.length} file gambar yatim di Storage. Hapus permanen?`)) return
    const { error: rmErr } = await supabase.storage.from('maps').remove(orphans)
    if (rmErr) return alert('Gagal menghapus file sampah: ' + rmErr.message)
    alert(`Berhasil membersihkan ${orphans.length} file sampah dari Storage.`)
  }

  const migrateLegacyCreatures = async () => {
    const legacyList = getLegacyCreatures()
    if (legacyList.length === 0) return setLegacyCreaturesCount(0)

    setIsMigratingCreatures(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return alert('Sesi login tidak ditemukan.')

      const existingNames = new Set(creatures.map(c => (c.name || '').trim().toLowerCase()))
      const rowsToInsert = legacyList
        .filter(item => item && (item.name || '').trim())
        .filter(item => !existingNames.has(item.name.trim().toLowerCase()))
        .map(item => ({
          user_id: user.id,
          name: item.name.trim(),
          type: (item.type || 'Monster').trim(),
          size: String(item.size ?? '').trim(),
          armor_class: String(item.armorClass ?? '').trim(),
          hp: String(item.hp ?? '').trim(),
          speed: String(item.speed ?? '').trim(),
          description: String(item.description ?? '').trim(),
          source: (item.source || 'Homebrew').trim(),
        }))

      if (rowsToInsert.length > 0) {
        const { data, error } = await supabase.from('creatures').insert(rowsToInsert).select()
        if (error) return alert('Gagal memigrasikan data lama.')
        setCreatures(prev => [...(data || []).map(mapCreatureFromDb), ...prev])
      }
      localStorage.removeItem('hearthhex_creatures')
      setLegacyCreaturesCount(0)
    } finally {
      setIsMigratingCreatures(false)
    }
  }

  async function createCampaign(campaign) {
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return alert('Sesi login tidak ditemukan.')

    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase()
    const { data, error } = await supabase
      .from('campaigns')
      .insert({
        owner_id: user.id,
        name: campaign.name,
        description: campaign.description || '',
        system: campaign.system,
        invite_code: inviteCode,
      })
      .select()
      .single()

    if (error) return alert('Gagal membuat Campaign: ' + error.message)
    setCampaigns(prev => [mapCampaign(data), ...prev])
    setShowModal(false)
    setActivePage('campaigns')
  }

  const deleteCampaign = async (campaign) => {
    if (!window.confirm(`Hapus campaign "${campaign.name}"?`)) return
    const { error } = await supabase.from('campaigns').delete().eq('id', campaign.id)
    if (error) return alert('Gagal menghapus Campaign: ' + error.message)

    ;[
      `hearthhex_players_${campaign.id}`,
      `hearthhex_campaign_maps_${campaign.id}`,
      `hearthhex_campaign_creatures_${campaign.id}`,
      `hearthhex_campaign_encounters_${campaign.id}`,
      `hearthhex_dm_notes_${campaign.id}`,
    ].forEach(key => localStorage.removeItem(key))

    setSelectedCampaign(null)
    setCampaigns(prev => prev.filter(item => item.id !== campaign.id))
  }

  const filteredCreatures = creatures.filter(creature => {
    const q = compendiumSearch.trim().toLowerCase()
    const matchQ = !q ||
      (creature.name || '').toLowerCase().includes(q) ||
      (creature.type || '').toLowerCase().includes(q) ||
      (creature.description || '').toLowerCase().includes(q)
    const t = (creature.type || '').toLowerCase()
    const matchT = compendiumTypeFilter === 'all' ||
      (compendiumTypeFilter === 'monster' && t.includes('monster')) ||
      (compendiumTypeFilter === 'npc' && t.includes('npc'))
    return matchQ && matchT
  })

  const allEquipment = [...equipmentData, ...homebrewItems]
  const filteredAllEquipment = allEquipment.filter(item =>
    (equipmentFilter === 'all' || item.category === equipmentFilter) &&
    item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())
  )
  const filteredHomebrewItems = homebrewItems.filter(item =>
    (equipmentFilter === 'all' || item.category === equipmentFilter) &&
    item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())
  )

  if (selectedCampaign) {
    return (
      <CampaignWorkspace
        campaign={selectedCampaign}
        onBack={() => setSelectedCampaign(null)}
      />
    )
  }

  return (
    <div className="dm-shell">
      <header className="dm-topbar">
        <button type="button" className="dm-back-btn" onClick={onBack}>← Menu</button>
        <div className="dm-topbar-title">
          <strong>DM Lobby</strong>
          <span>HEARTH &amp; HEX</span>
        </div>
        <button type="button" className="campaign-open-button" onClick={() => setShowModal(true)}>
          + Campaign
        </button>
      </header>

      <nav className="dm-tabs" aria-label="Menu DM">
        {[
          { id: 'campaigns', label: `Kampanye (${campaigns.length})` },
          { id: 'maps', label: `Peta (${maps.length})` },
          { id: 'homebrew', label: 'Homebrew' },
          { id: 'equipment', label: 'Gear SRD' },
          { id: 'compendium', label: 'Bestiary' },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            className={activePage === tab.id ? 'active' : ''}
            onClick={() => setActivePage(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="dm-main">
        {activePage === 'campaigns' && (
          campaigns.length > 0 ? (
            <div className="dm-grid">
              {campaigns.map(campaign => (
                <article className="dm-card" key={campaign.id}>
                  <div className="dm-card-head">
                    <span className="dm-badge">{campaign.system || 'D&D 5e'}</span>
                    <span className="dm-meta-muted">♟ {campaignPlayerCounts[campaign.id] ?? 0} Player</span>
                  </div>
                  <h3>{campaign.name}</h3>
                  {campaign.description && <p className="dm-card-desc">{campaign.description}</p>}
                  <div className="dm-invite-row">
                    <div>
                      <span>KODE</span>
                      <strong>{campaign.inviteCode || '------'}</strong>
                    </div>
                    <button
                      type="button"
                      className="compendium-cancel-button"
                      onClick={() => {
                        navigator.clipboard.writeText(campaign.inviteCode || '')
                        setCopiedCodeId(campaign.id)
                        setTimeout(() => setCopiedCodeId(null), 1500)
                      }}
                    >
                      {copiedCodeId === campaign.id ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                  <div className="dm-card-actions">
                    <span className="dm-meta-muted">{new Date(campaign.createdAt).toLocaleDateString('id-ID')}</span>
                    <div className="dm-btn-group">
                      <button type="button" className="player-remove" onClick={() => deleteCampaign(campaign)}>Hapus</button>
                      <button type="button" className="campaign-open-button" onClick={() => setSelectedCampaign(campaign)}>Buka →</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="dm-empty">
              <h3>Belum ada kampanye</h3>
              <p>Buat kampanye pertamamu untuk mendapatkan kode undangan party.</p>
              <button type="button" className="campaign-open-button" onClick={() => setShowModal(true)}>+ Buat Campaign</button>
            </div>
          )
        )}

        {activePage === 'maps' && (
          <div className="dm-stack">
            <div className="dm-toolbar">
              <div className="dm-toolbar-title">
                <h2>Global Map Library</h2>
                <span className="dm-count-chip">{maps.length}</span>
              </div>
              <div className="dm-btn-group">
                <button type="button" className="compendium-cancel-button" onClick={cleanupOrphanMapStorage}>
                  Bersihkan Storage
                </button>
                <button type="button" className="campaign-open-button" onClick={() => { setEditingMap(null); setShowMapModal(true) }}>
                  + Unggah Peta
                </button>
              </div>
            </div>
            {maps.length > 0 ? (
              <div className="dm-grid">
                {maps.map(map => (
                  <article className="dm-card" key={map.id}>
                    <div className="dm-card-head">
                      <span className="dm-badge">GRID {map.gridSize || 50}PX</span>
                      <span className="dm-meta-muted">{new Date(map.createdAt).toLocaleDateString('id-ID')}</span>
                    </div>
                    {map.imageUrl && (
                      <div className="dm-map-thumb" onClick={() => setPreviewMap(map)}>
                        <img src={map.imageUrl} alt={map.name} loading="lazy" />
                      </div>
                    )}
                    <h3>{map.name}</h3>
                    {map.description && <p className="dm-card-desc">{map.description}</p>}
                    <div className="dm-card-actions">
                      <button type="button" className="compendium-cancel-button" onClick={() => setPreviewMap(map)}>Pratinjau</button>
                      <div className="dm-btn-group">
                        <button type="button" className="compendium-cancel-button" onClick={() => { setEditingMap(map); setShowMapModal(true) }}>Edit</button>
                        <button type="button" className="player-remove" onClick={() => deleteMap(map)}>Hapus</button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="dm-empty">
                <h3>Belum ada peta</h3>
                <p>Unggah battle map ke library agar siap dipakai di semua campaign.</p>
                <button type="button" className="campaign-open-button" onClick={() => { setEditingMap(null); setShowMapModal(true) }}>+ Unggah Peta</button>
              </div>
            )}
          </div>
        )}

        {activePage === 'homebrew' && (
          <div className="dm-stack">
            <div className="dm-toolbar">
              <div className="dm-toolbar-title">
                <h2>Homebrew</h2>
                <span className="dm-count-chip">{homebrewKind === 'creatures' ? creatures.length : homebrewItems.length}</span>
              </div>
              <div className="dm-btn-group">
                {legacyCreaturesCount > 0 && (
                  <button type="button" className="compendium-cancel-button" disabled={isMigratingCreatures} onClick={migrateLegacyCreatures}>
                    {isMigratingCreatures ? 'Migrasi...' : `Migrasi (${legacyCreaturesCount})`}
                  </button>
                )}
                {homebrewKind === 'creatures' ? (
                  <button type="button" className="campaign-open-button" onClick={() => { resetCompendiumForm(); setShowCompendiumForm(true) }}>
                    + Monster / NPC
                  </button>
                ) : (
                  <button type="button" className="campaign-open-button" onClick={() => { resetHomebrewItemForm(); setShowHomebrewItemForm(true) }}>
                    + Item
                  </button>
                )}
              </div>
            </div>

            <div className="dm-subtabs">
              <button type="button" className={homebrewKind === 'creatures' ? 'active' : ''} onClick={() => { setHomebrewKind('creatures'); resetHomebrewItemForm() }}>
                Monster &amp; NPC ({creatures.length})
              </button>
              <button type="button" className={homebrewKind === 'equipment' ? 'active' : ''} onClick={() => { setHomebrewKind('equipment'); resetCompendiumForm() }}>
                Item &amp; Gear ({homebrewItems.length})
              </button>
            </div>

            {homebrewKind === 'creatures' ? (
              <>
                {showCompendiumForm && (
                  <form className="compendium-form" onSubmit={saveCompendiumCreature}>
                    <div className="compendium-form-heading">
                      <h3>{editingCreatureId !== null ? 'Edit Monster / NPC' : 'Buat Monster / NPC'}</h3>
                    </div>
                    <div className="compendium-form-grid">
                      <label>Nama *<input value={compendiumForm.name} onChange={e => setCompendiumForm(p => ({ ...p, name: e.target.value }))} placeholder="Penjaga Makam" required /></label>
                      <label>Jenis<select value={compendiumForm.type} onChange={e => setCompendiumForm(p => ({ ...p, type: e.target.value }))}><option value="Monster">Monster</option><option value="NPC">NPC</option></select></label>
                      <label>Ukuran<input value={compendiumForm.size} onChange={e => setCompendiumForm(p => ({ ...p, size: e.target.value }))} placeholder="Medium" /></label>
                      <label>AC<input value={compendiumForm.armorClass} onChange={e => setCompendiumForm(p => ({ ...p, armorClass: e.target.value }))} placeholder="15" /></label>
                      <label>HP<input value={compendiumForm.hp} onChange={e => setCompendiumForm(p => ({ ...p, hp: e.target.value }))} placeholder="27 (5d8+5)" /></label>
                      <label>Speed<input value={compendiumForm.speed} onChange={e => setCompendiumForm(p => ({ ...p, speed: e.target.value }))} placeholder="30 ft." /></label>
                    </div>
                    <label className="compendium-description-field">Deskripsi &amp; Stat<textarea rows="3" value={compendiumForm.description} onChange={e => setCompendiumForm(p => ({ ...p, description: e.target.value }))} placeholder="Serangan, trait, atau catatan..." /></label>
                    <div className="compendium-form-actions">
                      <button type="button" className="compendium-cancel-button" onClick={resetCompendiumForm}>Batal</button>
                      <button type="submit" className="campaign-open-button">Simpan</button>
                    </div>
                  </form>
                )}
                <div className="dm-filters">
                  <input type="search" value={compendiumSearch} onChange={e => setCompendiumSearch(e.target.value)} placeholder="Cari Monster / NPC..." />
                  <select value={compendiumTypeFilter} onChange={e => setCompendiumTypeFilter(e.target.value)}>
                    <option value="all">Semua</option>
                    <option value="monster">Monster</option>
                    <option value="npc">NPC</option>
                  </select>
                </div>
                {filteredCreatures.length > 0 ? (
                  <div className="dm-grid">
                    {filteredCreatures.map(c => (
                      <article className="dm-card" key={c.id}>
                        <div className="dm-card-head">
                          <span className="dm-badge">{c.type || 'Monster'}</span>
                          {c.size && <span className="dm-meta-muted">{c.size}</span>}
                        </div>
                        <h3>{c.name}</h3>
                        <div className="dm-stat-chips">
                          {c.armorClass && <span><small>AC</small>{c.armorClass}</span>}
                          {c.hp && <span><small>HP</small>{c.hp}</span>}
                          {c.speed && <span><small>SPD</small>{c.speed}</span>}
                        </div>
                        {c.description && <p className="dm-card-desc">{c.description}</p>}
                        <div className="dm-card-actions">
                          <span className="dm-meta-muted">{c.source || 'Homebrew'}</span>
                          <div className="dm-btn-group">
                            <button type="button" className="compendium-cancel-button" onClick={() => editCompendiumCreature(c)}>Edit</button>
                            <button type="button" className="player-remove" onClick={() => deleteCompendiumCreature(c)}>Hapus</button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="dm-empty">
                    <h3>Belum ada kreasi</h3>
                    <button type="button" className="campaign-open-button" onClick={() => setShowCompendiumForm(true)}>+ Buat Monster / NPC</button>
                  </div>
                )}
              </>
            ) : (
              <>
                {showHomebrewItemForm && (
                  <form className="compendium-form" onSubmit={saveHomebrewItem}>
                    <div className="compendium-form-heading">
                      <h3>{editingHomebrewItemId !== null ? 'Edit Item Homebrew' : 'Buat Item Homebrew'}</h3>
                    </div>
                    <HomebrewItemFields
                      form={homebrewItemForm}
                      setForm={setHomebrewItemForm}
                      onCancel={resetHomebrewItemForm}
                      isEditing={editingHomebrewItemId !== null}
                    />
                  </form>
                )}
                <div className="dm-filters">
                  <input type="search" value={equipmentSearch} onChange={e => setEquipmentSearch(e.target.value)} placeholder="Cari item Homebrew..." />
                  <select value={equipmentFilter} onChange={e => setEquipmentFilter(e.target.value)}>
                    <option value="all">Semua</option>
                    <option value="weapon">Senjata</option>
                    <option value="armor">Armor</option>
                    <option value="wondrous">Wondrous</option>
                    <option value="consumable">Consumable</option>
                    <option value="tool">Tools</option>
                    <option value="gear">Gear</option>
                  </select>
                </div>
                {filteredHomebrewItems.length > 0 ? (
                  <div className="dm-grid">
                    {filteredHomebrewItems.map(item => (
                      <article className="dm-card" key={item.id}>
                        <div className="dm-card-head">
                          <span className="dm-badge">{item.weaponType || item.armorType || item.category}</span>
                          {item.rarity && item.rarity !== 'Common' && <span className="dm-meta-muted">{item.rarity}</span>}
                        </div>
                        <h3>{item.name}{item.magicBonus ? ` (${item.magicBonus > 0 ? `+${item.magicBonus}` : item.magicBonus})` : ''}</h3>
                        <div className="dm-stat-chips">
                          {item.damage && <span><small>DMG</small>{item.damage}</span>}
                          {item.armorClass && <span><small>AC</small>{item.armorClass}</span>}
                          {item.mastery && <span><small>MST</small>{item.mastery}</span>}
                          {item.weight && <span><small>WT</small>{item.weight}</span>}
                          {item.cost && <span><small>GP</small>{item.cost}</span>}
                        </div>
                        {item.description && <p className="dm-card-desc">{item.description}</p>}
                        <div className="dm-card-actions">
                          <button type="button" className="campaign-open-button" onClick={() => setItemToSend(item)}>Kirim</button>
                          <div className="dm-btn-group">
                            <button type="button" className="compendium-cancel-button" onClick={() => editHomebrewItem(item)}>Edit</button>
                            <button type="button" className="player-remove" onClick={() => deleteHomebrewItem(item)}>Hapus</button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="dm-empty">
                    <h3>Belum ada item Homebrew</h3>
                    <button type="button" className="campaign-open-button" onClick={() => setShowHomebrewItemForm(true)}>+ Buat Item</button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activePage === 'equipment' && (
          <div className="dm-stack">
            <div className="dm-toolbar">
              <div className="dm-toolbar-title">
                <h2>Perlengkapan SRD 5.2.1 &amp; Homebrew</h2>
                <span className="dm-count-chip">{filteredAllEquipment.length}/{allEquipment.length}</span>
              </div>
            </div>
            <div className="dm-filters">
              <input type="search" value={equipmentSearch} onChange={e => setEquipmentSearch(e.target.value)} placeholder="Cari senjata, armor, gear..." />
              <select value={equipmentFilter} onChange={e => setEquipmentFilter(e.target.value)}>
                <option value="all">Semua</option>
                <option value="weapon">Senjata</option>
                <option value="armor">Armor &amp; Shield</option>
                <option value="tool">Tools</option>
                <option value="gear">Gear</option>
              </select>
            </div>
            <div className="dm-grid">
              {filteredAllEquipment.map(item => (
                <article className="dm-card" key={item.id}>
                  <div className="dm-card-head">
                    <span className="dm-badge">{item.weaponType || item.armorType || item.category}</span>
                    <span className="dm-meta-muted">{item.source || 'SRD 5.2.1'}</span>
                  </div>
                  <h3>{item.name}</h3>
                  <div className="dm-stat-chips">
                    {item.damage && <span><small>DMG</small>{item.damage}</span>}
                    {item.armorClass && <span><small>AC</small>{item.armorClass}</span>}
                    {item.mastery && <span><small>MST</small>{item.mastery}</span>}
                    {item.weight && <span><small>WT</small>{item.weight}</span>}
                    {item.cost && <span><small>GP</small>{item.cost}</span>}
                  </div>
                  {item.properties?.length > 0 && <p className="dm-card-desc">{item.properties.join(' · ')}</p>}
                  {item.description && <p className="dm-card-desc">{item.description}</p>}
                  <div className="dm-card-actions">
                    <span className="dm-meta-muted">{item.source || 'SRD 5.2.1'}</span>
                    <button type="button" className="campaign-open-button" onClick={() => setItemToSend(item)}>Kirim ke Player</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {activePage === 'compendium' && (
          <div className="dm-stack">
            <div className="dm-toolbar">
              <div className="dm-toolbar-title">
                <h2>Bestiary Referensi</h2>
                <span className="dm-count-chip">{filteredCreatures.length}/{creatures.length}</span>
              </div>
            </div>
            <div className="dm-filters">
              <input type="search" value={compendiumSearch} onChange={e => setCompendiumSearch(e.target.value)} placeholder="Cari monster atau NPC..." />
              <select value={compendiumTypeFilter} onChange={e => setCompendiumTypeFilter(e.target.value)}>
                <option value="all">Semua</option>
                <option value="monster">Monster</option>
                <option value="npc">NPC</option>
              </select>
            </div>
            {filteredCreatures.length > 0 ? (
              <div className="dm-grid">
                {filteredCreatures.map(c => (
                  <article className="dm-card" key={c.id}>
                    <div className="dm-card-head">
                      <span className="dm-badge">{c.type || 'Monster'}</span>
                      {c.size && <span className="dm-meta-muted">{c.size}</span>}
                    </div>
                    <h3>{c.name}</h3>
                    <div className="dm-stat-chips">
                      {c.armorClass && <span><small>AC</small>{c.armorClass}</span>}
                      {c.hp && <span><small>HP</small>{c.hp}</span>}
                      {c.speed && <span><small>SPD</small>{c.speed}</span>}
                    </div>
                    {c.description && <p className="dm-card-desc">{c.description}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <div className="dm-empty">
                <h3>Bestiary kosong</h3>
                <p>Tambahkan Monster atau NPC lewat tab Homebrew.</p>
              </div>
            )}
          </div>
        )}
      </main>

      {showModal && <CreateCampaignModal onClose={() => setShowModal(false)} onCreate={createCampaign} />}
      {showMapModal && (
        <MapUploadModal
          initialMap={editingMap}
          onClose={() => { setShowMapModal(false); setEditingMap(null) }}
          onSaved={handleMapSaved}
        />
      )}
      {itemToSend && <SendItemModal item={itemToSend} campaigns={campaigns} onClose={() => setItemToSend(null)} />}
      {previewMap && (
        <div className="map-modal-backdrop" onClick={() => setPreviewMap(null)}>
          <div className="map-modal-sheet dm-map-lightbox" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="map-modal-handle" aria-hidden="true" />
            <div className="map-modal-header">
              <div>
                <span className="map-modal-kicker">GRID {previewMap.gridSize || 50}PX</span>
                <h3>{previewMap.name}</h3>
              </div>
              <button type="button" className="map-modal-close" onClick={() => setPreviewMap(null)} aria-label="Tutup">✕</button>
            </div>
            {previewMap.imageUrl && <img src={previewMap.imageUrl} alt={previewMap.name} className="dm-map-lightbox-img" />}
            {previewMap.description && <p className="dm-card-desc">{previewMap.description}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

export default DMLayout

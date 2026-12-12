// @ts-nocheck
import CampaignWorkspace from '../pages/CampaignWorkspace'
import { useEffect, useState } from 'react'
import CreateCampaignModal from '../components/CreateCampaignModal'
import './DMLayout.css'
import equipmentData from '../data/equipment.json'

const pages = {
  overview: {
    label: 'Ringkasan',
    heading: 'Petualanganmu menanti.',
    description: 'Siapkan duniamu, kumpulkan para pemain, dan ciptakan kisah petualangan berikutnya.',
    icon: '⌂',
    emptyTitle: 'Perjalanan kampanyemu dimulai di sini.',
    emptyDescription: 'Buat kampanye pertamamu untuk mulai membangun dunia petualangan.',
    action: 'Buat Kampanye Pertama'
  },
  campaigns: {
    label: 'Kampanye',
    heading: 'Semua kisahmu.',
    description: 'Kelola kampanye, dunia, dan petualangan yang sedang kamu jalankan.',
    icon: '▤',
    emptyTitle: 'Belum ada kampanye.',
    emptyDescription: 'Kampanye yang kamu buat akan muncul di sini.',
    action: 'Buat Kampanye'
  },
  maps: {
    label: 'Peta',
    heading: 'Dunia tanpa batas.',
    description: 'Siapkan peta petualangan dan kelola lokasi yang akan dikunjungi pemain.',
    icon: '▧',
    emptyTitle: 'Belum ada peta.',
    emptyDescription: 'Peta yang kamu tambahkan akan tersedia untuk digunakan selama permainan.',
    action: 'Tambah Peta'
  },
  creatures: {
    label: 'Makhluk & NPC',
    heading: 'Penghuni duniamu.',
    description: 'Kelola monster, NPC, dan makhluk lain dalam petualanganmu.',
    icon: '♟',
    emptyTitle: 'Duniamu masih menunggu penghuninya.',
    emptyDescription: 'Monster dan NPC yang kamu buat akan tersimpan di sini.',
    action: 'Tambah Makhluk'
  },
  encounters: {
    label: 'Pertemuan',
    heading: 'Saat petualangan memanas.',
    description: 'Persiapkan pertempuran, initiative, dan jalannya encounter.',
    icon: '⚔',
    emptyTitle: 'Belum ada encounter.',
    emptyDescription: 'Encounter yang kamu persiapkan akan muncul di sini.',
    action: 'Buat Encounter'
  },
  equipment: {
    label: 'Item Perlengkapan',
    heading: 'Perlengkapan petualang.',
    description: 'Jelajahi senjata, armor, tools, dan perlengkapan untuk duniamu.',
    icon: '⚒',
    emptyTitle: 'Belum ada perlengkapan.',
    emptyDescription: 'Katalog perlengkapan akan muncul di sini.',
    action: 'Jelajahi Perlengkapan'
  },
  homebrew: {
    label: 'Homebrew',
    heading: 'Kreasimu sendiri.',
    description: 'Buat dan kelola Monster, NPC, serta konten buatan DM.',
    icon: '✧',
    emptyTitle: 'Belum ada Homebrew.',
    emptyDescription: 'Kreasi buatanmu akan muncul di sini.',
    action: 'Tambah Homebrew'
  },
  compendium: {
    label: 'Kompendium',
    heading: 'Pengetahuan dunia.',
    description: 'Perpustakaan referensi untuk menjelajahi makhluk, perlengkapan, dan data permainan.',
    icon: '◈',
    emptyTitle: 'Kompendium masih kosong.',
    emptyDescription: 'Konten permainanmu nantinya akan tersedia di sini.',
    action: 'Jelajahi Kompendium'
  }
}


function getCampaignPlayerCount(campaignId) {
  try {
    const players = JSON.parse(
      localStorage.getItem(`hearthhex_players_${campaignId}`) || '[]'
    )

    return Array.isArray(players) ? players.length : 0
  } catch {
    return 0
  }
}

function DMLayout({ onBack }) {
  const [activePage, setActivePage] = useState('overview')
  const [selectedCampaign, setSelectedCampaign] = useState(null)
  const [showModal, setShowModal] = useState(false)
const [maps, setMaps] = useState(() => {
  try {
    return JSON.parse(localStorage.getItem('hearthhex_maps')) || []
  } catch {
    return []
  }
})
  const [creatures, setCreatures] = useState(() => {
  try {
    return JSON.parse(
      localStorage.getItem('hearthhex_creatures')
    ) || []
  } catch {
    return []
  }
})
  const [campaigns, setCampaigns] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hearthhex_campaigns')) || []
    } catch {
      return []
    }
  })
  const [encounters, setEncounters] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hearthhex_encounters')) || []
    } catch {
      return []
    }
  })
  useEffect(() => {
    localStorage.setItem(
      'hearthhex_campaigns',
      JSON.stringify(campaigns)
    )
  }, [campaigns])
useEffect(() => {
  localStorage.setItem(
    'hearthhex_maps',
    JSON.stringify(maps)
  )
}, [maps])
  useEffect(() => {
  localStorage.setItem(
    'hearthhex_encounters',
    JSON.stringify(encounters)
  )
}, [encounters])
  useEffect(() => {
  localStorage.setItem(
    'hearthhex_creatures',
    JSON.stringify(creatures)
  )
}, [creatures])
  
  // ==========================================
  // KOMPENDIUM MONSTER & NPC
  // Memakai perpustakaan makhluk global yang sama.
  // ==========================================
  const [equipmentFilter, setEquipmentFilter] = useState('all')
  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [compendiumSearch, setCompendiumSearch] = useState('')
  const [compendiumTypeFilter, setCompendiumTypeFilter] = useState('all')
  const [homebrewKind, setHomebrewKind] = useState('creatures')
  const [homebrewItems, setHomebrewItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem('hearthhex_homebrew_items')) || [] } catch { return [] }
  })
  useEffect(() => {
    localStorage.setItem('hearthhex_homebrew_items', JSON.stringify(homebrewItems))
  }, [homebrewItems])
  const [homebrewItemForm, setHomebrewItemForm] = useState({ name: '', category: 'weapon', damage: '', armorClass: '', weight: '', cost: '', description: '' })
  const [editingHomebrewItemId, setEditingHomebrewItemId] = useState(null)
  const [showHomebrewItemForm, setShowHomebrewItemForm] = useState(false)
  const [showCompendiumForm, setShowCompendiumForm] = useState(false)
  const [editingCreatureId, setEditingCreatureId] = useState(null)
  const [compendiumForm, setCompendiumForm] = useState({
    name: '', type: 'Monster', size: '', armorClass: '', hp: '', speed: '', description: '',
  })

  const resetHomebrewItemForm = () => {
    setHomebrewItemForm({ name: '', category: 'weapon', damage: '', armorClass: '', weight: '', cost: '', description: '' })
    setEditingHomebrewItemId(null)
    setShowHomebrewItemForm(false)
  }

  const saveHomebrewItem = (event) => {
    event.preventDefault()
    const name = homebrewItemForm.name.trim()
    if (!name) return
    const item = {
      ...homebrewItemForm,
      name,
      damage: homebrewItemForm.damage.trim(),
      armorClass: homebrewItemForm.armorClass.trim(),
      weight: homebrewItemForm.weight.trim(),
      cost: homebrewItemForm.cost.trim(),
      description: homebrewItemForm.description.trim(),
      source: 'Homebrew',
      updatedAt: new Date().toISOString(),
    }
    if (editingHomebrewItemId !== null) {
      setHomebrewItems(prev => prev.map(entry => entry.id === editingHomebrewItemId ? { ...entry, ...item } : entry))
    } else {
      setHomebrewItems(prev => [...prev, { id: Date.now() + Math.random(), ...item, createdAt: new Date().toISOString() }])
    }
    resetHomebrewItemForm()
  }

  const editHomebrewItem = (item) => {
    setHomebrewItemForm({ name: item.name || '', category: item.category || 'gear', damage: item.damage || '', armorClass: item.armorClass || '', weight: item.weight || '', cost: item.cost || '', description: item.description || '' })
    setEditingHomebrewItemId(item.id)
    setShowHomebrewItemForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteHomebrewItem = (item) => {
    if (!window.confirm(`Hapus item Homebrew "${item.name}"?`)) return
    setHomebrewItems(prev => prev.filter(entry => entry.id !== item.id))
  }

  const resetCompendiumForm = () => {
    setCompendiumForm({
      name: '', type: 'Monster', size: '', armorClass: '', hp: '', speed: '', description: '',
    })
    setEditingCreatureId(null)
    setShowCompendiumForm(false)
  }

  const saveCompendiumCreature = (event) => {
    event.preventDefault()
    const name = compendiumForm.name.trim()
    if (!name) {
      alert('Nama Monster atau NPC wajib diisi.')
      return
    }

    const creatureData = {
      name,
      type: compendiumForm.type,
      size: compendiumForm.size.trim(),
      armorClass: compendiumForm.armorClass.trim(),
      hp: compendiumForm.hp.trim(),
      speed: compendiumForm.speed.trim(),
      description: compendiumForm.description.trim(),
      updatedAt: new Date().toISOString(),
    }

    if (editingCreatureId !== null) {
      setCreatures(prev => prev.map(creature =>
        creature.id === editingCreatureId
          ? { ...creature, ...creatureData }
          : creature
      ))
    } else {
      setCreatures(prev => [...prev, {
        id: Date.now() + Math.random(),
        ...creatureData,
        source: 'Homebrew',
        createdAt: new Date().toISOString(),
      }])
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

  const deleteCompendiumCreature = (creature) => {
    if (!window.confirm(`Hapus "${creature.name}" dari Kompendium?`)) return
    setCreatures(prev => prev.filter(item => item.id !== creature.id))
  }

  const filteredCompendiumCreatures = creatures.filter(creature => {
    const query = compendiumSearch.trim().toLowerCase()
    const matchesSearch = !query ||
      (creature.name || '').toLowerCase().includes(query) ||
      (creature.type || '').toLowerCase().includes(query) ||
      (creature.description || '').toLowerCase().includes(query)
    const type = (creature.type || '').toLowerCase()
    const matchesType = compendiumTypeFilter === 'all' ||
      (compendiumTypeFilter === 'monster' && type.includes('monster')) ||
      (compendiumTypeFilter === 'npc' && type.includes('npc'))
    return matchesSearch && matchesType
  })

const allEquipment = [...equipmentData, ...homebrewItems]

const page = pages[activePage]

const addMap = () => {
  const mapName = prompt('Masukkan nama peta:')

  if (!mapName || !mapName.trim()) return

  const newMap = {
    id: Date.now(),
    name: mapName.trim(),
    createdAt: new Date().toISOString(),
    image: null,
  }

  setMaps((prev) => [...prev, newMap])
}


const addCreature = () => {
  const creatureName = prompt('Masukkan nama Monster atau NPC:')

  if (!creatureName || !creatureName.trim()) return

  const creatureType = prompt('Ketik Monster atau NPC:')

  if (!creatureType || !creatureType.trim()) return

  const newCreature = {
    id: Date.now(),
    name: creatureName.trim(),
    type: creatureType.trim(),
    createdAt: new Date().toISOString(),
  }

  setCreatures((prev) => [...prev, newCreature])
}

const addEncounter = () => {
  const encounterName = prompt('Masukkan nama Encounter:')

  if (!encounterName || !encounterName.trim()) return

  const newEncounter = {
    id: Date.now(),
    name: encounterName.trim(),
    creatures: [],
currentTurn: 0,
round: 1,
    createdAt: new Date().toISOString(),
  }

  setEncounters((prev) => [...prev, newEncounter])
}

  function createCampaign(campaign) {
  const inviteCode = Math.random()
    .toString(36)
    .substring(2, 8)
    .toUpperCase()

  const newCampaign = {
    ...campaign,
    inviteCode
  }

  setCampaigns((previous) => [...previous, newCampaign])
  setShowModal(false)
  setActivePage('campaigns')
}

  if (selectedCampaign) {
  return (
    <CampaignWorkspace
      campaign={selectedCampaign}
      onBack={() => setSelectedCampaign(null)}
    />
  )
  } return (
    <div className="dm-layout">

      <aside className="dm-sidebar">

        <button
          className="nav-item"
          onClick={onBack}
        >
          ← Kembali ke Menu Utama
        </button>

        <div className="dm-brand">
          <span>✦</span>
          HEARTH & HEX
        </div>

        <div className="dm-profile">
          <span className="profile-icon">♜</span>
          <div>
            <strong>Master Permainan</strong>
            <small>Ruang Kerja DM</small>
          </div>
        </div>

        <nav className="dm-navigation">
          <span className="nav-heading">RUANG KERJA</span>

          {['overview', 'campaigns', 'maps'].map((key) => (
            <button
              key={key}
              className={`nav-item ${activePage === key ? 'active' : ''}`}
              onClick={() => setActivePage(key)}
            >
              {pages[key].icon} {pages[key].label}
            </button>
          ))}

          <span className="nav-heading">PERPUSTAKAAN & KONTEN</span>

          {['creatures', 'equipment', 'compendium', 'homebrew'].map((key) => (
            <button
              key={key}
              className={`nav-item ${activePage === key ? 'active' : ''}`}
              onClick={() => setActivePage(key)}
            >
              {pages[key].icon} {pages[key].label}
            </button>
          ))}
        </nav>

        <div className="dm-sidebar-footer">
          <span>✧</span>
          Duniamu, aturanmu.
        </div>
      </aside>

      <main className="dm-main">
        <header className="dm-topbar">
          <span>MASTER PERMAINAN / {page.label.toUpperCase()}</span>

          <button
            className="dm-create-button"
            onClick={() => setShowModal(true)}
          >
            + Kampanye Baru
          </button>
        </header>

        <section className="dm-content">
          <p className="dm-eyebrow">SELAMAT DATANG, PENCERITA</p>

          <h1>{page.heading}</h1>

          <p className="dm-description">
            {page.description}
          </p>

          
{activePage === 'campaigns' && campaigns.length > 0 ? (
  <div className="campaign-list">
    {campaigns.map((campaign) => (
      <article className="campaign-card" key={campaign.id}>
        <div className="campaign-card-header">
          <span className="campaign-icon">✧</span>
          <small>{campaign.system}</small>
        </div>

        <h2>{campaign.name}</h2>
        <p>{campaign.description || 'Belum ada deskripsi.'}</p>
        <div className="campaign-player-count">
  ♟ {getCampaignPlayerCount(campaign.id)} Pemain
</div>
<div className="campaign-invite-code">
  <span>KODE UNDANGAN</span>
  <strong>{campaign.inviteCode || 'BELUM TERSEDIA'}</strong>
  <button
  type="button"
  className="copy-invite-button"
  onClick={() => {
    navigator.clipboard.writeText(campaign.inviteCode)
    alert('Kode undangan berhasil disalin!')
  }}
>
  Salin Kode
</button>
</div>
        <div className="campaign-card-footer">
          <span>
            Dibuat {new Date(campaign.createdAt).toLocaleDateString('id-ID')}
          </span>

          <button
            className="campaign-open-button"
            onClick={() => setSelectedCampaign(campaign)}
          >
            Buka Campaign →
          </button>
          <button
  className="player-remove"
  onClick={() => {
    const confirmed = window.confirm(
      `Yakin ingin menghapus campaign "${campaign.name}"?`
    )

    if (!confirmed) return

    
const campaignDataKeys = [
  `hearthhex_players_${campaign.id}`,
  `hearthhex_campaign_maps_${campaign.id}`,
  `hearthhex_campaign_creatures_${campaign.id}`,
  `hearthhex_campaign_encounters_${campaign.id}`,
  `hearthhex_dm_notes_${campaign.id}`,
]

campaignDataKeys.forEach(key => {
  localStorage.removeItem(key)
})

setSelectedCampaign(null)

    setCampaigns((prev) =>
      prev.filter((item) => item.id !== campaign.id)
    )
  }}
>
  🗑 Hapus Campaign
</button>
        </div>
      </article>
    ))}
  </div>

) : activePage === 'maps' ? (
  <div className="campaign-list">
    <button
      className="dm-create-button"
      onClick={addMap}
    >
      + Tambah Peta
    </button>
    {maps.map((map) => (
      <article className="campaign-card" key={map.id}>
        <div className="campaign-card-header">
          <span className="campaign-icon">▧</span>
          <small>PETA CAMPAIGN</small>
        </div>

        <h2>{map.name}</h2>

        <p>
          Dibuat {new Date(map.createdAt).toLocaleDateString('id-ID')}
        </p>

        <button
          className="campaign-open-button"
          onClick={() => alert(`Peta ${map.name} akan dikembangkan berikutnya.`)}
        >
          Buka Peta →
        </button>

        <button
          className="player-remove"
          onClick={() => {
            if (window.confirm(`Hapus peta "${map.name}"?`)) {
              setMaps((prev) =>
                prev.filter((item) => item.id !== map.id)
              )
            }
          }}
        >
          Hapus
        </button>
      </article>
    ))}
  </div>

) : activePage === 'encounters' && encounters.length > 0 ? (
  <div className="campaign-list">
    {encounters.map((encounter) => (
      <article className="campaign-card" key={encounter.id}>
        <div className="campaign-card-header">
          <span className="campaign-icon">⚔️</span>
          <small>ENCOUNTER</small>
        </div>

      
<h2>{encounter.name}</h2>
<p>Persiapan pertarungan campaign.</p>


<button
  className="campaign-open-button"
  onClick={() => {
    if (creatures.length === 0) {
      alert('Belum ada Monster atau NPC. Buat dulu di Makhluk & NPC.')
      return
    }

    const choices = creatures
      .map((creature, index) =>
        `${index + 1}. ${creature.name} (${creature.type})`
      )
      .join('\n')

    const choice = prompt(
      `Pilih monster yang ingin ditambahkan:\n${choices}`
    )

    if (choice === null || choice.trim() === '') return

    const selected = creatures[Number(choice) - 1]

    if (!selected) {
      alert('Pilihan tidak valid.')
      return
    }

    setEncounters((prev) =>
      prev.map((item) =>
        item.id === encounter.id
          ? {
              ...item,
              creatures: [
                ...item.creatures,
                {
                  ...selected,
                  id: Date.now() + Math.random(),
                  hp: 10,
                  maxHp: 10,
                  initiative: 0,
                  statusEffects: [],
                },
              ],
            }
          : item
      )
    )
  }}
>
  + Tambah Monster
</button>



<div>
  <h3>Peserta Aktif</h3>

  {[...encounter.creatures]
    .filter((c) => Number(c.hp) > 0)
    .sort((a, b) => (Number(b.initiative) || 0) - (Number(a.initiative) || 0))
    .map((creature) => (
      <div key={creature.id}>
        <p>
          ♟ {creature.name}
          {encounter.creatures.filter((c) => c.name === creature.name).length > 1
            ? ` ${encounter.creatures.filter((c) => c.name === creature.name).findIndex((c) => c.id === creature.id) + 1}`
            : ''}
          ({creature.type})
        </p>

        <p>HP: {creature.hp}/{creature.maxHp}</p>

        <button
          onClick={() => {
            const damage = Number(prompt('Masukkan jumlah damage:'))
            if (!Number.isFinite(damage) || damage <= 0) return

            setEncounters((prev) =>
              prev.map((item) =>
                item.id === encounter.id
                  ? {
                      ...item,
                      creatures: item.creatures.map((c) =>
                        c.id === creature.id
                          ? { ...c, hp: Math.max(0, Number(c.hp) - damage) }
                          : c
                      ),
                    }
                  : item
              )
            )
          }}
        >
          - Damage
        </button>

        <button
          onClick={() => {
            const heal = Number(prompt('Masukkan jumlah healing:'))
            if (!Number.isFinite(heal) || heal <= 0) return

            setEncounters((prev) =>
              prev.map((item) =>
                item.id === encounter.id
                  ? {
                      ...item,
                      creatures: item.creatures.map((c) =>
                        c.id === creature.id
                          ? { ...c, hp: Math.min(Number(c.maxHp), Number(c.hp) + heal) }
                          : c
                      ),
                    }
                  : item
              )
            )
          }}
        >
          + Healing
        </button>

        <div>
          <p>Status Effect:</p>

          {(creature.statusEffects || []).map((status) => (
            <span key={status}>
              {status}
              <button
                onClick={() => {
                  setEncounters((prev) =>
                    prev.map((item) =>
                      item.id === encounter.id
                        ? {
                            ...item,
                            creatures: item.creatures.map((c) =>
                              c.id === creature.id
                                ? {
                                    ...c,
                                    statusEffects: (c.statusEffects || []).filter(
                                      (effect) => effect !== status
                                    ),
                                  }
                                : c
                            ),
                          }
                        : item
                    )
                  )
                }}
              >
                ×
              </button>
            </span>
          ))}

          <select
            defaultValue=""
            onChange={(e) => {
              const selectedStatus = e.target.value
              if (!selectedStatus) return

              setEncounters((prev) =>
                prev.map((item) =>
                  item.id === encounter.id
                    ? {
                        ...item,
                        creatures: item.creatures.map((c) =>
                          c.id === creature.id
                            ? {
                                ...c,
                                statusEffects: (c.statusEffects || []).includes(selectedStatus)
                                  ? c.statusEffects
                                  : [...(c.statusEffects || []), selectedStatus],
                              }
                            : c
                        ),
                      }
                    : item
                )
              )

              e.target.value = ''
            }}
          >
            <option value="">+ Tambah Status</option>
            <option value="Poisoned">Poisoned</option>
            <option value="Stunned">Stunned</option>
            <option value="Frightened">Frightened</option>
            <option value="Prone">Prone</option>
            <option value="Unconscious">Unconscious</option>
            <option value="Restrained">Restrained</option>
          </select>
        </div>

        <label>
          Initiative:
          <input
            type="number"
            value={creature.initiative ?? ''}
            onChange={(e) => {
              const value = e.target.value === '' ? '' : Number(e.target.value)

              setEncounters((prev) =>
                prev.map((item) =>
                  item.id === encounter.id
                    ? {
                        ...item,
                        creatures: item.creatures.map((c) =>
                          c.id === creature.id
                            ? { ...c, initiative: value }
                            : c
                        ),
                      }
                    : item
                )
              )
            }}
          />
        </label>

        <button
          onClick={() => {
            if (!confirm(`Hapus ${creature.name} dari Encounter?`)) return

            setEncounters((prev) =>
              prev.map((item) =>
                item.id === encounter.id
                  ? {
                      ...item,
                      creatures: item.creatures.filter((c) => c.id !== creature.id),
                    }
                  : item
              )
            )
          }}
        >
          🗑 Hapus
        </button>
      </div>
    ))}
</div>

<div>
  <h3>Defeated</h3>

  {encounter.creatures.filter((c) => Number(c.hp) <= 0).length === 0 ? (
    <p>Belum ada peserta yang Defeated.</p>
  ) : (
    encounter.creatures
      .filter((c) => Number(c.hp) <= 0)
      .map((creature) => (
        <div key={creature.id}>
          <span>
            ☠ {creature.name}
            {encounter.creatures.filter((c) => c.name === creature.name).length > 1
              ? ` ${encounter.creatures.filter((c) => c.name === creature.name).findIndex((c) => c.id === creature.id) + 1}`
              : ''}
            ({creature.type}) — Defeated
          </span>

          <span> HP: {creature.hp}/{creature.maxHp} </span>

          <button
            onClick={() => {
              const heal = Number(prompt('Masukkan jumlah healing untuk membangkitkan:'))
              if (!Number.isFinite(heal) || heal <= 0) return

              setEncounters((prev) =>
                prev.map((item) =>
                  item.id === encounter.id
                    ? {
                        ...item,
                        creatures: item.creatures.map((c) =>
                          c.id === creature.id
                            ? { ...c, hp: Math.min(Number(c.maxHp), Number(c.hp) + heal) }
                            : c
                        ),
                      }
                    : item
                )
              )
            }}
          >
            + Bangkitkan
          </button>

          <button
            onClick={() => {
              if (!confirm(`Hapus ${creature.name} dari Encounter?`)) return

              setEncounters((prev) =>
                prev.map((item) =>
                  item.id === encounter.id
                    ? {
                        ...item,
                        creatures: item.creatures.filter((c) => c.id !== creature.id),
                      }
                    : item
                )
              )
            }}
          >
            🗑 Hapus
          </button>
        </div>
      ))
  )}
</div>


<div>
  <p>Ronde: {encounter.round || 1}</p>

  
<p>
  Giliran Aktif: {
    (() => {
      const all = [...encounter.creatures].sort(
        (a, b) => (b.initiative || 0) - (a.initiative || 0)
      )

      const active = all.filter((c) => Number(c.hp) > 0)

      if (active.length === 0) return 'Tidak ada peserta aktif'

      let current = active.find(
        (c) => c.id === encounter.currentTurnId
      )

      if (!current) {
        current = active[encounter.currentTurn || 0] || active[0]
      }

      const sameName = encounter.creatures.filter(
        (c) => c.name === current.name
      )

      const label = sameName.length > 1
        ? ` ${sameName.findIndex((c) => c.id === current.id) + 1}`
        : ''

      return `${current.name}${label}`
    })()
  }
</p>





<button
  className="campaign-open-button"
  onClick={() => {
    setEncounters((prev) =>
      prev.map((item) => {
        if (item.id !== encounter.id) return item

        const all = [...item.creatures].sort(
          (a, b) => (b.initiative || 0) - (a.initiative || 0)
        )

        if (all.length === 0 || !all.some((c) => Number(c.hp) > 0)) {
          return {
            ...item,
            currentTurn: 0,
            currentTurnId: null,
          }
        }

        let currentPosition = all.findIndex(
          (c) => c.id === item.currentTurnId
        )

        if (currentPosition < 0) {
          const active = all.filter((c) => Number(c.hp) > 0)
          const legacyIndex = Math.min(
            Number(item.currentTurn) || 0,
            active.length - 1
          )
          currentPosition = all.findIndex(
            (c) => c.id === active[legacyIndex].id
          )
        }

        for (let i = 1; i <= all.length; i++) {
          const nextPosition = (currentPosition + i) % all.length
          const nextCreature = all[nextPosition]

          if (Number(nextCreature.hp) > 0) {
            const wrapped = nextPosition <= currentPosition

            return {
              ...item,
              currentTurnId: nextCreature.id,
              currentTurn: all
                .filter((c) => Number(c.hp) > 0)
                .findIndex((c) => c.id === nextCreature.id),
              round: wrapped
                ? (item.round || 1) + 1
                : (item.round || 1),
            }
          }
        }

        return item
      })
    )
  }}
>
  Giliran Berikutnya →
</button>


</div>


        <button
          className="player-remove"
          onClick={() => {
            if (window.confirm(`Hapus "${encounter.name}"?`)) {
              setEncounters((prev) =>
                prev.filter((item) => item.id !== encounter.id)
              )
            }
          }}
        >
          Hapus
        </button>
      </article>
    ))}
  </div>

 ) : activePage === 'homebrew' ? (
  <section className="compendium-page">
    <div className="compendium-toolbar">
      <div><span className="compendium-kicker">KREASI DM</span><h2>Homebrew</h2><p>Buat dan kelola Monster serta NPC buatanmu. Data ini tetap dapat digunakan dalam Encounter.</p></div>
      <button className="campaign-open-button" onClick={() => homebrewKind === 'creatures' ? (showCompendiumForm ? resetCompendiumForm() : setShowCompendiumForm(true)) : (showHomebrewItemForm ? resetHomebrewItemForm() : setShowHomebrewItemForm(true))}>{homebrewKind === 'creatures' ? (showCompendiumForm ? 'Tutup Form' : '+ Buat Homebrew') : (showHomebrewItemForm ? 'Tutup Form' : '+ Buat Item')}</button>
    </div>
    <div className="compendium-section-tabs" role="tablist" aria-label="Jenis Homebrew">
      <button className={homebrewKind === 'creatures' ? 'active' : ''} onClick={() => { setHomebrewKind('creatures'); resetHomebrewItemForm() }}>Monster & NPC</button>
      <button className={homebrewKind === 'equipment' ? 'active' : ''} onClick={() => { setHomebrewKind('equipment'); resetCompendiumForm() }}>Item Perlengkapan</button>
    </div>
    {homebrewKind === 'creatures' ? <>
    {showCompendiumForm && (
      <form className="compendium-form" onSubmit={saveCompendiumCreature}>
        <div className="compendium-form-heading"><h3>{editingCreatureId !== null ? 'Edit Homebrew' : 'Buat Monster / NPC'}</h3><p>Isi detail yang tersedia. Informasi lain bisa ditambahkan nanti.</p></div>
        <div className="compendium-form-grid">
          <label>Nama *<input value={compendiumForm.name} onChange={event => setCompendiumForm(prev => ({ ...prev, name: event.target.value }))} placeholder="Contoh: Penjaga Makam" required /></label>
          <label>Jenis<select value={compendiumForm.type} onChange={event => setCompendiumForm(prev => ({ ...prev, type: event.target.value }))}><option value="Monster">Monster</option><option value="NPC">NPC</option></select></label>
          <label>Ukuran<input value={compendiumForm.size} onChange={event => setCompendiumForm(prev => ({ ...prev, size: event.target.value }))} placeholder="Medium" /></label>
          <label>Armor Class<input value={compendiumForm.armorClass} onChange={event => setCompendiumForm(prev => ({ ...prev, armorClass: event.target.value }))} placeholder="15" /></label>
          <label>Hit Points<input value={compendiumForm.hp} onChange={event => setCompendiumForm(prev => ({ ...prev, hp: event.target.value }))} placeholder="27 (5d8 + 5)" /></label>
          <label>Speed<input value={compendiumForm.speed} onChange={event => setCompendiumForm(prev => ({ ...prev, speed: event.target.value }))} placeholder="30 ft." /></label>
        </div>
        <label className="compendium-description-field">Deskripsi & Catatan<textarea rows="4" value={compendiumForm.description} onChange={event => setCompendiumForm(prev => ({ ...prev, description: event.target.value }))} placeholder="Lore, kemampuan, perilaku, atau catatan khusus..." /></label>
        <div className="compendium-form-actions"><button type="button" className="compendium-cancel-button" onClick={resetCompendiumForm}>Batal</button><button type="submit" className="campaign-open-button">{editingCreatureId !== null ? 'Simpan Perubahan' : 'Simpan Homebrew'}</button></div>
      </form>
    )}
    <div className="compendium-filters">
      <input type="search" value={compendiumSearch} onChange={event => setCompendiumSearch(event.target.value)} placeholder="Cari Homebrew..." aria-label="Cari Homebrew" />
      <select value={compendiumTypeFilter} onChange={event => setCompendiumTypeFilter(event.target.value)} aria-label="Filter Homebrew"><option value="all">Semua</option><option value="monster">Monster</option><option value="npc">NPC</option></select>
    </div>
    <div className="compendium-result-count">Menampilkan {filteredCompendiumCreatures.length} dari {creatures.length} kreasi</div>
    {filteredCompendiumCreatures.length > 0 ? (
      <div className="campaign-list">{filteredCompendiumCreatures.map(creature => (
        <article className="campaign-card compendium-card" key={creature.id}>
          <div className="campaign-card-header"><span className="campaign-icon">{(creature.type || '').toLowerCase().includes('npc') ? '♙' : '♟'}</span><small>{creature.type || 'MAKHLUK'}</small></div>
          <h2>{creature.name}</h2><div className="compendium-stat-line">{creature.size && <span>{creature.size}</span>}{creature.armorClass && <span>AC {creature.armorClass}</span>}{creature.hp && <span>HP {creature.hp}</span>}{creature.speed && <span>Speed {creature.speed}</span>}</div>
          <p className="compendium-card-description">{creature.description || 'Belum ada deskripsi atau catatan.'}</p>
          <div className="compendium-card-footer"><span>{creature.source || 'Homebrew'}</span><div><button className="campaign-open-button" onClick={() => editCompendiumCreature(creature)}>Edit</button><button className="player-remove" onClick={() => deleteCompendiumCreature(creature)}>Hapus</button></div></div>
        </article>
      ))}</div>
    ) : (
      <div className="dm-empty-state compendium-empty"><span>✧</span><h2>{creatures.length ? 'Tidak ada kreasi yang cocok.' : 'Homebrew masih kosong.'}</h2><p>{creatures.length ? 'Coba ubah pencarian atau kategori.' : 'Buat Monster atau NPC pertamamu untuk memulai.'}</p><button onClick={() => setShowCompendiumForm(true)}>+ Buat Homebrew</button></div>
    )}
    </> : <>
      {showHomebrewItemForm && (
        <form className="compendium-form" onSubmit={saveHomebrewItem}>
          <div className="compendium-form-heading"><h3>{editingHomebrewItemId !== null ? 'Edit Item Homebrew' : 'Buat Item Perlengkapan'}</h3><p>Item buatan DM dapat berupa senjata, armor, tools, atau gear.</p></div>
          <div className="compendium-form-grid">
            <label>Nama *<input required value={homebrewItemForm.name} onChange={e => setHomebrewItemForm(prev => ({ ...prev, name: e.target.value }))} placeholder="Contoh: Pedang Bara" /></label>
            <label>Kategori<select value={homebrewItemForm.category} onChange={e => setHomebrewItemForm(prev => ({ ...prev, category: e.target.value }))}><option value="weapon">Senjata</option><option value="armor">Armor & Shield</option><option value="tool">Tools</option><option value="gear">Adventuring Gear</option></select></label>
            <label>Damage<input value={homebrewItemForm.damage} onChange={e => setHomebrewItemForm(prev => ({ ...prev, damage: e.target.value }))} placeholder="1d8 slashing" /></label>
            <label>Armor Class<input value={homebrewItemForm.armorClass} onChange={e => setHomebrewItemForm(prev => ({ ...prev, armorClass: e.target.value }))} placeholder="AC 16" /></label>
            <label>Berat<input value={homebrewItemForm.weight} onChange={e => setHomebrewItemForm(prev => ({ ...prev, weight: e.target.value }))} placeholder="3 lb." /></label>
            <label>Harga<input value={homebrewItemForm.cost} onChange={e => setHomebrewItemForm(prev => ({ ...prev, cost: e.target.value }))} placeholder="15 GP" /></label>
          </div>
          <label className="compendium-description-field">Deskripsi & Efek<textarea rows="4" value={homebrewItemForm.description} onChange={e => setHomebrewItemForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Jelaskan fungsi, efek, atau properti item..." /></label>
          <div className="compendium-form-actions"><button type="button" className="compendium-cancel-button" onClick={resetHomebrewItemForm}>Batal</button><button type="submit" className="campaign-open-button">Simpan Item</button></div>
        </form>
      )}
      <div className="compendium-filters"><input type="search" value={equipmentSearch} onChange={e => setEquipmentSearch(e.target.value)} placeholder="Cari item Homebrew..." aria-label="Cari item Homebrew" /><select value={equipmentFilter} onChange={e => setEquipmentFilter(e.target.value)}><option value="all">Semua Kategori</option><option value="weapon">Senjata</option><option value="armor">Armor & Shield</option><option value="tool">Tools</option><option value="gear">Adventuring Gear</option></select></div>
      <div className="compendium-result-count">Menampilkan {homebrewItems.filter(item => (equipmentFilter === 'all' || item.category === equipmentFilter) && item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())).length} dari {homebrewItems.length} item Homebrew</div>
      <div className="campaign-list">{homebrewItems.filter(item => (equipmentFilter === 'all' || item.category === equipmentFilter) && item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())).map(item => (
        <article className="campaign-card equipment-card" key={item.id}><div className="campaign-card-header"><span className="campaign-icon">{item.category === 'weapon' ? '⚔' : item.category === 'armor' ? '🛡' : '◇'}</span><small>{item.category}</small></div><h3>{item.name}</h3><div className="equipment-stat-grid">{item.damage && <span><small>Damage</small><strong>{item.damage}</strong></span>}{item.armorClass && <span><small>AC</small><strong>{item.armorClass}</strong></span>}{item.weight && <span><small>Berat</small><strong>{item.weight}</strong></span>}{item.cost && <span><small>Harga</small><strong>{item.cost}</strong></span>}</div>{item.description && <p className="equipment-properties">{item.description}</p>}<div className="compendium-card-footer"><span>Homebrew</span><div><button className="campaign-open-button" onClick={() => editHomebrewItem(item)}>Edit</button><button className="player-remove" onClick={() => deleteHomebrewItem(item)}>Hapus</button></div></div></article>
      ))}</div>
      {homebrewItems.length === 0 && <div className="dm-empty-state compendium-empty"><span>✧</span><h2>Belum ada item Homebrew.</h2><p>Buat perlengkapan khusus untuk duniamu.</p><button onClick={() => setShowHomebrewItemForm(true)}>+ Buat Item</button></div>}
    </>}
  </section>
 ) : activePage === 'compendium' ? (
  <section className="compendium-page">
    <div className="compendium-toolbar">
      <div><span className="compendium-kicker">ARSIP PENGETAHUAN</span><h2>Makhluk & NPC</h2><p>Katalog referensi makhluk untuk persiapan petualangan dan pertemuan.</p></div>
    </div>
    <div className="compendium-filters">
      <input
        type="search"
        value={compendiumSearch}
        onChange={event => setCompendiumSearch(event.target.value)}
        placeholder="Cari nama, jenis, atau deskripsi..."
        aria-label="Cari Kompendium"
      />
      <select
        value={compendiumTypeFilter}
        onChange={event => setCompendiumTypeFilter(event.target.value)}
        aria-label="Filter jenis makhluk"
      >
        <option value="all">Semua Entri</option>
        <option value="monster">Monster</option>
        <option value="npc">NPC</option>
      </select>
    </div>

    <div className="compendium-result-count">
      Menampilkan {filteredCompendiumCreatures.length} dari {creatures.length} entri
    </div>

    {filteredCompendiumCreatures.length > 0 ? (
      <div className="campaign-list">
        {filteredCompendiumCreatures.map(creature => (
          <article className="campaign-card compendium-card" key={creature.id}>
            <div className="campaign-card-header">
              <span className="campaign-icon">
                {(creature.type || '').toLowerCase().includes('npc') ? '♙' : '♟'}
              </span>
              <small>{creature.type || 'MAKHLUK'}</small>
            </div>
            <h2>{creature.name}</h2>
            <div className="compendium-stat-line">
              {creature.size && <span>{creature.size}</span>}
              {creature.armorClass && <span>AC {creature.armorClass}</span>}
              {creature.hp && <span>HP {creature.hp}</span>}
              {creature.speed && <span>Speed {creature.speed}</span>}
            </div>
            <p className="compendium-card-description">
              {creature.description || 'Belum ada deskripsi atau catatan.'}
            </p>
            <div className="compendium-card-footer">
              <span>{creature.source || 'Homebrew'}</span>
              <div><span className="compendium-readonly-label">Referensi</span></div>
            </div>
          </article>
        ))}
      </div>
    ) : (
      <div className="dm-empty-state compendium-empty">
        <span>◈</span>
        <h2>{creatures.length === 0 ? 'Kompendium masih kosong.' : 'Tidak ada entri yang cocok.'}</h2>
        <p>
          {creatures.length === 0
            ? 'Tambahkan monster atau NPC homebrew untuk mulai membangun koleksi referensi.'
            : 'Coba ubah kata pencarian atau filter jenis makhluk.'}
        </p>
        {creatures.length === 0 && (
          <button onClick={() => setShowCompendiumForm(true)}>+ Tambah Entri Pertama</button>
        )}
      </div>
    )}
    <p className="compendium-footnote">
      Kompendium berfungsi sebagai katalog referensi. Pengelolaan kreasi pribadi tersedia di menu Homebrew.
    </p>

  </section>
) : activePage === 'equipment' ? (
  <section className="compendium-page">
      <div className="equipment-library">
        <div className="compendium-toolbar equipment-heading">
          <div><span className="compendium-kicker">SRD 5.2.1</span><h2>Item Perlengkapan</h2><p>Katalog senjata, armor, tools, dan perlengkapan resmi serta Homebrew.</p></div>
          <span className="equipment-total">{allEquipment.length} item</span>
        </div>
        <div className="compendium-filters">
          <input type="search" value={equipmentSearch} onChange={event => setEquipmentSearch(event.target.value)} placeholder="Cari senjata atau armor..." aria-label="Cari perlengkapan" />
          <select value={equipmentFilter} onChange={event => setEquipmentFilter(event.target.value)} aria-label="Filter perlengkapan">
            <option value="all">Semua Perlengkapan</option><option value="weapon">Senjata</option><option value="armor">Armor & Shield</option><option value="tool">Tools</option><option value="gear">Adventuring Gear</option>
          </select>
        </div>
        <div className="compendium-result-count">Menampilkan {allEquipment.filter(item => (equipmentFilter === 'all' || item.category === equipmentFilter) && item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())).length} dari {allEquipment.length} item</div>
        <div className="equipment-grid">
          {allEquipment.filter(item => (equipmentFilter === 'all' || item.category === equipmentFilter) && item.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase())).map(item => (
            <article className="campaign-card equipment-card" key={item.id}>
              <div className="campaign-card-header"><span className="campaign-icon">{item.category === 'weapon' ? '⚔' : item.category === 'armor' ? '🛡' : item.category === 'tool' ? '⚒' : '◇'}</span><small>{item.weaponType || item.armorType || item.category} · {item.source || 'SRD 5.2.1'}</small></div>
              <h3>{item.name}</h3>
              <div className="equipment-stat-grid">
                {item.damage && <span><small>Damage</small><strong>{item.damage}</strong></span>}
                {item.armorClass && <span><small>AC</small><strong>{item.armorClass}</strong></span>}
                {item.mastery && <span><small>Mastery</small><strong>{item.mastery}</strong></span>}
                {item.weight && <span><small>Berat</small><strong>{item.weight}</strong></span>}
                {item.cost && <span><small>Harga</small><strong>{item.cost}</strong></span>}
              </div>
              {item.properties?.length > 0 && <p className="equipment-properties">{item.properties.join(' · ')}</p>}
              {item.stealth && <p className="equipment-properties">Stealth: {item.stealth}</p>}
              {item.description && <p className="equipment-properties">{item.description}</p>}
              {item.strength && <p className="equipment-properties">Syarat Strength: {item.strength}</p>}
            </article>
          ))}
        </div>
        <p className="compendium-footnote">Katalog menggabungkan perlengkapan SRD 5.2.1 dan item Homebrew buatan DM. Item Homebrew ditandai pada kartu. Integrasi inventory karakter menjadi tahap berikutnya.</p>
      </div>

  </section>
) : activePage === 'creatures' ? (
  <>
    <button
      className="campaign-open-button"
      onClick={addCreature}
    >
      + Tambah Makhluk
    </button>

    {creatures.length > 0 ? (
      <div className="campaign-list">
        {creatures.map((creature) => (
          <article className="campaign-card" key={creature.id}>
            <div className="campaign-card-header">
              <span className="campaign-icon">♟</span>
              <small>{creature.type.toUpperCase()}</small>
            </div>

            <h2>{creature.name}</h2>

            <p>Ditambahkan ke koleksi makhluk campaign.</p>

            <button
              className="player-remove"
              onClick={() => {
                if (window.confirm(`Hapus "${creature.name}"?`)) {
                  setCreatures((prev) =>
                    prev.filter((item) => item.id !== creature.id)
                  )
                }
              }}
            >
              Hapus
            </button>
          </article>
        ))}
      </div>
    ) : (
      <p>Belum ada makhluk. Tambahkan monster atau NPC pertamamu.</p>
    )}
  </>
) : (


  <div className="dm-empty-state">
    <span>{page.icon === '⌂' ? '✧' : page.icon}</span>

    <h2>{page.emptyTitle}</h2>

    <p>{page.emptyDescription}</p>

    
<button
  onClick={() => {
    if (activePage === 'maps') {
      addMap()
    } else if (activePage === 'creatures') {
      addCreature()
    } else if (activePage === 'encounters') {
      addEncounter()
    } else if (activePage === 'campaigns' || activePage === 'overview') {
      setShowModal(true)
    }
  }}
>
  + {page.action}
</button>

  </div>
)}

        </section>
      </main>

      {showModal && (
        <CreateCampaignModal
          onClose={() => setShowModal(false)}
          onCreate={createCampaign}
        />
      )}

    </div>
  )
}

export default DMLayout

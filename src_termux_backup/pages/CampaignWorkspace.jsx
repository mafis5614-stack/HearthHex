
// @ts-nocheck
import './CampaignWorkspace.css'
import { useEffect, useState } from 'react'
import CharacterSheet from '../components/CharacterSheet'

export default function CampaignWorkspace({ campaign, onBack }) {
  const campaignId = campaign?.id ?? 'unknown'

  const [activeTab, setActiveTab] = useState('overview')
  const [selectedPlayer, setSelectedPlayer] = useState(null)
  const [newPlayer, setNewPlayer] = useState('')

  // ==========================================
  // DATA PEMAIN
  // ==========================================

  const [players, setPlayers] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_players_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_players_${campaignId}`,
      JSON.stringify(players)
    )
  }, [players, campaignId])

  const addPlayer = () => {
    const name = newPlayer.trim()
    if (!name) return

    setPlayers(prev => [
      ...prev,
      {
        id: Date.now(),
        name,
        character: '',
      },
    ])

    setNewPlayer('')
  }

  const removePlayer = (id) => {
    if (!window.confirm('Hapus pemain ini dari Campaign?')) return
    setPlayers(prev => prev.filter(player => player.id !== id))
  }

  const updatePlayerCharacter = (id, character) => {
    setPlayers(prev =>
      prev.map(player =>
        player.id === id
          ? { ...player, character }
          : player
      )
    )
  }

  const saveCharacterSheet = (characterData) => {
    if (!selectedPlayer) return

    setPlayers(prev =>
      prev.map(player =>
        player.id === selectedPlayer.id
          ? {
              ...player,
              character: characterData.name,
              characterData,
            }
          : player
      )
    )

    setSelectedPlayer(null)
  }

  // ==========================================
  // DATA PETA GLOBAL DAN CAMPAIGN
  // ==========================================

  const [mapLibrary] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('hearthhex_maps')
      ) || []
    } catch {
      return []
    }
  })

  const [campaignMaps, setCampaignMaps] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_campaign_maps_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [selectedMapId, setSelectedMapId] = useState('')

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_campaign_maps_${campaignId}`,
      JSON.stringify(campaignMaps)
    )
  }, [campaignMaps, campaignId])

  const selectedMaps = mapLibrary.filter(map =>
    campaignMaps.some(id => String(id) === String(map.id))
  )

  const addMapToCampaign = () => {
    if (!selectedMapId) {
      alert('Pilih peta terlebih dahulu.')
      return
    }

    const selectedMap = mapLibrary.find(
      map => String(map.id) === String(selectedMapId)
    )

    if (!selectedMap) {
      alert('Peta tidak ditemukan di perpustakaan.')
      return
    }

    if (
      campaignMaps.some(
        id => String(id) === String(selectedMap.id)
      )
    ) {
      alert('Peta ini sudah ditambahkan ke Campaign.')
      return
    }

    setCampaignMaps(prev => [...prev, selectedMap.id])
    setSelectedMapId('')
  }

  const removeMapFromCampaign = (mapId) => {
    const map = mapLibrary.find(
      item => String(item.id) === String(mapId)
    )

    const confirmed = window.confirm(
      `Lepaskan peta "${map?.name || 'Peta'}" dari Campaign ini? Peta asli tetap tersimpan di perpustakaan.`
    )

    if (!confirmed) return

    setCampaignMaps(prev =>
      prev.filter(id => String(id) !== String(mapId))
    )
  }

  // ==========================================
  // DATA NPC DAN MAKHLUK
  // ==========================================

  const [creatureLibrary] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('hearthhex_creatures')
      ) || []
    } catch {
      return []
    }
  })

  const [campaignCreatures, setCampaignCreatures] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_campaign_creatures_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [selectedCreatureId, setSelectedCreatureId] = useState('')

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_campaign_creatures_${campaignId}`,
      JSON.stringify(campaignCreatures)
    )
  }, [campaignCreatures, campaignId])

  const selectedCreatures = creatureLibrary.filter(creature =>
    campaignCreatures.some(
      id => String(id) === String(creature.id)
    )
  )

  const availableCreatures = creatureLibrary.filter(creature =>
    !campaignCreatures.some(
      id => String(id) === String(creature.id)
    )
  )

  const addCreatureToCampaign = () => {
    if (!selectedCreatureId) {
      alert('Pilih Monster atau NPC terlebih dahulu.')
      return
    }

    const creature = creatureLibrary.find(
      item => String(item.id) === String(selectedCreatureId)
    )

    if (!creature) {
      alert('Makhluk tidak ditemukan di perpustakaan.')
      return
    }

    if (
      campaignCreatures.some(
        id => String(id) === String(creature.id)
      )
    ) {
      alert('Makhluk ini sudah ditambahkan ke Campaign.')
      return
    }

    setCampaignCreatures(prev => [...prev, creature.id])
    setSelectedCreatureId('')
  }

  const removeCreatureFromCampaign = (creatureId) => {
    const creature = creatureLibrary.find(
      item => String(item.id) === String(creatureId)
    )

    const confirmed = window.confirm(
      `Lepaskan "${creature?.name || 'Makhluk'}" dari Campaign ini? Data asli tetap tersimpan di perpustakaan.`
    )

    if (!confirmed) return

    setCampaignCreatures(prev =>
      prev.filter(id => String(id) !== String(creatureId))
    )
  }

  // ==========================================
  // ENCOUNTER CAMPAIGN
  // ==========================================

  const [campaignEncounters, setCampaignEncounters] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_campaign_encounters_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [encounterSelections, setEncounterSelections] = useState({})

  // ==========================================
  // CATATAN DM CAMPAIGN
  // ==========================================

  const [dmNotes, setDmNotes] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_dm_notes_${campaignId}`)
      ) || []
    } catch {
      return []
    }
  })

  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [editingNoteId, setEditingNoteId] = useState(null)

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_campaign_encounters_${campaignId}`,
      JSON.stringify(campaignEncounters)
    )
  }, [campaignEncounters, campaignId])

  useEffect(() => {
    localStorage.setItem(
      `hearthhex_dm_notes_${campaignId}`,
      JSON.stringify(dmNotes)
    )
  }, [dmNotes, campaignId])

  // Buat Encounter
  const createEncounter = () => {
    const name = prompt('Masukkan nama Encounter:')

    if (!name || !name.trim()) return

    const newEncounter = {
      id: Date.now(),
      name: name.trim(),
      creatures: [],
      currentTurnId: null,
      round: 1,
    }

    setCampaignEncounters(prev => [...prev, newEncounter])
  }

  // Hapus Encounter
  const deleteEncounter = (encounterId) => {
    const encounter = campaignEncounters.find(
      item => item.id === encounterId
    )

    if (!window.confirm(`Hapus Encounter "${encounter?.name}"?`)) return

    setCampaignEncounters(prev =>
      prev.filter(item => item.id !== encounterId)
    )
  }

  // Tambahkan peserta ke Encounter
  const addCreatureToEncounter = (encounterId) => {
    const creatureId = encounterSelections[encounterId]

    if (!creatureId) {
      alert('Pilih Monster atau NPC terlebih dahulu.')
      return
    }

    const creature = selectedCreatures.find(
      item => String(item.id) === String(creatureId)
    )

    if (!creature) {
      alert('Makhluk belum ditambahkan ke Campaign.')
      return
    }

    const participant = {
      ...creature,
      id: `${Date.now()}-${Math.random()}`,
      sourceCreatureId: creature.id,
      hp: 10,
      maxHp: 10,
      initiative: 0,
      statusEffects: [],
    }

    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: [...encounter.creatures, participant],
            }
          : encounter
      )
    )

    setEncounterSelections(prev => ({
      ...prev,
      [encounterId]: '',
    }))
  }

  // Perbarui peserta Encounter
  const updateEncounterParticipant = (
    encounterId,
    participantId,
    updater
  ) => {
    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: encounter.creatures.map(creature =>
                creature.id === participantId
                  ? updater(creature)
                  : creature
              ),
            }
          : encounter
      )
    )
  }

  // Nama tampilan peserta.
  // Kalau ada nama kembar, beri nomor berdasarkan urutan penambahan.
  const getParticipantName = (encounter, creature) => {
    const sameName = encounter.creatures.filter(
      item => item.name === creature.name
    )

    if (sameName.length <= 1) return creature.name

    const number = sameName.findIndex(
      item => item.id === creature.id
    ) + 1

    return `${creature.name} ${number}`
  }

  // Damage
  const damageParticipant = (encounterId, creature) => {
    const damage = Number(prompt('Masukkan jumlah damage:'))

    if (!Number.isFinite(damage) || damage <= 0) return

    updateEncounterParticipant(
      encounterId,
      creature.id,
      current => ({
        ...current,
        hp: Math.max(0, Number(current.hp) - damage),
      })
    )
  }

  // Healing
  const healParticipant = (encounterId, creature) => {
    const healing = Number(prompt('Masukkan jumlah healing:'))

    if (!Number.isFinite(healing) || healing <= 0) return

    updateEncounterParticipant(
      encounterId,
      creature.id,
      current => ({
        ...current,
        hp: Math.min(
          Number(current.maxHp),
          Number(current.hp) + healing
        ),
      })
    )
  }

  // Hapus peserta
  const removeEncounterParticipant = (encounterId, creature) => {
    if (!window.confirm(`Hapus ${getParticipantName(
      campaignEncounters.find(item => item.id === encounterId) || { creatures: [] },
      creature
    )} dari Encounter?`)) return

    setCampaignEncounters(prev =>
      prev.map(encounter =>
        encounter.id === encounterId
          ? {
              ...encounter,
              creatures: encounter.creatures.filter(
                item => item.id !== creature.id
              ),
              currentTurnId:
                encounter.currentTurnId === creature.id
                  ? null
                  : encounter.currentTurnId,
            }
          : encounter
      )
    )
  }

  // Tambah status effect
  const addStatusEffect = (encounterId, creatureId, status) => {
    if (!status) return

    updateEncounterParticipant(
      encounterId,
      creatureId,
      current => ({
        ...current,
        statusEffects: [
          ...new Set([
            ...(current.statusEffects || []),
            status,
          ]),
        ],
      })
    )
  }

  // Hapus status effect
  const removeStatusEffect = (encounterId, creatureId, status) => {
    updateEncounterParticipant(
      encounterId,
      creatureId,
      current => ({
        ...current,
        statusEffects: (current.statusEffects || []).filter(
          item => item !== status
        ),
      })
    )
  }

  // Giliran berikutnya
  const nextEncounterTurn = (encounterId) => {
    setCampaignEncounters(prev =>
      prev.map(encounter => {
        if (encounter.id !== encounterId) return encounter

        const active = [...encounter.creatures]
          .filter(creature => Number(creature.hp) > 0)
          .sort(
            (a, b) =>
              (Number(b.initiative) || 0) -
              (Number(a.initiative) || 0)
          )

        if (active.length === 0) {
          return {
            ...encounter,
            currentTurnId: null,
          }
        }

        const currentIndex = active.findIndex(
          creature => creature.id === encounter.currentTurnId
        )

        const nextIndex = currentIndex + 1

        if (currentIndex === -1) {
          return {
            ...encounter,
            currentTurnId: active[0].id,
          }
        }

        if (nextIndex >= active.length) {
          return {
            ...encounter,
            currentTurnId: active[0].id,
            round: (encounter.round || 1) + 1,
          }
        }

        return {
          ...encounter,
          currentTurnId: active[nextIndex].id,
        }
      })
    )
  }

  // ==========================================
  // ==========================================
  // FUNGSI CATATAN DM
  // ==========================================

  const saveDmNote = (event) => {
    event.preventDefault()
    const title = noteTitle.trim()
    const content = noteContent.trim()

    if (!title) {
      alert('Masukkan judul catatan.')
      return
    }

    if (editingNoteId !== null) {
      setDmNotes(prev =>
        prev.map(note =>
          note.id === editingNoteId
            ? { ...note, title, content, updatedAt: new Date().toISOString() }
            : note
        )
      )
    } else {
      setDmNotes(prev => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          title,
          content,
          createdAt: new Date().toISOString(),
        },
      ])
    }

    setNoteTitle('')
    setNoteContent('')
    setEditingNoteId(null)
  }

  const editDmNote = (note) => {
    setNoteTitle(note.title)
    setNoteContent(note.content || '')
    setEditingNoteId(note.id)
  }

  const deleteDmNote = (noteId) => {
    if (!window.confirm('Hapus catatan ini?')) return
    setDmNotes(prev => prev.filter(note => note.id !== noteId))

    if (editingNoteId === noteId) {
      setNoteTitle('')
      setNoteContent('')
      setEditingNoteId(null)
    }
  }

  const cancelNoteEdit = () => {
    setNoteTitle('')
    setNoteContent('')
    setEditingNoteId(null)
  }

  // MENU CAMPAIGN
  // ==========================================

  const menu = [
    { id: 'overview', label: 'Ringkasan' },
    { id: 'players', label: 'Pemain' },
    { id: 'maps', label: 'Peta' },
    { id: 'npcs', label: 'NPC & Makhluk' },
    { id: 'encounters', label: 'Pertemuan' },
    { id: 'notes', label: 'Catatan DM' },
  ]

  const activePage = menu.find(item => item.id === activeTab)

  // ==========================================
  // TAMPILAN
  // ==========================================

  return (
    <div className="campaign-workspace">
      <aside className="campaign-sidebar">
        <button className="campaign-back" onClick={onBack}>
          ← Kembali
        </button>

        <div className="campaign-workspace-brand">
          <span>✧</span>
          <div>
            <strong>HEARTH & HEX</strong>
            <small>CAMPAIGN WORKSPACE</small>
          </div>
        </div>

        <div className="campaign-workspace-title">
          <small>CAMPAIGN AKTIF</small>
          <h2>{campaign?.name || 'Campaign'}</h2>
        </div>

        <nav>
          {menu.map(item => (
            <button
              key={item.id}
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="campaign-workspace-main">
        <header className="campaign-workspace-topbar">
          <span>
            MASTER PERMAINAN / {activePage?.label.toUpperCase()}
          </span>
          <span className="campaign-status">
            ● CAMPAIGN AKTIF
          </span>
        </header>

        <section className="campaign-workspace-content">
          <small>RUANG KAMPANYE</small>
          <h1>{activePage?.label}</h1>

          {/* RINGKASAN */}
          {activeTab === 'overview' ? (
            <div className="campaign-overview">
              <h2>{campaign?.name}</h2>
              <p>
                {campaign?.description || 'Belum ada deskripsi campaign.'}
              </p>

              <div className="campaign-info">
                <span>Sistem Permainan</span>
                <strong>{campaign?.system || 'D&D 5e'}</strong>
              </div>
            </div>

          /* PEMAIN */
          ) : activeTab === 'players' ? (
            <div className="players-panel">
              <div className="players-heading">
                <div>
                  <h2>Daftar Pemain</h2>
                  <p>Kelola anggota party dalam Campaign ini.</p>
                </div>
                <span>{players.length} Pemain</span>
              </div>

              <form
                className="player-add-form"
                onSubmit={event => {
                  event.preventDefault()
                  addPlayer()
                }}
              >
                <input
                  type="text"
                  placeholder="Masukkan nama pemain..."
                  value={newPlayer}
                  onChange={event => setNewPlayer(event.target.value)}
                />

                <button type="submit">
                  + Tambah Pemain
                </button>
              </form>

              <div className="player-list">
                {players.length === 0 ? (
                  <div className="players-empty">
                    <span>♟</span>
                    <h3>Party masih kosong</h3>
                    <p>
                      Tambahkan pemain untuk memulai petualangan.
                    </p>
                  </div>
                ) : (
                  players.map(player => (
                    <article className="player-card" key={player.id}>
                      <div className="player-avatar">♟</div>

                      <div className="player-details">
                        <strong>{player.name}</strong>

                        <input
                          type="text"
                          placeholder="Nama karakter..."
                          value={player.character || ''}
                          onChange={event =>
                            updatePlayerCharacter(
                              player.id,
                              event.target.value
                            )
                          }
                        />
                      </div>

                      <button
                        type="button"
                        className="player-remove"
                        onClick={() => setSelectedPlayer(player)}
                      >
                        Character Sheet
                      </button>

                      <button
                        type="button"
                        className="player-remove"
                        onClick={() => removePlayer(player.id)}
                      >
                        Hapus
                      </button>
                    </article>
                  ))
                )}
              </div>
            </div>

          /* PETA */
          ) : activeTab === 'maps' ? (
            <div className="campaign-maps-panel">
              <div className="campaign-maps-heading">
                <div>
                  <h2>Peta Campaign</h2>
                  <p>
                    Pilih peta dari perpustakaan untuk digunakan dalam
                    petualangan ini.
                  </p>
                </div>
                <span>{selectedMaps.length} Peta</span>
              </div>

              {mapLibrary.length > 0 ? (
                <div className="campaign-map-picker">
                  <select
                    value={selectedMapId}
                    onChange={event => setSelectedMapId(event.target.value)}
                  >
                    <option value="">Pilih peta dari perpustakaan...</option>

                    {mapLibrary.map(map => (
                      <option key={map.id} value={map.id}>
                        {map.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={addMapToCampaign}
                  >
                    + Tambahkan ke Campaign
                  </button>
                </div>
              ) : (
                <div className="campaign-map-library-empty">
                  <span>▧</span>
                  <h3>Perpustakaan peta masih kosong</h3>
                  <p>
                    Tambahkan peta terlebih dahulu melalui menu Peta
                    di Dashboard DM.
                  </p>
                  <button type="button" onClick={onBack}>
                    Kembali ke Dashboard DM
                  </button>
                </div>
              )}

              <div className="campaign-map-list">
                {selectedMaps.length === 0 ? (
                  <div className="campaign-map-empty">
                    <span>🗺</span>
                    <h3>Belum ada peta di Campaign ini</h3>
                    <p>
                      Peta yang ditambahkan akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  selectedMaps.map(map => (
                    <article className="campaign-map-card" key={map.id}>
                      {map.image ? (
                        <img
                          className="campaign-map-image"
                          src={map.image}
                          alt={map.name}
                        />
                      ) : (
                        <div className="campaign-map-image-placeholder">
                          <span>▧</span>
                          <small>PRATINJAU BELUM TERSEDIA</small>
                        </div>
                      )}

                      <div className="campaign-map-card-info">
                        <div>
                          <small>PETA CAMPAIGN</small>
                          <h3>{map.name}</h3>
                        </div>

                        <button
                          type="button"
                          className="player-remove"
                          onClick={() => removeMapFromCampaign(map.id)}
                        >
                          Lepaskan
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>

          /* NPC DAN MAKHLUK */
          ) : activeTab === 'npcs' ? (
            <div className="campaign-maps-panel">
              <div className="campaign-maps-heading">
                <div>
                  <h2>NPC & Makhluk Campaign</h2>
                  <p>
                    Pilih Monster dan NPC dari perpustakaan global
                    untuk digunakan dalam Campaign ini.
                  </p>
                </div>
                <span>{selectedCreatures.length} Makhluk</span>
              </div>

              {creatureLibrary.length > 0 ? (
                <div className="campaign-map-picker">
                  <select
                    value={selectedCreatureId}
                    onChange={event =>
                      setSelectedCreatureId(event.target.value)
                    }
                  >
                    <option value="">Pilih makhluk dari perpustakaan...</option>

                    {availableCreatures.map(creature => (
                      <option key={creature.id} value={creature.id}>
                        {creature.name} ({creature.type})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={addCreatureToCampaign}
                    disabled={!selectedCreatureId}
                  >
                    + Tambahkan ke Campaign
                  </button>
                </div>
              ) : (
                <div className="campaign-map-library-empty">
                  <span>♙</span>
                  <h3>Perpustakaan makhluk masih kosong</h3>
                  <p>
                    Tambahkan Monster atau NPC terlebih dahulu melalui
                    menu Makhluk & NPC di Dashboard DM.
                  </p>
                  <button type="button" onClick={onBack}>
                    Kembali ke Dashboard DM
                  </button>
                </div>
              )}

              <div className="campaign-map-list">
                {selectedCreatures.length === 0 ? (
                  <div className="campaign-map-empty">
                    <span>♙</span>
                    <h3>Belum ada makhluk di Campaign ini</h3>
                    <p>
                      Makhluk yang ditambahkan akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  selectedCreatures.map(creature => (
                    <article
                      className="campaign-map-card"
                      key={creature.id}
                    >
                      <div className="campaign-map-card-info">
                        <div>
                          <small>{creature.type || 'MAKHLUK'}</small>
                          <h3>{creature.name}</h3>
                        </div>

                        <button
                          type="button"
                          className="player-remove"
                          onClick={() =>
                            removeCreatureFromCampaign(creature.id)
                          }
                        >
                          Lepaskan
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>

          /* ENCOUNTER */
          ) : activeTab === 'encounters' ? (
            <div className="campaign-maps-panel">
              <div className="campaign-maps-heading">
                <div>
                  <h2>Encounter Campaign</h2>
                  <p>
                    Persiapkan pertempuran khusus untuk Campaign ini.
                  </p>
                </div>
                <span>{campaignEncounters.length} Encounter</span>
              </div>

              <button type="button" onClick={createEncounter}>
                + Buat Encounter
              </button>

              {campaignEncounters.length === 0 ? (
                <div className="campaign-map-empty">
                  <span>⚔</span>
                  <h3>Belum ada Encounter</h3>
                  <p>
                    Buat Encounter pertama untuk Campaign ini.
                  </p>
                </div>
              ) : (
                <div className="campaign-map-list">
                  {campaignEncounters.map(encounter => {
                    const activeCreatures = [...encounter.creatures]
                      .filter(creature => Number(creature.hp) > 0)
                      .sort(
                        (a, b) =>
                          (Number(b.initiative) || 0) -
                          (Number(a.initiative) || 0)
                      )

                    const defeatedCreatures = encounter.creatures.filter(
                      creature => Number(creature.hp) <= 0
                    )

                    const currentCreature = activeCreatures.find(
                      creature => creature.id === encounter.currentTurnId
                    )

                    return (
                      <article
                        className="campaign-map-card"
                        key={encounter.id}
                      >
                        <div className="campaign-map-card-info">
                          <div>
                            <small>ENCOUNTER CAMPAIGN</small>
                            <h3>{encounter.name}</h3>
                            <p>
                              {encounter.creatures.length} Peserta
                            </p>
                          </div>

                          <button
                            type="button"
                            className="player-remove"
                            onClick={() => deleteEncounter(encounter.id)}
                          >
                            Hapus Encounter
                          </button>
                        </div>

                        {selectedCreatures.length > 0 ? (
                          <div className="campaign-map-picker">
                            <select
                              value={encounterSelections[encounter.id] || ''}
                              onChange={event =>
                                setEncounterSelections(prev => ({
                                  ...prev,
                                  [encounter.id]: event.target.value,
                                }))
                              }
                            >
                              <option value="">
                                Pilih makhluk Campaign...
                              </option>

                              {selectedCreatures.map(creature => (
                                <option
                                  key={creature.id}
                                  value={creature.id}
                                >
                                  {creature.name} ({creature.type})
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                addCreatureToEncounter(encounter.id)
                              }
                            >
                              + Tambah Peserta
                            </button>
                          </div>
                        ) : (
                          <p>
                            Tambahkan Monster atau NPC terlebih dahulu
                            melalui tab NPC & Makhluk.
                          </p>
                        )}

                        <h3>Peserta Aktif</h3>

                        {activeCreatures.length === 0 ? (
                          <p>Belum ada peserta aktif.</p>
                        ) : (
                          activeCreatures.map(creature => (
                            <div
                              className="campaign-map-card-info"
                              key={creature.id}
                            >
                              <div>
                                <strong>
                                  {getParticipantName(encounter, creature)}
                                </strong>
                                <p>{creature.type}</p>

                                <label>
                                  HP:
                                  <input
                                    type="number"
                                    min="0"
                                    max={creature.maxHp}
                                    value={creature.hp}
                                    onChange={event => {
                                      const value = Math.max(
                                        0,
                                        Math.min(
                                          Number(creature.maxHp),
                                          Number(event.target.value) || 0
                                        )
                                      )

                                      updateEncounterParticipant(
                                        encounter.id,
                                        creature.id,
                                        current => ({
                                          ...current,
                                          hp: value,
                                        })
                                      )
                                    }}
                                  />
                                  / {creature.maxHp}
                                </label>

                                <label>
                                  Initiative:
                                  <input
                                    type="number"
                                    value={creature.initiative}
                                    onChange={event =>
                                      updateEncounterParticipant(
                                        encounter.id,
                                        creature.id,
                                        current => ({
                                          ...current,
                                          initiative:
                                            Number(event.target.value) || 0,
                                        })
                                      )
                                    }
                                  />
                                </label>

                                <div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      damageParticipant(encounter.id, creature)
                                    }
                                  >
                                    - Damage
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      healParticipant(encounter.id, creature)
                                    }
                                  >
                                    + Healing
                                  </button>
                                </div>

                                <select
                                  defaultValue=""
                                  onChange={event => {
                                    addStatusEffect(
                                      encounter.id,
                                      creature.id,
                                      event.target.value
                                    )
                                    event.target.value = ''
                                  }}
                                >
                                  <option value="">+ Status Effect</option>
                                  <option value="Poisoned">Poisoned</option>
                                  <option value="Stunned">Stunned</option>
                                  <option value="Frightened">Frightened</option>
                                  <option value="Prone">Prone</option>
                                  <option value="Unconscious">Unconscious</option>
                                  <option value="Restrained">Restrained</option>
                                  <option value="Charmed">Charmed</option>
                                  <option value="Blinded">Blinded</option>
                                </select>

                                <p>
                                  Status:{' '}
                                  {(creature.statusEffects || []).length === 0
                                    ? '-'
                                    : creature.statusEffects.map(status => (
                                        <span key={status}>
                                          {status}{' '}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              removeStatusEffect(
                                                encounter.id,
                                                creature.id,
                                                status
                                              )
                                            }
                                          >
                                            ×
                                          </button>{' '}
                                        </span>
                                      ))}
                                </p>

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeEncounterParticipant(
                                      encounter.id,
                                      creature
                                    )
                                  }
                                >
                                  Hapus Peserta
                                </button>
                              </div>
                            </div>
                          ))
                        )}

                        <h3>Defeated</h3>

                        {defeatedCreatures.length === 0 ? (
                          <p>Belum ada peserta Defeated.</p>
                        ) : (
                          defeatedCreatures.map(creature => (
                            <div
                              className="campaign-map-card-info"
                              key={creature.id}
                            >
                              <div>
                                <strong>
                                  ☠ {getParticipantName(encounter, creature)}
                                </strong>
                                <p>
                                  HP: {creature.hp}/{creature.maxHp}
                                </p>

                                <button
                                  type="button"
                                  onClick={() =>
                                    healParticipant(encounter.id, creature)
                                  }
                                >
                                  + Bangkitkan
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeEncounterParticipant(
                                      encounter.id,
                                      creature
                                    )
                                  }
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          ))
                        )}

                        <hr />

                        <p>Ronde: {encounter.round || 1}</p>

                        <p>
                          Giliran Aktif:{' '}
                          {currentCreature
                            ? getParticipantName(encounter, currentCreature)
                            : 'Belum dimulai'}
                        </p>

                        <button
                          type="button"
                          onClick={() => nextEncounterTurn(encounter.id)}
                          disabled={activeCreatures.length === 0}
                        >
                          Giliran Berikutnya →
                        </button>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>

          /* CATATAN DM */
          ) : activeTab === 'notes' ? (
            <div className="dm-notes-panel">
              <div className="players-heading">
                <div>
                  <h2>Arsip Catatan DM</h2>
                  <p>
                    Simpan rahasia, petunjuk, lore, dan informasi petualangan.
                  </p>
                </div>
                <span>{dmNotes.length} Catatan</span>
              </div>

              <form className="dm-note-form" onSubmit={saveDmNote}>
                <h3>
                  {editingNoteId !== null ? 'Edit Catatan' : 'Catatan Baru'}
                </h3>
                <input
                  type="text"
                  placeholder="Judul catatan..."
                  value={noteTitle}
                  onChange={event => setNoteTitle(event.target.value)}
                />
                <textarea
                  placeholder="Tuliskan isi catatan DM di sini..."
                  value={noteContent}
                  onChange={event => setNoteContent(event.target.value)}
                  rows={6}
                />
                <div className="dm-note-actions">
                  <button type="submit">
                    {editingNoteId !== null ? 'Simpan Perubahan' : '+ Simpan Catatan'}
                  </button>
                  {editingNoteId !== null && (
                    <button
                      type="button"
                      className="player-remove"
                      onClick={cancelNoteEdit}
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="dm-note-list">
                {dmNotes.length === 0 ? (
                  <div className="campaign-placeholder">
                    <span>📜</span>
                    <h2>Belum Ada Catatan</h2>
                    <p>
                      Catatan rahasia dan informasi Campaign akan tersimpan di sini.
                    </p>
                  </div>
                ) : (
                  dmNotes.map(note => (
                    <article className="dm-note-card" key={note.id}>
                      <div className="dm-note-card-header">
                        <div>
                          <small>ARSIP CAMPAIGN</small>
                          <h3>{note.title}</h3>
                        </div>
                        <span>📜</span>
                      </div>
                      <p>{note.content || 'Tidak ada isi catatan.'}</p>
                      <small className="dm-note-date">
                        Diperbarui:{' '}
                        {new Date(note.updatedAt || note.createdAt).toLocaleDateString('id-ID')}
                      </small>
                      <div className="dm-note-actions">
                        <button type="button" onClick={() => editDmNote(note)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="player-remove"
                          onClick={() => deleteDmNote(note.id)}
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>

          /* PLACEHOLDER */
          ) : (
            <div className="campaign-placeholder">
              <span>✧</span>
              <h2>{activePage?.label}</h2>
              <p>
                Ruang ini akan kita bangun pada tahap berikutnya.
              </p>
            </div>
          )}
        </section>
      </main>

      {selectedPlayer && (
        <CharacterSheet
          player={selectedPlayer}
          onSave={saveCharacterSheet}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  )
}

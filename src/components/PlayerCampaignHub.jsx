import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import './PlayerCampaignHub.css'

const CATEGORIES = ['Lore', 'NPC', 'Quest', 'Lokasi', 'Item', 'Sesi']

function getMonsterCondition(hp, maxHp) {
  const cur = Number(hp) || 0
  const max = Math.max(1, Number(maxHp) || 1)
  if (cur <= 0) return { label: '☠ Tumbang', cls: 'phub-cond-dead' }
  const ratio = cur / max
  if (ratio <= 0.25) return { label: '🩸 Sekarat', cls: 'phub-cond-critical' }
  if (ratio <= 0.5) return { label: '🩹 Terluka', cls: 'phub-cond-injured' }
  return { label: '💚 Sehat', cls: 'phub-cond-healthy' }
}

export function PlayerHandoutsTab({ campaignId }) {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('ALL')
  const [openIds, setOpenIds] = useState({})
  const [linkHint, setLinkHint] = useState('')

  const loadSharedNotes = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('campaign_notes')
      .select('id, title, content, category, updated_at')
      .eq('campaign_id', campaignId)
      .eq('is_shared', true)
      .order('updated_at', { ascending: false })

    if (!error && data) {
      setNotes(data)
      if (data[0]) setOpenIds(prev => ({ ...prev, [data[0].id]: true }))
    }
    setLoading(false)
  }, [campaignId])

  useEffect(() => {
    loadSharedNotes()
  }, [loadSharedNotes])

  const handleLinkClick = (target) => {
    const found = notes.find(n => n.title.toLowerCase() === target.toLowerCase())
    if (found) {
      setSearch('')
      setFilterCat('ALL')
      setOpenIds(prev => ({ ...prev, [found.id]: true }))
      setLinkHint('')
    } else {
      setLinkHint(`Catatan "${target}" belum dibagikan oleh DM.`)
    }
  }

  const renderBody = (text) => {
    if (!text) return 'Tidak ada isi handout.'
    return text.split(/(\[\[[^\]]+\]\])/g).map((part, idx) => {
      const m = part.match(/^\[\[([^\]]+)\]\]$/)
      if (!m) return <span key={idx}>{part}</span>
      const label = m[1].trim()
      return (
        <button key={idx} type="button" className="phub-wikilink" onClick={() => handleLinkClick(label)}>
          [[{label}]]
        </button>
      )
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notes.filter(n => {
      if (filterCat !== 'ALL' && n.category !== filterCat) return false
      if (!q) return true
      return n.title.toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)
    })
  }, [notes, search, filterCat])

  return (
    <div className="phub-wrap">
      <div className="phub-head">
        <div>
          <h2>Handout &amp; Lore Party</h2>
          <p>Catatan cerita, quest, dan petunjuk yang dibagikan DM.</p>
        </div>
        <button type="button" className="phub-btn" onClick={loadSharedNotes}>↻ Refresh</button>
      </div>

      <div className="phub-toolbar">
        <input
          type="text"
          placeholder="Cari handout atau lore..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="ALL">Semua Kategori</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {linkHint && <div className="phub-toast">{linkHint}</div>}

      {loading ? (
        <p>Memuat handout...</p>
      ) : filtered.length === 0 ? (
        <div className="player-empty-state">
          <span>📜</span>
          <h2>Belum Ada Handout</h2>
          <p>DM belum membagikan catatan ke party di campaign ini.</p>
        </div>
      ) : (
        filtered.map(note => {
          const isOpen = Boolean(openIds[note.id])
          return (
            <article className="phub-card" key={note.id}>
              <button
                type="button"
                className="phub-acc-btn"
                onClick={() => setOpenIds(p => ({ ...p, [note.id]: !p[note.id] }))}
              >
                <div>
                  <span className="phub-badge">{note.category || 'Lore'}</span>
                  <strong>{note.title}</strong>
                </div>
                <span>{isOpen ? '▲' : '▼'}</span>
              </button>
              {isOpen && (
                <div className="phub-acc-body">
                  <div className="phub-scroll">{renderBody(note.content)}</div>
                </div>
              )}
            </article>
          )
        })
      )}
    </div>
  )
}
export function PlayerLiveEncounter({ campaignId }) {
  const [encounters, setEncounters] = useState([])
  const [loading, setLoading] = useState(true)

  const loadEncounters = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    const { data, error } = await supabase
      .from('encounters')
      .select('id, name, creatures, current_turn_id, round')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: false })

    if (!error && data) setEncounters(data)
    if (!silent) setLoading(false)
  }, [campaignId])

  useEffect(() => {
    loadEncounters(false)
    const timer = setInterval(() => loadEncounters(true), 8000)
    return () => clearInterval(timer)
  }, [loadEncounters])

  const getUnitLabel = (list, unit) => {
    const same = list.filter(i => i.name === unit.name)
    if (same.length <= 1) return unit.name
    return `${unit.name} #${same.findIndex(i => i.id === unit.id) + 1}`
  }

  return (
    <div className="phub-wrap">
      <div className="phub-head">
        <div>
          <h2>Live Encounter &amp; Giliran</h2>
          <p>Pantau urutan giliran, kondisi lawan, dan status efek.</p>
        </div>
        <button type="button" className="phub-btn" onClick={() => loadEncounters(false)}>↻ Sync</button>
      </div>

      {loading ? (
        <p>Memuat kondisi pertarungan...</p>
      ) : encounters.length === 0 ? (
        <div className="player-campaign-card">
          <p>Belum ada Encounter aktif dari DM di Campaign ini.</p>
        </div>
      ) : (
        encounters.map(enc => {
          const all = Array.isArray(enc.creatures) ? enc.creatures : []
          const active = [...all]
            .filter(c => Number(c.hp) > 0)
            .sort((a, b) => (Number(b.initiative) || 0) - (Number(a.initiative) || 0))
          const defeated = all.filter(c => Number(c.hp) <= 0)
          const activeTurn = active.find(c => c.id === enc.current_turn_id)

          return (
            <div className="player-campaign-card" key={enc.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="phub-head">
                <div>
                  <small>RONDE {enc.round || 1}</small>
                  <h3 style={{ margin: '2px 0 0' }}>{enc.name}</h3>
                </div>
              </div>

              <div className="phub-turn-banner">
                <div>
                  <small>GILIRAN SAAT INI</small>
                  <strong>{activeTurn ? getUnitLabel(all, activeTurn) : 'Menunggu DM memulai giliran'}</strong>
                </div>
                <span className="phub-badge">{active.length} Aktif</span>
              </div>

              {active.map(unit => {
                const isPlayer = unit.kind === 'player'
                const cond = getMonsterCondition(unit.hp, unit.maxHp)
                return (
                  <div key={unit.id} className={`phub-unit ${unit.id === enc.current_turn_id ? 'is-turn' : ''} ${isPlayer ? 'is-player' : ''}`}>
                    <div className="phub-unit-row">
                      <div>
                        <strong>{getUnitLabel(all, unit)}</strong>
                        <div style={{ fontSize: '0.76rem', color: '#a89980' }}>
                          Init {Number(unit.initiative) || 0} · {isPlayer ? `Party (HP ${unit.hp}/${unit.maxHp})` : unit.type || 'Lawan'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        {!isPlayer && <span className={`phub-cond ${cond.cls}`}>{cond.label}</span>}
                        {!isPlayer && unit.lootable && <span className="phub-loot-tag">💰 Bisa di-Loot</span>}
                      </div>
                    </div>

                    {Array.isArray(unit.statusEffects) && unit.statusEffects.length > 0 && (
                      <div className="phub-status-list">
                        {unit.statusEffects.map(st => <span key={st} className="phub-status-pill">{st}</span>)}
                      </div>
                    )}
                  </div>
                )
              })}

              {defeated.length > 0 && (
                <div style={{ borderTop: '1px solid rgba(196, 154, 82, 0.2)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <small style={{ color: '#FFCB74', letterSpacing: '0.08em' }}>TUMBANG ({defeated.length})</small>
                  {defeated.map(unit => (
                    <div key={unit.id} className="phub-unit-row" style={{ background: '#151310', padding: '7px 10px', borderRadius: 8 }}>
                      <span style={{ color: '#b5a78e', fontSize: '0.86rem' }}>☠ {getUnitLabel(all, unit)}</span>
                      {unit.kind !== 'player' && unit.lootable && (
                        <span className="phub-loot-tag">💰 Bisa di-Loot</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}

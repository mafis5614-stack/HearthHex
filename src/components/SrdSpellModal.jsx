import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const SCHOOLS = [
  'All', 'Abjuration', 'Conjuration', 'Divination',
  'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation',
]

export default function SrdSpellModal({ open, onClose, existingNames = [], onAddSpell }) {
  const [spells, setSpells] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [schoolFilter, setSchoolFilter] = useState('All')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    if (!open || !supabase) return
    let active = true
    setLoading(true)
    setError('')
    supabase
      .from('srd_spells')
      .select('*')
      .order('level', { ascending: true })
      .order('name', { ascending: true })
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setSpells(data || [])
        setLoading(false)
      })
    return () => { active = false }
  }, [open])

  const existingSet = useMemo(
    () => new Set(existingNames.map(n => String(n || '').trim().toLowerCase())),
    [existingNames]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return spells.filter(sp => {
      if (levelFilter !== 'all' && sp.level !== Number(levelFilter)) return false
      if (schoolFilter !== 'All' && sp.school !== schoolFilter) return false
      if (!q) return true
      return sp.name.toLowerCase().includes(q) ||
        (sp.classes || []).some(c => c.toLowerCase().includes(q))
    })
  }, [spells, search, levelFilter, schoolFilter])

  if (!open) return null

  return (
    <div className="ddb-modal-backdrop" onClick={onClose}>
      <div className="ddb-modal-card" style={{ maxHeight: '86vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="ddb-modal-header">
          <div>
            <h3>Database Spell SRD 5e</h3>
            <small>{filtered.length} spell ditemukan</small>
          </div>
          <button type="button" className="ddb-mini-btn" onClick={onClose}>Tutup</button>
        </div>
        <div style={{ display: 'grid', gap: '8px', marginBottom: '10px' }}>
          <input
            type="text"
            placeholder="Cari nama spell atau class (misal: Fireball, Cleric)..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(246, 246, 246, 0.14)', background: '#111111', color: '#F6F6F6' }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <select
              value={levelFilter}
              onChange={e => setLevelFilter(e.target.value)}
              style={{ padding: '8px', borderRadius: '8px', border: '1px solid rgba(246, 246, 246, 0.14)', background: '#111111', color: '#F6F6F6' }}
            >
              <option value="all">Semua Level</option>
              <option value="0">Cantrip (Lv 0)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => (
                <option key={l} value={String(l)}>Level {l}</option>
              ))}
            </select>
            <select
              value={schoolFilter}
              onChange={e => setSchoolFilter(e.target.value)}
              style={{ padding: '8px', borderRadius: '8px', border: '1px solid rgba(246, 246, 246, 0.14)', background: '#111111', color: '#F6F6F6' }}
            >
              {SCHOOLS.map(sc => (
                <option key={sc} value={sc}>{sc === 'All' ? 'Semua School' : sc}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ overflowY: 'auto', display: 'grid', gap: '8px', paddingRight: '2px' }}>
          {loading && <p className="ddb-empty-note">Memuat spell SRD...</p>}
          {error && <p className="ddb-empty-note" style={{ color: '#f87171' }}>Error: {error}</p>}
          {!loading && !error && filtered.length === 0 && (
            <p className="ddb-empty-note">Tidak ada spell yang cocok dengan filter.</p>
          )}
          {filtered.map(sp => {
            const added = existingSet.has(sp.name.toLowerCase())
            const isExpanded = expandedId === sp.id
            return (
              <div key={sp.id} style={{ border: '1px solid rgba(246, 246, 246, 0.14)', borderRadius: '10px', padding: '10px', background: '#1B1B1B' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div onClick={() => setExpandedId(isExpanded ? null : sp.id)} style={{ cursor: 'pointer', flex: 1 }}>
                    <strong style={{ display: 'block', color: '#F6F6F6' }}>{sp.name}</strong>
                    <small style={{ color: '#9E9E9E' }}>
                      {sp.level === 0 ? 'Cantrip' : `Lv ${sp.level}`} • {sp.school} • {sp.casting_time}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="ddb-mini-btn"
                    disabled={added}
                    onClick={() => onAddSpell(sp)}
                  >
                    {added ? 'Sudah Ada' : '+ Tambah'}
                  </button>
                </div>
                {isExpanded && (
                  <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(246, 246, 246, 0.14)', fontSize: '0.85rem', color: '#9E9E9E', display: 'grid', gap: '4px' }}>
                    <div><strong>Range:</strong> {sp.range} | <strong>Comp:</strong> {sp.components} | <strong>Dur:</strong> {sp.duration}</div>
                    {sp.classes?.length > 0 && <div><strong>Class:</strong> {sp.classes.join(', ')}</div>}
                    <p style={{ margin: '4px 0 0', lineHeight: 1.4 }}>{sp.description}</p>
                    {sp.higher_levels && <p style={{ margin: '2px 0 0', color: '#93c5fd' }}><em>Higher Levels: {sp.higher_levels}</em></p>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div></div>
  )
}

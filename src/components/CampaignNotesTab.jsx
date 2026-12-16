import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import './CampaignNotesTab.css'

const NOTE_CATEGORIES = ['Lore', 'NPC', 'Quest', 'Lokasi', 'Item', 'Sesi']

function extractWikiLinks(text) {
  const matches = String(text || '').matchAll(/\[\[([^\]]+)\]\]/g)
  const unique = new Set()
  for (const m of matches) {
    const clean = m[1].trim()
    if (clean) unique.add(clean)
  }
  return [...unique]
}

function mapNoteFromDb(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    title: row.title,
    content: row.content || '',
    category: row.category || 'Lore',
    isShared: Boolean(row.is_shared),
    linkedEntities: Array.isArray(row.linked_entities) ? row.linked_entities : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  }
}

export default function CampaignNotesTab({
  campaignId,
  selectedCreatures = [],
  selectedMaps = [],
  onNavigateTab,
}) {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('ALL')
  const [filterVis, setFilterVis] = useState('ALL')

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState('Lore')
  const [isShared, setIsShared] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [expandedIds, setExpandedIds] = useState({})
  const [quickLink, setQuickLink] = useState('')

  useEffect(() => {
    let active = true

    async function loadNotes() {
      setLoading(true)
      const { data, error } = await supabase
        .from('campaign_notes')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('updated_at', { ascending: false })

      if (!active) return
      if (error) {
        console.error('Gagal memuat catatan:', error)
        setLoading(false)
        return
      }
      setNotes((data || []).map(mapNoteFromDb))
      setLoading(false)
    }

    loadNotes()
    return () => {
      active = false
    }
  }, [campaignId])
  const linkableOptions = useMemo(() => {
    const list = []
    selectedCreatures.forEach(c => list.push({ label: `NPC/Monster: ${c.name}`, value: c.name }))
    selectedMaps.forEach(m => list.push({ label: `Peta: ${m.name}`, value: m.name }))
    return list
  }, [selectedCreatures, selectedMaps])

  const resetForm = () => {
    setTitle('')
    setContent('')
    setCategory('Lore')
    setIsShared(false)
    setEditingId(null)
    setQuickLink('')
  }

  const startEdit = (note) => {
    setEditingId(note.id)
    setTitle(note.title)
    setContent(note.content)
    setCategory(note.category)
    setIsShared(note.isShared)
  }

  const toggleExpand = (id) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const handleSave = async (event) => {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return

    const linked = extractWikiLinks(content)
    const nowIso = new Date().toISOString()

    if (editingId) {
      const { data, error } = await supabase
        .from('campaign_notes')
        .update({
          title: cleanTitle,
          content: content.trim(),
          category,
          is_shared: isShared,
          linked_entities: linked,
          updated_at: nowIso,
        })
        .eq('id', editingId)
        .select()
        .single()

      if (error) {
        alert('Gagal memperbarui catatan: ' + error.message)
        return
      }
      const mapped = mapNoteFromDb(data)
      setNotes(prev => prev.map(n => (n.id === editingId ? mapped : n)))
      setExpandedIds(prev => ({ ...prev, [mapped.id]: true }))
      resetForm()
      return
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase
      .from('campaign_notes')
      .insert({
        campaign_id: campaignId,
        user_id: user.id,
        title: cleanTitle,
        content: content.trim(),
        category,
        is_shared: isShared,
        linked_entities: linked,
      })
      .select()
      .single()

    if (error) {
      alert('Gagal menyimpan catatan: ' + error.message)
      return
    }
    const mapped = mapNoteFromDb(data)
    setNotes(prev => [mapped, ...prev])
    setExpandedIds(prev => ({ ...prev, [mapped.id]: true }))
    resetForm()
  }
  const handleDelete = async (note) => {
    if (!window.confirm(`Hapus catatan "${note.title}"?`)) return
    const { error } = await supabase.from('campaign_notes').delete().eq('id', note.id)
    if (error) {
      alert('Gagal menghapus catatan: ' + error.message)
      return
    }
    setNotes(prev => prev.filter(n => n.id !== note.id))
  }

  const handleWikiClick = (target) => {
    const low = target.toLowerCase()
    const targetNote = notes.find(n => n.title.toLowerCase() === low)
    if (targetNote) {
      setSearch('')
      setFilterCat('ALL')
      setExpandedIds(prev => ({ ...prev, [targetNote.id]: true }))
      return
    }
    if (selectedCreatures.some(c => c.name.toLowerCase() === low)) {
      onNavigateTab?.('npcs')
      return
    }
    if (selectedMaps.some(m => m.name.toLowerCase() === low)) {
      onNavigateTab?.('maps')
      return
    }
    setSearch(target)
  }

  const renderContentWithLinks = (text) => {
    if (!text) return 'Tidak ada isi catatan.'
    return text.split(/(\[\[[^\]]+\]\])/g).map((part, idx) => {
      const match = part.match(/^\[\[([^\]]+)\]\]$/)
      if (!match) return <span key={idx}>{part}</span>
      const label = match[1].trim()
      return (
        <button
          key={idx}
          type="button"
          className="note-wikilink"
          onClick={() => handleWikiClick(label)}
        >
          [[{label}]]
        </button>
      )
    })
  }

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notes.filter(n => {
      if (filterCat !== 'ALL' && n.category !== filterCat) return false
      if (filterVis === 'SHARED' && !n.isShared) return false
      if (filterVis === 'SECRET' && n.isShared) return false
      if (!q) return true
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.linkedEntities.some(e => e.toLowerCase().includes(q))
      )
    })
  }, [notes, search, filterCat, filterVis])

  return (
    <div className="dm-notes-panel">
      <div className="players-heading">
        <div>
          <h2>Catatan & Lore Campaign</h2>
          <p>Gunakan [[Nama NPC/Quest/Catatan]] untuk menautkan entitas ala Obsidian.</p>
        </div>
        <span>{notes.length} Catatan</span>
      </div>

      <form className="notes-editor-box" onSubmit={handleSave}>
        <div className="notes-editor-row">
          <input
            type="text"
            placeholder="Judul catatan..."
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />
          <select value={category} onChange={e => setCategory(e.target.value)}>
            {NOTE_CATEGORIES.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {linkableOptions.length > 0 && (
          <div className="notes-link-inserter">
            <select value={quickLink} onChange={e => setQuickLink(e.target.value)}>
              <option value="">Tautkan [[NPC / Monster / Peta]]...</option>
              {linkableOptions.map((opt, idx) => (
                <option key={idx} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              className="notes-btn"
              disabled={!quickLink}
              onClick={() => {
                if (!quickLink) return
                setContent(prev => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}[[${quickLink}]] `)
                setQuickLink('')
              }}
            >
              + Sisipkan
            </button>
          </div>
        )}

        <textarea
          placeholder="Tulis lore, petunjuk quest, atau rahasia DM di sini..."
          value={content}
          onChange={e => setContent(e.target.value)}
          rows={5}
        />

        <label className="notes-share-toggle">
          <input
            type="checkbox"
            checked={isShared}
            onChange={e => setIsShared(e.target.checked)}
          />
          Bagikan catatan ini ke pemain (Party Handout)
        </label>

        <div className="dm-note-actions">
          <button type="submit" className="notes-btn notes-btn-gold">
            {editingId ? 'Simpan Perubahan' : '+ Simpan Catatan'}
          </button>
          {editingId && (
            <button type="button" className="notes-btn notes-btn-danger" onClick={resetForm}>
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="notes-toolbar">
        <input
          type="text"
          placeholder="Cari judul, isi, atau [[tautan]]..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="ALL">Semua Kategori</option>
          {NOTE_CATEGORIES.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <select value={filterVis} onChange={e => setFilterVis(e.target.value)}>
          <option value="ALL">Semua Visibilitas</option>
          <option value="SECRET">Rahasia DM</option>
          <option value="SHARED">Dibagikan ke Party</option>
        </select>
      </div>

      {loading ? (
        <p>Memuat catatan...</p>
      ) : filteredNotes.length === 0 ? (
        <div className="campaign-placeholder">
          <span>📜</span>
          <h2>Belum Ada Catatan</h2>
          <p>Simpan lore, NPC, atau handout party di atas.</p>
        </div>
      ) : (
        <div className="notes-accordion-list">
          {filteredNotes.map(note => {
            const isOpen = Boolean(expandedIds[note.id])
            const backlinks = notes.filter(
              other =>
                other.id !== note.id &&
                other.linkedEntities.some(e => e.toLowerCase() === note.title.toLowerCase())
            )
            return (
              <article className="note-acc-card" key={note.id}>
                <button
                  type="button"
                  className="note-acc-header"
                  onClick={() => toggleExpand(note.id)}
                >
                  <div>
                    <div className="note-acc-badges">
                      <span className="note-badge">{note.category}</span>
                      <span className={`note-badge ${note.isShared ? 'is-shared' : ''}`}>
                        {note.isShared ? 'Dibagikan ke Party' : 'Rahasia DM'}
                      </span>
                    </div>
                    <strong>{note.title}</strong>
                  </div>
                  <span>{isOpen ? '▲' : '▼'}</span>
                </button>

                {isOpen && (
                  <div className="note-acc-body">
                    <div className="note-scroll-content">
                      {renderContentWithLinks(note.content)}
                    </div>

                    {(note.linkedEntities.length > 0 || backlinks.length > 0) && (
                      <div className="note-backlinks-box">
                        {note.linkedEntities.length > 0 && (
                          <div>Tautan keluar: {note.linkedEntities.join(', ')}</div>
                        )}
                        {backlinks.length > 0 && (
                          <div>Dipakai di: {backlinks.map(b => b.title).join(', ')}</div>
                        )}
                      </div>
                    )}

                    <div className="dm-note-actions">
                      <button type="button" className="notes-btn" onClick={() => startEdit(note)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="notes-btn notes-btn-danger"
                        onClick={() => handleDelete(note)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

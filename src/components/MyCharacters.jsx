import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import CharacterPdfImporter from './CharacterPdfImporter'
import DndCharacterSheet from './DndCharacterSheet'
import './MyCharacters.css'

export default function MyCharacters() {
  const [characters, setCharacters] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [message, setMessage] = useState('')
  const [importerKey, setImporterKey] = useState(0)

  async function loadCharacters() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setMessage('Silakan login kembali.')
      setLoading(false)
      return []
    }

    const { data, error } = await supabase
      .from('characters')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
      setLoading(false)
      return []
    }

    const list = data || []
    setCharacters(list)
    setLoading(false)
    return list
  }

  async function handleImport(result) {
    if (characters.length >= 3) {
      setMessage('Slot karakter penuh (maksimal 3). Hapus salah satu karakter terlebih dahulu.')
      setImporterKey(prev => prev + 1)
      return
    }

    const name =
      result.characterData?.identity?.name?.trim() ||
      result.formFields?.CharacterName?.trim() ||
      result.fileName?.replace(/\.pdf$/i, '') ||
      'Karakter Baru'

    setSaving(true)
    setMessage('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setSaving(false)
      setMessage('Silakan login kembali.')
      return
    }

    await supabase.from('campaign_characters').delete().eq('character_id', character.id)

    const { error } = await supabase
      .from('characters')
      .insert({
        user_id: user.id,
        name,
        character_data: result,
      })

    if (error) {
      setSaving(false)
      const lowerMsg = (error.message || '').toLowerCase()
      if (lowerMsg.includes('3') || lowerMsg.includes('limit') || lowerMsg.includes('maks')) {
        setMessage('Slot karakter penuh (maksimal 3). Hapus salah satu karakter terlebih dahulu.')
      } else {
        setMessage(error.message)
      }
      setImporterKey(prev => prev + 1)
      return
    }

    const list = await loadCharacters()
    setSaving(false)
    if (list[0]?.id) {
      setExpandedId(list[0].id)
    }
    setImporterKey(prev => prev + 1)
    setMessage('Karakter berhasil disimpan.')
  }

  async function deleteCharacter(character) {
    if (!window.confirm(`Hapus karakter "${character.name}"?`)) return
    setDeletingId(character.id)

    const { error } = await supabase
      .from('characters')
      .delete()
      .eq('id', character.id)

    setDeletingId(null)

    if (error) {
      setMessage(error.message)
      return
    }

    setCharacters(prev => prev.filter(item => item.id !== character.id))
    setExpandedId(prev => (prev === character.id ? null : prev))
    setImporterKey(prev => prev + 1)
    setMessage('Karakter berhasil dihapus.')
  }

  useEffect(() => {
    loadCharacters()
  }, [])

  return (
    <div className="mc-wrap">
      <div className="mc-header">
        <h4>Library Karakter</h4>
        <span className="mc-slot-pill">{characters.length} / 3 SLOT</span>
      </div>

      {loading ? (
        <p className="mc-empty">Memuat karakter...</p>
      ) : characters.length === 0 ? (
        <p className="mc-empty">Belum ada karakter. Import PDF dari D&amp;D Beyond di bawah.</p>
      ) : (
        <div className="mc-grid">
          {characters.map(character => {
            const data = character.character_data?.characterData
            const identity = data?.identity
            const displayName = identity?.name?.trim() || character.name
            const metaParts = [
              identity?.class,
              identity?.species,
              identity?.background,
            ].filter(Boolean)
            const isExpanded = expandedId === character.id

            return (
              <article key={character.id} className={`mc-card ${isExpanded ? 'is-open' : ''}`}>
                <div className="mc-card-row">
                  <div className="mc-identity">
                    <div className="mc-avatar">{displayName.charAt(0).toUpperCase()}</div>
                    <div className="mc-info">
                      <h3>{displayName}</h3>
                      <p>{metaParts.length > 0 ? metaParts.join(' · ') : 'Karakter D&D'}</p>
                    </div>
                  </div>

                  <div className="mc-actions">
                    {data && (
                      <button
                        type="button"
                        className={`mc-btn-sheet ${isExpanded ? 'is-active' : ''}`}
                        onClick={() => setExpandedId(prev => (prev === character.id ? null : character.id))}
                      >
                        {isExpanded ? 'Tutup' : 'Sheet'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="mc-btn-del"
                      disabled={deletingId === character.id}
                      onClick={() => deleteCharacter({ id: character.id, name: displayName })}
                    >
                      {deletingId === character.id ? '...' : 'Hapus'}
                    </button>
                  </div>
                </div>

                {isExpanded && data && (
                  <div className="mc-sheet-pane">
                    <DndCharacterSheet character={character} />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {saving && <p className="mc-notice">Menyimpan karakter...</p>}
      {message && <p className="mc-notice">{message}</p>}

      <CharacterPdfImporter
        key={importerKey}
        onImport={handleImport}
        resetToken={importerKey}
      />
    </div>
  )
}

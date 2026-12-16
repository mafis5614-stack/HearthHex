import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  buildInitialCampaignState,
  enrichInventoryItem,
} from '../lib/characterSheetUtils'
import './SendItemModal.css'

function buildInventoryPayload(item, qty) {
  const isHomebrew = (item.source || '').toLowerCase() === 'homebrew'
  const baseItem = {
    name: String(item.name || '').trim(),
    quantity: qty,
    category: item.category || 'gear',
    weaponType: item.weaponType || '',
    damage: item.damage || '',
    armorType: item.armorType || '',
    armorClass: item.armorClass || '',
    mastery: item.mastery || '',
    properties: Array.isArray(item.properties) ? item.properties : [],
    stealth: item.stealth || '',
    strength: item.strength || '',
        statType: item.statType || 'auto',
    magicBonus: Number.parseInt(String(item.magicBonus ?? 0), 10) || 0,
    rarity: item.rarity || 'Common',
    requiresAttunement: Boolean(item.requiresAttunement),
    weight: item.weight || '',
    cost: item.cost || '',
    description: item.description || '',
    source: isHomebrew ? 'Homebrew' : item.source || 'SRD 5.2.1',
    equipped: false,
    fromSrdSearch: true,
  }


  return isHomebrew ? baseItem : enrichInventoryItem(baseItem)
}

function SendItemModal({ item, campaigns = [], onClose }) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    () => campaigns[0]?.id || ''
  )
  const [characters, setCharacters] = useState([])
  const [selectedCharRowId, setSelectedCharRowId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [loadingChars, setLoadingChars] = useState(false)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    if (!selectedCampaignId && campaigns.length > 0) {
      setSelectedCampaignId(campaigns[0].id)
    }
  }, [campaigns, selectedCampaignId])

  useEffect(() => {
    let active = true

    async function fetchCampaignCharacters() {
      if (!selectedCampaignId) {
        setCharacters([])
        setSelectedCharRowId('')
        return
      }

      setLoadingChars(true)
      setFeedback(null)

      const { data, error } = await supabase
        .from('campaign_characters')
        .select(
          'id, campaign_id, character_id, current_state, characters(id, name, user_id, character_data)'
        )
        .eq('campaign_id', selectedCampaignId)

      if (!active) return

      if (error) {
        console.error('Gagal memuat karakter campaign:', error)
        setCharacters([])
        setSelectedCharRowId('')
        setFeedback({
          type: 'error',
          text: 'Gagal memuat daftar karakter pemain: ' + error.message,
        })
        setLoadingChars(false)
        return
      }

      const validRows = (data || []).filter(row => row.characters)
      setCharacters(validRows)
      setSelectedCharRowId(validRows[0]?.id || '')
      setLoadingChars(false)
    }

    fetchCampaignCharacters()
    return () => {
      active = false
    }
  }, [selectedCampaignId])

  if (!item) return null

  const adjustQty = (delta) => {
    setQuantity(prev => {
      const next = (Number(prev) || 1) + delta
      return Math.max(1, Math.min(99, next))
    })
  }

  const handleSend = async (event) => {
    event.preventDefault()
    if (sending) return

    const targetRow = characters.find(row => row.id === selectedCharRowId)
    if (!targetRow) {
      setFeedback({
        type: 'error',
        text: 'Pilih karakter pemain tujuan terlebih dahulu.',
      })
      return
    }

    const qty = Math.max(1, Math.min(99, Number.parseInt(quantity, 10) || 1))
    const cleanName = String(item.name || '').trim()
    const currentState = targetRow.current_state || {}

    const baseInventory = Array.isArray(currentState.inventory)
      ? currentState.inventory.map(enrichInventoryItem)
      : buildInitialCampaignState(targetRow).inventory

    const existingIndex = baseInventory.findIndex(
      inv => String(inv.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    )

    let nextInventory
    if (existingIndex >= 0) {
      nextInventory = baseInventory.map((inv, idx) => {
        if (idx !== existingIndex) return inv
        const prevQty = Number.parseInt(inv.quantity, 10)
        const safePrevQty = Number.isNaN(prevQty) ? 1 : prevQty
        return {
          ...inv,
          quantity: safePrevQty + qty,
        }
      })
    } else {
      nextInventory = [...baseInventory, buildInventoryPayload(item, qty)]
    }

    const nextState = {
      ...currentState,
      inventory: nextInventory,
    }

    setSending(true)
    setFeedback(null)

    const { error } = await supabase
      .from('campaign_characters')
      .update({
        current_state: nextState,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetRow.id)

    setSending(false)

    if (error) {
      console.error('Gagal mengirim item ke inventory:', error)
      setFeedback({
        type: 'error',
        text: 'Gagal mengirim item: ' + error.message,
      })
      return
    }

    setCharacters(prev =>
      prev.map(row =>
        row.id === targetRow.id ? { ...row, current_state: nextState } : row
      )
    )

    const charName = targetRow.characters?.name || 'Karakter Pemain'
    setFeedback({
      type: 'success',
      text: `Terkirim ${qty}x ${cleanName} ke inventory ${charName}.`,
    })
  }

  return (
    <div className="send-item-backdrop" onClick={onClose}>
      <div
        className="send-item-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="send-item-title"
        onClick={event => event.stopPropagation()}
      >
        <div className="send-item-handle" aria-hidden="true" />

        <div className="send-item-header">
          <div>
            <span className="send-item-kicker">KIRIM PERLENGKAPAN</span>
            <h3 id="send-item-title">{item.name}</h3>
          </div>
          <button
            type="button"
            className="send-item-close"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            ✕
          </button>
        </div>

        <div className="send-item-summary">
          <span className="send-item-badge">
            {item.source || 'SRD 5.2.1'}
          </span>
          <span>{item.weaponType || item.armorType || item.category}</span>
          {item.damage && <span>• {item.damage}</span>}
          {item.armorClass && <span>• AC {item.armorClass}</span>}
        </div>

        {campaigns.length === 0 ? (
          <div className="send-item-empty">
            <p>Kamu belum memiliki campaign aktif. Buat campaign terlebih dahulu untuk mengirim item ke pemain.</p>
            <button type="button" className="campaign-open-button" onClick={onClose}>
              Mengerti
            </button>
          </div>
        ) : (
          <form className="send-item-form" onSubmit={handleSend}>
            <label className="send-item-field">
              <span>Pilih Campaign</span>
              <select
                value={selectedCampaignId}
                onChange={event => setSelectedCampaignId(event.target.value)}
                disabled={sending}
              >
                {campaigns.map(camp => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="send-item-field">
              <span>Pilih Karakter Pemain</span>
              {loadingChars ? (
                <div className="send-item-status">Memuat daftar karakter...</div>
              ) : characters.length === 0 ? (
                <div className="send-item-status">
                  Belum ada pemain yang memilih karakter di campaign ini.
                </div>
              ) : (
                <select
                  value={selectedCharRowId}
                  onChange={event => setSelectedCharRowId(event.target.value)}
                  disabled={sending}
                >
                  {characters.map(row => (
                    <option key={row.id} value={row.id}>
                      {row.characters?.name || 'Karakter Tanpa Nama'}
                    </option>
                  ))}
                </select>
              )}
            </label>

            <div className="send-item-field">
              <span>Jumlah (Qty)</span>
              <div className="send-item-qty-row">
                <button
                  type="button"
                  className="send-item-qty-btn"
                  onClick={() => adjustQty(-1)}
                  disabled={sending || quantity <= 1}
                  aria-label="Kurangi jumlah"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={quantity}
                  onChange={event => setQuantity(event.target.value)}
                  disabled={sending}
                />
                <button
                  type="button"
                  className="send-item-qty-btn"
                  onClick={() => adjustQty(1)}
                  disabled={sending || quantity >= 99}
                  aria-label="Tambah jumlah"
                >
                  +
                </button>
              </div>
            </div>

            {feedback && (
              <div className={`send-item-feedback ${feedback.type}`}>
                {feedback.text}
              </div>
            )}

            <div className="send-item-actions">
              <button
                type="button"
                className="compendium-cancel-button"
                onClick={onClose}
                disabled={sending}
              >
                Tutup
              </button>
              <button
                type="submit"
                className="campaign-open-button"
                disabled={sending || loadingChars || characters.length === 0}
              >
                {sending ? 'Mengirim...' : 'Kirim Item'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default SendItemModal

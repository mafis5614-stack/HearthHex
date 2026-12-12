// @ts-nocheck
import './CreateCampaignModal.css'
import { useState } from 'react'

function CreateCampaignModal({ onClose, onCreate }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [system, setSystem] = useState('D&D 5e')

  function handleSubmit(event) {
    event.preventDefault()

    if (!name.trim()) return

    onCreate({
      id: Date.now(),
      name: name.trim(),
      description: description.trim(),
      system,
      createdAt: new Date().toISOString()
    })
  }

  return (
    <div className="campaign-modal-overlay">
      <form
        className="campaign-modal"
        onSubmit={handleSubmit}
      >
        <h2>Buat Kampanye Baru</h2>
        <p>Mulai bangun dunia petualanganmu.</p>

        <label>Nama Kampanye</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: The Lost Kingdom"
          required
        />

        <label>Deskripsi</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ceritakan sedikit tentang petualangan ini..."
          rows={4}
        />

        <label>Sistem Permainan</label>
        <select
          value={system}
          onChange={(e) => setSystem(e.target.value)}
        >
          <option value="D&D 5e">Dungeons & Dragons 5e</option>
        </select>

        <div className="campaign-modal-actions">
          <button type="button" onClick={onClose}>
            Batal
          </button>

          <button type="submit">
            Buat Kampanye
          </button>
        </div>
      </form>
    </div>
  )
}

export default CreateCampaignModal

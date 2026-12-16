import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './MapUploadModal.css'

const MAX_FILE_SIZE_MB = 10

export function mapRowFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    image: row.image_url || '',
    imageUrl: row.image_url || '',
    storagePath: row.storage_path || '',
    gridSize: Number.parseInt(String(row.grid_size ?? 50), 10) || 50,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function MapUploadModal({ initialMap = null, onClose, onSaved }) {
  const isEditing = Boolean(initialMap?.id)
  const [name, setName] = useState(initialMap?.name || '')
  const [description, setDescription] = useState(initialMap?.description || '')
  const [gridSize, setGridSize] = useState(initialMap?.gridSize || 50)
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(initialMap?.imageUrl || '')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!file) {
      setPreviewUrl(initialMap?.imageUrl || '')
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file, initialMap])

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0]
    if (!selected) return

    if (!selected.type.startsWith('image/')) {
      setErrorMsg('File harus berupa gambar (PNG, JPG, atau WEBP).')
      return
    }

    if (selected.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setErrorMsg(`Ukuran gambar maksimal ${MAX_FILE_SIZE_MB} MB.`)
      return
    }

    setErrorMsg('')
    setFile(selected)
    event.target.value = ''
    if (!name.trim()) {
      const baseName = selected.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ')
      setName(baseName)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (saving) return

    const cleanName = name.trim()
    if (!cleanName) {
      setErrorMsg('Nama peta wajib diisi.')
      return
    }

    if (!isEditing && !file) {
      setErrorMsg('Pilih gambar peta dari galeri atau penyimpanan terlebih dahulu.')
      return
    }

    setSaving(true)
    setErrorMsg('')

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) {
        throw new Error('Sesi login tidak ditemukan. Silakan login ulang.')
      }

      let imageUrl = initialMap?.imageUrl || ''
      let storagePath = initialMap?.storagePath || ''

      if (file) {
        const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const nextPath = `${user.id}/${Date.now()}_${safeFileName}`

        const bytes = await file.arrayBuffer();
        const uploadBlob = new Blob([bytes], { type: file.type || 'application/octet-stream' });

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('maps')
          .upload(nextPath, uploadBlob, { upsert: false })

        if (uploadError) {
          throw new Error('Gagal upload gambar peta: ' + uploadError.message)
        }

        const { data: publicUrlData } = supabase.storage
          .from('maps')
          .getPublicUrl(uploadData.path)

        imageUrl = publicUrlData.publicUrl
        const oldStoragePath = storagePath
        storagePath = uploadData.path

        if (isEditing && oldStoragePath) {
          await supabase.storage.from('maps').remove([oldStoragePath])
        }
      }

      const parsedGrid = Math.max(16, Math.min(200, Number.parseInt(gridSize, 10) || 50))
      const payload = {
        name: cleanName,
        description: description.trim(),
        image_url: imageUrl,
        storage_path: storagePath,
        grid_size: parsedGrid,
        updated_at: new Date().toISOString(),
      }

      if (isEditing) {
        const { data, error } = await supabase
          .from('maps')
          .update(payload)
          .eq('id', initialMap.id)
          .eq('user_id', user.id)
          .select()
          .single()

        if (error) throw new Error('Gagal memperbarui peta: ' + error.message)
        onSaved(mapRowFromDb(data), true)
      } else {
        const { data, error } = await supabase
          .from('maps')
          .insert({ ...payload, user_id: user.id })
          .select()
          .single()

        if (error) throw new Error('Gagal menyimpan peta: ' + error.message)
        onSaved(mapRowFromDb(data), false)
      }

      onClose()
    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Terjadi kesalahan saat menyimpan peta.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="map-modal-backdrop" onClick={onClose}>
      <div
        className="map-modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-modal-title"
        onClick={event => event.stopPropagation()}
      >
        <div className="map-modal-handle" aria-hidden="true" />

        <div className="map-modal-header">
          <div>
            <span className="map-modal-kicker">GLOBAL MAP LIBRARY</span>
            <h3 id="map-modal-title">
              {isEditing ? 'Edit Peta' : 'Unggah Peta Baru'}
            </h3>
          </div>
          <button
            type="button"
            className="map-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup modal"
          >
            ✕
          </button>
        </div>

        <form className="map-modal-form" onSubmit={handleSubmit}>
          <label className="map-file-dropzone">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              disabled={saving}
            />
            {previewUrl ? (
              <div className="map-preview-box">
                <img src={previewUrl} alt="Preview peta" />
                <span className="map-change-badge">
                  Ketuk untuk ganti gambar
                </span>
              </div>
            ) : (
              <div className="map-upload-placeholder">
                <span className="map-upload-icon">▧</span>
                <strong>Pilih Gambar Peta dari Galeri / File</strong>
                <small>PNG, JPG, atau WEBP (Maks. {MAX_FILE_SIZE_MB} MB)</small>
              </div>
            )}
          </label>

          <label className="map-modal-field">
            <span>Nama Peta *</span>
            <input
              type="text"
              required
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="Contoh: Tavern Bintang Merah / Hutan Kabut"
              disabled={saving}
            />
          </label>

          <label className="map-modal-field">
            <span>Ukuran Grid Default (px per 5 ft)</span>
            <input
              type="number"
              min="16"
              max="200"
              value={gridSize}
              onChange={event => setGridSize(event.target.value)}
              disabled={saving}
            />
          </label>

          <label className="map-modal-field">
            <span>Deskripsi / Catatan Lokasi</span>
            <textarea
              rows="3"
              value={description}
              onChange={event => setDescription(event.target.value)}
              placeholder="Catatan cuaca, jebakan, pintu rahasia, atau suasana peta..."
              disabled={saving}
            />
          </label>

          {errorMsg && <div className="map-modal-error">{errorMsg}</div>}

          <div className="map-modal-actions">
            <button
              type="button"
              className="compendium-cancel-button"
              onClick={onClose}
              disabled={saving}
            >
              Batal
            </button>
            <button
              type="submit"
              className="campaign-open-button"
              disabled={saving}
            >
              {saving
                ? 'Mengunggah...'
                : isEditing
                  ? 'Simpan Perubahan'
                  : 'Simpan Peta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default MapUploadModal


// @ts-nocheck
import { useState } from 'react'
import './PlayerLayout.css'

export default function PlayerLayout({ onBack }) {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [inviteCode, setInviteCode] = useState('')
  const [playerName, setPlayerName] = useState(() => {
  try {
    const profile = JSON.parse(
      localStorage.getItem('hearthhex_player_profile') || 'null'
    )
    return profile?.name || ''
  } catch {
    return ''
  }
})
  const [joinMessage, setJoinMessage] = useState('')
  const [selectedCampaign, setSelectedCampaign] = useState(null)
const [playerProfile, setPlayerProfile] = useState(() => {
  try {
    const saved = JSON.parse(
      localStorage.getItem('hearthhex_player_profile') || 'null'
    )

    if (saved?.id) return saved

    const newProfile = {
      id: `player_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: '',
    }

    localStorage.setItem(
      'hearthhex_player_profile',
      JSON.stringify(newProfile)
    )

    return newProfile
  } catch {
    return {
      id: `player_${Date.now()}`,
      name: '',
    }
  }
})
  // Ambil Campaign yang masih aktif saja
  const [joinedCampaigns, setJoinedCampaigns] = useState(() => {
    try {
      const joined = JSON.parse(
        localStorage.getItem('hearthhex_player_campaigns') || '[]'
      )

      const active = JSON.parse(
        localStorage.getItem('hearthhex_campaigns') || '[]'
      )

      const validCampaigns = joined.filter(joinedCampaign =>
        active.some(activeCampaign =>
          activeCampaign.id === joinedCampaign.id
        )
      )

      localStorage.setItem(
        'hearthhex_player_campaigns',
        JSON.stringify(validCampaigns)
      )

      return validCampaigns
    } catch {
      return []
    }
  })

  const menu = [
    { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
    { id: 'campaigns', label: 'Campaign Saya', icon: '⚔' },
    { id: 'character', label: 'Karakter', icon: '♟' },
  ]

  const activePage = menu.find(item => item.id === activeTab)

  function getCampaignPlayers(campaignId) {
    try {
      return JSON.parse(
        localStorage.getItem(`hearthhex_players_${campaignId}`) || '[]'
      )
    } catch {
      return []
    }
  }

  function handleJoinCampaign(event) {
    event.preventDefault()

    const name = playerName.trim()
    const code = inviteCode.trim().toUpperCase()

    if (!name) {
      setJoinMessage('Masukkan nama pemain terlebih dahulu.')
      return
    }

    if (!code) {
      setJoinMessage('Masukkan kode undangan terlebih dahulu.')
      return
    }
const updatedProfile = {
  ...playerProfile,
  name,
}

setPlayerProfile(updatedProfile)

localStorage.setItem(
  'hearthhex_player_profile',
  JSON.stringify(updatedProfile)
)
    let campaigns = []

    try {
      campaigns = JSON.parse(
        localStorage.getItem('hearthhex_campaigns') || '[]'
      )
    } catch {
      campaigns = []
    }

    const campaign = campaigns.find(
      item => item.inviteCode === code
    )

    if (!campaign) {
      setJoinMessage('Kode undangan tidak ditemukan.')
      return
    }

    // Daftarkan pemain ke daftar anggota DM
    const storageKey = `hearthhex_players_${campaign.id}`
    const campaignPlayers = getCampaignPlayers(campaign.id)

    
const existingPlayerIndex = campaignPlayers.findIndex(
  player => player.name.trim().toLowerCase() === name.toLowerCase()
)

let updatedPlayers = [...campaignPlayers]

if (existingPlayerIndex >= 0) {
  updatedPlayers[existingPlayerIndex] = {
    ...updatedPlayers[existingPlayerIndex],
    playerProfileId: playerProfile.id,
  }
} else {
  updatedPlayers.push({
    id: Date.now(),
    playerProfileId: playerProfile.id,
    name,
    character: '',
  })
}

localStorage.setItem(
  storageKey,
  JSON.stringify(updatedPlayers)
)

    // Simpan Campaign jika belum terdaftar
    const alreadyJoined = joinedCampaigns.some(
      item => item.id === campaign.id
    )

    if (!alreadyJoined) {
      const updatedCampaigns = [...joinedCampaigns, campaign]

      setJoinedCampaigns(updatedCampaigns)

      localStorage.setItem(
        'hearthhex_player_campaigns',
        JSON.stringify(updatedCampaigns)
      )
    }

    setInviteCode('')

    setJoinMessage(
      alreadyJoined
        ? `Data pemain ${name} berhasil diperbarui!`
        : `Berhasil bergabung ke ${campaign.name}!`
    )
  }

  // HALAMAN DETAIL CAMPAIGN
  if (selectedCampaign) {
    const campaignPlayers = getCampaignPlayers(selectedCampaign.id)

    return (
      <div className="player-layout">
        <aside className="player-sidebar">
          <button
            className="player-back"
            onClick={() => setSelectedCampaign(null)}
          >
            ← Kembali ke Campaign
          </button>

          <div className="player-brand">
            <span>✦</span>
            <div>
              <strong>HEARTH & HEX</strong>
              <small>PLAYER WORKSPACE</small>
            </div>
          </div>

          <div className="player-profile">
            <span className="player-profile-icon">♟</span>
            <div>
              <strong>{playerProfile.name || 'Adventurer'}</strong>
              <small>PLAYER</small>
            </div>
          </div>
        </aside>

        <main className="player-main">
          <header className="player-topbar">
            <span>PLAYER / CAMPAIGN DETAIL</span>
            <span className="player-status">● PLAYER MODE</span>
          </header>

          <section className="player-content">
            <small>PERJALANAN PETUALANGANMU</small>
            <h1>{selectedCampaign.name}</h1>

            <div className="player-campaign-card">
              <small>{selectedCampaign.system || 'D&D 5e'}</small>
              <h2>{selectedCampaign.name}</h2>

              <p>
                {selectedCampaign.description || 'Belum ada deskripsi.'}
              </p>

              <p>
                Dibuat: {selectedCampaign.createdAt
                  ? new Date(selectedCampaign.createdAt).toLocaleDateString('id-ID')
                  : 'Tidak tersedia'}
              </p>
            </div>

            <div className="player-campaign-list">
              <h2>Anggota Party</h2>
              <p>Daftar pemain dalam Campaign ini.</p>

              {campaignPlayers.length === 0 ? (
                <div className="player-empty-state">
                  <span>♟</span>
                  <h2>Belum Ada Anggota</h2>
                  <p>
                    Belum ada pemain yang terdaftar dalam Campaign ini.
                  </p>
                </div>
              ) : (
                <div className="player-list">
                  {campaignPlayers.map(player => (
                    <article
                      className="player-campaign-card"
                      key={player.id}
                    >
                      <div className="player-details">
                        <h3>{player.name}</h3>
                        <p>
                          Karakter: {player.character || 'Belum ditentukan'}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="player-layout">
      <aside className="player-sidebar">
        <button className="player-back" onClick={onBack}>
          ← Kembali ke Home
        </button>

        <div className="player-brand">
          <span>✦</span>
          <div>
            <strong>HEARTH & HEX</strong>
            <small>PLAYER WORKSPACE</small>
          </div>
        </div>

        <div className="player-profile">
          <span className="player-profile-icon">♟</span>
          <div>
            <strong>{playerProfile.name || 'Adventurer'}</strong>
            <small>PLAYER</small>
          </div>
        </div>

        <nav className="player-navigation">
          <small>MENU PEMAIN</small>

          {menu.map(item => (
            <button
              key={item.id}
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => setActiveTab(item.id)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="player-sidebar-footer">
          WHERE STORIES BECOME LEGENDS
        </div>
      </aside>

      <main className="player-main">
        <header className="player-topbar">
          <span>
            PLAYER / {(activePage?.label || 'DASHBOARD').toUpperCase()}
          </span>
          <span className="player-status">● PLAYER MODE</span>
        </header>

        <section className="player-content">
          {activeTab === 'dashboard' && (
            <>
              <small>SELAMAT DATANG, ADVENTURER</small>
              <h1>Player Dashboard</h1>
              <p>
                Bersiaplah untuk petualangan berikutnya.
                Kisahmu dimulai di sini.
              </p>

              <div className="player-welcome-card">
                <span>✧</span>
                <h2>Adventure Awaits</h2>
                <p>
                  Campaign yang kamu ikuti dan perjalanan
                  karaktermu akan muncul di sini.
                </p>
                <button onClick={() => setActiveTab('campaigns')}>
                  Lihat Campaign →
                </button>
              </div>
            </>
          )}

          {activeTab === 'campaigns' && (
            <>
              <small>PERJALANANMU</small>
              <h1>Campaign Saya</h1>

              <form
                onSubmit={handleJoinCampaign}
                className="player-join-form"
              >
                <h2>Gabung Campaign</h2>
                <p>Masukkan nama dan kode undangan dari Game Master.</p>

                <input
                  value={playerName}
                  onChange={event => setPlayerName(event.target.value)}
                  placeholder="Masukkan nama pemain..."
                />

                <input
                  value={inviteCode}
                  onChange={event => setInviteCode(event.target.value)}
                  placeholder="Contoh: A7K9PX"
                />

                <button type="submit">
                  Gabung Campaign →
                </button>

                {joinMessage && <p>{joinMessage}</p>}
              </form>

              <div className="player-campaign-list">
                <h2>Campaign yang Diikuti</h2>

                {joinedCampaigns.length === 0 ? (
                  <div className="player-empty-state">
                    <span>⚔</span>
                    <h2>Belum Ada Campaign</h2>
                    <p>
                      Campaign yang kamu ikuti akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  joinedCampaigns.map(campaign => (
                    <article
                      key={campaign.id}
                      className="player-campaign-card"
                    >
                      <small>{campaign.system}</small>
                      <h2>{campaign.name}</h2>
                      <p>
                        {campaign.description || 'Belum ada deskripsi.'}
                      </p>

                      <button
  type="button"
  className="player-open-campaign-button"
  onClick={() => setSelectedCampaign(campaign)}
>
  Buka Campaign →
</button>
                    </article>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === 'character' && (
            <>
              <small>IDENTITAS PETUALANG</small>
              <h1>Karakter Saya</h1>

              <div className="player-empty-state">
                <span>♟</span>
                <h2>Belum Ada Karakter</h2>
                <p>
                  Import Character Sheet PDF dari D&D Beyond
                  untuk menambahkan karaktermu.
                </p>
                <p>
                  Fitur import PDF akan kita bangun pada tahap berikutnya.
                </p>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  )
}

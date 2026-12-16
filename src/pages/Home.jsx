import { useEffect, useState } from "react"
import "./Home.css"
import { supabase } from "../lib/supabase"

function Home({ onEnterDM, onEnterPlayer }) {
  const [userEmail, setUserEmail] = useState("")

  useEffect(() => {
    let active = true
    supabase.auth.getUser().then(({ data }) => {
      if (active && data?.user?.email) {
        setUserEmail(data.user.email)
      }
    })
    return () => { active = false }
  }, [])

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      alert("Logout gagal. Silakan coba lagi.")
    }
  }

  return (
    <main className="home">
      <header className="home-topbar">
        <div className="home-brand">
          <span className="home-logo">✦</span>
          <div>
            <strong>HEARTH &amp; HEX</strong>
            <small>D&amp;D 5E / 5.5E VTT</small>
          </div>
        </div>

        <div className="home-actions">
          {userEmail && <span className="home-email">{userEmail}</span>}
          <button type="button" className="home-logout" onClick={handleLogout}>
            Keluar
          </button>
        </div>
      </header>

      <section className="home-head">
        <h1>Pilih Mode Meja</h1>
        <p>Masuk sebagai pengelola dunia atau pemain.</p>
      </section>

      <section className="home-grid">
        <article className="role-tile is-dm" onClick={onEnterDM}>
          <div className="role-tile-head">
            <span className="role-glyph">♜</span>
            <span className="role-pill">STORYTELLER</span>
          </div>

          <div className="role-tile-body">
            <h2>Game Master</h2>
            <p>Campaign, tactical map, encounter &amp; homebrew.</p>
          </div>

          <div className="role-specs">
            <div>
              <small>MODUL</small>
              <strong>Map &amp; Grid</strong>
            </div>
            <div>
              <small>KONTROL</small>
              <strong>Encounter</strong>
            </div>
            <div>
              <small>AKSES</small>
              <strong>Full DM</strong>
            </div>
          </div>

          <button type="button" className="role-cta primary">
            <span>Buka DM Workspace</span>
            <span>→</span>
          </button>
        </article>

        <article className="role-tile is-player" onClick={onEnterPlayer}>
          <div className="role-tile-head">
            <span className="role-glyph">⚔</span>
            <span className="role-pill">ADVENTURER</span>
          </div>

          <div className="role-tile-body">
            <h2>Player</h2>
            <p>Character sheet, spell slots, inventory &amp; live table.</p>
          </div>

          <div className="role-specs">
            <div>
              <small>KARAKTER</small>
              <strong>PDF / Sheet</strong>
            </div>
            <div>
              <small>SESI</small>
              <strong>Live Sync</strong>
            </div>
            <div>
              <small>AKSES</small>
              <strong>Invite Code</strong>
            </div>
          </div>

          <button type="button" className="role-cta secondary">
            <span>Buka Player Workspace</span>
            <span>→</span>
          </button>
        </article>
      </section>
    </main>
  )
}

export default Home

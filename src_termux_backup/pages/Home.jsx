
import './Home.css'

function Home({ onEnterDM, onEnterPlayer }) {
  return (
    <main className="home">
      <header className="home-header">
        <div className="brand">
          <span className="brand-symbol">✦</span>
          <span>HEARTH <i>&</i> HEX</span>
        </div>

        <span className="header-caption">
          A TABLETOP ADVENTURE SPACE
        </span>
      </header>

      <section className="hero-section">
        <span className="eyebrow">
          ✧ YOUR NEXT ADVENTURE AWAITS ✧
        </span>

        <h1>
          Every story begins
          <br />
          <span>at the table.</span>
        </h1>

        <p>
          Gather your companions, forge your legend,
          <br />
          and let the dice tell your story.
        </p>
      </section>

      <section className="role-section">
        <div className="role-card dm-card">
          <span className="role-icon">♜</span>
          <span className="role-label">FOR THE STORYTELLER</span>
          <h2>Game Master</h2>
          <p>
            Shape worlds, guide adventures,
            and bring your campaign to life.
          </p>
          <button onClick={onEnterDM}>
            Enter as DM <span>→</span>
          </button>
        </div>

        <div className="role-card player-card">
          <span className="role-icon">⚔</span>
          <span className="role-label">FOR THE ADVENTURER</span>
          <h2>Player</h2>
          <p>
            Meet your companions, discover
            your destiny, and play your part.
          </p>
          <button onClick={onEnterPlayer}>
            Enter as Player <span>→</span>
          </button>
        </div>
      </section>

      <footer className="home-footer">
        <span>✧</span>
        WHERE STORIES BECOME LEGENDS
        <span>✧</span>
      </footer>
    </main>
  )
}

export default Home

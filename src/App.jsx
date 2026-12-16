
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import Auth from './pages/auth'
import Home from './pages/Home'
import DMLayout from './layouts/DMLayout'
import PlayerLayout from './layouts/PlayerLayout'

function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [workspace, setWorkspace] = useState(() => localStorage.getItem('hearthhex_workspace') || 'home')
  const changeWorkspace = (next) => {
    setWorkspace(next)
    try { localStorage.setItem('hearthhex_workspace', next) } catch {}
  }

  useEffect(() => {
    let mounted = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
  if (!mounted) return

  setSession(nextSession)

  if (_event === 'SIGNED_OUT') {
    changeWorkspace('home')
  }
})
    // Kalau pemeriksaan sesi macet (misalnya sinyal jelek), jangan
    // tahan layar selamanya: tampilkan halaman login setelah 8 detik.
    const loadingTimeout = setTimeout(() => {
      if (mounted) {
        setAuthLoading(false)
      }
    }, 8000)

    async function checkSession() {
      
      try {
        const { data, error } = await supabase.auth.getSession()

        if (!mounted) return

        if (error) {
          console.error('Session error:', error)
          setSession(null)
        } else {
          setSession(data.session)
        }
      } catch (error) {
        console.error('Gagal memeriksa session:', error)

        if (mounted) {
          setSession(null)
        }
            } finally {
        clearTimeout(loadingTimeout)
        
        if (mounted) {
          setAuthLoading(false)
        }
      }
    }

    checkSession()

    return () => {
      mounted = false
            subscription.unsubscribe()
      clearTimeout(loadingTimeout)
    }
  }, [])

  return (
    <div style={{ minHeight: '100vh' }}>

      {/* Tampilan saat memeriksa session */}
      {authLoading && (
        <div style={{
          background: '#171717',
          color: '#ffffff',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          Memeriksa sesi...
        </div>
      )}

      {/* Login tetap terpasang */}
      <div style={{
        display: !authLoading && !session ? 'block' : 'none'
      }}>
        <Auth />
      </div>

      {/* Workspace hanya tampil jika session tersedia */}
      {!authLoading && session && (
        <div>
          {workspace === 'dm' ? (
            <DMLayout onBack={() => changeWorkspace('home')} />
          ) : workspace === 'player' ? (
            <PlayerLayout onBack={() => changeWorkspace('home')} />
          ) : (
            <Home
              onEnterDM={() => changeWorkspace('dm')}
              onEnterPlayer={() => changeWorkspace('player')}
            />
          )}
        </div>
      )}
    </div>
  )
}

export default App

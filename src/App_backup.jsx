
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import Auth from './pages/auth'
import Home from './pages/Home'
import DMLayout from './layouts/DMLayout'
import PlayerLayout from './layouts/PlayerLayout'

function App() {
  const [workspace, setWorkspace] = useState('home')
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let mounted = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setWorkspace('home')
      setAuthLoading(false)
    })

    async function checkSession() {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        if (mounted) setSession(data.session)
      } catch (error) {
        if (mounted) {
          setAuthError(error.message || 'Gagal memeriksa sesi login.')
        }
      } finally {
        if (mounted) setAuthLoading(false)
      }
    }

    checkSession()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  if (authLoading) {
    return (
      <div style={{
        background: '#171717',
        color: '#fff',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        Memuat Hearth & Hex...
      </div>
    )
  }

  if (authError) {
    return (
      <div style={{
        background: '#171717',
        color: '#ff7777',
        minHeight: '100vh',
        padding: '24px',
      }}>
        <h2>Gagal memuat autentikasi</h2>
        <p>{authError}</p>
      </div>
    )
  }

  if (!session) return <Auth />

  if (workspace === 'dm') {
    return <DMLayout onBack={() => setWorkspace('home')} />
  }

  if (workspace === 'player') {
    return <PlayerLayout onBack={() => setWorkspace('home')} />
  }

  return (
    <Home
      onEnterDM={() => setWorkspace('dm')}
      onEnterPlayer={() => setWorkspace('player')}
    />
  )
}

export default App

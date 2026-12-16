
import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { envReady } from './lib/supabase'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('HEARTH HEX ERROR:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          background: '#171717',
          color: '#ff7777',
          minHeight: '100vh',
          padding: '24px',
          overflowWrap: 'anywhere'
        }}>
          <h2>HEARTH & HEX ERROR</h2>
          <pre>{this.state.error.stack || this.state.error.message}</pre>
        </div>
      )
    }

    return this.props.children
  }
}

const envMissingScreen = (
  <div style={{
    background: '#171717',
    color: '#d6b77a',
    minHeight: '100vh',
    padding: '24px',
    overflowWrap: 'anywhere'
  }}>
    <h2>Env Supabase belum diset</h2>
    <p>
      Buka file .env.local di folder proyek, lalu pastikan ada dua
      baris ini (nilainya diambil dari dashboard Supabase):
    </p>
    <pre>
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
    </pre>
    <p>
      Setelah menyimpan, matikan server dengan Ctrl+C, lalu jalankan
      npm run dev lagi.
    </p>
  </div>
)

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    {envReady ? <App /> : envMissingScreen}
  </ErrorBoundary>
)

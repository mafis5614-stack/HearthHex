
import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Mengubah pesan error Supabase (bahasa Inggris) jadi bahasa Indonesia
function terjemahkanError(error) {
  const code = error?.code || ''
  const text = (error?.message || '').toLowerCase()

  if (code === 'invalid_credentials' || text.includes('invalid login credentials')) {
    return 'Email atau password salah.'
  }

  if (code === 'email_not_confirmed' || text.includes('email not confirmed')) {
    return 'Email belum diverifikasi. Cek email kamu lalu klik link verifikasinya.'
  }

  if (code === 'user_already_exists' || text.includes('already registered')) {
    return 'Email ini sudah terdaftar. Coba login.'
  }

  if (code === 'weak_password' || text.includes('at least 6 characters')) {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.'
  }

  if (code === 'over_email_send_rate_limit' || text.includes('rate limit')) {
    return 'Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.'
  }

  if (code === 'email_address_invalid' || text.includes('invalid format')) {
    return 'Format email tidak valid.'
  }

  if (
    error?.name === 'AuthRetryableFetchError' ||
    text.includes('failed to fetch') ||
    text.includes('network')
  ) {
    return 'Tidak bisa terhubung ke server. Periksa sinyal lalu coba lagi.'
  }

  return error?.message || 'Terjadi kesalahan. Coba lagi.'
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username },
          },
        })

        if (error) throw error

                // Supabase menyamarkan akun yang sudah ada: tidak ada error,
        // tetapi daftar identities kosong dan email tidak dikirim.
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          setMessage('Email ini sudah terdaftar. Coba login.')
          return
        }

        if (!data.session) {
          setMessage('Pendaftaran berhasil. Silakan cek email untuk verifikasi akun.')
        }
      }
    } catch (error) {
            setMessage(terjemahkanError(error))
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '12px',
    marginTop: '6px',
    marginBottom: '16px',
    background: '#171717',
    color: '#fff',
    border: '1px solid #444',
    borderRadius: '8px',
    boxSizing: 'border-box',
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#101010',
      color: '#eee',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '20px',
      boxSizing: 'border-box',
    }}>
      <form
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: '380px',
          background: '#1b1b1b',
          border: '1px solid #383838',
          borderRadius: '14px',
          padding: '28px',
          boxSizing: 'border-box',
        }}
      >
        <h1 style={{ textAlign: 'center', marginTop: 0 }}>
          Hearth & Hex
        </h1>

        <p style={{
          textAlign: 'center',
          color: '#aaa',
          marginBottom: '28px',
        }}>
          {isLogin ? 'Welcome back, Adventurer.' : 'Begin your adventure.'}
        </p>

        {!isLogin && (
          <>
            <label>Username</label>
            <input
              style={inputStyle}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nama pengguna"
              required
            />
          </>
        )}

        <label>Email</label>
        <input
          style={inputStyle}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          required
        />

        <label>Password</label>
        <input
          style={inputStyle}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimal 6 karakter"
          minLength={6}
          required
        />

        {message && (
          <p style={{
            color: '#d6b77a',
            fontSize: '13px',
            overflowWrap: 'anywhere',
          }}>
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            padding: '13px',
            background: '#a7834e',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
            cursor: 'pointer',
          }}
        >
          {loading ? 'Please wait...' : isLogin ? 'Login' : 'Create Account'}
        </button>

        <p style={{
          textAlign: 'center',
          color: '#aaa',
          fontSize: '14px',
          marginBottom: 0,
          marginTop: '22px',
        }}>
          {isLogin ? "Belum punya akun?" : 'Sudah punya akun?'}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin)
              setMessage('')
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#d6b77a',
              cursor: 'pointer',
              marginLeft: '5px',
            }}
          >
            {isLogin ? 'Daftar' : 'Login'}
          </button>
        </p>
      </form>
    </div>
  )
}

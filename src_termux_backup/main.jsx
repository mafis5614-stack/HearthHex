
import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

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

window.addEventListener('error', (event) => {
  document.body.innerHTML = `
    <div style="background:#171717;color:#ff7777;padding:24px;min-height:100vh">
      <h2>JAVASCRIPT ERROR</h2>
      <pre>${event.message}</pre>
      <pre>${event.filename}:${event.lineno}</pre>
    </div>
  `
})

window.addEventListener('unhandledrejection', (event) => {
  document.body.innerHTML = `
    <div style="background:#171717;color:#ff7777;padding:24px;min-height:100vh">
      <h2>PROMISE ERROR</h2>
      <pre>${event.reason?.stack || event.reason?.message || event.reason}</pre>
    </div>
  `
})

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)

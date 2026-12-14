import { useState, useEffect, useRef } from 'react'
import { BarChart3, ShieldCheck, ArrowUpRight } from 'lucide-react'
import './App.css'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'

function LandingPage({ onLogin, onRegister }) {
  return (
    <main className="landing-page">
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> BANKING, BUILT AROUND YOU</span>
          <h1>Banking that moves<br /><em>you forward.</em></h1>
          <p>Manage your money with clarity and confidence. SecureBank brings your everyday banking, spending analytics, and session security into one simple experience.</p>
          <div className="hero-actions">
            <button className="button button-primary" onClick={onRegister}>Open an account <span aria-hidden="true">↗</span></button>
            <button className="button button-outline" onClick={onLogin}>Sign in to banking</button>
          </div>
          <div className="trust-row">
            <div className="trust-icon">✓</div>
            <span>Simple. Secure. Single active session protection.</span>
          </div>
        </div>
        <div className="hero-visual" aria-label="SecureBank account preview">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-card">
            <div className="hero-card-top">
              <div className="brand-mark">S</div>
              <span className="hero-card-brand">SecureBank</span>
              <span className="card-chip">•••</span>
            </div>
            <div className="hero-card-label">YOUR MONEY, IN GOOD HANDS</div>
            <div className="hero-card-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; 2048</div>
            <div className="hero-card-bottom"><span>SECURE DIGITAL BANKING</span><span className="card-network">SB</span></div>
          </div>
          <div className="floating-note note-top"><span className="note-icon"><BarChart3 size={18} /></span><span><strong>Spending Analysis</strong><small>Category insights & trends</small></span></div>
          <div className="floating-note note-bottom"><span className="note-icon note-check"><ShieldCheck size={18} /></span><span><strong>Security Centre</strong><small>Single session & details</small></span></div>
        </div>
      </section>

      <section className="feature-section" id="features">
        <div className="section-intro">
          <span className="eyebrow">EVERYDAY BANKING, MADE EASIER</span>
          <h2>Everything you need.<br /><em>Nothing you don't.</em></h2>
          <p>Useful tools for the things you do with money every day.</p>
        </div>
        <div className="feature-grid">
          <article className="feature-card"><span className="feature-icon"><ArrowUpRight size={20} /></span><h3>Move money easily</h3><p>Deposit, withdraw and transfer funds with a clear, straightforward flow.</p></article>
          <article className="feature-card"><span className="feature-icon"><BarChart3 size={20} /></span><h3>Spending analysis</h3><p>Visualize spending habits, monthly inflows, and category breakdowns.</p></article>
          <article className="feature-card"><span className="feature-icon"><ShieldCheck size={20} /></span><h3>Security Centre</h3><p>Strict single-session enforcement to prevent unauthorized concurrent logins.</p></article>
        </div>
      </section>
      <section className="cta-strip"><div><span className="eyebrow">YOUR BANKING, SIMPLIFIED</span><h2>Make room for what matters.</h2></div><button className="button button-light" onClick={onRegister}>Get started <span aria-hidden="true">↗</span></button></section>
    </main>
  )
}

// function App() {
//   const [currentPage, setCurrentPage] = useState('home')
//   const [loggedInUser, setLoggedInUser] = useState(null)
//   const [logoutNotice, setLogoutNotice] = useState('')
//   const [isRestoringSession, setIsRestoringSession] = useState(true)
//   const pendingFeaturesScrollRef = useRef(false)

//   useEffect(() => {
//     if (currentPage === 'home' && pendingFeaturesScrollRef.current) {
//       pendingFeaturesScrollRef.current = false
//       document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })
//     }
//   }, [currentPage])

  // Automatically restore active session from cookie if tab/browser was closed
  useEffect(() => {
    async function restoreSession() {
      try {
        const response = await fetch('http://localhost:5000/api/auth/me', {
          method: 'GET',
          credentials: 'include',
        })
        if (response.ok) {
          const data = await response.json()
          if (data && data.customer && data.account) {
            setLoggedInUser(data)
            setCurrentPage('dashboard')
          }
        }
      } catch (error) {
        console.error('Session restoration check skipped:', error)
      } finally {
        setIsRestoringSession(false)
      }
    }

    restoreSession()
  }, [])

  const handleLoginSuccess = (data) => {
    setLoggedInUser(data)
    setLogoutNotice('')
    setCurrentPage('dashboard')
  }

  const handleLogout = async (reason) => {
    try {
      const response = await fetch('http://localhost:5000/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) console.error('Backend logout failed.')
    } catch (error) {
      console.error('Logout request failed:', error)
    } finally {
      setLoggedInUser(null)
      setCurrentPage('login')
      if (typeof reason === 'string' && reason.trim()) {
        setLogoutNotice(reason)
      } else {
        setLogoutNotice('')
      }
    }
  }

  if (isRestoringSession) {
    return (
      <div className="app" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: 'var(--canvas)' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="brand-mark" style={{ width: '44px', height: '44px', fontSize: '22px', margin: '0 auto 14px' }}>S</div>
          <p style={{ color: 'var(--muted)', fontSize: '13px', fontWeight: 600 }}>Securing session...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      {currentPage !== 'dashboard' && (
        <Navbar
          currentPage={currentPage}
          onHome={() => {
            setLogoutNotice('')
            setCurrentPage('home')
          }}
          onServices={() => {
            setLogoutNotice('')
            if (currentPage === 'home') {
              document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })
            } else {
              pendingFeaturesScrollRef.current = true
              setCurrentPage('home')
            }
          }}
          onLogin={() => {
            setCurrentPage('login')
          }}
          onRegister={() => {
            setLogoutNotice('')
            setCurrentPage('register')
          }}
        />
      )}

      {currentPage === 'home' && (
        <LandingPage
          onLogin={() => {
            setLogoutNotice('')
            setCurrentPage('login')
          }}
          onRegister={() => {
            setLogoutNotice('')
            setCurrentPage('register')
          }}
        />
      )}
      {currentPage === 'login' && (
        <Login
          onSwitch={() => {
            setLogoutNotice('')
            setCurrentPage('register')
          }}
          onHome={() => {
            setLogoutNotice('')
            setCurrentPage('home')
          }}
          onLoginSuccess={handleLoginSuccess}
          noticeMessage={logoutNotice}
        />
      )}
      {currentPage === 'register' && (
        <Register
          onSwitch={() => {
            setLogoutNotice('')
            setCurrentPage('login')
          }}
          onHome={() => {
            setLogoutNotice('')
            setCurrentPage('home')
          }}
        />
      )}
      {currentPage === 'dashboard' && loggedInUser && (
        <Dashboard
          user={loggedInUser}
          onLogout={handleLogout}
          onHome={() => {
            setLogoutNotice('')
            setCurrentPage('home')
          }}
        />
      )}

      {currentPage !== 'dashboard' && (
        <footer className="site-footer">
          <div className="footer-brand"><span className="brand-mark">S</span> SecureBank</div>
          <span>Digital banking concept · Advanced Security & Analytics</span>
          <span>Designed for clarity. Built with care.</span>
        </footer>
      )}
    </div>
  )
}

export default App

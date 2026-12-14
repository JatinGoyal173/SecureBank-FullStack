import { useState } from 'react'
import { ShieldAlert, ShieldCheck, Check } from 'lucide-react'

// function Login({ onSwitch, onLoginSuccess, onHome, noticeMessage }) {
//   const [accountNumber, setAccountNumber] = useState('')
//   const [pin, setPin] = useState('')
//   const [message, setMessage] = useState('')
//   const [dismissedNotice, setDismissedNotice] = useState('')
//   const [loading, setLoading] = useState(false)

//   const displayedMessage =
//     message || (noticeMessage && noticeMessage !== dismissedNotice ? noticeMessage : '')

//   const handleLogin = async (e) => {
//     e.preventDefault()
//     setMessage('')
//     if (noticeMessage) setDismissedNotice(noticeMessage)
//     if (!/^\d{16}$/.test(accountNumber)) {
//       setMessage('Please enter a valid 16-digit account number.')
//       return
//     }
    if (!/^\d{4}$/.test(pin)) {
      setMessage('Please enter a valid 4-digit PIN.')
      return
    }
    setLoading(true)
    try {
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_number: accountNumber, pin }),
      })
      const data = await response.json()
      if (!response.ok) {
        setMessage(data.message || 'Login failed.')
        return
      }
      onLoginSuccess(data)
    } catch {
      setMessage('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <button className="story-back" onClick={onHome} type="button">
          ← Back to home
        </button>
        <div className="story-content">
          <span className="eyebrow eyebrow-light">WELCOME BACK</span>
          <h1>
            Your finances,
            <br />
            <em>in focus.</em>
          </h1>
          <p>
            Pick up right where you left off. Your banking overview and spending analysis are just a
            sign-in away.
          </p>
          <div className="story-points">
            <span><Check size={12} /></span> Single active session security
          </div>
          <div className="story-points">
            <span><Check size={12} /></span> Real-time spending & cash flow breakdown
          </div>
          <div className="story-points">
            <span><Check size={12} /></span> Full security centre controls
          </div>
        </div>
        <div className="story-footer">SECUREBANK · DIGITAL BANKING SYSTEM</div>
      </section>

      <section className="auth-panel-wrap">
        <div className="auth-panel">
          <div className="auth-panel-mark">
            <span className="brand-mark">S</span>
            <span>SecureBank</span>
          </div>
          <span className="eyebrow">SECURE ACCESS</span>
          <h2>Sign in to your account</h2>
          <p className="auth-description">Enter your account credentials to continue.</p>

          {displayedMessage && (
            <p className="form-message error session-alert-banner icon-msg" role="alert">
              <ShieldAlert size={15} />
              <span>{displayedMessage}</span>
            </p>
          )}

          <form onSubmit={handleLogin} className="auth-form">
            <label htmlFor="login-account">Account number</label>
            <input
              id="login-account"
              type="text"
              placeholder="Enter your 16-digit account number"
              value={accountNumber}
              onChange={(e) =>
                setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 16))
              }
              maxLength={16}
              inputMode="numeric"
              pattern="[0-9]{16}"
              autoComplete="username"
              required
            />
            <label htmlFor="login-pin">4-digit PIN</label>
            <input
              id="login-pin"
              type="password"
              placeholder="Enter your PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              maxLength={4}
              inputMode="numeric"
              pattern="[0-9]{4}"
              autoComplete="current-password"
              required
            />
            <button
              className="button button-primary auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign in securely'}{' '}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="auth-switch">
            New to SecureBank?{' '}
            <button type="button" onClick={onSwitch}>
              Create an account
            </button>
          </p>
          <div className="auth-security">
            <span><ShieldCheck size={18} /></span>
            <p>
              <strong>Single Session Protection Active</strong>
              <br />
              Concurrent logins are prohibited. Logging in here will sign out any active sessions
              on other devices.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Login

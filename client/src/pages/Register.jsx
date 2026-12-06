import { useState } from 'react'
import { IdCard, CreditCard, Paperclip, Check, ShieldCheck } from 'lucide-react'

function Register({ onSwitch, onHome }) {
  const [formData, setFormData] = useState({ full_name: '', email: '', phone: '', pin: '' })
  const [aadhaarFile, setAadhaarFile] = useState(null)
  const [panFile, setPanFile] = useState(null)
  const [aadhaarPreview, setAadhaarPreview] = useState(null)
  const [panPreview, setPanPreview] = useState(null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [loading, setLoading] = useState(false)
  const [createdAccount, setCreatedAccount] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    if (name === 'phone' && !/^\d{0,10}$/.test(value)) return
    if (name === 'pin' && !/^\d{0,4}$/.test(value)) return
    setFormData({ ...formData, [name]: value })
  }

  function handleFileChange(event, type) {
    const file = event.target.files && event.target.files[0]
    if (!file) return

    // Limit check: 5MB
    if (file.size > 5 * 1024 * 1024) {
      setMessage(`The selected file for ${type === 'aadhaar' ? 'Aadhaar' : 'PAN'} card exceeds 5MB. Please choose a smaller photo.`)
      setMessageType('error')
      event.target.value = ''
      return
    }

    if (type === 'aadhaar') {
      setAadhaarFile(file)
      if (file.type.startsWith('image/')) {
        setAadhaarPreview(URL.createObjectURL(file))
      } else {
        setAadhaarPreview(null)
      }
    } else if (type === 'pan') {
      setPanFile(file)
      if (file.type.startsWith('image/')) {
        setPanPreview(URL.createObjectURL(file))
      } else {
        setPanPreview(null)
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setMessageType('')
    setCreatedAccount('')

    // Client-side validation
    if (!aadhaarFile) {
      setMessage('Please upload your Aadhaar card photo.')
      setMessageType('error')
      return
    }

    if (!panFile) {
      setMessage('Please upload your PAN card photo.')
      setMessageType('error')
      return
    }

    if (formData.pin.length !== 4) {
      setMessage('Please choose a 4-digit numeric PIN.')
      setMessageType('error')
      return
    }

    if (formData.phone.length !== 10) {
      setMessage('Please enter a valid 10-digit mobile number.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      // Use FormData for Multer multipart/form-data upload
      const uploadData = new FormData()
      uploadData.append('full_name', formData.full_name)
      uploadData.append('email', formData.email)
      uploadData.append('phone', formData.phone)
      uploadData.append('pin', formData.pin)
      uploadData.append('aadhaar_card', aadhaarFile)
      uploadData.append('pan_card', panFile)

      const response = await fetch('http://localhost:5000/api/customers/register', {
        method: 'POST',
        // Notice: Do NOT manually set Content-Type header so the browser sets multipart/form-data with the correct boundary
        body: uploadData
      })

      const data = await response.json()

      if (response.ok) {
        setMessage(data.message || 'Registration and bank account creation successful!')
        setMessageType('success')
        setCreatedAccount(String(data.account_number || ''))
        setFormData({ full_name: '', email: '', phone: '', pin: '' })
        setAadhaarFile(null)
        setPanFile(null)
        setAadhaarPreview(null)
        setPanPreview(null)
      } else {
        setMessage(data.message || 'Registration failed. Please check your details.')
        setMessageType('error')
      }
    } catch (err) {
      console.error('Registration submission error:', err)
      setMessage('Unable to connect to the server. Please try again.')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page register-page">
      <section className="auth-story">
        <button className="story-back" onClick={onHome} type="button">
          ← Back to home
        </button>
        <div className="story-content">
          <span className="eyebrow eyebrow-light">A BETTER WAY TO BANK</span>
          <h1>
            Start with a<br />
            <em>stronger view.</em>
          </h1>
          <p>
            Set up your SecureBank account with paperless digital KYC verification. Upload your
            identity documents securely to begin.
          </p>
          <div className="story-points">
            <span>✓</span> Instant 16-digit account generation
          </div>
          <div className="story-points">
            <span>✓</span> Paperless Aadhaar & PAN verification
          </div>
          <div className="story-points">
            <span>✓</span> Strict single-session security
          </div>
        </div>
        <div className="story-footer">SECUREBANK · DIGITAL BANKING SYSTEM</div>
      </section>

      <section className="auth-panel-wrap">
        <div className="auth-panel register-panel">
          <div className="auth-panel-mark">
            <span className="brand-mark">S</span>
            <span>SecureBank</span>
          </div>
          <span className="eyebrow">DIGITAL ONBOARDING</span>
          <h2>Create your account</h2>
          <p className="auth-description">Fill your basic details and upload your KYC documents.</p>

          <form onSubmit={handleSubmit} className="auth-form">
            <label htmlFor="full_name">Full name</label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              value={formData.full_name}
              onChange={handleChange}
              placeholder="Enter your full legal name"
              autoComplete="name"
              required
            />

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label htmlFor="phone">Phone number</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="10-digit number"
                  autoComplete="tel"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  required
                />
              </div>
              <div>
                <label htmlFor="pin">4-digit PIN</label>
                <input
                  id="pin"
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  value={formData.pin}
                  onChange={handleChange}
                  placeholder="Choose 4 digits"
                  autoComplete="new-password"
                  maxLength={4}
                  pattern="[0-9]{4}"
                  required
                />
              </div>
            </div>

            {/* KYC Document Upload Section */}
            <div className="kyc-section-header">
              <span className="kyc-label-title">KYC Identity Documents</span>
              <span className="kyc-label-sub">Upload clear photos (JPG, PNG or PDF, max 5MB)</span>
            </div>

            <div className="kyc-uploads-grid">
              {/* Aadhaar Card Upload Field */}
              <div className={`kyc-card-field ${aadhaarFile ? 'is-selected' : ''}`}>
                <div className="kyc-field-top">
                  <span className="kyc-doc-icon"><IdCard size={18} /></span>
                  <div className="kyc-field-meta">
                    <strong>Aadhaar Card Photo</strong>
                    <small>Front photo or copy</small>
                  </div>
                </div>

                {aadhaarPreview && (
                  <div className="kyc-preview-wrap">
                    <img src={aadhaarPreview} alt="Aadhaar preview" className="kyc-thumb" />
                  </div>
                )}

                <label className="kyc-file-label" htmlFor="aadhaar_upload">
                  {aadhaarFile ? (
                    <span className="kyc-file-selected inline-icon-btn">
                      <Check size={12} /> {aadhaarFile.name.slice(0, 18)}...
                    </span>
                  ) : (
                    <span className="kyc-file-prompt inline-icon-btn">
                      <Paperclip size={12} /> Upload Aadhaar Card
                    </span>
                  )}
                </label>
                <input
                  id="aadhaar_upload"
                  name="aadhaar_card"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => handleFileChange(e, 'aadhaar')}
                  className="kyc-hidden-input"
                  required
                />
              </div>

              {/* PAN Card Upload Field */}
              <div className={`kyc-card-field ${panFile ? 'is-selected' : ''}`}>
                <div className="kyc-field-top">
                  <span className="kyc-doc-icon"><CreditCard size={18} /></span>
                  <div className="kyc-field-meta">
                    <strong>PAN Card Photo</strong>
                    <small>PAN card photo or copy</small>
                  </div>
                </div>

                {panPreview && (
                  <div className="kyc-preview-wrap">
                    <img src={panPreview} alt="PAN preview" className="kyc-thumb" />
                  </div>
                )}

                <label className="kyc-file-label" htmlFor="pan_upload">
                  {panFile ? (
                    <span className="kyc-file-selected inline-icon-btn">
                      <Check size={12} /> {panFile.name.slice(0, 18)}...
                    </span>
                  ) : (
                    <span className="kyc-file-prompt inline-icon-btn">
                      <Paperclip size={12} /> Upload PAN Card
                    </span>
                  )}
                </label>
                <input
                  id="pan_upload"
                  name="pan_card"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => handleFileChange(e, 'pan')}
                  className="kyc-hidden-input"
                  required
                />
              </div>
            </div>

            <button
              className="button button-primary auth-submit"
              type="submit"
              disabled={loading}
              style={{ marginTop: '16px' }}
            >
              {loading ? 'Creating account & uploading documents...' : 'Create account & Upload KYC'}{' '}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          {message && (
            <div
              className={`form-message ${messageType}`}
              role="status"
              aria-live="polite"
              style={{ marginTop: '14px' }}
            >
              {message}
              {createdAccount && (
                <p className="created-account">
                  Your new 16-digit account number:{' '}
                  <strong style={{ letterSpacing: '1px' }}>{createdAccount}</strong>
                </p>
              )}
            </div>
          )}

          <p className="auth-switch">
            Already have an account?{' '}
            <button type="button" onClick={onSwitch}>
              Sign in
            </button>
          </p>

          <div className="auth-security">
            <span><ShieldCheck size={18} /></span>
            <p>
              <strong>Bank-grade Security & KYC Encryption</strong>
              <br />
              Your identity documents are stored safely and encrypted in Mongoose.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Register

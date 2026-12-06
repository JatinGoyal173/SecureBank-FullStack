import { useState, useEffect, useCallback } from 'react'
import {
  ShieldCheck,
  User,
  Pencil,
  X,
  Check,
  AlertTriangle,
  IdCard,
  CreditCard,
  ExternalLink,
  Lock,
  Monitor,
  Smartphone,
  RefreshCw,
} from 'lucide-react'

function SecurityCentre({ customer, account, onProfileUpdate, onLogout }) {
  // Profile editing state
  const [profile, setProfile] = useState({
    full_name: customer.full_name || '',
    email: customer.email || '',
    phone: customer.phone || '',
    role: customer.role || 'CUSTOMER',
    aadhaar_card: customer.aadhaar_card || null,
    pan_card: customer.pan_card || null,
    kyc_verified: customer.kyc_verified || false,
    member_since: customer.member_since || null,
  })
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    full_name: customer.full_name || '',
    email: customer.email || '',
    phone: customer.phone || '',
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')

  // PIN change state
  const [pinForm, setPinForm] = useState({
    current_pin: '',
    new_pin: '',
    confirm_pin: '',
  })
  const [showPins, setShowPins] = useState(false)
  const [pinLoading, setPinLoading] = useState(false)
  const [pinMessage, setPinMessage] = useState('')
  const [pinError, setPinError] = useState('')

  // Session state
  const [sessionData, setSessionData] = useState({
    current_session: null,
    sessions: [],
    single_session_policy: null,
  })
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionActionLoading, setSessionActionLoading] = useState(false)
  const [sessionMessage, setSessionMessage] = useState('')
  const [sessionError, setSessionError] = useState('')

  // Fetch security profile (pure async helper)
  const requestProfile = useCallback(async () => {
    const res = await fetch('http://localhost:5000/api/security/profile', {
      method: 'GET',
      credentials: 'include',
    })
    const data = await res.json()
    return { res, data }
  }, [])

  // Fetch active sessions (pure async helper)
  const requestSessions = useCallback(async () => {
    const res = await fetch('http://localhost:5000/api/security/sessions', {
      method: 'GET',
      credentials: 'include',
    })
    const data = await res.json()
    return { res, data }
  }, [])

  const applySessionsResponse = useCallback(
    (res, data) => {
      if (res.ok) {
        setSessionData({
          current_session: data.current_session,
          sessions: Array.isArray(data.sessions) ? data.sessions : [],
          single_session_policy: data.single_session_policy,
        })
        setSessionError('')
      } else if (data.code === 'SESSION_SUPERSEDED') {
        if (onLogout) onLogout(data.message)
      } else {
        setSessionError(data.message || 'Unable to load sessions.')
      }
    },
    [onLogout]
  )

  const fetchSessions = useCallback(async () => {
    setSessionsLoading(true)
    setSessionError('')
    try {
      const { res, data } = await requestSessions()
      applySessionsResponse(res, data)
    } catch (err) {
      console.error('Session fetch error:', err)
      setSessionError('Could not connect to session manager.')
    } finally {
      setSessionsLoading(false)
    }
  }, [requestSessions, applySessionsResponse])

  useEffect(() => {
    let ignore = false

    async function loadInitialSecurityData() {
      try {
        const { res, data } = await requestProfile()
        if (!ignore && res.ok && data.profile) {
          setProfile({
            full_name: data.profile.full_name,
            email: data.profile.email,
            phone: data.profile.phone,
            role: data.profile.role || 'CUSTOMER',
            aadhaar_card: data.profile.aadhaar_card,
            pan_card: data.profile.pan_card,
            kyc_verified: data.profile.kyc_verified,
            member_since: data.profile.member_since,
          })
          setEditForm({
            full_name: data.profile.full_name,
            email: data.profile.email,
            phone: data.profile.phone,
          })
        }
      } catch (err) {
        console.error('Failed to load profile:', err)
      }

      try {
        const { res, data } = await requestSessions()
        if (!ignore) applySessionsResponse(res, data)
      } catch (err) {
        console.error('Session fetch error:', err)
        if (!ignore) setSessionError('Could not connect to session manager.')
      } finally {
        if (!ignore) setSessionsLoading(false)
      }
    }

    loadInitialSecurityData()
    return () => {
      ignore = true
    }
  }, [requestProfile, requestSessions, applySessionsResponse])

  // Profile update submit
  const handleProfileSubmit = async (e) => {
    e.preventDefault()
    setProfileMessage('')
    setProfileError('')

    if (!editForm.full_name.trim() || !editForm.email.trim() || !editForm.phone.trim()) {
      setProfileError('Please fill in all personal details.')
      return
    }

    setProfileLoading(true)
    try {
      const res = await fetch('http://localhost:5000/api/security/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editForm),
      })
      const data = await res.json()
      if (res.ok) {
        setProfileMessage(data.message || 'Details updated successfully.')
        setProfile({
          ...profile,
          full_name: editForm.full_name.trim(),
          email: editForm.email.trim(),
          phone: editForm.phone.trim(),
        })
        setIsEditing(false)
        if (onProfileUpdate) {
          onProfileUpdate({
            full_name: editForm.full_name.trim(),
            email: editForm.email.trim(),
            phone: editForm.phone.trim(),
          })
        }
      } else {
        setProfileError(data.message || 'Failed to update details.')
      }
    } catch (err) {
      console.error('Profile update error:', err)
      setProfileError('Network error while saving details.')
    } finally {
      setProfileLoading(false)
    }
  }

  // PIN change submit
  const handlePinSubmit = async (e) => {
    e.preventDefault()
    setPinMessage('')
    setPinError('')

    if (!/^\d{4}$/.test(pinForm.current_pin)) {
      setPinError('Current PIN must be exactly 4 digits.')
      return
    }
    if (!/^\d{4}$/.test(pinForm.new_pin)) {
      setPinError('New PIN must be exactly 4 digits.')
      return
    }
    if (pinForm.new_pin !== pinForm.confirm_pin) {
      setPinError('New PIN and confirmation PIN do not match.')
      return
    }
    if (pinForm.current_pin === pinForm.new_pin) {
      setPinError('New PIN cannot be the same as your current PIN.')
      return
    }

    setPinLoading(true)
    try {
      const res = await fetch('http://localhost:5000/api/security/change-pin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(pinForm),
      })
      const data = await res.json()
      if (res.ok) {
        setPinMessage(data.message || 'PIN updated successfully.')
        setPinForm({ current_pin: '', new_pin: '', confirm_pin: '' })
      } else {
        setPinError(data.message || 'Failed to update PIN.')
      }
    } catch (err) {
      console.error('PIN update error:', err)
      setPinError('Network error while updating PIN.')
    } finally {
      setPinLoading(false)
    }
  }

  // Terminate other sessions
  const handleTerminateOtherSessions = async () => {
    setSessionActionLoading(true)
    setSessionMessage('')
    setSessionError('')
    try {
      const res = await fetch('http://localhost:5000/api/security/sessions/terminate-others', {
        method: 'POST',
        credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        setSessionMessage(data.message || 'All other sessions terminated.')
        fetchSessions()
      } else {
        setSessionError(data.message || 'Failed to terminate other sessions.')
      }
    } catch (err) {
      console.error('Terminate sessions error:', err)
      setSessionError('Could not terminate sessions.')
    } finally {
      setSessionActionLoading(false)
    }
  }

  const formatDateTime = (val) => {
    if (!val) return 'Recently'
    const d = new Date(val)
    if (Number.isNaN(d.getTime())) return 'Recently'
    return d.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="security-centre">
      {/* Policy banner */}
      <div className="security-banner">
        <div className="security-shield-icon">
          <ShieldCheck size={28} />
        </div>
        <div className="security-banner-text">
          <div className="security-banner-tag">ACTIVE SECURITY POLICY</div>
          <h3>Single Concurrent Session Enforced</h3>
          <p>
            To protect your bank account, SecureBank prevents simultaneous logins. If this account is logged in from another browser or device, prior sessions are immediately terminated.
          </p>
        </div>
        <div className="security-badge-active">
          <span className="live-pulse" /> 1 Active Session Max
        </div>
      </div>

      <div className="security-grid">
        {/* Card 1: Edit Details / Personal Profile */}
        <section className="security-card">
          <div className="security-card-header">
            <div>
              <span className="security-icon-tag">
                <User size={18} />
              </span>
              <h3>Personal Details</h3>
              <p>Manage and edit your account profile information.</p>
            </div>
            {!isEditing ? (
              <button
                type="button"
                className="button-pill-edit inline-icon-btn"
                onClick={() => {
                  setEditForm({
                    full_name: profile.full_name,
                    email: profile.email,
                    phone: profile.phone,
                  })
                  setIsEditing(true)
                  setProfileMessage('')
                  setProfileError('')
                }}
              >
                <Pencil size={13} />
                <span>Edit Details</span>
              </button>
            ) : (
              <button
                type="button"
                className="button-pill-cancel inline-icon-btn"
                onClick={() => {
                  setIsEditing(false)
                  setProfileError('')
                }}
              >
                <X size={13} />
                <span>Cancel</span>
              </button>
            )}
          </div>

          {profileMessage && (
            <div className="dashboard-message success icon-msg" role="alert">
              <Check size={14} />
              <span>{profileMessage}</span>
            </div>
          )}
          {profileError && (
            <div className="dashboard-message error icon-msg" role="alert">
              <AlertTriangle size={14} />
              <span>{profileError}</span>
            </div>
          )}

          {!isEditing ? (
            <>
              <div className="profile-details-view">
                <div className="detail-item">
                  <span className="detail-label">Full Name</span>
                  <strong className="detail-value">{profile.full_name}</strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Email Address</span>
                  <strong className="detail-value">{profile.email}</strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Phone Number</span>
                  <strong className="detail-value">{profile.phone}</strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Account Number</span>
                  <strong className="detail-value mono-text">{account.account_number}</strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Account Type</span>
                  <strong className="detail-value">{account.account_type}</strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Authorization Role</span>
                  <strong className="detail-value">
                    <span className="kyc-doc-badge" style={{ textTransform: 'uppercase' }}>
                      <ShieldCheck size={12} /> {profile.role || 'CUSTOMER'}
                    </span>
                  </strong>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Member Since</span>
                  <strong className="detail-value">{formatDateTime(profile.member_since)}</strong>
                </div>
              </div>

              {/* Verified KYC Documents Display */}
              <div className="kyc-view-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--navy)' }}>
                      Verified KYC Identity Documents
                    </strong>
                    <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: '11px' }}>
                      Uploaded during registration and protected behind session verification.
                    </p>
                  </div>
                  <span className="kyc-doc-badge">
                    <Check size={12} /> KYC Verified
                  </span>
                </div>

                <div className="kyc-view-grid">
                  <div className="kyc-doc-item">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="kyc-doc-svg">
                        <IdCard size={18} />
                      </span>
                      <div>
                        <strong style={{ fontSize: '12px', display: 'block', color: 'var(--navy)' }}>
                          Aadhaar Card
                        </strong>
                        <small style={{ color: 'var(--muted)', fontSize: '10px' }}>Identity document</small>
                      </div>
                    </div>
                    {profile.aadhaar_card ? (
                      <a
                        href={`http://localhost:5000${profile.aadhaar_card}`}
                        target="_blank"
                        rel="noreferrer"
                        className="doc-action-btn"
                      >
                        <span>View Photo</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Not uploaded</span>
                    )}
                  </div>

                  <div className="kyc-doc-item">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="kyc-doc-svg">
                        <CreditCard size={18} />
                      </span>
                      <div>
                        <strong style={{ fontSize: '12px', display: 'block', color: 'var(--navy)' }}>
                          PAN Card
                        </strong>
                        <small style={{ color: 'var(--muted)', fontSize: '10px' }}>Tax & identity document</small>
                      </div>
                    </div>
                    {profile.pan_card ? (
                      <a
                        href={`http://localhost:5000${profile.pan_card}`}
                        target="_blank"
                        rel="noreferrer"
                        className="doc-action-btn"
                      >
                        <span>View Photo</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Not uploaded</span>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleProfileSubmit} className="security-form">
              <div className="form-group">
                <label htmlFor="sec-fullname">Full Name</label>
                <input
                  id="sec-fullname"
                  type="text"
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sec-email">Email Address</label>
                <input
                  id="sec-email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  placeholder="Enter email address"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sec-phone">Phone Number</label>
                <input
                  id="sec-phone"
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  placeholder="Enter phone number"
                  required
                />
              </div>

              <div className="form-actions-row">
                <button
                  type="button"
                  className="button-pill-cancel"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button-pill-save"
                  disabled={profileLoading}
                >
                  {profileLoading ? 'Saving changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Card 2: Security & PIN Management */}
        <section className="security-card">
          <div className="security-card-header">
            <div>
              <span className="security-icon-tag">
                <Lock size={18} />
              </span>
              <h3>Banking PIN & Password</h3>
              <p>Change your 4-digit PIN used for signing in and transfers.</p>
            </div>
            <button
              type="button"
              className="button-pill-toggle"
              onClick={() => setShowPins(!showPins)}
              aria-label="Toggle PIN visibility"
            >
              {showPins ? 'Hide PINs' : 'Show PINs'}
            </button>
          </div>

          {pinMessage && (
            <div className="dashboard-message success icon-msg" role="alert">
              <Check size={14} />
              <span>{pinMessage}</span>
            </div>
          )}
          {pinError && (
            <div className="dashboard-message error icon-msg" role="alert">
              <AlertTriangle size={14} />
              <span>{pinError}</span>
            </div>
          )}

          <form onSubmit={handlePinSubmit} className="security-form">
            <div className="form-group">
              <label htmlFor="sec-current-pin">Current 4-Digit PIN</label>
              <input
                id="sec-current-pin"
                type={showPins ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={pinForm.current_pin}
                onChange={(e) =>
                  setPinForm({ ...pinForm, current_pin: e.target.value.replace(/\D/g, '') })
                }
                placeholder="••••"
                required
              />
            </div>

            <div className="form-row-two">
              <div className="form-group">
                <label htmlFor="sec-new-pin">New 4-Digit PIN</label>
                <input
                  id="sec-new-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={pinForm.new_pin}
                  onChange={(e) =>
                    setPinForm({ ...pinForm, new_pin: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="••••"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="sec-confirm-pin">Confirm New PIN</label>
                <input
                  id="sec-confirm-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={pinForm.confirm_pin}
                  onChange={(e) =>
                    setPinForm({ ...pinForm, confirm_pin: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="button-pill-save full-width-btn"
              disabled={pinLoading}
            >
              {pinLoading ? 'Updating PIN...' : 'Update Banking PIN'}
            </button>
          </form>
        </section>
      </div>

      {/* Card 3: Session Management & Active Device */}
      <section className="security-card session-section-card">
        <div className="security-card-header">
          <div>
            <span className="security-icon-tag">
              <Monitor size={18} />
            </span>
            <h3>Session Management & Concurrent Login Controls</h3>
            <p>
              Monitor your active devices and verify single-session compliance.
            </p>
          </div>
          <div className="session-header-actions">
            <button
              type="button"
              className="button-pill-edit inline-icon-btn"
              onClick={fetchSessions}
              disabled={sessionsLoading}
            >
              <RefreshCw size={13} className={sessionsLoading ? 'spin-icon' : ''} />
              <span>{sessionsLoading ? 'Checking...' : 'Refresh Sessions'}</span>
            </button>
            <button
              type="button"
              className="button-pill-danger"
              onClick={handleTerminateOtherSessions}
              disabled={sessionActionLoading}
            >
              {sessionActionLoading ? 'Terminating...' : 'Sign Out Other Devices'}
            </button>
          </div>
        </div>

        {sessionMessage && (
          <div className="dashboard-message success icon-msg" role="alert">
            <Check size={14} />
            <span>{sessionMessage}</span>
          </div>
        )}
        {sessionError && (
          <div className="dashboard-message error icon-msg" role="alert">
            <AlertTriangle size={14} />
            <span>{sessionError}</span>
          </div>
        )}

        {/* Current Active Session Spotlight */}
        {sessionData.current_session && (
          <div className="current-session-box">
            <div className="device-icon-large">
              {sessionData.current_session.device_name?.includes('Phone') ||
              sessionData.current_session.device_name?.includes('Mobile') ? (
                <Smartphone size={24} />
              ) : (
                <Monitor size={24} />
              )}
            </div>
            <div className="current-session-details">
              <div className="session-title-line">
                <h4>
                  {sessionData.current_session.device_name || 'Current Computer'} ·{' '}
                  {sessionData.current_session.browser || 'Web Browser'}
                </h4>
                <span className="badge-current-device">THIS DEVICE (ACTIVE)</span>
              </div>
              <div className="session-meta-row">
                <span>
                  <strong>Operating System:</strong>{' '}
                  {sessionData.current_session.os || 'Desktop OS'}
                </span>
                <span>
                  <strong>IP Address:</strong>{' '}
                  {sessionData.current_session.ip_address || '127.0.0.1'}
                </span>
                <span>
                  <strong>Logged In:</strong>{' '}
                  {formatDateTime(sessionData.current_session.created_at)}
                </span>
                <span>
                  <strong>Last Active:</strong>{' '}
                  {formatDateTime(sessionData.current_session.last_active)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Session History & Activity Table */}
        <div className="session-history-block">
          <h4>Recent Session & Login History</h4>
          <p className="session-history-sub">
            Past sessions that were safely closed or automatically revoked when you logged in elsewhere.
          </p>

          {sessionsLoading ? (
            <p className="loading-text">Loading session security logs...</p>
          ) : sessionData.sessions.length === 0 ? (
            <p className="empty-text">No previous session logs recorded.</p>
          ) : (
            <div className="session-table-wrap">
              <table className="session-table">
                <thead>
                  <tr>
                    <th>Device & Browser</th>
                    <th>Operating System</th>
                    <th>IP Address</th>
                    <th>Signed In At</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionData.sessions.map((sess, idx) => (
                    <tr
                      key={sess.session_id || idx}
                      className={sess.is_current ? 'row-current' : ''}
                    >
                      <td>
                        <strong>{sess.device_name}</strong>
                        <small>{sess.browser}</small>
                      </td>
                      <td>{sess.os}</td>
                      <td className="mono-text">{sess.ip_address}</td>
                      <td>{formatDateTime(sess.created_at)}</td>
                      <td>
                        {sess.is_current ? (
                          <span className="status-pill status-active">Active (Current)</span>
                        ) : sess.status?.includes('Concurrent') ? (
                          <span
                            className="status-pill status-revoked"
                            title="Auto-terminated to prevent concurrent logins"
                          >
                            Terminated (New Login)
                          </span>
                        ) : sess.status?.includes('Logged Out') ? (
                          <span className="status-pill status-closed">Signed Out</span>
                        ) : (
                          <span className="status-pill status-closed">Expired</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export default SecurityCentre

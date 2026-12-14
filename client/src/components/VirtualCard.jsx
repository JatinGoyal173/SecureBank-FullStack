import { useState, useEffect } from 'react'
import { Snowflake, Eye, EyeOff, Copy, Check, Wifi } from 'lucide-react'

const API = 'http://localhost:5000/api/card'

function VirtualCard({ customer, account, refreshKey = 0 }) {
  // const [showNumber, setShowNumber] = useState(false)
  // const [copyMessage, setCopyMessage] = useState('')

  // Card controls state
  const [card, setCard] = useState(null)
  const [limitInput, setLimitInput] = useState('')
  const [controlsLoading, setControlsLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [controlMessage, setControlMessage] = useState('')
  const [controlMessageType, setControlMessageType] = useState('')

  const isFrozen = card?.card_status === 'FROZEN'

  // Reload on mount and whenever a transaction happens (refreshKey changes),
  // so "spent today" stays accurate after card payments.
  useEffect(() => {
    let ignore = false

    async function fetchCard() {
      try {
        const response = await fetch(API, { credentials: 'include' })
        const data = await response.json()
        if (ignore) return

        if (!response.ok) {
          setControlMessage(
            response.status === 401
              ? 'Your session has expired. Please log in again.'
              : data.message || 'Unable to load card controls.'
          )
          setControlMessageType('error')
          return
        }

        setCard(data.card)
      } catch {
        if (!ignore) {
          setControlMessage('Unable to connect to the server.')
          setControlMessageType('error')
        }
      } finally {
        if (!ignore) setControlsLoading(false)
      }
    }

    fetchCard()
    return () => {
      ignore = true
    }
  }, [refreshKey])

  async function sendControl(url, method, body, fallbackError) {
    setSaving(true)
    setControlMessage('')
    setControlMessageType('')

    try {
      const response = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json()

      if (!response.ok) {
        setControlMessage(
          response.status === 401
            ? 'Your session has expired. Please log in again.'
            : data.message || fallbackError
        )
        setControlMessageType('error')
        return false
      }

      setCard(data.card)
      setControlMessage(data.message)
      setControlMessageType('success')
      return true
    } catch {
      setControlMessage('Unable to connect to the server. Please try again.')
      setControlMessageType('error')
      return false
    } finally {
      setSaving(false)
    }
  }

  function toggleFreeze() {
    return sendControl(
      `${API}/freeze`,
      'PATCH',
      { frozen: !isFrozen },
      'Unable to update card status.'
    )
  }

  async function saveLimit(e) {
    e.preventDefault()

    const limitText = limitInput.trim()
    const value = Number(limitText)

    if (
      !/^\d+(\.\d{1,2})?$/.test(limitText) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setControlMessage('Enter a positive limit with up to 2 decimal places.')
      setControlMessageType('error')
      return
    }

    const ok = await sendControl(
      `${API}/limit`,
      'PUT',
      { daily_limit: Math.round(value * 100) / 100 },
      'Unable to update spending limit.'
    )

    if (ok) setLimitInput('')
  }

  function removeLimit() {
    return sendControl(
      `${API}/limit`,
      'PUT',
      { daily_limit: null },
      'Unable to remove spending limit.'
    )
  }

  const limit = card?.daily_limit ?? null
  const spent = card?.spent_today ?? 0
  const usedPercent =
    limit && limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0

  // Get the actual account number from the database.
  const rawAccountNumber = String(account?.account_number ?? '')
    .replace(/\s/g, '')

  // Format the actual number into groups of four digits.
  const formattedAccountNumber =
    rawAccountNumber.match(/.{1,4}/g)?.join(' ') || 'Unavailable'

  // Mask all digits except the last four.
  const maskedAccountNumber =
    rawAccountNumber.length > 0
      ? `${'•'.repeat(Math.max(0, rawAccountNumber.length - 4))}${rawAccountNumber.slice(-4)}`
          .match(/.{1,4}/g)
          ?.join(' ') || 'Unavailable'
      : 'Unavailable'

  // Demo expiry date: three years from today.
  const expiryDate = new Date()
  expiryDate.setFullYear(expiryDate.getFullYear() + 3)

  const expiry = `${String(expiryDate.getMonth() + 1).padStart(2, '0')}/${String(
    expiryDate.getFullYear()
  ).slice(-2)}`

  async function copyAccountNumber() {
    if (!rawAccountNumber) {
      setCopyMessage('Account number unavailable.')
      return
    }

    try {
      await navigator.clipboard.writeText(rawAccountNumber)
      setCopyMessage('Account number copied!')
    } catch {
      setCopyMessage('Copy unavailable. Please copy it manually.')
    }

    setTimeout(() => setCopyMessage(''), 2500)
  }

  return (
    <section className="virtual-card-section">
      <div className="virtual-card-heading">
        <div>
          <h3>My Virtual Card</h3>
          <p>Your SecureBank virtual debit card</p>
        </div>

        <span
          className={`virtual-card-status ${isFrozen ? 'frozen' : ''}`}
        >
          {isFrozen ? 'FROZEN' : 'DEMO CARD'}
        </span>
      </div>

      <div className={`virtual-card ${isFrozen ? 'is-frozen' : ''}`}>
        {isFrozen && (
          <div className="virtual-card-frozen-badge" role="status">
            <Snowflake size={12} /> Card frozen
          </div>
        )}

        <div className="virtual-card-top">
          <div className="virtual-card-brand">
            <span className="virtual-card-logo">S</span>

            <div>
              <strong>SecureBank</strong>
              <span>VIRTUAL DEBIT</span>
            </div>
          </div>

          <span
            className="virtual-card-contactless"
            aria-label="Contactless symbol"
          >
            <Wifi size={18} style={{ transform: 'rotate(90deg)' }} />
          </span>
        </div>

        <div className="virtual-card-chip" aria-label="Decorative card chip">
          <span />
          <span />
          <span />
          <span />
        </div>

        <div className="virtual-card-number" aria-live="polite">
          {showNumber ? formattedAccountNumber : maskedAccountNumber}
        </div>

        <div className="virtual-card-actions">
          <button
            type="button"
            onClick={() => setShowNumber((previous) => !previous)}
            aria-pressed={showNumber}
          >
            {showNumber ? <EyeOff size={12} /> : <Eye size={12} />}
            <span>{showNumber ? 'Hide number' : 'Show number'}</span>
          </button>

          <button type="button" onClick={copyAccountNumber}>
            {copyMessage === 'Account number copied!' ? <Check size={12} /> : <Copy size={12} />}
            <span>Copy account number</span>
          </button>
        </div>

        {copyMessage && (
          <p className="virtual-card-copy-message" role="status">
            {copyMessage}
          </p>
        )}

        <div className="virtual-card-bottom">
          <div className="virtual-card-holder">
            <span>CARDHOLDER</span>
            <strong>{customer?.full_name || 'Account Holder'}</strong>
          </div>

          <div className="virtual-card-expiry">
            <span>EXPIRES</span>
            <strong>{expiry}</strong>
          </div>

          <div className="virtual-card-mark">SB</div>
        </div>
      </div>

      <div className="card-controls">
        <h4>Card controls</h4>

        {controlsLoading ? (
          <p className="card-controls-hint">Loading controls...</p>
        ) : (
          <>
            <div className="card-control-row">
              <div>
                <strong>{isFrozen ? 'Card is frozen' : 'Card is active'}</strong>
                <span>
                  {isFrozen
                    ? 'Card payments are blocked until you unfreeze.'
                    : 'Freeze your card to block card payments instantly.'}
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isFrozen}
                aria-label="Freeze card"
                className={`card-switch ${isFrozen ? 'on' : ''}`}
                onClick={toggleFreeze}
                disabled={saving || !card}
              >
                <span />
              </button>
            </div>

            <div className="card-limit-block">
              <div className="card-control-row">
                <div>
                  <strong>Daily spending limit</strong>
                  <span>
                    {limit === null
                      ? 'No limit set.'
                      : `₹${spent.toFixed(2)} of ₹${limit.toFixed(2)} used today`}
                  </span>
                </div>

                {limit !== null && (
                  <button
                    type="button"
                    className="card-link-button"
                    onClick={removeLimit}
                    disabled={saving}
                  >
                    Remove
                  </button>
                )}
              </div>

              {limit !== null && (
                <div
                  className="limit-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={usedPercent}
                >
                  <span
                    className={usedPercent >= 90 ? 'danger' : ''}
                    style={{ width: `${usedPercent}%` }}
                  />
                </div>
              )}

              <form className="card-limit-form" onSubmit={saveLimit}>
                <label htmlFor="card-limit-input" className="sr-only">
                  Daily spending limit in rupees
                </label>
                <input
                  id="card-limit-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={limit === null ? 'Set limit (₹)' : 'New limit (₹)'}
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                />
                <button type="submit" disabled={saving}>
                  {limit === null ? 'Set limit' : 'Update'}
                </button>
              </form>
            </div>
          </>
        )}

        {controlMessage && (
          <p
            className={`dashboard-message ${controlMessageType}`}
            role="status"
            aria-live="polite"
          >
            {controlMessage}
          </p>
        )}
      </div>

      <p className="virtual-card-note">
        This demo card displays your bank account number. It is not a real
        debit card and cannot be used for real purchases.
      </p>
    </section>
  )
}

export default VirtualCard

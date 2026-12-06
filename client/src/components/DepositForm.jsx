import { useState } from 'react'
import { PlusCircle, ArrowRight, CheckCircle2 } from 'lucide-react'

const PRESET_AMOUNTS = [500, 1000, 2500, 5000]

function DepositForm({ account, onDepositSuccess, embedded = false }) {
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [loading, setLoading] = useState(false)

  const handleDeposit = async (e) => {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const accountNumber = String(account?.account_number ?? '').trim()
    const amountText = amount.trim()
    const depositAmount = Number(amountText)

    if (!/^\d{16}$/.test(accountNumber)) {
      setMessage('Your account number is invalid. Please log out and log in again.')
      setMessageType('error')
      return
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(depositAmount) ||
      depositAmount <= 0
    ) {
      setMessage('Enter a valid positive amount with up to 2 decimal places.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/transactions/deposit', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          account_number: accountNumber,
          amount: Math.round(depositAmount * 100) / 100,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(
          response.status === 401
            ? 'Your session has expired. Please log in again.'
            : data.message || 'Deposit failed. Please try again.'
        )
        setMessageType('error')
        return
      }

      setAmount('')
      setMessage(`₹${depositAmount.toFixed(2)} deposited successfully!`)
      setMessageType('success')

      if (typeof onDepositSuccess === 'function') {
        onDepositSuccess(data.balance)
      }
    } catch (error) {
      console.error('Deposit error:', error)
      setMessage('Unable to connect to the server. Please try again.')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className={embedded ? 'money-form-embedded' : 'deposit-card'}>
      <div className="deposit-heading">
        <div className="deposit-icon" aria-hidden="true">
          <PlusCircle size={20} />
        </div>
        <div>
          <h3>Deposit Money</h3>
          <p>Add funds directly to your SecureBank account.</p>
        </div>
      </div>

      <form onSubmit={handleDeposit}>
        <label htmlFor="deposit-amount">Deposit amount (₹)</label>
        <input
          id="deposit-amount"
          type="number"
          placeholder="e.g. 1000.00"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="amount-chips" aria-label="Quick deposit amounts">
          {PRESET_AMOUNTS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={Number(amount) === preset ? 'amount-chip active' : 'amount-chip'}
              onClick={() => setAmount(String(preset))}
            >
              ₹{preset.toLocaleString('en-IN')}
            </button>
          ))}
        </div>

        <div className="form-summary-strip">
          <span>Instant Credit · Zero Fee</span>
          <span>
            <CheckCircle2 size={13} /> Verified account
          </span>
        </div>

        <button type="submit" disabled={loading}>
          <span>{loading ? 'Processing...' : 'Deposit Money'}</span>
          <ArrowRight size={15} />
        </button>
      </form>

      {message && (
        <p className={`dashboard-message ${messageType}`} role="status" aria-live="polite">
          {message}
        </p>
      )}

      <p className="deposit-note">Please verify the amount before submitting.</p>
    </section>
  )
}

export default DepositForm

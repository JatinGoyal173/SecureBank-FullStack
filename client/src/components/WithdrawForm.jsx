// import { useState } from 'react'
// import { ArrowDownToLine, ArrowRight, ShieldCheck } from 'lucide-react'

const PRESET_AMOUNTS = [500, 1000, 2500, 5000]

function WithdrawForm({ account, onWithdrawSuccess, embedded = false }) {
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [loading, setLoading] = useState(false)

  const handleWithdraw = async (e) => {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const amountText = amount.trim()
    const withdrawalAmount = Number(amountText)

    if (
      !/^\d+(\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(withdrawalAmount) ||
      withdrawalAmount <= 0
    ) {
      setMessage('Enter a valid positive amount with up to 2 decimal places.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/transactions/withdraw', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_number: account.account_number,
          amount: Math.round(withdrawalAmount * 100) / 100,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(
          response.status === 401
            ? 'Your session has expired. Please log in again.'
            : data.message || 'Withdrawal failed. Please try again.'
        )
        setMessageType('error')
        return
      }

      setAmount('')
      setMessage(`₹${withdrawalAmount.toFixed(2)} withdrawn successfully!`)
      setMessageType('success')

      onWithdrawSuccess(data.balance)
    } catch (error) {
      console.error('Withdrawal error:', error)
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
          <ArrowDownToLine size={20} />
        </div>
        <div>
          <h3>Withdraw Money</h3>
          <p>Withdraw funds securely from your balance.</p>
        </div>
      </div>

      <form onSubmit={handleWithdraw}>
        <label htmlFor="withdraw-amount">Withdrawal amount (₹)</label>
        <input
          id="withdraw-amount"
          type="number"
          placeholder="e.g. 500.00"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="amount-chips" aria-label="Quick withdrawal amounts">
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
          <span>Cash & ATM Debit · Zero Fee</span>
          <span>
            <ShieldCheck size={13} /> Balance checked
          </span>
        </div>

        <button type="submit" disabled={loading}>
          <span>{loading ? 'Processing...' : 'Withdraw Money'}</span>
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

export default WithdrawForm

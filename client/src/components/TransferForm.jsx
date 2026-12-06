import { useState } from 'react'
import { ArrowLeftRight, ArrowRight, CheckCircle2 } from 'lucide-react'

const PRESET_AMOUNTS = [500, 1000, 2500, 5000]

function TransferForm({ account, onTransferSuccess, embedded = false }) {
  const [recipientAccountNumber, setRecipientAccountNumber] = useState('')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [loading, setLoading] = useState(false)

  const handleTransfer = async (e) => {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const recipientNumber = recipientAccountNumber.trim()
    const amountText = amount.trim()
    const transferAmount = Number(amountText)
    const senderNumber = String(account?.account_number ?? '')

    if (!/^\d{16}$/.test(recipientNumber)) {
      setMessage('Enter a valid 16-digit recipient account number.')
      setMessageType('error')
      return
    }

    if (recipientNumber === senderNumber) {
      setMessage('You cannot transfer money to your own account.')
      setMessageType('error')
      return
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(transferAmount) ||
      transferAmount <= 0
    ) {
      setMessage('Enter a valid positive amount with up to 2 decimal places.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/transactions/transfer', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipient_account_number: recipientNumber,
          amount: Math.round(transferAmount * 100) / 100,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(
          response.status === 401
            ? 'Your session has expired. Please log in again.'
            : data.message || 'Transfer failed. Please try again.'
        )
        setMessageType('error')
        return
      }

      setAmount('')
      setRecipientAccountNumber('')
      setMessage(`₹${transferAmount.toFixed(2)} transferred successfully!`)
      setMessageType('success')

      if (typeof onTransferSuccess === 'function') {
        onTransferSuccess(data.balance)
      }
    } catch (error) {
      console.error('Transfer error:', error)
      setMessage('Unable to connect to the server. Please try again.')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className={embedded ? 'money-form-embedded' : 'transfer-card'}>
      <div className="transfer-heading">
        <div className="transfer-icon" aria-hidden="true">
          <ArrowLeftRight size={19} />
        </div>
        <div>
          <h3>Transfer Money</h3>
          <p>Send money to another SecureBank 16-digit account.</p>
        </div>
      </div>

      <form onSubmit={handleTransfer}>
        <label htmlFor="recipient-account-number">Recipient account number</label>
        <input
          id="recipient-account-number"
          type="text"
          placeholder="Enter 16-digit account number"
          value={recipientAccountNumber}
          onChange={(e) =>
            setRecipientAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 16))
          }
          maxLength={16}
          inputMode="numeric"
          pattern="[0-9]{16}"
          autoComplete="off"
          required
        />

        <label htmlFor="transfer-amount">Transfer amount (₹)</label>
        <input
          id="transfer-amount"
          type="number"
          placeholder="e.g. 500.00"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="amount-chips" aria-label="Quick transfer amounts">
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
          <span>Instant · Zero Fee</span>
          <span>
            <CheckCircle2 size={13} /> Atomic transfer
          </span>
        </div>

        <button type="submit" disabled={loading}>
          <span>{loading ? 'Processing...' : 'Transfer Money'}</span>
          <ArrowRight size={15} />
        </button>
      </form>

      {message && (
        <p className={`dashboard-message ${messageType}`} role="status" aria-live="polite">
          {message}
        </p>
      )}

      <p className="transfer-note">Verify the recipient account number before transferring.</p>
    </section>
  )
}

export default TransferForm

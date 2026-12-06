import { useState } from 'react'
import { CreditCard, ArrowRight, ShieldCheck } from 'lucide-react'

const PRESET_AMOUNTS = [500, 1000, 2500, 5000]

function CardPayment({ onPaymentSuccess, embedded = false }) {
  const [merchant, setMerchant] = useState('')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [loading, setLoading] = useState(false)

  const handlePayment = async (e) => {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const amountText = amount.trim()
    const paymentAmount = Number(amountText)

    if (merchant.trim().length < 2 || merchant.trim().length > 100) {
      setMessage('Enter a merchant name between 2 and 100 characters.')
      setMessageType('error')
      return
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(amountText) ||
      !Number.isFinite(paymentAmount) ||
      paymentAmount <= 0
    ) {
      setMessage('Enter a valid positive amount with up to 2 decimal places.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/transactions/card-payment', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchant_name: merchant.trim(),
          amount: Math.round(paymentAmount * 100) / 100,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setMessage(
          response.status === 401
            ? 'Your session has expired. Please log in again.'
            : data.message || 'Payment failed. Please try again.'
        )
        setMessageType('error')
        return
      }

      setMessage(
        `Payment of ₹${paymentAmount.toFixed(2)} to ${data.merchant_name} was successful!`
      )
      setMessageType('success')
      setMerchant('')
      setAmount('')

      onPaymentSuccess(data.balance)
    } catch {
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
          <CreditCard size={19} />
        </div>
        <div>
          <h3>Card Payment</h3>
          <p>Make a simulated virtual card payment to a merchant.</p>
        </div>
      </div>

      <form onSubmit={handlePayment}>
        <label htmlFor="merchant-name">Merchant name</label>
        <input
          id="merchant-name"
          type="text"
          minLength={2}
          maxLength={100}
          placeholder="e.g. Amazon"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          required
        />

        <label htmlFor="card-payment-amount">Payment amount (₹)</label>
        <input
          id="card-payment-amount"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="e.g. 750.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="amount-chips" aria-label="Quick payment amounts">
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
          <span>Card Limit & Freeze Enforced</span>
          <span>
            <ShieldCheck size={13} /> Protected
          </span>
        </div>

        <button type="submit" disabled={loading}>
          <span>{loading ? 'Processing...' : 'Pay Now'}</span>
          <ArrowRight size={15} />
        </button>
      </form>

      {message && (
        <p className={`dashboard-message ${messageType}`} role="status" aria-live="polite">
          {message}
        </p>
      )}

      <p className="deposit-note">Demo payment only. No real card or payment gateway is used.</p>
    </section>
  )
}

export default CardPayment

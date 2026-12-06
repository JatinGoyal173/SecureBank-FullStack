import { useState } from 'react'
import {
  Eye,
  EyeOff,
  PlusCircle,
  ArrowDownToLine,
  ArrowLeftRight,
  CreditCard,
  Wallet,
} from 'lucide-react'

function AccountCard({ customer, account, balance, onQuickAction }) {
  const [hideBalance, setHideBalance] = useState(false)

  const formattedBalance = Number(balance).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  return (
    <section className="account-card">
      <div className="account-card-heading">
        <div>
          <p className="card-label">AVAILABLE BALANCE</p>
          <div className="balance-row">
            <h3 className="balance-amount">
              {hideBalance ? '₹••••••' : `₹${formattedBalance}`}
            </h3>
            <button
              type="button"
              className="balance-toggle-btn"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              title={hideBalance ? 'Show balance' : 'Hide balance'}
            >
              {hideBalance ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>
        </div>
        <div className="balance-icon" aria-hidden="true">
          <Wallet size={20} />
        </div>
      </div>

      {typeof onQuickAction === 'function' && (
        <div className="account-quick-pills">
          <button type="button" onClick={() => onQuickAction('deposit')}>
            <PlusCircle size={14} /> Deposit
          </button>
          <button type="button" onClick={() => onQuickAction('withdraw')}>
            <ArrowDownToLine size={14} /> Withdraw
          </button>
          <button type="button" onClick={() => onQuickAction('transfer')}>
            <ArrowLeftRight size={14} /> Transfer
          </button>
          <button type="button" onClick={() => onQuickAction('card-payment')}>
            <CreditCard size={14} /> Card Pay
          </button>
        </div>
      )}

      <div className="account-divider" />

      <div className="account-info">
        <div>
          <span>Account holder</span>
          <strong>{customer.full_name}</strong>
        </div>
        <div>
          <span>Account number</span>
          <strong className="mono-text">{account.account_number}</strong>
        </div>
        <div>
          <span>Account type</span>
          <strong>{account.account_type}</strong>
        </div>
      </div>
    </section>
  )
}

export default AccountCard

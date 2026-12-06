import { useState, useMemo } from 'react'
import {
  Search,
  RefreshCw,
  Download,
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
} from 'lucide-react'

function TransactionHistory({
  transactions,
  loading,
  error,
  onRefresh,
  compact = false,
  onViewAll,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')

  const formatAmount = (value) =>
    Number(value).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatDate = (value) => {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Date unavailable'
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return transactions.filter((t) => {
      if (typeFilter !== 'ALL' && t.transaction_type !== typeFilter) return false
      if (!query) return true
      const text = `${t.description || ''} ${t.category || ''} ${t.transaction_type || ''}`.toLowerCase()
      return text.includes(query)
    })
  }, [transactions, searchQuery, typeFilter])

  const displayedTransactions = compact
    ? filteredTransactions.slice(0, 5)
    : filteredTransactions

  const exportCsv = () => {
    if (!filteredTransactions.length) return
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const header = ['Date', 'Type', 'Category', 'Description', 'Amount (INR)']
    const rows = filteredTransactions.map((t) => [
      new Date(t.created_at).toISOString(),
      t.transaction_type,
      t.category || 'General',
      t.description || '',
      (t.transaction_type === 'DEPOSIT' ? '+' : '-') + Number(t.amount).toFixed(2),
    ])
    const csv = [header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `securebank-transactions-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="transaction-history">
      <div className="history-heading">
        <div>
          <h3>{compact ? 'Recent Transactions' : 'Transaction History'}</h3>
          <p>
            {compact
              ? 'Your latest account movements at a glance.'
              : 'Search, filter, and export your account activity.'}
          </p>
        </div>

        <div className="history-actions-bar">
          {!compact && transactions.length > 0 && (
            <button
              type="button"
              className="btn-outline-sm"
              onClick={exportCsv}
              title="Download transactions as CSV"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          )}
          {compact && typeof onViewAll === 'function' && (
            <button type="button" className="btn-outline-sm" onClick={onViewAll}>
              View all
            </button>
          )}
          <button
            type="button"
            className="btn-outline-sm"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {!compact && (
        <div className="history-toolbar">
          <div className="history-search-box">
            <Search size={15} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, description, or category..."
              aria-label="Search transactions"
            />
          </div>

          <div className="history-filter-pills" role="tablist" aria-label="Filter transaction type">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'DEPOSIT', label: 'Deposits' },
              { id: 'WITHDRAWAL', label: 'Withdrawals' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={typeFilter === tab.id ? 'filter-pill active' : 'filter-pill'}
                onClick={() => setTypeFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="history-empty-state">Loading transactions...</p>
      ) : error ? (
        <div className="history-error-box">
          <p role="alert">{error}</p>
          <button type="button" className="btn-outline-sm" onClick={onRefresh}>
            Try Again
          </button>
        </div>
      ) : displayedTransactions.length === 0 ? (
        <div className="history-empty-state">
          <ReceiptText size={24} />
          <p>
            {transactions.length === 0
              ? 'No transactions yet.'
              : 'No transactions match your current filter.'}
          </p>
        </div>
      ) : (
        <div className="tx-table-wrap">
          <table className="tx-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Category</th>
                <th>Date</th>
                <th>Status</th>
                <th className="tx-align-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {displayedTransactions.map((transaction) => {
                const isCredit = transaction.transaction_type === 'DEPOSIT'
                return (
                  <tr key={transaction.transaction_id}>
                    <td>
                      <div className="tx-desc-cell">
                        <span className={`tx-dir-icon ${isCredit ? 'credit' : 'debit'}`}>
                          {isCredit ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                        </span>
                        <div>
                          <strong>{transaction.description || 'Bank transaction'}</strong>
                          <small>{(transaction.transaction_type || 'TRANSACTION').replace(/_/g, ' ')}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="tx-category-pill">
                        {transaction.category || 'General'}
                      </span>
                    </td>
                    <td className="tx-date-cell">{formatDate(transaction.created_at)}</td>
                    <td>
                      <span className="tx-status-pill">Completed</span>
                    </td>
                    <td className={`tx-amount-cell tx-align-right ${isCredit ? 'credit' : 'debit'}`}>
                      {isCredit ? '+' : '−'}₹{formatAmount(transaction.amount)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default TransactionHistory

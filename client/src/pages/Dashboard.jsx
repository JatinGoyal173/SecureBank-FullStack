import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  LayoutDashboard,
  ArrowLeftRight,
  CreditCard,
  BarChart3,
  ReceiptText,
  ShieldCheck,
  LogOut,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  PlusCircle,
  ArrowDownToLine,
} from 'lucide-react'
import AccountCard from '../components/AccountCard'
import DepositForm from '../components/DepositForm'
import WithdrawForm from '../components/WithdrawForm'
import TransferForm from '../components/TransferForm'
import CardPayment from '../components/CardPayment'
import TransactionHistory from '../components/TransactionHistory'
import VirtualCard from '../components/VirtualCard'
import SpendingAnalysis from '../components/SpendingAnalysis'
import SecurityCentre from '../components/SecurityCentre'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'money', label: 'Move Money', icon: ArrowLeftRight },
  { id: 'my-card', label: 'My Card', icon: CreditCard },
  { id: 'spending', label: 'Spending Analysis', icon: BarChart3 },
  { id: 'activity', label: 'Activity', icon: ReceiptText },
  { id: 'security', label: 'Security Centre', icon: ShieldCheck },
]

const MONEY_TABS = [
  { id: 'deposit', label: 'Deposit', icon: PlusCircle },
  { id: 'withdraw', label: 'Withdraw', icon: ArrowDownToLine },
  { id: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
  { id: 'card-payment', label: 'Card Payment', icon: CreditCard },
]

function Dashboard({ user, onLogout }) {
  const { account } = user
  const [customer, setCustomer] = useState(user.customer)
  const [balance, setBalance] = useState(Number(account.balance))
  const [transactions, setTransactions] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [activeSection, setActiveSection] = useState('overview')
  const [activeMoneyTab, setActiveMoneyTab] = useState('transfer')
  const [cardRefreshKey, setCardRefreshKey] = useState(0)
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0)

  // Periodic heartbeat to verify single active session compliance in real time
  useEffect(() => {
    const checkSessionStatus = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/auth/session-check', {
          method: 'GET',
          credentials: 'include',
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          if (data.code === 'SESSION_SUPERSEDED' || res.status === 401) {
            if (onLogout) {
              onLogout(
                data.message ||
                  'You were logged out because this account logged in from another device or browser.'
              )
            }
          }
        }
      } catch {
        // network blips don't log out immediately
      }
    }

    const interval = setInterval(checkSessionStatus, 15000)
    const handleFocus = () => checkSessionStatus()
    window.addEventListener('focus', handleFocus)

    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [onLogout])

  const loadAccountAndTransactions = useCallback(async () => {
    const [historyRes, meRes] = await Promise.all([
      fetch('http://localhost:5000/api/transactions/history', {
        method: 'GET',
        credentials: 'include',
      }),
      fetch('http://localhost:5000/api/auth/me', {
        method: 'GET',
        credentials: 'include',
      }),
    ])
    const historyData = await historyRes.json()
    const meData = await meRes.json().catch(() => null)
    return { historyRes, historyData, meRes, meData }
  }, [])

  const applySyncResults = useCallback(
    ({ historyRes, historyData, meRes, meData }) => {
      if (!historyRes.ok) {
        if (historyData.code === 'SESSION_SUPERSEDED') {
          if (onLogout) onLogout(historyData.message)
          return
        }
        setHistoryError(
          historyRes.status === 401
            ? 'Your session has expired. Please log in again.'
            : historyData.message || 'Unable to load transaction history.'
        )
        return
      }

      setHistoryError('')
      setTransactions(Array.isArray(historyData.transactions) ? historyData.transactions : [])

      if (meRes.ok && meData?.account) {
        setBalance(Number(meData.account.balance))
      }
      if (meRes.ok && meData?.customer) {
        setCustomer(meData.customer)
      }
    },
    [onLogout]
  )

  const fetchTransactions = useCallback(async () => {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const results = await loadAccountAndTransactions()
      applySyncResults(results)
    } catch (error) {
      console.error('Transaction history error:', error)
      setHistoryError('Unable to connect to the server.')
    } finally {
      setHistoryLoading(false)
    }
  }, [loadAccountAndTransactions, applySyncResults])

  useEffect(() => {
    let ignore = false

    async function initDashboardData() {
      try {
        const results = await loadAccountAndTransactions()
        if (!ignore) applySyncResults(results)
      } catch (error) {
        console.error('Transaction history error:', error)
        if (!ignore) setHistoryError('Unable to connect to the server.')
      } finally {
        if (!ignore) setHistoryLoading(false)
      }
    }

    initDashboardData()
    return () => {
      ignore = true
    }
  }, [loadAccountAndTransactions, applySyncResults])

  const handleTransactionSuccess = useCallback(
    (newBalance) => {
      if (newBalance !== undefined && newBalance !== null) setBalance(Number(newBalance))
      fetchTransactions()
      setCardRefreshKey((key) => key + 1)
      setAnalyticsRefreshKey((key) => key + 1)
    },
    [fetchTransactions]
  )

  const handleProfileUpdate = useCallback((updatedCustomer) => {
    setCustomer((prev) => ({
      ...prev,
      ...updatedCustomer,
    }))
  }, [])

  const normalizedAccount = {
    ...account,
    account_number: String(account.account_number ?? ''),
  }

  const cashFlowSummary = useMemo(() => {
    let inflow = 0
    let outflow = 0
    for (const tx of transactions) {
      const amt = Number(tx.amount || 0)
      if (tx.transaction_type === 'DEPOSIT') inflow += amt
      else outflow += amt
    }
    const maxVal = Math.max(inflow, outflow, 1)
    return {
      inflow,
      outflow,
      inflowPct: Math.round((inflow / maxVal) * 100),
      outflowPct: Math.round((outflow / maxVal) * 100),
      totalCount: transactions.length,
    }
  }, [transactions])

  const handleQuickAction = (moneyTab) => {
    setActiveMoneyTab(moneyTab)
    setActiveSection('money')
  }

  const userInitials = (customer.full_name || 'S')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const firstName = (customer.full_name || 'Customer').split(' ')[0]

  return (
    <div className="banking-shell">
      {/* Left Navigation Sidebar */}
      <aside className="banking-sidebar" aria-label="Primary banking navigation">
        <a
          className="sidebar-brand"
          href="#overview"
          onClick={(e) => {
            e.preventDefault()
            setActiveSection('overview')
          }}
        >
          <span className="brand-mark sidebar-logo">S</span>
          <span>SecureBank</span>
        </a>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={isActive ? 'sidebar-link active' : 'sidebar-link'}
                onClick={() => setActiveSection(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <span className="user-avatar">{userInitials}</span>
            <div className="sidebar-user-meta">
              <strong title={customer.full_name}>{customer.full_name}</strong>
              <small>Acct •••• {normalizedAccount.account_number.slice(-4)}</small>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={() => onLogout()}
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="banking-workspace">
        <header className="workspace-topbar">
          <div>
            <p className="dashboard-eyebrow">YOUR SECUREBANK ACCOUNT</p>
            <h1>Good to see you, {firstName}.</h1>
          </div>

          <div className="workspace-topbar-right">
            <div className="account-status">
              <span className="status-dot" /> Single session secured
            </div>
            <button
              type="button"
              className="mobile-logout-btn"
              onClick={() => onLogout()}
            >
              <LogOut size={14} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {/* Mobile horizontal nav */}
        <nav className="mobile-section-tabs" aria-label="Mobile banking navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={activeSection === item.id ? 'active' : ''}
                onClick={() => setActiveSection(item.id)}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <main className="workspace-content">
          {activeSection === 'overview' && (
            <div className="section-stack">
              <section className="overview-grid">
                <AccountCard
                  customer={customer}
                  account={normalizedAccount}
                  balance={balance}
                  onQuickAction={handleQuickAction}
                />

                <div className="cashflow-snapshot-card">
                  <div className="cashflow-card-head">
                    <div>
                      <p className="panel-kicker">CASH FLOW SNAPSHOT</p>
                      <h3>Account Activity Summary</h3>
                    </div>
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => setActiveSection('spending')}
                    >
                      Full Analytics
                    </button>
                  </div>

                  <div className="cashflow-bars-stack">
                    <div className="cashflow-metric">
                      <div className="cashflow-metric-row">
                        <span className="cashflow-label inflow">
                          <TrendingUp size={15} /> Total Inflow
                        </span>
                        <strong>
                          ₹
                          {cashFlowSummary.inflow.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </strong>
                      </div>
                      <div className="cashflow-track">
                        <span
                          className="cashflow-fill inflow"
                          style={{ width: `${cashFlowSummary.inflowPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="cashflow-metric">
                      <div className="cashflow-metric-row">
                        <span className="cashflow-label outflow">
                          <TrendingDown size={15} /> Total Outflow
                        </span>
                        <strong>
                          ₹
                          {cashFlowSummary.outflow.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </strong>
                      </div>
                      <div className="cashflow-track">
                        <span
                          className="cashflow-fill outflow"
                          style={{ width: `${cashFlowSummary.outflowPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="cashflow-card-foot">
                    <span>{cashFlowSummary.totalCount} total recorded transactions</span>
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => setActiveSection('security')}
                    >
                      <ShieldCheck size={14} /> Security Centre
                    </button>
                  </div>
                </div>
              </section>

              <TransactionHistory
                transactions={transactions}
                loading={historyLoading}
                error={historyError}
                onRefresh={fetchTransactions}
                compact
                onViewAll={() => setActiveSection('activity')}
              />
            </div>
          )}

          {activeSection === 'money' && (
            <div className="money-hub-grid">
              <div className="money-hub-card">
                <div className="money-tabs" role="tablist" aria-label="Money operations">
                  {MONEY_TABS.map((tab) => {
                    const Icon = tab.icon
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeMoneyTab === tab.id}
                        className={activeMoneyTab === tab.id ? 'money-tab active' : 'money-tab'}
                        onClick={() => setActiveMoneyTab(tab.id)}
                      >
                        <Icon size={15} />
                        <span>{tab.label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="money-hub-body">
                  {activeMoneyTab === 'deposit' && (
                    <DepositForm
                      account={normalizedAccount}
                      onDepositSuccess={handleTransactionSuccess}
                      embedded
                    />
                  )}
                  {activeMoneyTab === 'withdraw' && (
                    <WithdrawForm
                      account={normalizedAccount}
                      onWithdrawSuccess={handleTransactionSuccess}
                      embedded
                    />
                  )}
                  {activeMoneyTab === 'transfer' && (
                    <TransferForm
                      account={normalizedAccount}
                      onTransferSuccess={handleTransactionSuccess}
                      embedded
                    />
                  )}
                  {activeMoneyTab === 'card-payment' && (
                    <CardPayment
                      onPaymentSuccess={handleTransactionSuccess}
                      embedded
                    />
                  )}
                </div>
              </div>

              <div className="money-hub-side">
                <AccountCard
                  customer={customer}
                  account={normalizedAccount}
                  balance={balance}
                />
                <VirtualCard
                  customer={customer}
                  account={normalizedAccount}
                  refreshKey={cardRefreshKey}
                />
              </div>
            </div>
          )}

          {activeSection === 'my-card' && (
            <div className="card-section-inner">
              <VirtualCard
                customer={customer}
                account={normalizedAccount}
                refreshKey={cardRefreshKey}
              />
              <div className="card-benefits">
                <span className="benefit-symbol">
                  <CreditCard size={22} />
                </span>
                <h3>Card controls built for clarity.</h3>
                <p>
                  Your virtual card preview displays your account number for this project demo. It
                  is not a real payment card.
                </p>
                <div className="benefit-line">
                  <CheckCircle2 size={15} />
                  <span>Account details at a glance</span>
                </div>
                <div className="benefit-line">
                  <CheckCircle2 size={15} />
                  <span>Copy your account number</span>
                </div>
                <div className="benefit-line">
                  <CheckCircle2 size={15} />
                  <span>Freeze and unfreeze instantly</span>
                </div>
                <div className="benefit-line">
                  <CheckCircle2 size={15} />
                  <span>Set a daily spending limit</span>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'spending' && (
            <SpendingAnalysis key={analyticsRefreshKey} />
          )}

          {activeSection === 'activity' && (
            <TransactionHistory
              transactions={transactions}
              loading={historyLoading}
              error={historyError}
              onRefresh={fetchTransactions}
            />
          )}

          {activeSection === 'security' && (
            <SecurityCentre
              customer={customer}
              account={normalizedAccount}
              onProfileUpdate={handleProfileUpdate}
              onLogout={onLogout}
            />
          )}

          <footer className="dashboard-footer">
            <span>© SecureBank · Advanced Secure Digital Banking System</span>
            <span>Simple banking. Clearer control. Single session secured.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default Dashboard

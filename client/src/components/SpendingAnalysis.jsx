import { useState, useEffect } from 'react'
import {
  TrendingDown,
  TrendingUp,
  Scale,
  Activity,
  Download,
  Lightbulb,
  Target,
  ShieldCheck,
  ShoppingBag,
  Utensils,
  Zap,
  ArrowUpRight,
  ArrowDownLeft,
  Banknote,
  Film,
  CreditCard,
  Wallet,
  AlertTriangle,
} from 'lucide-react'

const CATEGORY_COLORS = {
  'Shopping & Retail': '#102a43',
  'Food & Dining': '#c9a96e',
  'Bills & Utilities': '#64748b',
  'Transfers': '#1e527d',
  'Cash & ATM': '#334155',
  'Entertainment': '#6366f1',
  'Income / Transfers': '#247653',
  'Income / Deposit': '#247653',
  'General': '#475569',
}

function getCategoryIcon(category) {
  switch (category) {
    case 'Shopping & Retail':
      return <ShoppingBag size={16} />
    case 'Food & Dining':
      return <Utensils size={16} />
    case 'Bills & Utilities':
      return <Zap size={16} />
    case 'Transfers':
      return <ArrowUpRight size={16} />
    case 'Cash & ATM':
      return <Banknote size={16} />
    case 'Entertainment':
      return <Film size={16} />
    case 'Income / Transfers':
      return <ArrowDownLeft size={16} />
    case 'Income / Deposit':
      return <Wallet size={16} />
    default:
      return <CreditCard size={16} />
  }
}

function formatCompactRupee(val) {
  const num = Number(val || 0)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`
  return `₹${Math.round(num)}`
}

function SpendingAnalysis() {
  const [period, setPeriod] = useState('30d')
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeHoverBar, setActiveHoverBar] = useState(null)

  useEffect(() => {
    let ignore = false

    async function loadAnalytics() {
      try {
        const res = await fetch(
          `http://localhost:5000/api/transactions/analytics?period=${period}`,
          {
            method: 'GET',
            credentials: 'include',
          }
        )
        const data = await res.json()
        if (ignore) return
        if (res.ok) {
          setAnalytics(data)
          setError('')
        } else {
          setError(data.message || 'Unable to load spending analysis.')
        }
      } catch (err) {
        console.error('Analytics fetch error:', err)
        if (!ignore) setError('Could not connect to analytics service.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    loadAnalytics()
    return () => {
      ignore = true
    }
  }, [period])

  const handlePeriodChange = (nextPeriod) => {
    if (nextPeriod === period) return
    setLoading(true)
    setError('')
    setPeriod(nextPeriod)
  }

  const formatAmount = (val) =>
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const summary = analytics?.summary || {
    total_spending: 0,
    total_deposits: 0,
    net_savings: 0,
    savings_rate: 0,
    daily_average: 0,
    spending_count: 0,
    deposit_count: 0,
    max_single_spend: 0,
  }

  const categories = analytics?.categories || []
  const trends = analytics?.trends || []
  const topMerchants = analytics?.top_merchants || []
  const comparison = analytics?.comparison

  const maxTrendVal = Math.max(
    ...trends.map((t) => Math.max(t.spent, t.deposited)),
    100
  )

  // Donut chart SVG geometry
  const donutRadius = 56
  const donutCircumference = 2 * Math.PI * donutRadius
  const donutSlices = categories.reduce((acc, cat) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].nextOffset : 0
    const sliceLen = (Math.max(0, cat.percentage) / 100) * donutCircumference
    acc.push({
      ...cat,
      strokeDasharray: `${sliceLen} ${donutCircumference}`,
      strokeDashoffset: -prevOffset,
      nextOffset: prevOffset + sliceLen,
    })
    return acc
  }, [])

  const exportAnalyticsCsv = () => {
    if (!analytics) return
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const rows = [
      ['Period', period],
      ['Total Outflow (INR)', summary.total_spending],
      ['Total Inflow (INR)', summary.total_deposits],
      ['Net Cash Flow (INR)', summary.net_savings],
      ['Daily Average (INR)', summary.daily_average],
      [],
      ['Category', 'Transactions', 'Amount (INR)', 'Percentage'],
      ...categories.map((c) => [c.name, c.count, c.amount, `${c.percentage}%`]),
    ]
    const csv = rows.map((r) => r.map(escapeCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `securebank-analytics-${period}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="spending-analysis">
      {/* Header controls & time filter */}
      <div className="analysis-header-row">
        <div>
          <div className="dashboard-eyebrow">SMART FINANCIAL INTELLIGENCE</div>
          <h2>Spending & Cash Flow Analysis</h2>
          <p className="analysis-subtitle">
            Track spending habits, cash flow, and category distribution in real time.
          </p>
        </div>

        <div className="analysis-controls-right">
          <div className="period-tabs-group" role="tablist" aria-label="Analysis timeframe">
            <button
              type="button"
              className={period === 'this_month' ? 'period-pill active' : 'period-pill'}
              onClick={() => handlePeriodChange('this_month')}
            >
              This Month
            </button>
            <button
              type="button"
              className={period === '30d' ? 'period-pill active' : 'period-pill'}
              onClick={() => handlePeriodChange('30d')}
            >
              30 Days
            </button>
            <button
              type="button"
              className={period === '90d' ? 'period-pill active' : 'period-pill'}
              onClick={() => handlePeriodChange('90d')}
            >
              90 Days
            </button>
            <button
              type="button"
              className={period === 'all' ? 'period-pill active' : 'period-pill'}
              onClick={() => handlePeriodChange('all')}
            >
              All Time
            </button>
          </div>

          {analytics && (
            <button
              type="button"
              className="btn-outline-sm"
              onClick={exportAnalyticsCsv}
              title="Export summary CSV"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="dashboard-message error icon-msg" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      {loading && !analytics ? (
        <div className="analytics-loading-box">
          <div className="loading-spinner" />
          <p>Analyzing transactions and compiling spending data...</p>
        </div>
      ) : (
        <>
          {/* Key KPI Metric Cards */}
          <div className="kpi-cards-grid">
            <div className="kpi-card spending-card">
              <div className="kpi-card-top">
                <span className="kpi-icon-badge">
                  <TrendingDown size={17} />
                </span>
                <span className="kpi-tag">TOTAL OUTFLOW</span>
              </div>
              <h3 className="kpi-amount">₹{formatAmount(summary.total_spending)}</h3>
              <div className="kpi-meta">
                <span>{summary.spending_count} withdrawals & payments</span>
                {comparison?.month_over_month_change_pct !== null && (
                  <span
                    className={`kpi-badge ${
                      comparison.month_over_month_change_pct > 0 ? 'badge-warn' : 'badge-good'
                    }`}
                  >
                    {comparison.month_over_month_change_pct > 0 ? '+' : ''}
                    {comparison.month_over_month_change_pct}% vs last mo
                  </span>
                )}
              </div>
            </div>

            <div className="kpi-card deposit-card-kpi">
              <div className="kpi-card-top">
                <span className="kpi-icon-badge green">
                  <TrendingUp size={17} />
                </span>
                <span className="kpi-tag">TOTAL INFLOW</span>
              </div>
              <h3 className="kpi-amount income-text">₹{formatAmount(summary.total_deposits)}</h3>
              <div className="kpi-meta">
                <span>{summary.deposit_count} deposits & credits</span>
                <span className="kpi-badge badge-good">Savings rate: {summary.savings_rate}%</span>
              </div>
            </div>

            <div className="kpi-card net-card">
              <div className="kpi-card-top">
                <span className="kpi-icon-badge">
                  <Scale size={17} />
                </span>
                <span className="kpi-tag">NET CASH FLOW</span>
              </div>
              <h3
                className={`kpi-amount ${
                  summary.net_savings >= 0 ? 'income-text' : 'expense-text'
                }`}
              >
                {summary.net_savings >= 0 ? '+' : ''}₹{formatAmount(summary.net_savings)}
              </h3>
              <div className="kpi-meta">
                <span>
                  {summary.net_savings >= 0 ? 'Surplus funds retained' : 'Deficit this period'}
                </span>
                <span
                  className={`kpi-badge ${
                    summary.net_savings >= 0 ? 'badge-good' : 'badge-danger'
                  }`}
                >
                  {summary.net_savings >= 0 ? 'Positive Flow' : 'Negative Flow'}
                </span>
              </div>
            </div>

            <div className="kpi-card avg-card">
              <div className="kpi-card-top">
                <span className="kpi-icon-badge">
                  <Activity size={17} />
                </span>
                <span className="kpi-tag">DAILY RUN RATE</span>
              </div>
              <h3 className="kpi-amount">₹{formatAmount(summary.daily_average)}</h3>
              <div className="kpi-meta">
                <span>Daily average expenditure</span>
                <span className="kpi-badge badge-neutral">
                  Peak: ₹{formatAmount(summary.max_single_spend)}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Trends Chart & Category Donut Breakdown */}
          <div className="analytics-main-grid">
            <div className="analytics-card trend-chart-card">
              <div className="analytics-card-header">
                <div>
                  <span className="kpi-tag">TIMELINE VISUALIZATION</span>
                  <h3>Spending vs Deposits</h3>
                </div>
                <div className="chart-legend">
                  <span className="legend-item">
                    <span className="legend-color spent-color" /> Spending
                  </span>
                  <span className="legend-item">
                    <span className="legend-color deposit-color" /> Deposits
                  </span>
                </div>
              </div>

              {trends.length === 0 ? (
                <div className="chart-empty">
                  <p>No transaction activity in the selected timeframe.</p>
                </div>
              ) : (
                <div className="chart-with-axis">
                  <div className="chart-y-axis" aria-hidden="true">
                    <span>{formatCompactRupee(maxTrendVal)}</span>
                    <span>{formatCompactRupee(maxTrendVal * 0.66)}</span>
                    <span>{formatCompactRupee(maxTrendVal * 0.33)}</span>
                    <span>₹0</span>
                  </div>
                  <div className="chart-wrapper">
                    <div className="chart-gridlines" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="chart-bars-container">
                      {trends.map((t, idx) => {
                        const spentHeight = Math.max(4, (t.spent / maxTrendVal) * 160)
                        const depositHeight = Math.max(4, (t.deposited / maxTrendVal) * 160)
                        const isHovered = activeHoverBar === idx

                        return (
                          <div
                            key={t.date}
                            className="chart-bar-group"
                            onMouseEnter={() => setActiveHoverBar(idx)}
                            onMouseLeave={() => setActiveHoverBar(null)}
                          >
                            {isHovered && (
                              <div className="chart-tooltip">
                                <strong>{t.date}</strong>
                                <span className="tooltip-spent">Spent: ₹{formatAmount(t.spent)}</span>
                                <span className="tooltip-deposit">
                                  Deposited: ₹{formatAmount(t.deposited)}
                                </span>
                              </div>
                            )}

                            <div className="bars-dual-wrapper">
                              {t.spent > 0 && (
                                <div
                                  className="bar bar-spent"
                                  style={{ height: `${spentHeight}px` }}
                                  title={`Spent: ₹${t.spent}`}
                                />
                              )}
                              {t.deposited > 0 && (
                                <div
                                  className="bar bar-deposited"
                                  style={{ height: `${depositHeight}px` }}
                                  title={`Deposited: ₹${t.deposited}`}
                                />
                              )}
                            </div>
                            <span className="bar-label">{t.date.slice(5)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Category Donut + Breakdown */}
            <div className="analytics-card categories-card">
              <div className="analytics-card-header">
                <div>
                  <span className="kpi-tag">OUTFLOW DISTRIBUTION</span>
                  <h3>Spending by Category</h3>
                </div>
                <span className="category-count-badge">
                  {categories.length} {categories.length === 1 ? 'Category' : 'Categories'}
                </span>
              </div>

              {categories.length === 0 ? (
                <p className="empty-text">No spending recorded in this period.</p>
              ) : (
                <>
                  <div className="donut-row">
                    <div className="donut-wrap">
                      <svg viewBox="0 0 140 140" className="donut-svg" aria-label="Category breakdown chart">
                        <circle
                          cx="70"
                          cy="70"
                          r={donutRadius}
                          fill="none"
                          stroke="#edf2f7"
                          strokeWidth="16"
                        />
                        {donutSlices.map((slice) => (
                          <circle
                            key={slice.name}
                            cx="70"
                            cy="70"
                            r={donutRadius}
                            fill="none"
                            stroke={CATEGORY_COLORS[slice.name] || '#475569'}
                            strokeWidth="16"
                            strokeDasharray={slice.strokeDasharray}
                            strokeDashoffset={slice.strokeDashoffset}
                            transform="rotate(-90 70 70)"
                          />
                        ))}
                      </svg>
                      <div className="donut-center">
                        <small>Total</small>
                        <strong>{formatCompactRupee(summary.total_spending)}</strong>
                      </div>
                    </div>

                    <div className="donut-legend">
                      {categories.slice(0, 5).map((cat) => (
                        <div className="donut-legend-row" key={cat.name}>
                          <span
                            className="donut-dot"
                            style={{ backgroundColor: CATEGORY_COLORS[cat.name] || '#475569' }}
                          />
                          <span className="donut-legend-name">{cat.name}</span>
                          <strong>{cat.percentage}%</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="category-list">
                    {categories.map((cat) => (
                      <div className="category-item" key={cat.name}>
                        <div className="cat-icon-wrap">
                          {getCategoryIcon(cat.name)}
                        </div>
                        <div className="cat-info">
                          <div className="cat-name-row">
                            <strong>{cat.name}</strong>
                            <span className="cat-amount">₹{formatAmount(cat.amount)}</span>
                          </div>
                          <div className="cat-progress-bg">
                            <div
                              className="cat-progress-fill"
                              style={{
                                width: `${cat.percentage}%`,
                                backgroundColor: CATEGORY_COLORS[cat.name] || '#475569',
                              }}
                            />
                          </div>
                          <div className="cat-sub-row">
                            <span>{cat.count} transaction{cat.count > 1 ? 's' : ''}</span>
                            <span className="cat-percent">{cat.percentage}% of spending</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Lower Grid: Top Merchants and Financial Insights */}
          <div className="analytics-sub-grid">
            <div className="analytics-card top-merchants-card">
              <div className="analytics-card-header">
                <div>
                  <span className="kpi-tag">TOP RECIPIENTS</span>
                  <h3>Frequent Outflow Destinations</h3>
                </div>
              </div>

              {topMerchants.length === 0 ? (
                <p className="empty-text">No merchant or payee data available.</p>
              ) : (
                <div className="top-merchants-list">
                  {topMerchants.map((m, idx) => (
                    <div className="merchant-row" key={m.description + idx}>
                      <span className="merchant-rank">#{idx + 1}</span>
                      <div className="merchant-info">
                        <strong>{m.description}</strong>
                        <span>{m.category} · {m.count} payments</span>
                      </div>
                      <strong className="merchant-amount">₹{formatAmount(m.amount)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="analytics-card insights-card">
              <div className="analytics-card-header">
                <div>
                  <span className="kpi-tag">FINANCIAL SNAPSHOT</span>
                  <h3>Financial Health Highlights</h3>
                </div>
              </div>

              <div className="insights-list">
                <div className="insight-item">
                  <span className="insight-icon-box">
                    <Lightbulb size={17} />
                  </span>
                  <div>
                    <strong>Cash Flow Position</strong>
                    <p>
                      {summary.net_savings >= 0
                        ? `You have retained ₹${formatAmount(summary.net_savings)} in net savings this period with a positive savings rate of ${summary.savings_rate}%.`
                        : `Your expenses exceeded incoming deposits by ₹${formatAmount(Math.abs(summary.net_savings))}. Consider reviewing non-essential spending.`}
                    </p>
                  </div>
                </div>

                <div className="insight-item">
                  <span className="insight-icon-box">
                    <Target size={17} />
                  </span>
                  <div>
                    <strong>Top Outflow Category</strong>
                    <p>
                      {categories.length > 0
                        ? `${categories[0].name} represents your highest spending area, accounting for ₹${formatAmount(categories[0].amount)} (${categories[0].percentage}% of total outflow).`
                        : 'No category spending recorded in this period.'}
                    </p>
                  </div>
                </div>

                <div className="insight-item">
                  <span className="insight-icon-box">
                    <ShieldCheck size={17} />
                  </span>
                  <div>
                    <strong>Active Account Guardrails</strong>
                    <p>
                      Card spending limits and single active session security are enabled to keep your funds safe while tracking expenses.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default SpendingAnalysis

import { ChangeEvent, DragEvent, FormEvent, ReactNode, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import { Activity, ArrowRight, Database, FileText, GitFork, Menu, Search, ShieldAlert, Trash2, Upload, X } from 'lucide-react'
import { BarChart, Bar, CartesianGrid, Cell, Label, LabelList, PieChart, Pie, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type DashboardSummary, type Dataset, type Transaction } from '../lib/api'

const navigation = [
  { label: 'Overview', path: '/', icon: Activity },
  { label: 'Transactions', path: '/transactions', icon: ShieldAlert },
  { label: 'Datasets', path: '/datasets', icon: Database },
]

function useRequest<T>(load: () => Promise<T>, dependencies: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const refresh = () => {
    setLoading(true)
    setError('')
    load().then(setData).catch((err: Error) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(refresh, dependencies)
  return { data, error, loading, refresh, setData }
}

function Workspace() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const title = navigation.find((item) => item.path === pathname)?.label || 'Overview'
  return <div className="workspace">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <Link to="/" className="brand-lockup sidebar-brand"><span className="brand-mark"><GitFork size={18} /></span><span>FraudGraph</span></Link>
      <p className="sidebar-caption">Transaction analysis</p>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({ label, path, icon: Icon }) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon size={17} /><span>{label}</span></NavLink>)}
      </nav>
      <div className="sidebar-note"><ShieldAlert size={17} /><p>The included sample uses fictional records. Import your own files for analysis; no model predictions are generated.</p></div>
      <div className="sidebar-footer">Local file storage · No account required</div>
    </aside>
    {menuOpen && <button className="mobile-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
    <main className="workspace-main">
      <header className="topbar">
        <div className="topbar-title"><button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><span>FraudGraph</span><span className="crumb-chevron">/</span><strong>{title}</strong><span className="topbar-analysis-state"><span /> Analysis current</span></div>
        <span className="local-tag">LOCAL ANALYSIS</span>
      </header>
      <div className="workspace-content">
        {pathname === '/transactions' ? <TransactionsPage /> : pathname === '/datasets' ? <DatasetsPage /> : <OverviewPage />}
      </div>
    </main>
  </div>
}

function PageIntro({ label, title, description, action }: { label: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-intro"><div><span className="section-eyebrow">{label}</span><h1>{title}</h1><p>{description}</p></div>{action && <div className="page-intro-action">{action}</div>}</div>
}

function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="error-notice" role="alert"><strong>Could not load data.</strong> {message}{retry && <button onClick={retry}>Try again</button>}</div>
}

function formatAmount(value: number, currency: string) {
  if (currency === 'INR') return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
  return `${currency ? `${currency} ` : ''}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

function OverviewPage() {
  const summary = useRequest<DashboardSummary>(() => api.summary(), [])
  const datasets = useRequest<Dataset[]>(() => api.datasets(), [])
  const transactions = useRequest<Transaction[]>(() => api.transactions(), [])
  const [actionError, setActionError] = useState('')
  const metrics = summary.data
  const amount = metrics?.totalAmount === null || metrics?.totalAmount === undefined
    ? '—'
    : formatAmount(metrics.totalAmount, metrics.currency)
  const statusData = useMemo(() => {
    const counts = new Map<string, number>()
    ;(transactions.data || []).forEach((row) => {
      const label = row.status || 'Unlabelled'
      counts.set(label, (counts.get(label) || 0) + 1)
    })
    return [...counts.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [transactions.data])

  const merchantData = useMemo(() => {
    const totals = new Map<string, { value: number; count: number }>()
    ;(transactions.data || []).forEach((row) => {
      if (row.amount === null) return
      const name = row.merchant || 'Unknown'
      const current = totals.get(name) || { value: 0, count: 0 }
      totals.set(name, { value: current.value + row.amount, count: current.count + 1 })
    })
    return [...totals.entries()]
      .map(([name, data]) => ({ name: name.length > 18 ? `${name.slice(0, 16)}…` : name, value: data.value, count: data.count }))
      .sort((a, b) => b.value - a.value).slice(0, 6)
  }, [transactions.data])

  const riskData = useMemo(() => {
    const buckets = [
      { name: '0–9', range: '0 to 9', min: 0, max: 9, value: 0, tone: '#91a497' },
      { name: '10–19', range: '10 to 19', min: 10, max: 19, value: 0, tone: '#9daa93' },
      { name: '20–29', range: '20 to 29', min: 20, max: 29, value: 0, tone: '#a7a889' },
      { name: '30–39', range: '30 to 39', min: 30, max: 39, value: 0, tone: '#b7ad8a' },
      { name: '40–49', range: '40 to 49', min: 40, max: 49, value: 0, tone: '#c0a66f' },
      { name: '50–59', range: '50 to 59', min: 50, max: 59, value: 0, tone: '#c6a75f' },
      { name: '60–69', range: '60 to 69', min: 60, max: 69, value: 0, tone: '#b97861' },
      { name: '70–79', range: '70 to 79', min: 70, max: 79, value: 0, tone: '#ad654f' },
      { name: '80–89', range: '80 to 89', min: 80, max: 89, value: 0, tone: '#9b4d43' },
      { name: '90–100', range: '90 to 100', min: 90, max: 100, value: 0, tone: '#8b3e39' },
    ]
    ;(transactions.data || []).forEach((row) => {
      if (row.risk === null) return
      const bucket = buckets.find((item) => row.risk! >= item.min && row.risk! <= item.max)
      if (bucket) bucket.value += 1
    })
    return buckets
  }, [transactions.data])

  const riskStats = useMemo(() => {
    const scores = (transactions.data || []).map((row) => row.risk).filter((risk): risk is number => risk !== null)
    if (!scores.length) return { average: null, median: null, highCount: 0 }
    const sorted = [...scores].sort((a, b) => a - b)
    const middle = Math.floor(sorted.length / 2)
    const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
    return {
      average: scores.reduce((total, score) => total + score, 0) / scores.length,
      median,
      highCount: scores.filter((score) => score >= 80).length,
    }
  }, [transactions.data])

  const highestRisk = useMemo(() => (transactions.data || []).filter((row) => row.risk !== null).sort((a, b) => (b.risk || 0) - (a.risk || 0))[0], [transactions.data])
  const chartColors = ['#30493b', '#a48245', '#b97861', '#91a497', '#c1bdad']
  return <div className="page-content">
    <PageIntro label="OVERVIEW" title="Fraud analysis" description="Explore the included fictional transactions or import your own data. All figures come directly from the saved files." action={<Link className="button button-primary" to="/datasets"><Upload size={16} /> Import data</Link>} />
    {(summary.error || datasets.error || transactions.error || actionError) && <ErrorNotice message={actionError || summary.error || datasets.error || transactions.error} retry={() => { setActionError(''); summary.refresh(); datasets.refresh(); transactions.refresh() }} />}
    <section className="metric-grid" aria-label="Imported data summary">
      <Metric label="Transactions" value={summary.loading ? '…' : String(metrics?.recordCount ?? 0)} note="Rows across imported files" />
      <Metric label="Flagged records" value={summary.loading ? '…' : String(metrics?.flaggedCount ?? 0)} note="Marked by a status or fraud label in your data" />
      <Metric label="Transaction value" value={summary.loading ? '…' : amount} note={metrics?.currencyCount && metrics.currencyCount > 1 ? 'Multiple currencies; not added together' : metrics?.amountRecordCount ? `${metrics.amountRecordCount.toLocaleString()} rows with an amount` : 'No amount column found'} />
      <Metric label="Imported files" value={summary.loading ? '…' : String(metrics?.datasetCount ?? 0)} note="Files saved on this backend" />
    </section>
    <section className="analysis-grid" aria-label="Visual analysis">
      <article className="panel chart-panel status-chart-panel">
        <div className="chart-heading"><div><span className="section-eyebrow">DISTRIBUTION</span><h2>Source status</h2></div><span className="chart-count">{transactions.loading ? '…' : `${transactions.data?.length ?? 0} rows`}</span></div>
        {transactions.loading ? <div className="chart-loading">Loading status data…</div> : statusData.length ? <div className="status-chart-layout">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3} stroke="none">
                  {statusData.map((_, index) => <Cell key={index} fill={chartColors[index % chartColors.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ border: '1px solid #ded9cc', borderRadius: 3, background: '#fbf9f4', fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center"><strong>{transactions.data?.length ?? 0}</strong><span>records</span></div>
          </div>
          <div className="chart-legend">{statusData.map((item, index) => <div key={item.name}><span className="legend-dot" style={{ background: chartColors[index % chartColors.length] }} /><span>{item.name}</span><strong>{item.value}</strong></div>)}</div>
        </div> : <div className="chart-loading">No status data available.</div>}
      </article>
      <article className="panel chart-panel merchant-chart-panel">
        <div className="chart-heading"><div><span className="section-eyebrow">VALUE</span><h2>Top merchants</h2></div><span className="chart-count">{metrics?.currency || 'amount'}</span></div>
        {transactions.loading ? <div className="chart-loading">Loading amount data…</div> : merchantData.length ? <div className="bar-chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={merchantData} layout="vertical" margin={{ top: 4, right: 10, bottom: 4, left: 4 }}>
              <CartesianGrid horizontal={false} stroke="#e8e4da" />
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={112} tick={{ fill: '#68695f', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value: number) => [formatAmount(value, metrics?.currency || ''), 'Value']} contentStyle={{ border: '1px solid #ded9cc', borderRadius: 3, background: '#fbf9f4', fontSize: 11 }} />
              <Bar dataKey="value" fill="#30493b" radius={[0, 3, 3, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div> : <div className="chart-loading">No numeric amounts available.</div>}
      </article>
    </section>
    <section className="insight-grid" aria-label="Key insights">
      <article className="insight-card insight-primary"><span className="insight-index">01</span><div><span className="insight-label">Flagged exposure</span><strong>{summary.loading ? '…' : `${metrics?.flaggedCount ?? 0} of ${metrics?.recordCount ?? 0} records`}</strong><p>{metrics?.recordCount ? `${((metrics.flaggedCount / metrics.recordCount) * 100).toFixed(1)}% carry a source flag or review label.` : 'Import data to calculate exposure.'}</p></div></article>
      <article className="insight-card"><span className="insight-index">02</span><div><span className="insight-label">Highest risk record</span><strong>{highestRisk?.risk === null || !highestRisk ? 'Not provided' : `${highestRisk.risk} / 100`}</strong><p>{highestRisk ? `${highestRisk.id} · ${highestRisk.merchant || 'Unknown merchant'}` : 'Risk scores will appear when present in the source.'}</p></div></article>
      <article className="insight-card"><span className="insight-index">03</span><div><span className="insight-label">Risk coverage</span><strong>{summary.loading ? '…' : `${metrics?.riskScoreCount ?? 0} scored rows`}</strong><p>{metrics?.recordCount ? `${((metrics.riskScoreCount / metrics.recordCount) * 100).toFixed(1)}% of records include a numeric risk score.` : 'No records imported.'}</p></div></article>
    </section>
    <section className="panel chart-panel risk-panel">
      <div className="chart-heading risk-chart-heading">
        <div><span className="section-eyebrow">RISK SCORE HISTOGRAM</span><h2>Distribution of record risk</h2></div>
        <span className="chart-count">{metrics?.riskScoreCount ?? 0} scored records</span>
      </div>
      {riskStats.average !== null && <div className="risk-summary" aria-label="Risk score summary">
        <div><span>Average score</span><strong>{riskStats.average.toFixed(1)}</strong></div>
        <div><span>Median score</span><strong>{Number.isInteger(riskStats.median) ? riskStats.median : riskStats.median?.toFixed(1)}</strong></div>
        <div><span>High risk · 80–100</span><strong>{riskStats.highCount}</strong></div>
      </div>}
      {riskData.some((item) => item.value > 0) ? <div className="risk-chart-wrap"><ResponsiveContainer width="100%" height="100%">
        <BarChart data={riskData} margin={{ top: 24, right: 12, bottom: 24, left: -12 }}>
          <CartesianGrid vertical={false} stroke="#e8e4da" />
          <XAxis dataKey="name" tick={{ fill: '#68695f', fontSize: 10 }} axisLine={{ stroke: '#cfcabE' }} tickLine={false}>
            <Label value="Risk score range" position="insideBottom" offset={-16} fill="#858479" fontSize={10} />
          </XAxis>
          <YAxis allowDecimals={false} tick={{ fill: '#858479', fontSize: 10 }} axisLine={false} tickLine={false}>
            <Label value="Record count" angle={-90} position="insideLeft" offset={8} fill="#858479" fontSize={10} />
          </YAxis>
          <Tooltip
            labelFormatter={(_, payload) => payload?.[0]?.payload?.range ? `Risk score ${payload[0].payload.range}` : 'Risk score'}
            formatter={(value: number) => [`${value} record${value === 1 ? '' : 's'}`, 'Count']}
            cursor={{ fill: '#f0ede4' }}
            contentStyle={{ border: '1px solid #ded9cc', borderRadius: 3, background: '#fbf9f4', fontSize: 11 }}
          />
          <Bar dataKey="value" name="Records" radius={[3, 3, 0, 0]} barSize={48}>
            {riskData.map((item) => <Cell key={item.name} fill={item.tone} />)}
            <LabelList dataKey="value" position="top" formatter={(value: number) => value > 0 ? String(value) : ''} fill="#4f5549" fontSize={10} />
          </Bar>
        </BarChart>
      </ResponsiveContainer></div> : <div className="chart-loading">No numeric risk scores to chart.</div>}
    </section>
    <section className="panel explanation-panel">
      <span className="explanation-mark"><Activity size={19} /></span>
      <div><h2>About this sample</h2><p>The included transactions, accounts, customers, and merchants are fictional examples. Flagged records reflect labels in the source file, not live fraud detection. Imported data is summarized from its provided values; this tool does not generate predictions.</p></div>
    </section>
    <div className="section-heading-row"><div><h2>Imported files</h2><p>Stored locally by the backend and available after a restart.</p></div><Link to="/datasets" className="text-link">Manage files <ArrowRight size={15} /></Link></div>
    <DatasetList datasets={datasets.data || []} loading={datasets.loading} showEmpty={!datasets.error} onDelete={async (dataset) => {
      if (!window.confirm(`Permanently remove ${dataset.name} and its imported records?`)) return
      setActionError('')
      try {
        await api.deleteDataset(dataset.id)
        datasets.setData((current) => current?.filter((item) => item.id !== dataset.id) || [])
        summary.refresh()
      } catch (error) {
        setActionError(error instanceof Error ? error.message : 'The file could not be removed.')
      }
    }} />
  </div>
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="metric-card"><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-note">{note}</span></article>
}

function TransactionsPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('search') || '')
  const [status, setStatus] = useState(params.get('status') || 'All statuses')
  const results = useRequest<Transaction[]>(() => api.transactions({
    search: params.get('search') || '',
    status: params.get('status') || '',
  }), [params.toString()])
  function submit(event: FormEvent) {
    event.preventDefault()
    const next = new URLSearchParams()
    if (query.trim()) next.set('search', query.trim())
    if (status !== 'All statuses') next.set('status', status)
    setParams(next)
  }
  return <div className="page-content">
    <PageIntro label="RECORDS" title="Transactions" description="Review each source record, including any flag or review reason supplied in the file. No reason is inferred when none was provided." />
    {results.error && <ErrorNotice message={results.error} retry={results.refresh} />}
    <div className="table-toolbar">
      <form className="table-search" onSubmit={submit}><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search imported records…" aria-label="Search transaction records" /><button type="submit">Search</button></form>
      <select className="filter-control" aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); const next = new URLSearchParams(params); event.target.value === 'All statuses' ? next.delete('status') : next.set('status', event.target.value); setParams(next) }}><option>All statuses</option><option>Flagged</option><option>Review</option><option>Cleared</option></select>
    </div>
    <section className="panel table-panel">
      <div className="table-panel-head"><strong>Imported transactions</strong><span>{results.loading ? 'Loading…' : `${results.data?.length ?? 0} records`}</span></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Record</th><th>Customer / account</th><th>Merchant</th><th>Amount</th><th>Status</th><th>Flag / review reason</th><th>Risk score</th><th>Source file</th></tr></thead><tbody>
        {results.loading && <tr><td colSpan={8} className="empty-row">Loading transaction records…</td></tr>}
        {!results.loading && results.data?.map((row, index) => <tr key={`${row.dataset}-${row.id}-${index}`}><td><strong>{row.id}</strong>{row.time && <small>{row.time}</small>}</td><td><strong>{row.customer || '—'}</strong><small>{row.account || row.location || '—'}</small></td><td>{row.merchant || '—'}</td><td>{row.amount === null ? row.amountText || '—' : formatAmount(row.amount, row.currency)}</td><td><span className={`status-badge ${row.flagged ? 'status-flagged' : ''}`}>{row.status}</span></td><td className={row.reason ? 'reason-cell' : 'reason-cell reason-missing'}>{row.reason || 'Not provided by source'}</td><td>{row.risk === null ? 'Not provided' : `${row.risk}`}</td><td>{row.dataset}</td></tr>)}
        {!results.loading && !results.error && !results.data?.length && <tr><td colSpan={8} className="empty-row">No matching records. Import a CSV or JSON transaction file to get started.</td></tr>}
      </tbody></table></div>
    </section>
    <p className="data-note">A displayed record number is used only when a row has no transaction ID. Reasons are read from source fields such as <code>flag_reason</code>; records without a reason are not assigned one. Original source files remain unchanged.</p>
  </div>
}

function DatasetsPage() {
  const datasets = useRequest<Dataset[]>(() => api.datasets(), [])
  const summary = useRequest<DashboardSummary>(() => api.summary(), [])
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  async function uploadFile(file?: File) {
    if (!file) return
    setUploading(true)
    setActionError('')
    setNotice('')
    try {
      const created = await api.uploadDataset(file)
      datasets.setData((current) => [created, ...(current || [])])
      summary.refresh()
      setNotice(`${created.name} imported: ${created.records.toLocaleString()} records.`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The file could not be imported.')
    } finally {
      setUploading(false)
    }
  }
  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    await uploadFile(event.target.files?.[0])
    event.target.value = ''
  }
  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    void uploadFile(event.dataTransfer.files[0])
  }
  async function removeDataset(dataset: Dataset) {
    if (!window.confirm(`Permanently remove ${dataset.name} and its imported records?`)) return
    setActionError('')
    try {
      await api.deleteDataset(dataset.id)
      datasets.setData((current) => current?.filter((item) => item.id !== dataset.id) || [])
      summary.refresh()
      setNotice(`${dataset.name} was removed.`)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The file could not be removed.')
    }
  }
  return <div className="page-content">
    <PageIntro label="YOUR DATA" title="Datasets" description="Import transaction data to see clear summaries and review the underlying records." />
    {(datasets.error || actionError) && <ErrorNotice message={actionError || datasets.error} retry={actionError ? undefined : datasets.refresh} />}
    {notice && <div className="success-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={15} /></button></div>}
    <label className={`upload-dropzone ${uploading ? 'is-uploading' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
      <input type="file" accept=".csv,.json,text/csv,application/json" onChange={handleFile} disabled={uploading} />
      <span className="upload-icon"><Upload size={21} /></span>
      <strong>{uploading ? 'Importing file…' : 'Choose a transaction file or drop it here'}</strong>
      <span>CSV or JSON · Maximum 10 MB · Up to 100,000 rows</span>
      <small>CSV needs a header row. JSON should be an array of objects or include a transactions/data array.</small>
    </label>
    <div className="format-hint"><strong>Useful column names</strong><span>transaction_id · date · amount · currency · status · is_fraud · risk_score · flag_reason · account_id · merchant</span><small>These fields are optional. Reasons are displayed only when provided; unrecognized columns are retained in the imported data.</small><div><a className="text-link" href="/demo-transactions.csv" download>Download demo CSV</a><span> · </span><a className="text-link" href="/demo-transactions.json" download>Download demo JSON</a><span> · </span><a className="text-link" href="/transaction-template.csv" download>Download blank CSV template</a></div></div>
    <div className="section-heading-row"><div><h2>Saved files</h2><p>Stored in the backend's local data folder, not a database.</p></div><button className="button button-outline" onClick={datasets.refresh}>Refresh</button></div>
    <DatasetList datasets={datasets.data || []} loading={datasets.loading} showEmpty={!datasets.error} onDelete={removeDataset} />
    <p className="data-note">Files stay on this machine in <code>backend/data</code>. Remove a file here to delete its original upload and parsed records.</p>
  </div>
}

function DatasetList({ datasets, loading, showEmpty = true, onDelete }: { datasets: Dataset[]; loading: boolean; showEmpty?: boolean; onDelete: (dataset: Dataset) => void | Promise<void> }) {
  return <section className="panel dataset-list">
    {loading && <div className="empty-row">Loading saved files…</div>}
    {!loading && datasets.map((dataset) => <article className="dataset-row" key={dataset.id}>
      <span className="file-icon"><FileText size={18} /></span>
      <span className="dataset-info"><strong>{dataset.name}</strong><small>{dataset.isSample ? 'Fictional example data · ' : ''}{dataset.format} · {dataset.records.toLocaleString()} records · Imported {new Date(dataset.uploadedAt).toLocaleString()}</small></span>
      <a className="button button-outline" href={api.downloadDataset(dataset.id)} download>Download</a>
      <button className="icon-button delete-button" onClick={() => void onDelete(dataset)} aria-label={`Delete ${dataset.name}`} title="Delete file"><Trash2 size={16} /></button>
    </article>)}
    {!loading && showEmpty && datasets.length === 0 && <div className="empty-state"><Database size={22} /><strong>No files available</strong><span>Import a transaction file to begin your analysis.</span></div>}
  </section>
}

export default Workspace

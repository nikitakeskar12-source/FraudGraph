const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, init)
  if (response.status === 204) return undefined as T
  const payload: unknown = await response.json().catch(() => {
    throw new Error('The API returned an invalid response.')
  })
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
      ? payload.error
      : `Request failed (${response.status})`
    throw new Error(message)
  }
  return payload as T
}

export const api = {
  summary: () => request<DashboardSummary>('/dashboard/summary'),
  transactions: (filters: { search?: string; status?: string } = {}) => {
    const query = new URLSearchParams()
    if (filters.search) query.set('search', filters.search)
    if (filters.status && filters.status !== 'All statuses') query.set('status', filters.status)
    return request<Transaction[]>(`/transactions${query.size ? `?${query}` : ''}`)
  },
  datasets: () => request<Dataset[]>('/datasets'),
  uploadDataset: (file: File) => {
    const formData = new FormData()
    formData.append('dataset', file)
    return request<Dataset>('/datasets', { method: 'POST', body: formData })
  },
  downloadDataset: (id: string) => `${API_BASE}/api/datasets/${encodeURIComponent(id)}/file`,
  deleteDataset: (id: string) => request<void>(`/datasets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export type Transaction = {
  id: string
  account: string
  customer: string
  merchant: string
  amount: number | null
  amountText: string
  currency: string
  time: string
  status: string
  reason: string
  risk: number | null
  type: string
  location: string
  flagged: boolean
  dataset: string
}
export type Dataset = {
  id: string
  name: string
  records: number
  format: string
  uploadedAt: string
  isSample?: boolean
}
export type DashboardSummary = {
  recordCount: number
  datasetCount: number
  flaggedCount: number
  labelledCount: number
  totalAmount: number | null
  amountRecordCount: number
  currencyCount: number
  currency: string
  riskScoreCount: number
  lastImportedAt: string | null
}

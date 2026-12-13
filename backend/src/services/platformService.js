import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const storageDirectory = fileURLToPath(new URL('../../data/', import.meta.url))
const uploadsDirectory = path.join(storageDirectory, 'uploads')
const statePath = path.join(storageDirectory, 'store.json')
const sampleDatasetPath = path.join(storageDirectory, 'sample-transactions.csv')
const emptyState = () => ({ datasets: [], investigations: [], sampleInitialized: false })

export class DatasetValidationError extends Error {}

export function initializeSampleDataset() {
  const state = readState()
  const file = { originalname: 'sample-transactions.csv', buffer: readFileSync(sampleDatasetPath) }
  const rows = parseDataset(file)
  const existingSample = state.datasets.find((dataset) => dataset.id === 'sample-transactions')
  if (state.sampleInitialized) {
    if (existingSample) {
      existingSample.rows = rows
      writeState(state)
    }
    return
  }
  state.datasets.unshift({
    id: 'sample-transactions',
    name: file.originalname,
    storedName: file.originalname,
    format: 'CSV',
    uploadedAt: new Date().toISOString(),
    rows,
    isSample: true,
  })
  state.sampleInitialized = true
  writeState(state)
}

function invalidDataset(message) {
  return new DatasetValidationError(message)
}

function readState() {
  if (!existsSync(statePath)) return emptyState()
  const parsed = JSON.parse(readFileSync(statePath, 'utf8'))
  if (!parsed || !Array.isArray(parsed.datasets) || !Array.isArray(parsed.investigations)) {
    throw new Error('Stored data is invalid. Check backend/data/store.json before continuing.')
  }
  return parsed
}

function writeState(state) {
  mkdirSync(storageDirectory, { recursive: true })
  const temporaryPath = `${statePath}.${process.pid}.tmp`
  writeFileSync(temporaryPath, JSON.stringify(state, null, 2), 'utf8')
  renameSync(temporaryPath, statePath)
}

function normalizeHeader(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      if (row.some((cell) => cell.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += character
    }
  }
  if (quoted) throw invalidDataset('CSV contains an unclosed quoted field.')
  row.push(field)
  if (row.some((cell) => cell.trim() !== '')) rows.push(row)
  if (rows.length < 2) throw invalidDataset('The CSV must include a header row and at least one data row.')
  const headers = rows[0].map((header) => header.trim())
  if (headers.some((header) => !header)) throw invalidDataset('Every CSV column must have a header.')
  if (headers.length > 100) throw invalidDataset('The CSV may contain at most 100 columns.')
  const normalizedHeaders = headers.map(normalizeHeader)
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw invalidDataset('CSV column names must be unique.')
  return rows.slice(1).map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])))
}

function parseDataset(file) {
  const text = file.buffer.toString('utf8').replace(/^\uFEFF/, '')
  let rows
  if (path.extname(file.originalname).toLowerCase() === '.csv') {
    rows = parseCsv(text)
  } else {
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      throw invalidDataset('JSON file could not be parsed.')
    }
    rows = Array.isArray(parsed) ? parsed : parsed && (parsed.transactions || parsed.data)
    if (!Array.isArray(rows) || !rows.length || rows.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw invalidDataset('JSON must contain an array of transaction objects, or an object with a transactions or data array.')
    }
  }
  if (rows.length > 100000) throw invalidDataset('A dataset may contain at most 100,000 records.')
  if (rows.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
    throw invalidDataset('Every dataset row must be an object.')
  }
  return rows
}

function valueFor(row, aliases) {
  const normalized = new Map(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]))
  for (const alias of aliases) {
    const value = normalized.get(alias)
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

function rowIsFlagged(row) {
  const label = valueFor(row, ['status', 'fraudstatus', 'decision', 'label', 'fraudlabel']).toLowerCase()
  const fraudValue = valueFor(row, ['isfraud', 'fraud', 'fraudulent']).toLowerCase()
  return ['flagged', 'fraud', 'fraudulent', 'suspicious', 'review'].includes(label)
    || ['true', 'yes', '1', 'fraud', 'fraudulent'].includes(fraudValue)
}

function normalizeTransaction(row, index) {
  const amountText = valueFor(row, ['amount', 'transactionamount', 'value'])
  const amount = Number(amountText.replace(/[$,\s]/g, ''))
  const rawStatus = valueFor(row, ['status', 'fraudstatus', 'decision', 'label', 'fraudlabel'])
  const flagged = rowIsFlagged(row)
  const statusIndicatesFlag = ['flagged', 'fraud', 'fraudulent', 'suspicious', 'review'].includes(rawStatus.toLowerCase())
  return {
    id: valueFor(row, ['id', 'transactionid', 'transactionkey', 'reference']) || `Record ${index + 1}`,
    account: valueFor(row, ['account', 'accountid', 'accountnumber']),
    customer: valueFor(row, ['customer', 'customername', 'customerid', 'user', 'userid']),
    merchant: valueFor(row, ['merchant', 'merchantname', 'merchantid', 'counterparty']),
    amount: amountText && Number.isFinite(amount) ? amount : null,
    amountText,
    currency: valueFor(row, ['currency', 'currencycode']),
    time: valueFor(row, ['timestamp', 'datetime', 'date', 'time', 'transactiondate']),
    status: statusIndicatesFlag ? rawStatus : flagged ? 'Flagged' : rawStatus || 'Unlabelled',
    reason: valueFor(row, ['flagreason', 'reasonflagged', 'fraudreason', 'reviewreason', 'reason']),
    risk: (() => {
      const score = Number(valueFor(row, ['riskscore', 'risk', 'fraudscore']))
      return Number.isFinite(score) && valueFor(row, ['riskscore', 'risk', 'fraudscore']) ? score : null
    })(),
    type: valueFor(row, ['type', 'transactiontype', 'channel']),
    location: valueFor(row, ['location', 'country', 'region']),
    flagged,
  }
}

function allRows(state) {
  return state.datasets.flatMap((dataset) => dataset.rows.map((row) => ({ dataset, row })))
}

export function getDashboardSummary() {
  const state = readState()
  const records = allRows(state)
  const flaggedCount = records.filter(({ row }) => rowIsFlagged(row)).length
  const amounts = records.map(({ row }) => valueFor(row, ['amount', 'transactionamount', 'value']))
    .filter((value) => value !== '')
    .map((value) => Number(value.replace(/[$,\s]/g, '')))
    .filter(Number.isFinite)
  const currencies = [...new Set(records.map(({ row }) => valueFor(row, ['currency', 'currencycode'])).filter(Boolean))]
  return {
    recordCount: records.length,
    datasetCount: state.datasets.length,
    flaggedCount,
    labelledCount: records.filter(({ row }) => valueFor(row, ['status', 'fraudstatus', 'decision', 'label', 'fraudlabel', 'isfraud', 'fraud', 'fraudulent']) !== '').length,
    totalAmount: amounts.length && currencies.length <= 1 ? amounts.reduce((sum, amount) => sum + amount, 0) : null,
    amountRecordCount: amounts.length,
    currencyCount: currencies.length,
    currency: currencies.length === 1 ? currencies[0] : '',
    riskScoreCount: records.filter(({ row }) => {
      const score = valueFor(row, ['riskscore', 'risk', 'fraudscore'])
      return score !== '' && Number.isFinite(Number(score))
    }).length,
    lastImportedAt: state.datasets[0]?.uploadedAt || null,
  }
}

export function listTransactions({ search = '', status = '' } = {}) {
  const normalizedSearch = String(search).trim().toLowerCase()
  const normalizedStatus = String(status).trim().toLowerCase()
  return allRows(readState()).flatMap(({ dataset, row }, index) => {
    const transaction = normalizeTransaction(row, index)
    if (normalizedSearch && !Object.values(row).some((value) => String(value).toLowerCase().includes(normalizedSearch))) return []
    if (normalizedStatus === 'flagged' && !transaction.flagged) return []
    if (normalizedStatus && normalizedStatus !== 'flagged' && transaction.status.toLowerCase() !== normalizedStatus) return []
    return [{ ...transaction, dataset: dataset.name }]
  })
}

export function listDatasets() {
  return readState().datasets.map(({ rows, ...dataset }) => ({ ...dataset, records: rows.length }))
}

export function addDataset(file) {
  const rows = parseDataset(file)
  mkdirSync(uploadsDirectory, { recursive: true })
  const id = randomUUID()
  const extension = path.extname(file.originalname).toLowerCase()
  const storedName = `${id}${extension}`
  writeFileSync(path.join(uploadsDirectory, storedName), file.buffer)
  const dataset = {
    id,
    name: path.basename(file.originalname.replace(/\\/g, '/')).slice(0, 180),
    storedName,
    format: extension.slice(1).toUpperCase(),
    uploadedAt: new Date().toISOString(),
    rows,
  }
  try {
    const state = readState()
    state.datasets.unshift(dataset)
    writeState(state)
  } catch (error) {
    unlinkSync(path.join(uploadsDirectory, storedName))
    throw error
  }
  return { id: dataset.id, name: dataset.name, format: dataset.format, uploadedAt: dataset.uploadedAt, records: rows.length }
}

export function getDatasetFile(id) {
  const dataset = readState().datasets.find((item) => item.id === id)
  if (!dataset) return null
  const directory = dataset.isSample ? storageDirectory : uploadsDirectory
  return { path: path.join(directory, dataset.storedName), name: dataset.name }
}

export function deleteDataset(id) {
  const state = readState()
  const index = state.datasets.findIndex((item) => item.id === id)
  if (index < 0) return false
  const [dataset] = state.datasets.splice(index, 1)
  writeState(state)
  if (!dataset.isSample) {
    const filePath = path.join(uploadsDirectory, dataset.storedName)
    if (existsSync(filePath)) unlinkSync(filePath)
  }
  return true
}

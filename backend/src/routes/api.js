import { Router } from 'express'
import multer from 'multer'
import {
  addDataset, deleteDataset, getDashboardSummary, getDatasetFile, listDatasets, listTransactions,
} from '../services/platformService.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = /\.(csv|json)$/i.test(file.originalname)
    callback(allowed ? null : new Error('Only CSV and JSON files are supported.'), allowed)
  },
})

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'fraudgraph-api' }))
router.get('/dashboard/summary', (_req, res) => res.json(getDashboardSummary()))
router.get('/transactions', (req, res) => {
  res.json(listTransactions({ search: req.query.search, status: req.query.status }))
})
router.get('/datasets', (_req, res) => res.json(listDatasets()))
router.post('/datasets', upload.single('dataset'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a CSV or JSON dataset to upload.' })
  return res.status(201).json(addDataset(req.file))
})
router.get('/datasets/:id/file', (req, res, next) => {
  const file = getDatasetFile(req.params.id)
  if (!file) return res.status(404).json({ error: 'Dataset not found.' })
  return res.download(file.path, file.name, (error) => {
    if (error && !res.headersSent) next(error)
  })
})
router.delete('/datasets/:id', (req, res) => {
  if (!deleteDataset(req.params.id)) return res.status(404).json({ error: 'Dataset not found.' })
  return res.status(204).end()
})

export default router

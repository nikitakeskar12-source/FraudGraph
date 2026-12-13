import multer from 'multer'
import { DatasetValidationError } from '../services/platformService.js'

export default function errorHandler(err, _req, res, _next) {
  if (err instanceof DatasetValidationError) {
    return res.status(400).json({ error: err.message })
  }
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is too large. Maximum upload size is 10 MB.' })
  }
  if (err.message === 'Only CSV and JSON files are supported.') {
    return res.status(415).json({ error: err.message })
  }
  console.error(err)
  return res.status(500).json({ error: 'An unexpected server error occurred.' })
}

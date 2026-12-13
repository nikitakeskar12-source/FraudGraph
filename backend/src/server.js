import 'dotenv/config'
import app from './app.js'
import { initializeSampleDataset } from './services/platformService.js'

const port = Number(process.env.PORT) || 4000

initializeSampleDataset()
app.listen(port, () => console.log(`FraudGraph API listening on http://localhost:${port}`))

# FraudGraph

A responsive transaction review workspace. Explore a clearly labeled fictional transaction dataset or import your own CSV or JSON data to view records and straightforward summaries. The sample and demo transactions use illustrative INR amounts; they are not converted using a live exchange rate. Imported records retain the currency provided in the source file. The application has no user accounts, database, fraud model, or connection to a financial institution.

## Run locally

Requires Node.js 18 or newer.

In one terminal:

```powershell
cd backend
npm install
npm run dev
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The frontend proxies API requests to `http://localhost:4000`.

## Importing transaction data

The backend loads `backend/data/sample-transactions.csv`, a set of fictional records using reserved `SAMPLE-` identifiers and example merchant names. It is included to make the workspace immediately explorable and is clearly labeled in the interface. Use the **Datasets** page to upload a CSV or JSON file (maximum 10 MB, 100,000 rows). CSV files need a header row. JSON can be an array of objects or an object containing a `transactions` or `data` array. The page also provides a blank [CSV template](./frontend/public/transaction-template.csv) with no sample rows.

Common optional columns include `transaction_id`, `date`, `amount`, `currency`, `status`, `is_fraud`, `risk_score`, `flag_reason`, `account_id`, `customer`, and `merchant`. `flag_reason` (also accepted as `reason`, `fraud_reason`, `review_reason`, or `reason_flagged`) is shown in transaction review only when supplied in the source. The fictional demo files include illustrative reasons; they are example annotations, not model-generated explanations. Other columns are preserved in the saved records. Amount totals are calculated only from rows with a numeric amount and are not combined across currencies. A record is counted as flagged only when a provided status/label is `flagged`, `fraud`, `fraudulent`, `suspicious`, or `review`, or a provided fraud boolean is true. Scores are displayed only when present in the source.

## Demo walkthrough files

The Datasets page includes two clearly fictional download examples:

- [demo-transactions.csv](./frontend/public/demo-transactions.csv) - a flat CSV with cleared, review, and flagged example transactions.
- [demo-transactions.json](./frontend/public/demo-transactions.json) - the same style of transaction data in a JSON `transactions` array.

All demo identifiers use `DUMMY-` prefixes, and all names, merchants, accounts, customers, locations, amounts, statuses, and risk scores are fictional. For a short explanation:

1. Start on Overview and note the included sample summary.
2. Open Datasets and download one demo file.
3. Upload the file to show import, record count, and local persistence.
4. Open Transactions and filter by `Flagged` or `Review`.
5. Explain that the app does not generate fraud predictions; its flagged and review counts come directly from source labels.

## Local persistence and privacy

Original uploads and parsed records are stored in `backend/data/` as files. There is no database. Deleting a dataset in the interface removes its original file and records. Back up or remove this folder as needed. This local app has no user authentication or access control; run it only in a trusted environment and do not expose the API publicly with sensitive financial or personal data.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health |
| GET | `/api/dashboard/summary` | Summary of imported records |
| GET | `/api/transactions` | Imported records, with optional `search` and `status` filters |
| GET, POST | `/api/datasets` | List or upload CSV/JSON datasets |
| GET | `/api/datasets/:id/file` | Download the original uploaded file |
| DELETE | `/api/datasets/:id` | Remove a dataset and its records |

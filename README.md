# QuickBooks Integration App (React + Express)

This project includes:

- React (Vite) frontend
- Express backend under `server/`
- QuickBooks OAuth + token refresh + customer/invoice fetch
- MongoDB persistence via Mongoose (customers, invoices, tokens)

## Prerequisites

- Node.js (18+ recommended)
- A MongoDB instance (local or Atlas)
- A QuickBooks Online app (Client ID / Client Secret)

## Install

```bash
npm install
```

## Environment Variables

Create a `.env` file in the project root (same level as `package.json`).

```env
# Server
PORT=4000
FRONTEND_BASE_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/quickbooks_app

# QuickBooks
QBO_ENV=sandbox
QBO_CLIENT_ID=YOUR_INTUIT_CLIENT_ID
QBO_CLIENT_SECRET=YOUR_INTUIT_CLIENT_SECRET
QBO_MINORVERSION=73

# Optional (defaults to http://localhost:<PORT>/api/auth/qbo/callback)
QBO_REDIRECT_URI=http://localhost:4000/api/auth/qbo/callback
```

Notes:

- `MONGODB_URI` is required for persistence; if missing, the server still runs but does not write to MongoDB.
- `FRONTEND_BASE_URL` must match your Vite dev server origin.
- The redirect URI must be registered in your Intuit app settings.

## Run (Development)

Start the backend:

```bash
npm run server
```

Start the frontend (in a separate terminal):

```bash
npm run dev
```

Open:

- Frontend: http://localhost:5173
- Backend health: http://localhost:4000/api/health

## QuickBooks OAuth Flow

1. Open the frontend and click “Login with QuickBooks”.
2. You will be redirected through Intuit OAuth.
3. After consent, the backend redirects back to `/auth/callback` with tokens.

## API Endpoints

Existing backend endpoints:

- `GET /api/qbo/customers`
  - Headers: `Authorization: Bearer <access_token>`, `X-Realm-Id: <realmId>`
  - Optional query: `updatedSince=<timestamp>`
- `GET /api/qbo/invoices`
  - Headers: `Authorization: Bearer <access_token>`, `X-Realm-Id: <realmId>`
  - Optional query: `updatedSince=<timestamp>`
- OAuth endpoints:
  - `GET /api/auth/qbo/login`
  - `GET /api/auth/qbo/callback`
  - `POST /api/auth/qbo/refresh`

Delta sync behavior:

- If you call `/api/qbo/customers` or `/api/qbo/invoices` without `updatedSince`, the server derives `updatedSince` from MongoDB’s latest stored `lastUpdated` (when MongoDB has data).
- If the collection is empty, it performs a full fetch and persists results.

## Build (Production)

```bash
npm run build
npm run preview
```

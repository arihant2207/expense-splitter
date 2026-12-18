# expense-splitter

A production-quality Expense & Split Management System built with **Node.js + Express + TypeScript + PostgreSQL (`pg`)** and **React + Vite + Tailwind CSS + TanStack Query**.

## Screenshots

| Desktop | Mobile |
| :--- | :--- |
| ![Desktop Dashboard](docs/screenshot.png) | ![Mobile Dashboard](docs/screenshot-mobile.png) |

## Features

- **Exact Integer-Paise Money Arithmetic**: Zero floating-point math. All amounts are stored as `BIGINT` paise and converted at the API boundary.
- **Deterministic Equal Splits**: Remainder paise are distributed deterministically by sorted `memberId` so shares always sum to the exact expense total.
- **Payer Always Included**: If a client omits the payer from `participantIds`, the service layer automatically includes them.
- **Transactional Persistence**: Expense creation + participant share rows are committed atomically in a single PostgreSQL transaction (`BEGIN` / `COMMIT` / `ROLLBACK`).
- **Minimum-Transaction Settle-Up**: Greedy largest-debtor to largest-creditor matching reduces group debts to minimal transfers.
- **Member-Wise Filtering & Live Split Preview**: Filter expense history by member (paid or participated) and preview exact per-person shares before submitting.

## Tech Choices & Why

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| Backend DB | PostgreSQL via `pg` (raw SQL) | Explicit transactions, `BIGINT` constraints, zero ORM magic |
| Validation | `zod` + service-layer checks | Schema validation at boundary + domain/DB constraint parity |
| Testing | `jest` + `supertest` (+ `pg-mem` fallback) | Fast unit tests on pure `/domain` + full HTTP integration tests |
| Frontend | React + Vite + Tailwind + TanStack Query | Strict TypeScript, clean cache invalidation, responsive UI |

## Architecture

```mermaid
flowchart LR
  UI["React + TanStack Query<br/>(/frontend)"] -->|"HTTP JSON (Rupees)"| Routes["Express Routes<br/>(/api/*)"]
  Routes --> Controllers["Controllers + Zod"]
  Controllers --> Services["Services<br/>(Business Rules + Tx)"]
  Services --> Domain["Pure Domain<br/>(/domain: Split, Balance, Settle)"]
  Services --> Repos["Repositories<br/>(Raw SQL)"]
  Repos --> PG[("PostgreSQL<br/>(BIGINT paise)")]
```

## Setup & Running Locally

### 1. Environment Variables
```bash
cp .env.example .env
```

### 2. Start PostgreSQL
```bash
docker compose up -d
```

### 3. Install Dependencies, Migrate & Seed
```bash
cd backend
npm install
npm run migrate
npm run seed
```

### 4. Start Backend & Frontend
```bash
# Terminal 1 (Backend on http://localhost:4000)
cd backend
npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd frontend
npm install
npm run dev
```

### 5. Run Tests & Coverage
```bash
cd backend
npm test
npm run test:coverage
```
- **Unit tests** (`src/domain/__tests__/domain.test.ts` and `src/__tests__/bigint.test.ts`) run purely in-memory with zero database dependency.
- **Integration tests** (`src/__tests__/api.integration.test.ts`) run against **real PostgreSQL** when `TEST_DATABASE_URL` is set (in `.env` or environment variables), and fall back to **in-memory `pg-mem`** when `TEST_DATABASE_URL` is unset. As a safety guard, integration tests **refuse** to run `TRUNCATE` unless `TEST_DATABASE_URL` points to a database whose name contains `"test"` (e.g. `expense_splitter_test`), ensuring development data (`DATABASE_URL`) can never be wiped.

## API Reference

### `GET /api/health`
Returns `{ "status": "ok", "timestamp": "..." }`.

### `GET /api/groups` & `POST /api/groups`
List or create groups (`{ "name": "Goa Trip" }`).

### `GET /api/members?groupId=` & `POST /api/members`
List or add members (`{ "name": "Aarav", "groupId": 1 }`). Defaults to the first group if `groupId` is omitted.

### `POST /api/expenses`
Request:
```json
{
  "title": "Villa Booking",
  "amount": 900,
  "paidBy": 1,
  "participantIds": [1, 2, 3],
  "groupId": 1
}
```
Response (`201 Created`):
```json
{
  "expense": {
    "id": 1,
    "groupId": 1,
    "title": "Villa Booking",
    "amount": 900,
    "amountPaise": 90000,
    "paidBy": 1,
    "paidByName": "Aarav",
    "createdAt": "2026-12-18T10:00:00.000Z",
    "shares": [
      { "memberId": 1, "memberName": "Aarav", "share": 300, "sharePaise": 30000 },
      { "memberId": 2, "memberName": "Diya", "share": 300, "sharePaise": 30000 },
      { "memberId": 3, "memberName": "Kabir", "share": 300, "sharePaise": 30000 }
    ]
  }
}
```

### `GET /api/expenses?groupId=&memberId=`
Lists expenses newest-first. If `memberId` is provided, returns expenses where the member paid **or** participated.

### `DELETE /api/expenses/:id`
Deletes an expense (`204 No Content`, `404` if not found, `400` if invalid ID).

### `GET /api/balances?groupId=`
Response (`200 OK`, e.g. Aarav pays 900 split among Aarav, Diya, Kabir; Diya pays 300 split among Aarav and Diya):
```json
{
  "groupId": 11,
  "totalExpenses": 1200,
  "balances": [
    { "memberId": 26, "name": "Aarav", "paid": 900, "owed": 450, "net": 450 },
    { "memberId": 27, "name": "Diya", "paid": 300, "owed": 450, "net": -150 },
    { "memberId": 28, "name": "Kabir", "paid": 0, "owed": 300, "net": -300 }
  ],
  "settlements": [
    { "from": 28, "fromName": "Kabir", "to": 26, "toName": "Aarav", "amount": 300, "amountPaise": 30000 },
    { "from": 27, "fromName": "Diya", "to": 26, "toName": "Aarav", "amount": 150, "amountPaise": 15000 }
  ]
}
```

## Assumptions & Documentation
- See [docs/BALANCE_LOGIC.md](docs/BALANCE_LOGIC.md) for the integer-paise split algorithm, zero-sum invariant, assignment discrepancy note, and settlement algorithm.
- If `groupId` is omitted on `/api/members`, `/api/expenses`, or `/api/balances`, the API defaults to the first group in the database.
- Payer is always included in the split; omitting `paidBy` from `participantIds` automatically adds them.

## Known Limitations & Status
- **No Authentication / Authorization**: Authentication and user accounts are intentionally out of scope for this assessment, so anyone with access to the running app or API can read and modify group data.
- **Completed & Verified**: Pure `/domain` money/split/balance/settlement engine (99.2% coverage), Express + `pg` backend with migrations & seed verified against Neon PostgreSQL, 25 passing backend unit/integration tests verified against both `TEST_DATABASE_URL` (Neon PostgreSQL) and `pg-mem`, 3 passing frontend `splitPreview` unit tests, ESLint + TypeScript strict checks + Vite production build, and live UI screenshots ([docs/screenshot.png](docs/screenshot.png), [docs/screenshot-mobile.png](docs/screenshot-mobile.png)).
- **Not Run on Build Host**: `docker compose up -d` was not executed locally because Docker is not installed on this machine (remote Neon PostgreSQL was used instead). A GitHub Actions workflow (`.github/workflows/ci.yml`) is included to run the full suite against a PostgreSQL 16 service container.


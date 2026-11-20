# Rokn Rawqan Store (RQAgency) — Backend

NestJS + MongoDB + Mongoose backend for Admin Authentication, RBAC, Session Rotation, and Audit Logs.

## Prerequisites

- Node.js 20+
- MongoDB Community Server running locally on `mongodb://127.0.0.1:27017`

## Setup

1. Copy `.env.example` to `.env` and configure secrets:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start development server:
   ```bash
   npm run start:dev
   ```
   API base URL: `http://localhost:4000/api/v1`  
   Swagger docs (non-production): `http://localhost:4000/api/docs`

## Creating the First Super Admin (One-Time Bootstrap)

The server **never** creates a default Super Admin automatically on startup.  
To create the first Super Admin safely:

1. Set these temporary environment variables in `backend/.env` (or pass them inline in your shell):
   - `ADMIN_BOOTSTRAP_NAME="اسم المدير"`
   - `ADMIN_BOOTSTRAP_EMAIL="your-admin@domain.com"`
   - `ADMIN_BOOTSTRAP_PASSWORD="Strong@Password123!"` (min 10 chars, upper, lower, number, special char)
2. Run the bootstrap command once:
   ```bash
   npm run bootstrap:admin
   ```
3. Immediately clear `ADMIN_BOOTSTRAP_PASSWORD` from `.env` after creation.

If a Super Admin already exists, running `bootstrap:admin` again will be refused.

## Tests

```bash
npm run typecheck
npm run build
npm run test:e2e
```

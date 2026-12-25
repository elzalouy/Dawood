# Dawood

Local Construction and Interior Finishing Management Platform.

This folder is a local monorepo. It is not deployed to Google Cloud.

## What runs locally

- React + TypeScript + Vite + Tailwind web app
- NestJS API with JWT and the 7 required roles
- PostgreSQL 16 in Docker Compose
- Prisma schema for the 15 bounded contexts
- Real database counts on the dashboard (no fake numbers)

Lifecycle order in the product:

Lead → Customer → Property → Site Inspection → Design → Client Approval → BOQ/Quotation → Contract → Project → Execution → Procurement → Quality Control → Finance → Change Orders → Final Handover

## Requirements

- Node.js 20 or newer
- pnpm 10
- Docker Desktop (for PostgreSQL on port **5433**)

Port 5433 is used so this project does not touch any other local PostgreSQL on 5432.

## First start

From `/Volumes/Work/Dawood`:

```bash
cd /Volumes/Work/Dawood
cp .env.example .env
# .env is already present for local use. Edit JWT_SECRET if you want.
docker compose up -d
pnpm install
pnpm db:generate
pnpm --filter @dawood/shared-kernel build
pnpm --filter @dawood/contracts build
pnpm exec prisma migrate deploy --schema prisma/schema.prisma
pnpm db:seed
```

Then start API and web in two terminals:

```bash
cd /Volumes/Work/Dawood
pnpm dev:api
```

```bash
cd /Volumes/Work/Dawood
pnpm dev:web
```

- Web: http://localhost:5173
- API health: http://localhost:3000/api/v1/health

## Local seed users

Password for every seeded user: `DawoodLocal!2026`

| Role | Email |
|------|-------|
| Super Admin | admin@dawood.local |
| Management | management@dawood.local |
| Interior Design Engineer | design@dawood.local |
| Quality & Procurement Engineer | quality@dawood.local |
| Execution Team / Worker | worker@dawood.local |
| Finance / Accountant | finance@dawood.local |
| Client | client.a@dawood.local |
| Client (second, for isolation checks) | client.b@dawood.local |

Change these passwords before any shared or staging use.

## What works now

These flows write to PostgreSQL and enforce role checks on the API:

- Login, JWT, deny by default
- Lead, customer, property, site inspection, design, Client Approval, quotation
- Contract: draft from accepted quotation, prepare, submit, Management approve, sign, Finance initial payment, `READY_FOR_EXECUTION`
- Project open only after `READY_FOR_EXECUTION`
- Work items, worker assignment, worker status updates on assigned items
- Daily reports
- Procurement create / submit / approve / pay / receive, with creator cannot approve or pay
- Quality checks: pass / fail / rework. Worker cannot set `PASSED`
- Finance post and reversal. Posted rows cannot be edited (`PATCH` is denied)
- Change orders: Management creates and sends. Client responds
- Final Handover: internal review, Client acceptance, `HANDED_OVER`
- Client portal summary filtered by `clientId`. Client B cannot read Client A records by id

## Useful commands

```bash
docker compose ps
pnpm db:seed
pnpm test:api
```

Stop the database:

```bash
docker compose down
```

## What is not done yet

- File upload bytes (Documents stores metadata only)
- Email delivery
- Arabic UI
- Full BOQ line-item editor in the UI
- Staging or production deploy
- Google Cloud resources

The API denies by default. Hidden buttons in the UI are not the security control.
The web app lists live records. Most write actions are done through the API.

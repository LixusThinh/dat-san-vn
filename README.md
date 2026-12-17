# DatSanVN

Sports field booking platform: players search venues, see free slots in real time and book online; venue owners manage their fields and bookings.

**Live demo:** https://dat-san-vn-eight.vercel.app · Status: MVP / demo

## Features

- **Roles:** player, venue owner (approved by admin), venue staff, admin.
- **Booking:** slot locking with optimistic locking, idempotent booking requests, pending bookings auto-expire through a BullMQ job.
- **Payments:** provider registry with a mock provider for demos and MoMo / VNPAY sandbox providers.
- **Real-time updates** over Socket.IO, **reviews**, image upload (local disk or Supabase Storage).
- **Auth** with Clerk (JWT on the API, webhook to sync users into the database).

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js (App Router), React, Tailwind CSS, shadcn/ui |
| Backend | NestJS, Prisma, PostgreSQL, Redis + BullMQ, Socket.IO |
| Tooling | pnpm workspaces, Turborepo, Docker Compose (Postgres + Redis) |

## Repository layout

The repository root is the pnpm workspace.

- [apps/web](apps/web) contains the Next.js frontend.
- [apps/api](apps/api) contains the NestJS API and Prisma migrations.
- [packages/types](packages/types) contains shared TypeScript types.
- [docs](docs) contains project reports and payment notes.

## Running locally

Use Node.js 22.12+ and Corepack with the pnpm version pinned in package.json.
Run these commands from the repository root in PowerShell.

```powershell
corepack pnpm install --frozen-lockfile
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
docker compose up -d
```

Skip the copy commands if those files already exist. Configure both apps with
keys from the same Clerk development instance. For the bundled Docker services,
set DATABASE_URL and DIRECT_URL to
`postgresql://postgres:postgres@localhost:5433/datsanvn` and use Redis on
localhost port 6379 without TLS. Check that DIRECT_URL targets your local
development database before applying migrations.

```powershell
corepack pnpm --filter api exec prisma migrate deploy
corepack pnpm dev
```

The web app runs on http://localhost:3001 and the API on http://localhost:3000/api.

## Deployment

Update any hosting project rooted at the old nested dat-san-vn directory
before deploying this layout. Run workspace commands from the Git root.

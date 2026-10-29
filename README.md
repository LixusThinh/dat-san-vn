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

The monorepo lives in [`dat-san-vn/`](dat-san-vn):

```text
dat-san-vn/
├── apps/web          # Next.js frontend
├── apps/api          # NestJS API (booking, payment, venue, realtime, ...)
├── packages/types    # Types shared between web and api
└── docs/             # Project reports and payment notes
```

## Running locally

```bash
cd dat-san-vn
docker compose up -d                 # Postgres + Redis
cp apps/api/.env.example apps/api/.env   # fill in Clerk keys, database URL
pnpm install
pnpm dev                             # web on :3001, api via Nest
```

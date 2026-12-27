# Parcel Tracking — Monorepo

A full-stack parcel tracking system built with:
- **orders-service** — NestJS 11 + Prisma 7 + PostgreSQL (port 3001)
- **tracking-service** — NestJS 11 + Prisma 7 + PostgreSQL (port 3002)
- **frontend** — React 18 + Vite 5 + Tailwind CSS + React Router (port 5173)

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Frontend      │────▶│  Orders Service │     │ Tracking Service│
│   (5173)        │     │  (3001)         │     │  (3002)         │
│                 │     │                 │     │                 │
│ Buy / Track /   │     │ orders_db       │     │ tracking_db     │
│ Admin           │     │ (5433)          │     │ (5434)          │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                      ▲                       │
         │                      │                       │
         └──────────────────────┴───────────────────────┘
                    REST API calls (fetch/axios)
```

## Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- npm 10+

### 1. Clone & Install
```bash
git clone <repo-url>
cd parcel-tracking
npm install
```
This installs all workspace dependencies and generates Prisma clients via the `postinstall` hook.

### 2. Start Databases
```bash
npm run docker:up
```
Starts two PostgreSQL 16 containers:
- `orders-db` on port 5433 (database: `orders_db`, user: `orders`)
- `tracking-db` on port 5434 (database: `tracking_db`, user: `tracking`)

### 3. Configure Environment
Use the local values in `.env.example` to create `orders-service/.env` and `tracking-service/.env`. Each file must contain only its own `PORT` and `DATABASE_URL` values. Also set `ORDERS_SERVICE_URL` in `tracking-service/.env`. The frontend defaults to the local API URLs; copy the two `VITE_` entries to `frontend/.env` only if you need to override them.

### 4. Run Migrations & Seed
```bash
npm run db:migrate
npm run db:seed
```
This applies migrations to both databases and seeds 6 Iranian stations in tracking-service.

### 5. Start All Services
```bash
npm run dev:all
```
Or individually:
```bash
npm run dev:orders      # Orders service on http://localhost:3001
npm run dev:tracking    # Tracking service on http://localhost:3002
npm run dev:frontend    # Frontend on http://localhost:5173
```

### 6. Use the App
Open http://localhost:5173:
- **Buy** — Create an order, get a 10-digit tracking code
- **Track** — Enter tracking code, see full timeline with latest location
- **Admin** — Record tracking events (select station, status, submit)

## Private demo on Vercel

Import the existing GitHub repository as **one** Vercel project with the repository root as its Root Directory. The root `vercel.json` uses [Vercel Services](https://vercel.com/docs/services) to serve the frontend and both APIs under one URL. The tracking API reaches the order lookup endpoint over an internal service binding.

Before uploading or importing, ensure the repository does not contain `.env` files, credentials, or customer data. Before the first deployment, set **Settings → Deployment Protection → Vercel Authentication → All Deployments**. Give access only to demo participants, then verify that a signed-out browser cannot open the site or its API routes. The demo lets authorized participants create orders and record events; it is not a public production setup.

Set these environment variables in Vercel, for every environment you plan to deploy:

| Variable | Value |
|----------|-------|
| `ORDERS_DATABASE_URL` | Hosted PostgreSQL connection string for demo orders |
| `TRACKING_DATABASE_URL` | Hosted PostgreSQL connection string for demo tracking |
| `VITE_ORDERS_API_URL` | `/` |
| `VITE_TRACKING_API_URL` | `/` |

Use Node.js 22.x and dedicated demo databases with synthetic data only. Set the server-side database variables locally when applying the existing migrations and seeding stations:

```bash
npm run prisma:migrate:deploy --workspace=orders-service
npm run prisma:migrate:deploy --workspace=tracking-service
npm run db:seed
```

Do not put database URLs or other secrets in `VITE_` variables. The app checks the local per-service `DATABASE_URL` when its corresponding hosted database variable is absent.

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm install` | Install all workspace deps + generate Prisma clients |
| `npm run dev:all` | Start orders + tracking services together |
| `npm run dev:orders` | Start orders-service only (with watch) |
| `npm run dev:tracking` | Start tracking-service only (with watch) |
| `npm run dev:frontend` | Start frontend dev server |
| `npm run build` | Build all workspaces for production |
| `npm run lint` | Lint all workspaces |
| `npm run test` | Run unit tests in all workspaces |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:cov` | Run tests with coverage |
| `npm run test:e2e` | Run e2e tests |
| `npm run format` | Format code with Prettier |
| `npm run db:migrate` | Run migrations on both databases |
| `npm run db:seed` | Seed tracking-service stations |
| `npm run db:studio:orders` | Open Prisma Studio for orders DB |
| `npm run db:studio:tracking` | Open Prisma Studio for tracking DB |
| `npm run docker:up` | Start PostgreSQL containers |
| `npm run docker:down` | Stop PostgreSQL containers |
| `npm run docker:logs` | Follow Docker logs |

## Project Structure

```
parcel-tracking/
├── docker-compose.yml         # Two PostgreSQL containers
├── package.json               # Root workspace config, shared scripts
├── tsconfig.json              # Shared TypeScript base config
├── eslint.config.mjs          # Shared ESLint config
├── .prettierrc                # Shared Prettier config
├── .env.example               # Template for all .env files
├── .gitignore                 # Global git ignore
├── orders-service/            # NestJS service
│   ├── package.json
│   ├── tsconfig.json (extends root)
│   ├── prisma/
│   │   ├── schema.prisma      # Order model
│   │   └── migrations/
│   └── src/
│       ├── main.ts
│       ├── app.module.ts
│       ├── orders/
│       └── prisma/
├── tracking-service/          # NestJS service
│   ├── package.json
│   ├── tsconfig.json (extends root)
│   ├── prisma/
│   │   ├── schema.prisma      # Station + TrackingEvent models
│   │   ├── seed.ts            # 6 Iranian stations
│   │   └── migrations/
│   └── src/
│       ├── main.ts
│       ├── app.module.ts
│       ├── stations/
│       ├── events/
│       └── prisma/
└── frontend/                  # React + Vite + Tailwind
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── tsconfig.json (extends root if added)
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── pages/
        │   ├── BuyPage.tsx
        │   ├── TrackPage.tsx
        │   └── AdminPage.tsx
        ├── components/
        │   └── Timeline.tsx
        └── api/
            └── client.ts
```

## Key Monorepo Features

- **npm Workspaces** — Single `npm install` installs all deps, hoists shared packages
- **Shared Configs** — Root `tsconfig.json`, `eslint.config.mjs`, `.prettierrc` extended by sub-projects
- **Root Scripts** — `npm run dev:all`, `npm run db:migrate`, etc. orchestrate across services
- **Prisma** — Both services use `@prisma/adapter-pg` driver adapter, same Prisma version pinned at root
- **Docker Compose** — Shared infrastructure definition at root

## Environment Variables

| Variable | Service | Default |
|----------|---------|---------|
| `PORT` | orders-service | 3001 |
| `DATABASE_URL` | orders-service | `postgresql://orders:orders@localhost:5433/orders_db?schema=public` |
| `PORT` | tracking-service | 3002 |
| `DATABASE_URL` | tracking-service | `postgresql://tracking:tracking@localhost:5434/tracking_db?schema=public` |
| `ORDERS_SERVICE_URL` | tracking-service | `http://localhost:3001` |

## License

MIT
# Parcel Tracking System — Tutorial Plan

**Target Audience**: Intermediate developers (comfortable with TypeScript, React hooks, basic REST APIs; new to NestJS, Prisma 7, multi-service architectures)
**Format**: Written step-by-step article
**Scope**: Build the entire system from scratch

---

## Project Overview

**Parcel Tracking System** — A full-stack monorepo with three services:

| Sub-project | Technology | Port | Purpose |
|---|---|---|---|
| `orders-service` | NestJS 11, Prisma 7, PostgreSQL | 3001 | Creates orders with auto-generated 10-digit tracking codes |
| `tracking-service` | NestJS 11, Prisma 7, PostgreSQL | 3002 | Manages stations and tracking events; validates tracking codes exist by calling orders-service |
| `frontend` | React 18, Vite 5, Tailwind CSS, React Router | 5173 | User-facing UI: Buy, Track, Admin pages |

**Data Flow**:
1. **Buy** → `POST /orders` (orders-service) → creates `Order` record with auto-generated tracking code
2. **Record Event** → `POST /events` (tracking-service) → calls `GET /orders/:code` (orders-service) to validate → upserts `Station` → creates `TrackingEvent`
3. **Track** → `GET /events/:code` (tracking-service) → returns all events for that code, ordered by date descending, with station info

**Database Schema** (two separate PostgreSQL 16 databases via Docker Compose):
- **orders_db** (`Order`): id, trackingCode (unique), customerName, destination, createdAt
- **tracking_db** (`Station` + `TrackingEvent`): Stations have province/city; Events link to stations and are indexed by trackingCode

**Key Patterns**:
- Prisma 7 with driver adapters (`@prisma/adapter-pg`) and `prisma7.config.ts` for migrations
- NestJS modular architecture: `PrismaModule` (global), feature modules (`StationsModule`, `EventsModule`, `OrdersModule`)
- Cross-service communication: tracking-service uses `fetch` to call orders-service at runtime
- Validation: `class-validator` DTOs on backend, Axios clients on frontend
- Docker Compose defines two PostgreSQL containers (ports 5433, 5434)
- **npm workspaces** monorepo: root `package.json` declares `workspaces: ["orders-service", "tracking-service", "frontend"]`, shared `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, root scripts (`npm run dev:all`, `npm run db:migrate`, etc.)

---

## Tutorial Table of Contents

### Chapter 1 — Project Foundation
| Step | Title | Goal |
|------|-------|------|
| 1 | Create Monorepo Root & Shared Configs | Set up folder structure, root `package.json` with `@prisma/client` dependency |
| 2 | Docker Compose — Two Postgres Databases | Spin up `orders-db` (5433) and `tracking-db` (5434) containers |
| 3 | Initialize Both NestJS Services | Scaffold `orders-service` and `tracking-service` with `package.json`, `tsconfig`, `main.ts`, `AppModule` |

### Chapter 2 — Prisma ORM & Database Layer
| Step | Title | Goal |
|------|-------|------|
| 4 | Prisma Schema — Order Model | Define `Order` model (trackingCode, customerName, destination) in orders-service |
| 5 | Prisma Client & Migrations (Orders) | Run `prisma generate`, `prisma migrate dev`; create seed script if desired |
| 6 | Prisma Schema — Station & TrackingEvent Models | Define `Station` (province, city) and `TrackingEvent` (links to Station + trackingCode) in tracking-service |
| 7 | Prisma Client & Migrations (Tracking) + Seed | Generate client, run migrations, seed 6 Iranian stations |

### Chapter 3 — Orders Service Implementation
| Step | Title | Goal |
|------|-------|------|
| 8 | OrdersService — Create & Find | Implement `generateUniqueTrackingCode()`, `create()`, `findByTrackingCode()`, `findAll()` |
| 9 | OrdersController & DTO | Add `CreateOrderDto` with class-validator; expose `POST /orders`, `GET /orders`, `GET /orders/:code` |
| 10 | Wire PrismaModule Globally | Create `PrismaModule` exporting `PrismaService`; import in `AppModule` |

### Chapter 4 — Tracking Service: Stations
| Step | Title | Goal |
|------|-------|------|
| 11 | StationsService — Upsert & List | Implement `findAll()` ordered by province/city; `findOrCreate()` using Prisma `upsert` on composite unique key |
| 12 | StationsController & Module | Expose `GET /stations`, `POST /stations`; export `StationsService` from `StationsModule` |

### Chapter 5 — Tracking Service: Events (Core Feature)
| Step | Title | Goal |
|------|-------|------|
| 13 | EventsService — Cross-Service Verification | Implement `verifyOrderExists()` calling `GET /orders/:code` on orders-service; throw `BadRequestException` if missing |
| 14 | EventsService — Create & Query | `create()` calls verify, upserts station, creates event with `include: { station: true }`; `findByCode()` + `latestByCode()` |
| 15 | EventsController & DTO | `CreateEventDto` (trackingCode, province, city, status); routes `POST /events`, `GET /events/:code`, `GET /events/:code/latest` |
| 16 | Wire EventsModule | Import `StationsModule`, declare controller/provider; import in `AppModule` |

### Chapter 6 — Frontend Application
| Step | Title | Goal |
|------|-------|------|
| 17 | Vite + React + Tailwind Setup | `npm create vite@latest frontend -- --template react-ts`; install & configure Tailwind, PostCSS, react-router |
| 18 | API Client (Two Axios Instances) | `ordersApi` (localhost:3001) and `trackingApi` (localhost:3002) in `src/api/client.ts` |
| 19 | BuyPage — Create Order Form | Form with name + destination; `POST /orders`; display returned trackingCode in green success box |
| 20 | TrackPage — Query & Timeline | Input tracking code; `GET /events/:code`; show latest location card + `Timeline` component |
| 21 | Timeline Component | Reusable ordered list with blue dots, station names, status, formatted timestamp |
| 22 | AdminPage — Record Events | Fetch stations for dropdown; form with trackingCode + station + status (predefined list); `POST /events` |
| 23 | Navigation & Routing | `App.tsx` with top nav (Buy/Track/Admin) and `<Routes>` mapping paths to pages |

### Chapter 7 — Integration, Polish & Run
| Step | Title | Goal |
|------|-------|------|
| 24 | Environment Variables & Ports | Create `.env` files for each service (`DATABASE_URL`, `PORT`, `ORDERS_SERVICE_URL`); update `main.ts` ports |
| 25 | End-to-End Test Run | `npm run docker:up` → `npm run db:migrate` → `npm run dev:all` → `npm run dev:frontend` → full flow: Buy → Admin record event → Track |

---

## Detailed Step-by-Step Breakdown

---

### Chapter 1 — Project Foundation

#### Step 1: Create Monorepo Root & Shared Configs
**Goal**: Establish the monorepo root with npm workspaces, shared TypeScript/ESLint/Prettier configs, and root-level orchestration scripts.

**Files involved**:
- `package.json` (root)
- `tsconfig.json` (root)
- `eslint.config.mjs` (root)
- `.prettierrc` (root)
- `.env.example` (root)
- `.gitignore` (root)

**Key concepts**: npm workspaces, shared configs, monorepo scripts, hoisted dependencies, `concurrently` for parallel dev

**What to explain/build**:
- Root `package.json` with `"workspaces": ["orders-service", "tracking-service", "frontend"]`
- Root scripts: `dev:all`, `dev:orders`, `dev:tracking`, `dev:frontend`, `build`, `lint`, `test`, `format`, `db:migrate`, `db:seed`, `docker:up`, `docker:down`
- Root `tsconfig.json` as shared base config (services extend it via `"extends": "../tsconfig.json"`)
- Root `eslint.config.mjs` shared across all workspaces
- Root `.prettierrc` shared across all workspaces
- Root `.env.example` documenting all env vars (PORT, DATABASE_URL, ORDERS_SERVICE_URL)
- Root `.gitignore` excluding `node_modules`, `dist`, `.env`, `*.log`, `coverage/`, IDE folders
- Run `npm install` — installs all workspace deps and generates Prisma clients via `postinstall` hook

**Difficulty**: Easy

---

#### Step 2: Docker Compose — Two Postgres Databases
**Goal**: Define and start two isolated PostgreSQL 16 containers — one for orders, one for tracking — with persistent volumes.

**Files involved**:
- `docker-compose.yml`

**Key concepts**: Docker Compose, PostgreSQL, container networking, volumes, environment variables

**What to explain/build**:
- `version: "3.9"` with two services: `orders-db` (port 5433, db=orders_db, user=orders) and `tracking-db` (port 5434, db=tracking_db, user=tracking)
- Named volumes `orders_data`, `tracking_data` for persistence
- Run `npm run docker:up` (or `docker compose up -d`) to start
- Verify with `docker compose ps` and `docker exec -it orders-db psql -U orders -d orders_db`

**Difficulty**: Easy

---

#### Step 3: Initialize Both NestJS Services
**Goal**: Scaffold `orders-service/` and `tracking-service/` with minimal NestJS boilerplate — `package.json`, `tsconfig.json`, `prisma7.config.ts`, `main.ts`, `AppModule`, `AppController`, `AppService`.

**Files involved** (×2, one per service):
- `package.json`
- `tsconfig.json` (extends root)
- `prisma7.config.ts`
- `src/main.ts`
- `src/app.module.ts`
- `src/app.controller.ts`, `src/app.service.ts`

**Key concepts**: NestJS CLI, module system, bootstrap, global pipes, CORS, Prisma 7 config

**What to explain/build**:
- Each service `package.json` includes `prisma:generate`, `prisma:migrate:dev`, `prisma:db:seed`, `prisma:studio` scripts
- Each service `tsconfig.json` extends root via `"extends": "../tsconfig.json"`
- Each service has its own `prisma7.config.ts` pointing to its own `prisma/schema.prisma` and `DATABASE_URL`
- `main.ts`: `NestFactory.create(AppModule)`, `app.enableCors()`, `ValidationPipe({ whitelist: true })`, listen on `process.env.PORT || 3001` (orders) / `3002` (tracking)
- `AppModule`: empty imports array for now
- `AppController`: `GET /` → "Hello World"
- Each service `.env` file with `DATABASE_URL`, `PORT`, and `ORDERS_SERVICE_URL` (tracking only)

**Difficulty**: Easy

---

### Chapter 2 — Prisma ORM & Database Layer

#### Step 4: Prisma Schema — Order Model
**Goal**: Define the `Order` model in `orders-service/prisma/schema.prisma` with unique tracking code, customer name, destination, and timestamps.

**Files involved**:
- `orders-service/prisma/schema.prisma`
- `orders-service/prisma7.config.ts` (Prisma 7 config)

**Key concepts**: Prisma schema syntax, models, fields, attributes (`@id`, `@unique`, `@default`), datasource, generator output path

**What to explain/build**:
- `generator client { provider = "prisma-client", output = "../generated/prisma" }`
- `datasource db { provider = "postgresql" }`
- `model Order { id String @id @default(uuid()), trackingCode String @unique, customerName String, destination String, createdAt DateTime @default(now()) }`
- Create `prisma7.config.ts` pointing to schema and migrations folder, reading `DATABASE_URL` from env

**Difficulty**: Easy

---

#### Step 5: Prisma Client & Migrations (Orders)
**Goal**: Generate the type-safe Prisma Client and create/run the initial migration against the orders database.

**Files involved**:
- `orders-service/.env` (create)
- Generated: `orders-service/generated/prisma/`

**Key concepts**: Prisma CLI commands, `prisma generate`, `prisma migrate dev`, environment variables, connection string format, root `postinstall` hook

**What to explain/build**:
- Create `.env` with `DATABASE_URL="postgresql://orders:orders@localhost:5433/orders_db?schema=public"`
- Run `npm run prisma:generate --workspace=orders-service` → outputs client to `../generated/prisma` (also runs automatically via root `postinstall`)
- Run `npm run prisma:migrate:dev --workspace=orders-service --name init` → creates migration SQL in `prisma/migrations/`
- Verify tables with `psql` or Prisma Studio (`npm run db:studio:orders`)

**Difficulty**: Easy

---

#### Step 6: Prisma Schema — Station & TrackingEvent Models
**Goal**: Define the tracking domain models: `Station` (province/city, unique composite key) and `TrackingEvent` (linked to Station, indexed by trackingCode).

**Files involved**:
- `tracking-service/prisma/schema.prisma`
- `tracking-service/prisma7.config.ts`

**Key concepts**: Relations (`@relation`), composite unique keys (`@@unique([province, city])`), indexes (`@@index([trackingCode])`), cascade behavior

**What to explain/build**:
- Same generator/datasource config as orders-service (different DB URL)
- `model Station { id String @id @default(uuid()), province String, city String, events TrackingEvent[], @@unique([province, city]) }`
- `model TrackingEvent { id String @id @default(uuid()), trackingCode String, stationId String, status String, occurredAt DateTime @default(now()), station Station @relation(fields: [stationId], references: [id]), @@index([trackingCode]) }`

**Difficulty**: Easy

---

#### Step 7: Prisma Client & Migrations (Tracking) + Seed
**Goal**: Generate client, run migrations, and seed 6 Iranian stations so the Admin dropdown has data immediately.

**Files involved**:
- `tracking-service/.env`
- `tracking-service/prisma/seed.ts`
- Generated: `tracking-service/generated/prisma/`

**Key concepts**: Prisma migrations, seed scripts (`prisma db seed`, via `prisma:db:seed` npm script), upsert in seed

**What to explain/build**:
- `.env` with `DATABASE_URL="postgresql://tracking:tracking@localhost:5434/tracking_db?schema=public"`
- Run `npm run prisma:migrate:dev --workspace=tracking-service --name init`
- `seed.ts`: create `PrismaClient` with `PrismaPg` adapter, upsert 6 stations (Tehran/Tehran, Fars/Shiraz, Isfahan/Isfahan, Khorasan Razavi/Mashhad, Alborz/Karaj, East Azerbaijan/Tabriz)
- `package.json` contains `"prisma": { "seed": "tsx prisma/seed.ts" }`
- Run `npm run prisma:db:seed --workspace=tracking-service`

**Difficulty**: Easy

---

### Chapter 3 — Orders Service Implementation

#### Step 8: OrdersService — Create & Find
**Goal**: Implement the business logic for generating unique 10-digit tracking codes, creating orders, and querying.

**Files involved**:
- `orders-service/src/orders/orders.service.ts`
- `orders-service/src/orders/dto/create-order.dto.ts`

**Key concepts**: Injectable services, PrismaClient usage, async/await, crypto.randomInt for code generation, NotFoundException

**What to explain/build**:
- `CreateOrderDto`: `customerName`, `destination` (both `@IsString() @IsNotEmpty()`)
- `generateUniqueTrackingCode()`: loop up to 20 times, generate 10 random digits, check uniqueness via `findUnique`, return first unused
- `create(dto)`: generate code, `prisma.order.create({ data: { ...dto, trackingCode } })`
- `findByTrackingCode(code)`: `findUnique` where trackingCode, throw `NotFoundException` if null
- `findAll()`: `findMany({ orderBy: { createdAt: 'desc' } })`

**Difficulty**: Medium

---

#### Step 9: OrdersController & DTO
**Goal**: Expose REST endpoints for creating and retrieving orders.

**Files involved**:
- `orders-service/src/orders/orders.controller.ts`
- `orders-service/src/orders/orders.module.ts`

**Key concepts**: Controllers, route decorators (`@Post`, `@Get`, `@Param`, `@Body`), DTO validation pipe (global), HTTP status codes

**What to explain/build**:
- `OrdersController`: inject `OrdersService`
- `@Post()` → `create(@Body() dto: CreateOrderDto)`
- `@Get()` → `findAll()`
- `@Get(':code')` → `findByTrackingCode(code)`
- `OrdersModule`: declare controller and provider
- Import `OrdersModule` in `AppModule`

**Difficulty**: Easy

---

#### Step 10: Wire PrismaModule Globally
**Goal**: Make `PrismaService` available everywhere without re-importing by creating a global `PrismaModule`.

**Files involved**:
- `orders-service/src/prisma/prisma.service.ts`
- `orders-service/src/prisma/prisma.module.ts`

**Key concepts**: Global modules, extending PrismaClient, OnModuleInit lifecycle, PrismaPg driver adapter

**What to explain/build**:
- `PrismaService extends PrismaClient implements OnModuleInit`
- Constructor: create `PrismaPg` adapter with `connectionString: process.env.DATABASE_URL`, pass to `super({ adapter })`
- `onModuleInit()`: `await this.$connect()`
- `PrismaModule`: `@Global() @Module({ providers: [PrismaService], exports: [PrismaService] })`
- Import in `AppModule`

**Difficulty**: Medium

---

### Chapter 4 — Tracking Service: Stations

#### Step 11: StationsService — Upsert & List
**Goal**: Provide station listing (for Admin dropdown) and idempotent station creation via upsert.

**Files involved**:
- `tracking-service/src/stations/stations.service.ts`

**Key concepts**: Prisma `upsert` with composite unique where clause, ordering results

**What to explain/build**:
- `findAll()`: `prisma.station.findMany({ orderBy: [{ province: 'asc' }, { city: 'asc' }] })`
- `findOrCreate(province, city)`: `prisma.station.upsert({ where: { province_city: { province, city } }, update: {}, create: { province, city } })`
- Explain the composite unique key maps to `province_city` in Prisma

**Difficulty**: Easy

---

#### Step 12: StationsController & Module
**Goal**: Expose stations via REST and export the service for EventsModule to use.

**Files involved**:
- `tracking-service/src/stations/stations.controller.ts`
- `tracking-service/src/stations/stations.module.ts`

**Key concepts**: Controller routes, exporting providers from modules

**What to explain/build**:
- `@Controller('stations')`
- `@Get()` → `findAll()`
- `@Post()` → `create(@Body() body: { province, city })` → calls `findOrCreate`
- `StationsModule`: `exports: [StationsService]` so EventsModule can inject it

**Difficulty**: Easy

---

### Chapter 5 — Tracking Service: Events (Core Feature)

#### Step 13: EventsService — Cross-Service Verification
**Goal**: Before recording a tracking event, verify the tracking code exists by calling the orders-service via HTTP.

**Files involved**:
- `tracking-service/src/events/events.service.ts`

**Key concepts**: Inter-service HTTP communication, `fetch` API, error handling, BadRequestException, environment-based service URL

**What to explain/build**:
- Private method `verifyOrderExists(trackingCode)`:
  - Construct URL: `${process.env.ORDERS_SERVICE_URL}/orders/${trackingCode}`
  - `await fetch(url).catch(() => null)`
  - If no response or `!res.ok`, throw `BadRequestException('Tracking code "..." does not exist')`
- Add `ORDERS_SERVICE_URL=http://localhost:3001` to tracking-service `.env`

**Difficulty**: Medium

---

#### Step 14: EventsService — Create & Query
**Goal**: Implement event creation (with verification + station upsert) and queries (all events for code, latest event).

**Files involved**:
- `tracking-service/src/events/events.service.ts` (continued)
- `tracking-service/src/events/dto/create-event.dto.ts`

**Key concepts**: Prisma `create` with `include`, `findMany` with ordering, `findFirst` for latest, NotFoundException

**What to explain/build**:
- `CreateEventDto`: `trackingCode`, `province`, `city`, `status` (all required strings)
- `create(dto)`:
  - `await this.verifyOrderExists(dto.trackingCode)`
  - `const station = await this.stations.findOrCreate(dto.province, dto.city)`
  - `return this.prisma.trackingEvent.create({ data: { trackingCode: dto.trackingCode, stationId: station.id, status: dto.status }, include: { station: true } })`
- `findByCode(trackingCode)`: `findMany({ where: { trackingCode }, include: { station: true }, orderBy: { occurredAt: 'desc' } })`
- `latestByCode(trackingCode)`: `findFirst({ where: { trackingCode }, include: { station: true }, orderBy: { occurredAt: 'desc' } })` + throw `NotFoundException` if null

**Difficulty**: Medium

---

#### Step 15: EventsController & DTO
**Goal**: Expose the event endpoints used by AdminPage (create) and TrackPage (list + latest).

**Files involved**:
- `tracking-service/src/events/events.controller.ts`
- `tracking-service/src/events/events.module.ts`

**Key concepts**: Route parameters, response shapes, including relations in responses

**What to explain/build**:
- `@Controller('events')`
- `@Post()` → `create(@Body() dto: CreateEventDto)`
- `@Get(':code')` → `findByCode(code)`
- `@Get(':code/latest')` → `latestByCode(code)`
- `EventsModule`: `imports: [StationsModule]`, `controllers: [EventsController]`, `providers: [EventsService]`

**Difficulty**: Easy

---

#### Step 16: Wire EventsModule
**Goal**: Register EventsModule in the root AppModule so the tracking service starts correctly.

**Files involved**:
- `tracking-service/src/app.module.ts`

**Key concepts**: NestJS module composition, dependency graph

**What to explain/build**:
- `AppModule`: `imports: [PrismaModule, StationsModule, EventsModule]`
- Verify service starts: `npm run dev:tracking` → logs "Tracking service running on port 3002"

**Difficulty**: Easy

---

### Chapter 6 — Frontend Application

#### Step 17: Vite + React + Tailwind Setup
**Goal**: Initialize the React 18 + TypeScript frontend with Tailwind CSS and React Router.

**Files involved**:
- `frontend/package.json`
- `frontend/vite.config.ts`
- `frontend/tailwind.config.js`
- `frontend/postcss.config.js`
- `frontend/index.html`
- `frontend/src/index.css`
- `frontend/tsconfig.json`, `tsconfig.node.json`

**Key concepts**: Vite project scaffolding, Tailwind 3 config (content paths), PostCSS plugins, React Router v6

**What to explain/build**:
- `npm create vite@latest frontend -- --template react-ts`
- Install deps: `react`, `react-dom`, `react-router-dom`, `axios`
- Dev deps: `tailwindcss`, `postcss`, `autoprefixer`, `@vitejs/plugin-react`, `typescript`
- `tailwind.config.js`: `content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"]`, `theme: { extend: {} }`
- `postcss.config.js`: `plugins: { tailwindcss: {}, autoprefixer: {} }`
- `src/index.css`: `@tailwind base; @tailwind components; @tailwind utilities;`
- `vite.config.ts`: `plugins: [react()], server: { port: 5173 }`

**Difficulty**: Medium

---

#### Step 18: API Client (Two Axios Instances)
**Goal**: Create pre-configured Axios instances pointing to each backend service.

**Files involved**:
- `frontend/src/api/client.ts`

**Key concepts**: Axios instance creation, baseURL configuration, separation of concerns

**What to explain/build**:
- `ordersApi = axios.create({ baseURL: 'http://localhost:3001' })`
- `trackingApi = axios.create({ baseURL: 'http://localhost:3002' })`
- Export both; explain why two instances (different ports, different domains in production)

**Difficulty**: Easy

---

#### Step 19: BuyPage — Create Order Form
**Goal**: Build the "Buy" page where users enter name + destination, submit to orders API, and see their tracking code.

**Files involved**:
- `frontend/src/pages/BuyPage.tsx`

**Key concepts**: React hooks (`useState`), form handling, controlled inputs, async/await with Axios, conditional rendering

**What to explain/build**:
- State: `customerName`, `destination`, `trackingCode`, `loading`
- Form with two inputs + submit button
- `handleSubmit`: `await ordersApi.post('/orders', { customerName, destination })`, store `data.trackingCode`
- Render: if no trackingCode show form; else show success card with tracking code in monospace font
- Loading state disables button

**Difficulty**: Easy

---

#### Step 20: TrackPage — Query & Timeline
**Goal**: Build the tracking lookup page with input, error handling, latest location card, and full timeline.

**Files involved**:
- `frontend/src/pages/TrackPage.tsx`
- `frontend/src/components/Timeline.tsx`

**Key concepts**: API error handling, conditional rendering, date formatting, component composition

**What to explain/build**:
- State: `code`, `events`, `error`, `loading`
- Form: single input + Track button
- `handleSubmit`: `await trackingApi.get(\`/events/\${code}\`)`, catch → set error
- `latest = events?.[0]`
- Render: form → loading/error → latest card (province — city, status, formatted date) → `<Timeline events={events} />`
- `Timeline.tsx`: ordered list (`<ol>`) with left border, absolute-positioned blue dots, station names, status, `<time>` elements

**Difficulty**: Medium

---

#### Step 21: AdminPage — Record Events
**Goal**: Build the admin interface to record new tracking events — requires fetching stations for dropdown, then posting event.

**Files involved**:
- `frontend/src/pages/AdminPage.tsx`

**Key concepts**: `useEffect` for data fetching, select dropdowns, predefined status constants, form state management

**What to explain/build**:
- `STATUSES` array: ['Registered', 'Departed from origin', 'In transit', 'Arrived at sorting center', 'Out for delivery', 'Delivered']
- State: `stations[]`, `form` (trackingCode, stationId, status), `message`, `error`
- `useEffect`: `trackingApi.get<Station[]>('/stations')` → `setStations`
- Form: trackingCode input, station `<select>` (options from stations), status `<select>` (options from STATUSES)
- `handleSubmit`: find selected station, `await trackingApi.post('/events', { trackingCode, province: station.province, city: station.city, status })`, show success/error
- Reset trackingCode on success

**Difficulty**: Medium

---

#### Step 22: Navigation & Routing
**Goal**: Wire everything together with a persistent nav bar and React Router routes.

**Files involved**:
- `frontend/src/App.tsx`
- `frontend/src/main.tsx`

**Key concepts**: React Router v6 (`BrowserRouter`, `Routes`, `Route`, `Link`), layout composition

**What to explain/build**:
- `main.tsx`: `ReactDOM.createRoot`, wrap `<App />` in `<BrowserRouter>` and `<React.StrictMode>`
- `App.tsx`: `<nav>` with three `<Link to="/">Buy</Link>`, `<Link to="/track">Track</Link>`, `<Link to="/admin">Admin</Link>`
- `<main>` with `<Routes>` mapping `/` → `BuyPage`, `/track` → `TrackPage`, `/admin` → `AdminPage`
- Shared container: `max-w-4xl mx-auto px-4`

**Difficulty**: Easy

---

### Chapter 7 — Integration, Polish & Run

#### Step 23: Environment Variables & Ports
**Goal**: Create `.env` files for each service with correct database URLs, ports, and cross-service URL.

**Files involved**:
- `orders-service/.env`
- `tracking-service/.env`

**Key concepts**: Environment configuration, 12-factor app, service discovery

**What to explain/build**:
- Copy root `.env.example` to each service:
  ```bash
  cp .env.example orders-service/.env
  cp .env.example tracking-service/.env
  ```
- Edit `orders-service/.env`:
  ```
  DATABASE_URL="postgresql://orders:orders@localhost:5433/orders_db?schema=public"
  PORT=3001
  ```
- Edit `tracking-service/.env`:
  ```
  DATABASE_URL="postgresql://tracking:tracking@localhost:5434/tracking_db?schema=public"
  PORT=3002
  ORDERS_SERVICE_URL="http://localhost:3001"
  ```

**Difficulty**: Easy

---

#### Step 24: End-to-End Test Run
**Goal**: Start everything and verify the complete flow works: Buy → Admin records event → Track shows timeline.

**Files involved**: None (runtime verification)

**Key concepts**: Service orchestration, full-stack testing, debugging common issues

**What to explain/build**:
1. `npm run docker:up` (start databases)
2. `npm run db:migrate` (run migrations on both databases)
3. `npm run db:seed` (seed tracking-service stations)
4. `npm run dev:all` (start both NestJS services in parallel via `concurrently`)
5. `npm run dev:frontend` (start Vite dev server)
6. Open http://localhost:5173
7. **Buy**: Enter name + city → click Buy → copy tracking code
8. **Admin**: Paste tracking code, select station, pick status → Record Event
9. **Track**: Paste tracking code → see latest card + full timeline
10. Common issues: CORS (already enabled), wrong ports in `.env`, databases not running, Prisma client not generated (check `generated/prisma/` in each service)

**Difficulty**: Medium

---

## Summary

| Chapter | Steps | Est. Time |
|---------|-------|-----------|
| 1. Foundation | 3 | 30 min |
| 2. Prisma/DB | 4 | 45 min |
| 3. Orders Service | 3 | 45 min |
| 4. Stations | 2 | 20 min |
| 5. Events (Core) | 4 | 45 min |
| 6. Frontend | 6 | 60 min |
| 7. Integration | 2 | 30 min |
| **Total** | **24** | **~4.5 hrs** |

Each step is self-contained, produces a visible/working piece, and builds incrementally. The tutorial targets intermediate developers familiar with TypeScript, React hooks, and basic REST APIs — but new to NestJS, Prisma 7, and multi-service architectures.
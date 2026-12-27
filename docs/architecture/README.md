# Parcel Tracking — Architecture Documentation

This directory contains the comprehensive architecture documentation for the Parcel Tracking monorepo, based on the actual source code analysis.

## Overview

The system is a **three-service monorepo** with separate frontend and backend services, each using their own PostgreSQL database. The architecture follows NestJS modular patterns with Prisma 7 ORM and driver adapters.

### Project Structure

| Service | Technology | Port | Database |
|---------|-----------|------|----------|
| `frontend` | React 18 + Vite 5 + Tailwind CSS + React Router | 5173 | — |
| `orders-service` | NestJS 11 + Prisma 7 | 3001 | orders_db (port 5433) |
| `tracking-service` | NestJS 11 + Prisma 7 | 3002 | tracking_db (port 5434) |

### Key Architectural Patterns

- **Separate databases**: Each service owns its data (orders_db, tracking_db) — enforced loose coupling
- **Cross-service validation**: Tracking service calls orders-service via HTTP at write-time to verify tracking codes exist
- **Prisma 7 with driver adapters**: Both services use `@prisma/adapter-pg` for PostgreSQL connection pooling and serverless readiness
- **Global PrismaModule**: PrismaService provided globally via `@Global()` decorator in each service
- **Composite unique key**: Station uses `@@unique([province, city])` enabling upsert by natural key
- **Index on trackingCode**: TrackingEvent has `@@index([trackingCode])` for fast lookup

### Data Flow Summary

1. **Buy Flow**: User → Frontend → POST /orders → Orders Service → orders_db → Tracking code returned
2. **Record Event**: Admin → Frontend → POST /events → Tracking Service → fetch orders-service → upsert Station → TrackingEvent
3. **Track Flow**: User → Frontend → GET /events/:code → Tracking Service → tracking_db (join Station) → Timeline

### npm Workspaces

Root `package.json` declares workspaces: `["orders-service", "tracking-service", "frontend"]`. Shared configs extend from root:
- `tsconfig.json` (TypeScript base)
- `eslint.config.mjs` (ESLint config)
- `.prettierrc` (Prettier config)
- Root scripts orchestrate: `dev:all`, `db:migrate`, `db:seed`, `docker:up`

### Diagrams

| File | Description |
|------|-------------|
| `01-system-architecture.md` | High-level system diagram with all services, databases, and external components |
| `02-frontend-architecture.md` | Frontend component diagram with pages, components, API clients, and routing |
| `03-backend-module-architecture.md` | NestJS module structure per service with providers, controllers, and imports |
| `04-database-er-diagram.md` | ER diagrams for both databases (Order/Station/TrackingEvent) |
| `05-service-communication.md` | Service-to-service communication diagram showing REST endpoints and HTTP calls |
| `06-user-flows.md` | Main user flow sequence diagrams (Buy, Record Event, Track) |

---

## How to Read the Diagrams

All diagrams use **Mermaid** syntax and can be rendered by:
- GitHub Markdown (via mermaid.js)
- VS Code with the Mermaid extension
- Any Markdown viewer supporting Mermaid

Diagrams distinguish **implemented features** (solid lines, labeled components) from **planned/missing features** (dashed lines, notes).
# Database ER Diagrams

This document presents the Entity-Relationship diagrams for both PostgreSQL databases used by the parcel tracking system.

## Database 1: orders_db (Port 5433)

### ER Diagram

```mermaid
erDiagram
    ORDER {
        string id PK
        string trackingCode UK "unique"
        string customerName "NOT NULL"
        string destination "NOT NULL"
        datetime createdAt "default now()"
    }

    ORDER ||--o{ : none
```

### Model Definition (orders-service/prisma/schema.prisma)

```prisma
model Order {
  id           String   @id @default(uuid())
  trackingCode String   @unique
  customerName String
  destination  String
  createdAt    DateTime @default(now())
}
```

### Table: `order`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | VARCHAR(36) (UUID) | **PK**, default: `uuid()` |
| `trackingCode` | VARCHAR(10) | **UNIQUE**, not null (implied) |
| `customerName` | VARCHAR | not null (via class-validator) |
| `destination` | VARCHAR | not null (via class-validator) |
| `createdAt` | TIMESTAMP | default: `now()` |

### Relationships

- **No foreign keys**: Order is a standalone entity
- **Unique constraint**: `trackingCode` ensures each order has a unique tracking code

---

## Database 2: tracking_db (Port 5434)

### ER Diagram

```mermaid
erDiagram
    STATION {
        string id PK
        string province "NOT NULL"
        string city "NOT NULL"
        string @@unique("[province, city])" "composite unique"
        TrackingEvent[] events "one-to-many"
    }

    TRACKING_EVENT {
        string id PK
        string trackingCode "NOT NULL"
        string stationId "NOT NULL FK → Station.id"
        string status "NOT NULL"
        datetime occurredAt "default now()"
        string @@index("[trackingCode])"
        Station "many-to-one" ←
    }

    STATION ||--o{ TRACKING_EVENT : "events"
```

### Model Definition (tracking-service/prisma/schema.prisma)

```prisma
model TrackingEvent {
  id           String   @id @default(uuid())
  trackingCode String
  stationId    String
  status       String
  occurredAt   DateTime @default(now())
  station      Station  @relation(fields: [stationId], references: [id])

  @@index([trackingCode])
}

model Station {
  id       String          @id @default(uuid())
  province String
  city     String
  events   TrackingEvent[]

  @@unique([province, city])
}
```

### Table: `station`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | VARCHAR(36) (UUID) | **PK**, default: `uuid()` |
| `province` | VARCHAR | not null (implied by upsert usage) |
| `city` | VARCHAR | not null (implied by upsert usage) |
| **Composite Unique** | `(@@unique([province, city]))` | Ensures no duplicate province+city combos |
| **Index** | None (natural key handles uniqueness) |

### Table: `tracking_event`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | VARCHAR(36) (UUID) | **PK**, default: `uuid()` |
| `trackingCode` | VARCHAR | **@@index([trackingCode])** for fast lookup |
| `stationId` | VARCHAR (FK) | **NOT NULL**, references `station.id` |
| `status` | VARCHAR | not null (from CreateEventDto) |
| `occurredAt` | TIMESTAMP | default: `now()` |

### Relationships

- **Station ↔ TrackingEvent**: Many-to-one (one station has many events)
  - `@relation(fields: [stationId], references: [id])` explicit relation
  - EventsService includes `station` in `findByCode` and `latestByCode` results
- **TrackingEvent → Station**: FK via `stationId` → `Station.id`
- **No self-referencing FKs** beyond the Station relation

## Cross-Database Summary

| Aspect | orders_db | tracking_db |
|--------|-----------|-------------|
| **Primary model** | `Order` | `Station` + `TrackingEvent` |
| **Unique key** | `trackingCode` (single column) | `Station`: `@@unique([province, city])` |
| **Index** | Implicit from `@unique` | `TrackingEvent`: `@@index([trackingCode])` |
| **Relations** | None | `TrackingEvent → Station` (FK) |
| **Seed data** | None (empty by default) | 6 Iranian stations (seed.ts) |
| **Purpose** | Order records with tracking codes | Station metadata + event history |
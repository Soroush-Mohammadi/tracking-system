# Main User Flow Diagrams

This document presents the primary user flow sequence diagrams for the three core workflows: **Buy**, **Record Event**, and **Track**.

---

## Flow 1: Buy a Product (Create Order)

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant FE as Frontend (port 5173)
    participant OS as Orders Service (port 3001)
    participant ODB as orders_db (port 5433)

    User->>FE: Opens Buy page
    FE->>User: Shows form (name, destination)
    User->>FE: Submits form { customerName, destination }
    FE->>OS: POST /orders { customerName, destination }
    OS->>OS: generateUniqueTrackingCode()<br/>(10 random digits, check unique via DB)
    OS->>ODB: INSERT Order { trackingCode, customerName, destination }
    ODB-->>OS: Created Order (with generated trackingCode)
    OS-->>FE: 201 { trackingCode: "1234567890", ... }
    FE->>User: Shows success with tracking code in green box
    Note right of User: Keep tracking code to track parcel later
```

### Flow Details

| Step | Action | Component |
|------|--------|-----------|
| 1 | User navigates to Buy page | Frontend (BuyPage) |
| 2 | User enters name + destination, clicks **Buy** | Frontend |
| 3 | `POST /orders` → Orders Service | Frontend → Orders Service (Axios) |
| 4 | `generateUniqueTrackingCode()`: generates 10 random digits, checks uniqueness via `prisma.order.findUnique()` | Orders Service |
| 5 | `INSERT Order` into orders_db | Orders Service → PostgreSQL |
| 6 | Returns `201 { trackingCode }` | Orders Service → Frontend |
| 7 | Frontend displays success card with tracking code | Frontend (BuyPage) |

### Key Implementation Points

- **Tracking code**: 10 random digits generated via `crypto.randomInt(0, 10)` in a loop (up to 20 attempts)
- **Uniqueness check**: `prisma.order.findUnique({ where: { trackingCode } })` before INSERT
- **Error**: Throws `Error` if unable to generate unique code after 20 attempts (unlikely with 10-digit space)
- **Response shape**: `{ trackingCode: string, customerName, destination, createdAt }`

---

## Flow 2: Record Tracking Event (Admin)

```mermaid
sequenceDiagram
    autonumber
    actor User as Admin
    participant FE as Frontend (port 5173)
    participant TS as Tracking Service (port 3002)
    participant ODB as tracking_db (port 5434)
    participant OS as Orders Service (port 3001)

    User->>FE: Opens Admin page
    FE->>User: Shows event recording form
    Note right of User: Paste tracking code, select station, pick status
    User->>FE: Enters trackingCode, selects station, picks status
    FE->>TS: GET /stations (fetch station list for dropdown)
    TS->>ODB: SELECT * FROM Station ORDER BY province, city
    ODB-->>TS: Station[] (6 Iranian stations)
    TS-->>FE: Station[] (for dropdown rendering)
    FE->>User: Shows dropdown with stations + status constants
    User->>FE: Pastes trackingCode, selects station, picks status
    FE->>TS: POST /events { trackingCode, province, city, status }
    TS->>OS: GET /orders/{trackingCode} (verify exists)
    OS->>ODB_orders: SELECT * FROM Order WHERE trackingCode=?
    ODB_orders-->>OS: Order (or 404)
    OS-->>TS: 200 OK (exists) or 404 (not found)
    alt Order exists
        TS->>TS: findOrCreate(province, city) → upsert Station
        TS->>ODB_tracking: INSERT TrackingEvent { trackingCode, stationId, status }
        ODB_tracking-->>TS: Created Event with Station
        TS-->>FE: 201 Event with Station (include: { station: true })
        FE->>User: Shows "Event recorded successfully"
    else Order not found
        TS-->>FE: 400 BadRequest "Tracking code does not exist"
        FE->>User: Shows error message
    end
```

### Flow Details

| Step | Action | Component |
|------|--------|-----------|
| 1 | Admin navigates to Admin page | Frontend (AdminPage) |
| 2 | AdminPage fetches stations on mount → `GET /stations` | Tracking Service → tracking_db |
| 3 | Admin enters tracking code, selects station from dropdown, picks status | Frontend |
| 4 | `POST /events` → Tracking Service | Frontend → Tracking Service (Axios) |
| 5 | `verifyOrderExists()` → `fetch(${ORDERS_SERVICE_URL}/orders/:code)` | Tracking Service |
| 6 | Orders Service `GET /orders/:code` → orders_db | Cross-service HTTP call |
| 7 | **If order exists** (200): continue; **If not** (400): error to user | Tracking Service |
| 8 | `findOrCreate(province, city)` → Prisma upsert on Station | Tracking Service → tracking_db |
| 9 | `INSERT TrackingEvent` with `include: { station: true }` | Tracking Service → tracking_db |
| 10 | Returns `201 { event, station }` | Tracking Service → Frontend |
| 11 | Frontend shows success message | AdminPage |

### Key Implementation Points

- **Cross-service validation**: Tracking code existence verified **before** event creation (not after)
- **Station upsert**: Uses composite unique key `@@unique([province, city])` → `prisma.station.upsert()`
- **Event creation**: `prisma.trackingEvent.create({ data, include: { station: true } })`
- **Error handling**: `BadRequestException` if tracking code doesn't exist
- **Status constants**: AdminPage uses hardcoded `STATUSES` array (6 values)

---

## Flow 3: Track a Parcel

```mermaid
sequenceDiagram
    autonumber
    actor User as Customer
    participant FE as Frontend (port 5173)
    participant TS as Tracking Service (port 3002)
    participant TDB as tracking_db (port 5434)

    User->>FE: Opens Track page
    User->>FE: Enters 10-digit tracking code
    FE->>TS: GET /events/:code
    TS->>TDB: SELECT TrackingEvent<br/>JOIN Station<br/>WHERE trackingCode=?<br/>ORDER BY occurredAt DESC
    TDB-->>TS: Event[] with Station (ordered latest first)
    TS-->>FE: Event[] (array of events with station relation)
    FE->>User: Shows latest card + full Timeline
```

### Flow Details

| Step | Action | Component |
|------|--------|-----------|
| 1 | Customer navigates to Track page | Frontend (TrackPage) |
| 2 | User enters 10-digit tracking code, clicks **Track** | Frontend |
| 3 | `GET /events/:code` → Tracking Service | Frontend → Tracking Service (Axios) |
| 4 | Prisma `findMany` with `where: { trackingCode }`, `include: { station: true }`, `orderBy: { occurredAt: 'desc' }` | Tracking Service → tracking_db |
| 5 | `JOIN Station` via `stationId` relation | tracking_db |
| 6 | Returns `Event[]` ordered by `occurredAt` descending (latest first) | Tracking Service → Frontend |
| 7 | Frontend renders: | |
|   ├─ **Latest card**: province — city, status, formatted date (from `events[0]`) | TrackPage |
|   └─ **Timeline**: ordered list with blue dots, station names, status, timestamps | TrackPage (`Timeline.tsx`) |

### Key Implementation Points

- **Index optimization**: `TrackingEvent` has `@@index([trackingCode])` for fast lookup
- **Latest event**: `findFirst` with `orderBy: { occurredAt: 'desc' }` + `NotFoundException` if null
- **Timeline component**: Reusable `<ol>` with positioned absolute blue dots, station names, status, and `<time>` formatting
- **Error handling**: `catch` block shows "No tracking information found for this code."
- **No order data**: Track flow only shows event history, not order details (separate databases)

---

## Flow Summary Table

| Flow | User Action | Primary Endpoint | Key Service | DB Operation |
|------|-------------|------------------|-------------|--------------|
| **Buy** | Enter name + destination → Buy | `POST /orders` | Orders Service | INSERT into orders_db |
| **Record Event** | Paste code + select station + status → Record | `POST /events` | Tracking Service | INSERT into tracking_db + cross-service fetch |
| **Track** | Enter tracking code → Lookup | `GET /events/:code` | Tracking Service | SELECT with JOIN from tracking_db |

## Notes on Data Flow Integrity

1. **Separate databases enforcement**: Orders data in orders_db, events/stations in tracking_db — no cross-DB queries
2. **Write-time validation**: Tracking code verified at event-record time, not at track time
3. **Index-dependent performance**: `@@index([trackingCode])` on TrackingEvent ensures fast lookups even with many events
4. **Composite unique key**: `@@unique([province, city])` on Station prevents duplicate station entries
5. **No authentication**: All flows use CORS-enabled unauthenticated HTTP
6. **No real-time updates**: Track flow requires manual refresh for new events
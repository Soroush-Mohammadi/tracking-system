# Parcel Tracking System — Architecture Diagram

```mermaid
flowchart TD
    %% External
    User[("👤 User")]

    %% Frontend
    subgraph Frontend["🌐 Frontend (React 18 + Vite + Tailwind) — Port 5173"]
        direction TB
        Nav["🧭 Navigation Bar<br/>(Buy / Track / Admin)"]
        BuyPage["🛒 BuyPage<br/>POST /orders → orders-service"]
        TrackPage["📦 TrackPage<br/>GET /events/:code → tracking-service"]
        AdminPage["⚙️ AdminPage<br/>GET /stations → tracking-service<br/>POST /events → tracking-service"]
        Timeline["📅 Timeline Component<br/>(renders event list)"]
        APIClient["🔌 API Client (Axios)<br/>ordersApi: localhost:3001<br/>trackingApi: localhost:3002"]
    end

    %% Orders Service
    subgraph OrdersService["📦 Orders Service (NestJS 11) — Port 3001"]
        direction TB
        OMain["main.ts<br/>ValidationPipe + CORS"]
        OAppModule["AppModule"]
        OPrismaModule["PrismaModule (Global)<br/>PrismaService + PrismaPg Adapter"]
        OOrdersModule["OrdersModule"]
        OController["OrdersController<br/>POST /orders<br/>GET /orders<br/>GET /orders/:code"]
        OService["OrdersService<br/>generateUniqueTrackingCode()<br/>create() / findByTrackingCode() / findAll()"]
        ODTO["CreateOrderDto<br/>customerName, destination"]
    end

    %% Tracking Service
    subgraph TrackingService["🚚 Tracking Service (NestJS 11) — Port 3002"]
        direction TB
        TMain["main.ts<br/>ValidationPipe + CORS"]
        TAppModule["AppModule"]
        TPrismaModule["PrismaModule (Global)<br/>PrismaService + PrismaPg Adapter"]
        TStationsModule["StationsModule"]
        TStationsController["StationsController<br/>GET /stations<br/>POST /stations"]
        TStationsService["StationsService<br/>findAll() / findOrCreate()"]
        TEventsModule["EventsModule"]
        TEventsController["EventsController<br/>POST /events<br/>GET /events/:code<br/>GET /events/:code/latest"]
        TEventsService["EventsService<br/>verifyOrderExists() → calls Orders Service<br/>create() / findByCode() / latestByCode()"]
        TDTO["CreateEventDto<br/>trackingCode, province, city, status"]
    end

    %% Databases
    subgraph Databases["🐘 PostgreSQL 16 (Docker Compose)"]
        direction TB
        OrdersDB[("orders_db<br/>Port 5433<br/>User: orders")]
        TrackingDB[("tracking_db<br/>Port 5434<br/>User: tracking")]
    end

    %% Data Models
    subgraph Models["📊 Data Models"]
        OrderModel["Order<br/>id, trackingCode@unique,<br/>customerName, destination, createdAt"]
        StationModel["Station<br/>id, province, city<br/>@@unique([province, city])"]
        EventModel["TrackingEvent<br/>id, trackingCode@@index,<br/>stationId → Station, status, occurredAt"]
    end

    %% Connections - User to Frontend
    User --> Nav
    Nav --> BuyPage
    Nav --> TrackPage
    Nav --> AdminPage

    %% Frontend internal
    BuyPage --> APIClient
    TrackPage --> APIClient
    TrackPage --> Timeline
    AdminPage --> APIClient

    %% Frontend to Services
    APIClient -.->|ordersApi<br/>http://localhost:3001| OController
    APIClient -.->|trackingApi<br/>http://localhost:3002| TStationsController
    APIClient -.->|trackingApi<br/>http://localhost:3002| TEventsController

    %% Orders Service internal
    OMain --> OAppModule
    OAppModule --> OPrismaModule
    OAppModule --> OOrdersModule
    OOrdersModule --> OController
    OOrdersModule --> OService
    OOrdersModule --> ODTO
    OController --> OService
    OService --> OPrismaModule

    %% Tracking Service internal
    TMain --> TAppModule
    TAppModule --> TPrismaModule
    TAppModule --> TStationsModule
    TAppModule --> TEventsModule
    TStationsModule --> TStationsController
    TStationsModule --> TStationsService
    TStationsController --> TStationsService
    TStationsService --> TPrismaModule
    TEventsModule --> TEventsController
    TEventsModule --> TEventsService
    TEventsModule --> TDTO
    TEventsController --> TEventsService
    TEventsService --> TStationsService
    TEventsService --> TPrismaModule
    TEventsService -.->|HTTP fetch<br/>verifyOrderExists()| OController

    %% Services to Databases
    OPrismaModule --> OrdersDB
    TPrismaModule --> TrackingDB

    %% Database to Models
    OrdersDB --> OrderModel
    TrackingDB --> StationModel
    TrackingDB --> EventModel

    %% Styling
    classDef frontend fill:#e1f5fe,stroke:#01579b,stroke-width:2px;
    classDef orders fill:#f3e5f5,stroke:#4a148c,stroke-width:2px;
    classDef tracking fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px;
    classDef db fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef model fill:#fce4ec,stroke:#880e4f,stroke-width:2px;
    classDef user fill:#f5f5f5,stroke:#616161,stroke-width:2px;

    class Frontend frontend;
    class OrdersService orders;
    class TrackingService tracking;
    class Databases db;
    class Models model;
    class User user;
```

---

## Data Flow Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as Frontend (port 5173)
    participant OS as Orders Service (port 3001)
    participant TS as Tracking Service (port 3002)
    participant ODB as orders_db
    participant TDB as tracking_db

    %% Buy Flow
    User->>FE: Opens Buy page
    FE->>User: Shows form (name, destination)
    User->>FE: Submits form
    FE->>OS: POST /orders { customerName, destination }
    OS->>OS: generateUniqueTrackingCode()<br/>(10 random digits, check unique)
    OS->>ODB: INSERT Order { trackingCode, ... }
    ODB-->>OS: Created Order
    OS-->>FE: 201 { trackingCode: "1234567890", ... }
    FE->>User: Shows success with tracking code

    %% Admin Records Event
    User->>FE: Opens Admin page
    FE->>TS: GET /stations
    TS->>TDB: SELECT * FROM Station ORDER BY province, city
    TDB-->>TS: Station[]
    TS-->>FE: Station[]
    FE->>User: Shows dropdown with stations
    User->>FE: Enters trackingCode, selects station, picks status
    FE->>TS: POST /events { trackingCode, province, city, status }
    TS->>OS: GET /orders/{trackingCode} (verify exists)
    OS->>ODB: SELECT * FROM Order WHERE trackingCode=?
    ODB-->>OS: Order (or 404)
    OS-->>TS: 200 OK (or 404)
    alt Order exists
        TS->>TS: findOrCreate(province, city) → upsert Station
        TS->>TDB: INSERT TrackingEvent { trackingCode, stationId, status }
        TDB-->>TS: Created Event with Station
        TS-->>FE: 201 Event with Station
        FE->>User: Shows "Event recorded successfully"
    else Order not found
        TS-->>FE: 400 BadRequest "Tracking code does not exist"
        FE->>User: Shows error
    end

    %% Track Flow
    User->>FE: Opens Track page
    User->>FE: Enters tracking code
    FE->>TS: GET /events/{trackingCode}
    TS->>TDB: SELECT * FROM TrackingEvent<br/>JOIN Station<br/>WHERE trackingCode=?<br/>ORDER BY occurredAt DESC
    TDB-->>TS: Event[] with Station
    TS-->>FE: Event[]
    FE->>User: Shows latest card + Timeline
```

---

## Service Communication Summary

| From | To | Protocol | Purpose |
|------|-----|----------|---------|
| Frontend → Orders Service | `ordersApi` (Axios) | HTTP/REST | Create order, list orders, get order by code |
| Frontend → Tracking Service | `trackingApi` (Axios) | HTTP/REST | Get stations, create event, get events by code |
| Tracking Service → Orders Service | Native `fetch()` | HTTP/REST | Verify tracking code exists before recording event |
| Orders Service → orders_db | Prisma Client + PrismaPg Adapter | PostgreSQL wire protocol | CRUD on Order table |
| Tracking Service → tracking_db | Prisma Client + PrismaPg Adapter | PostgreSQL wire protocol | CRUD on Station & TrackingEvent tables |

---

## Port Mapping

| Service | External Port | Internal Port | Database Port |
|---------|--------------|---------------|---------------|
| Frontend (Vite) | 5173 | 5173 | — |
| Orders Service | 3001 | 3001 | 5433 (orders_db) |
| Tracking Service | 3002 | 3002 | 5434 (tracking_db) |

---

## Key Architectural Decisions

1. **Separate Databases**: Each service owns its data — no shared database, enforcing loose coupling
2. **Cross-Service Validation**: Tracking service calls Orders service at write-time (not read-time) to verify tracking codes exist
3. **Prisma Driver Adapters**: Both services use `@prisma/adapter-pg` with Prisma 7 for connection pooling and serverless readiness
4. **Global PrismaModule**: PrismaService is provided globally in each service via `@Global()` module
5. **Composite Unique Key**: Station uses `@@unique([province, city])` enabling upsert by natural key
6. **Index on trackingCode**: TrackingEvent has `@@index([trackingCode])` for fast lookup by tracking code
7. **CORS Enabled**: Both NestJS services enable CORS for frontend communication
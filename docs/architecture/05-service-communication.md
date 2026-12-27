# Service Communication Diagram

This diagram illustrates all HTTP-based communication between the frontend and backend services, as well as the cross-service call between the two NestJS services.

```mermaid
flowchart TB
    %% UI Label
    User[("👤 User\nBrowser")]

    %% Frontend
    FE[("🌐 Frontend (React)\nPort 5173\nAxios HTTP client")]

    %% Services
    OS[("📦 Orders Service\nNestJS 11\nPort 3001")]
    TS[("🚚 Tracking Service\nNestJS 11\nPort 3002")]

    %% Databases (background)
    ODB[("orders_db\nPostgreSQL 16\nPort 5433")]
    TDB[("tracking_db\nPostgreSQL 16\nPort 5434")]

    %% === Frontend to Orders Service ===
    FE -.->|POST /orders {customerName, destination}| OS
    FE -.->|GET /events/:code| TS
    FE -.->|GET /stations| TS
    FE -.->|POST /events {trackingCode, province, city, status}| TS

    %% === Frontend to Tracking Service ===
    FE -.->|GET /events/:code (latest)| TS
    FE -.->|GET /stations (dropdown)| TS

    %% === Cross-Service: Tracking → Orders ===
    TS -.->|HTTP fetch verifyOrderExists()| OS
    OS -.->|HTTP response (200/404)| TS

    %% === Services to Databases ===
    OS -.->|Prisma CRUD| ODB
    TS -.->|Prisma CRUD| TDB

    %% === Styling ===
    classDef frontend fill:#e1f5fe,stroke:#01579b,stroke-width:2px;
    classDef backend fill:#f3e5f5,stroke:#4a148c,stroke-width:2px;
    classDef service fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px;
    classDef db fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef user fill:#f5f5f5,stroke:#616161,stroke-width:2px;

    class User frontend;
    class FE frontend;
    class OS, TS backend;
    class ODB, TDB db;
    class User user;
```

## Communication Protocol Summary

| From | To | Protocol | Endpoint | Purpose | Method |
|------|-----|----------|----------|---------|--------|
| **Frontend → Orders Service** | Orders Service | HTTP/REST | `POST /orders` | Create new order | `axios.post()` |
| **Frontend → Orders Service** | Orders Service | HTTP/REST | `GET /orders` | List all orders | `axios.get()` |
| **Frontend → Orders Service** | Orders Service | HTTP/REST | `GET /orders/:code` | Get order by tracking code | `axios.get()` |
| **Frontend → Tracking Service** | Tracking Service | HTTP/REST | `GET /stations` | List stations for dropdown | `axios.get()` |
| **Frontend → Tracking Service** | Tracking Service | HTTP/REST | `POST /events` | Record tracking event | `axios.post()` |
| **Frontend → Tracking Service** | Tracking Service | HTTP/REST | `GET /events/:code` | Get all events for code | `axios.get()` |
| **Frontend → Tracking Service** | Tracking Service | HTTP/REST | `GET /events/:code/latest` | Get latest event | `axios.get()` |
| **Tracking → Orders Service** | Orders Service | HTTP/REST (native fetch) | `GET /orders/:code` | Verify tracking code exists | `fetch()` |
| **Orders → Tracking** | Tracking Service | HTTP/REST response | `GET /orders/:code` | Returns 200 (exists) or 404 (not found) | NestJS controller |

## Key Communication Patterns

### 1. Cross-Service Validation (Tracking → Orders)

Before recording a tracking event, the Tracking Service validates that the tracking code exists by calling the Orders Service:

```typescript
// tracking-service/src/events/events.service.ts:17-25
private async verifyOrderExists(trackingCode: string) {
    const url = `${process.env.ORDERS_SERVICE_URL}/orders/${trackingCode}`;
    const res = await fetch(url).catch(() => null);
    if (!res || !res.ok) {
        throw new BadRequestException(
            `Tracking code "${trackingCode}" does not exist`,
        );
    }
}
```

- **URL**: `${ORDERS_SERVICE_URL}/orders/${trackingCode}` (default: `http://localhost:3001/orders/:code`)
- **Method**: `GET` (NestJS `OrdersController.findByCode()`)
- **Success**: HTTP 200 → event creation proceeds
- **Failure**: HTTP 404 or network error → `BadRequestException` thrown
- **Error handling**: `.catch(() => null)` handles network failures gracefully

### 2. Station Lookup (Frontend → Tracking)

AdminPage fetches stations on mount to populate the station dropdown:

```typescript
// frontend/src/pages/AdminPage.tsx:25-27
useEffect(() => {
    trackingApi.get<Station[]>('/stations').then((r) => setStations(r.data));
}, []);
```

- **Endpoint**: `GET /stations`
- **Response**: `Station[]` (id, province, city)
- **Caching**: React `useEffect` with empty dependency array (runs once on mount)

### 3. Event Recording Flow (Full Path)

```
AdminPage
├─ GET /stations → Tracking Service → tracking_db (Station table)
│   └─ Returns station list for dropdown
├─ User fills form (trackingCode + station + status)
├─ POST /events → Tracking Service
│   ├─ verifyOrderExists() → fetch orders-service → GET /orders/:code
│   │   └─ Orders Service → orders_db → Order lookup
│   │   └─ 200 OK → continue, 404 → throw BadRequestException
│   ├─ findOrCreate(province, city) → upsert Station
│   │   └─ tracking_db → Station table (composite unique [province, city])
│   └─ create TrackingEvent { trackingCode, stationId, status }
│       └─ tracking_db → TrackingEvent table (with station relation + index)
```

### 4. Tracking Lookup Flow (Full Path)

```
TrackPage
├─ User enters tracking code
├─ GET /events/:code → Tracking Service → tracking_db
│   ├─ SELECT TrackingEvent
│   ├─ JOIN Station ON stationId = Station.id
│   ├─ ORDER BY occurredAt DESC
│   └─ Returns Event[] with station province/city
└─ Timeline component renders ordered events
```

## Missing / Planned Communication

| Feature | Status | Notes |
|---------|--------|-------|
| **WebSockets / real-time updates** | ❌ Not implemented | Polling or manual refresh required |
| **API versioning** | ❌ Not implemented | All endpoints at root level (`/orders`, `/events`, `/stations`) |
| **Error detail propagation** | ⚠️ Partial | `BadRequestException` messages included, but network errors may not surface user-friendly messages |
| **GraphQL API** | ❌ Not implemented | Only REST endpoints exist |
| **OpenAPI/Swagger docs** | ❌ Not implemented | No automatic documentation generation |
| **Rate limiting** | ❌ Not implemented | No protection against abuse |
| **Circuit breaker / retry logic** | ❌ Not implemented | Single `fetch()` call without error recovery |
# Backend Module Architecture

This diagram illustrates the NestJS module structure for both services, including providers, controllers, and inter-module dependencies.

```mermaid
flowchart TB
    %% === Orders Service Module Graph ===
    subgraph OS["📦 Orders Service (Port 3001)"]
        direction TB
        OS_AppModule[("AppModule\nimports: [PrismaModule, OrdersModule]")]
        OS_PrismaModule[("PrismaModule (Global)\nproviders: [PrismaService]\nexports: [PrismaService]")]
        OS_OrdersModule[("OrdersModule\ncontrollers: [OrdersController]\nproviders: [OrdersService]"])
        OS_Controller[("OrdersController\n@Controller('orders')\nPOST /orders, GET /orders, GET /orders/:code"])
        OS_Service[("OrdersService\n@Injectable()\nconstructor(private prisma: PrismaService)"])
        OS_DTO[("CreateOrderDto\n@IsString() @IsNotEmpty()\ncustomerName, destination")]
    end

    %% === Tracking Service Module Graph ===
    subgraph TS["🚚 Tracking Service (Port 3002)"]
        direction TB
        TS_AppModule[("AppModule\nimports: [PrismaModule, StationsModule, EventsModule]")]
        TS_PrismaModule[("PrismaModule (Global)\nproviders: [PrismaService]\nexports: [PrismaService]")]
        TS_StationsModule[("StationsModule\ncontrollers: [StationsController]\nproviders: [StationsService]\nexports: [StationsService]")]
        TS_EventsModule[("EventsModule\ncontrollers: [EventsController]\nproviders: [EventsService]\nimports: [StationsModule]"])
        TS_StationsController[("StationsController\n@Controller('stations')\nGET /stations, POST /stations"])
        TS_StationsService[("StationsService\n@Injectable()\nconstructor(private prisma: PrismaService)\nfindAll() → orderBy province/city\nfindOrCreate() → upsert composite unique")]
        TS_EventsController[("EventsController\n@Controller('events')\nPOST /events, GET /events/:code, GET /events/:code/latest"])
        TS_EventsService[("EventsService\n@Injectable()\nconstructor(private prisma: PrismaService, private stations: StationsService)\nverifyOrderExists() → fetch orders-service\ncreate() → verify + upsert station + create event\nfindByCode() + latestByCode()")]
        TS_DTO[("CreateEventDto\n@IsString() @IsNotEmpty()\ntrackingCode, province, city, status")]
    end

    %% === Orders Service Internal Dependencies ===
    OS_AppModule --> OS_PrismaModule
    OS_AppModule --> OS_OrdersModule
    OS_PrismaModule --> OS_Service
    OS_OrdersModule --> OS_Controller
    OS_OrdersModule --> OS_Service
    OS_OrdersModule --> OS_DTO
    OS_Controller --> OS_Service

    %% === Tracking Service Internal Dependencies ===
    TS_AppModule --> TS_PrismaModule
    TS_AppModule --> TS_StationsModule
    TS_AppModule --> TS_EventsModule
    TS_StationsModule --> TS_StationsController
    TS_StationsModule --> TS_StationsService
    TS_StationsController --> TS_StationsService
    TS_EventsModule --> TS_EventsController
    TS_EventsModule --> TS_EventsService
    TS_EventsModule --> TS_DTO
    TS_EventsController --> TS_EventsService
    TS_EventsService --> TS_StationsService
    TS_EventsService --> TS_PrismaModule

    %% === Cross-Service Dependency ===
    TS_EventsService -.->|HTTP fetch verifyOrderExists()| OS_Controller

    %% === Styling ===
    classDef orders fill:#f3e5f5,stroke:#4a148c,stroke-width:2px;
    classDef tracking fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px;
    classDef module fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef service fill:#e1f5fe,stroke:#01579b,stroke-width:2px;
    classDef controller fill:#fce4ec,stroke:#880e4f,stroke-width:2px;
    classDef dto fill:#f0fdf4,stroke:#166534,stroke-width:2px;

    class OS_AppModule, OS_OrdersModule orders;
    class TS_AppModule, TS_StationsModule, TS_EventsModule tracking;
    class OS_PrismaModule, TS_PrismaModule module;
    class OS_Service, TS_EventsService service;
    class OS_Controller, TS_EventsController controller;
    class OS_DTO, TS_DTO dto;
```

## Module Dependency Summary

### Orders Service (`orders-service/src/app.module.ts`)

```typescript
@Module({
  imports: [PrismaModule, OrdersModule],
})
export class AppModule {}
```

**Module graph:**
- `PrismaModule`: Global — provides `PrismaService` everywhere
- `OrdersModule`: Feature module — controllers + service for order management

Module imports: None (standalone with global PrismaModule)
Module exports: `OrdersService` (indirectly via PrismaModule global)

---

### Tracking Service (`tracking-service/src/app.module.ts`)

```typescript
@Module({
  imports: [PrismaModule, StationsModule, EventsModule],
})
export class AppModule {}
```

**Module graph:**
- `PrismaModule`: Global — provides `PrismaService` everywhere
- `StationsModule`: Feature module — stations CRUD, exports `StationsService` for use by EventsModule
- `EventsModule`: Feature module — event CRUD, **imports StationsModule** (needs stations for upsert), provides `EventsService`

**Key dependency: EventsModule → StationsModule** (via `imports: [StationsModule]`)
- Required for `findOrCreate(province, city)` in EventsService.create()
- StationsService provides upsert using composite unique key `@@unique([province, city])`

Module structure:
```
AppModule
├─ PrismaModule (global)
├─ StationsModule
│  ├─ StationsController
│  └─ StationsService (exported)
└─ EventsModule
   ├─ EventsController
   ├─ EventsService
   │  ├─ verifyOrderExists() → fetch orders-service
   │  ├─ create() → verify + upsert station + create event
   │  ├─ findByCode()
   │  └─ latestByCode()
   └─ imports: [StationsModule] ← essential dependency
```

### Cross-Service Communication

- **Tracking Service → Orders Service**: `EventsService.verifyOrderExists()` uses native `fetch()` to call `${process.env.ORDERS_SERVICE_URL}/orders/${trackingCode}`
- **Orders Service**: Receives the HTTP call at `GET /orders/:code` via `OrdersController.findByCode()`
- **Response**: 200 OK if order exists, 404 if not → EventsService throws `BadRequestException` if 404

### Notes on Implemented Features

| Feature | Status | Location |
|---------|--------|----------|
| `OrdersModule` with controller + service | ✅ Implemented | `orders-service/src/orders/orders.module.ts` |
| `PrismaModule` global provider | ✅ Implemented | `orders-service/src/prisma/prisma.module.ts` |
| `StationsModule` with exported service | ✅ Implemented | `tracking-service/src/stations/stations.module.ts` |
| `EventsModule` importing `StationsModule` | ✅ Implemented | `tracking-service/src/events/events.module.ts` |
| Cross-service `fetch()` verification | ✅ Implemented | `tracking-service/src/events/events.service.ts:17-25` |
| `findOrCreate` with composite unique key | ✅ Implemented | `tracking-service/src/stations/stations.service.ts:14-20` |
| Event creation with `include: { station: true }` | ✅ Implemented | `tracking-service/src/events/events.service.ts:32-39` |
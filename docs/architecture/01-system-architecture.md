# High-Level System Architecture

This diagram illustrates the overall system composition, including all applications, services, databases, and external components.

```mermaid
flowchart TB
    %% External
    User[("👤 User\nDesktop / Mobile Browser")]

    %% Frontend
    subgraph Frontend["🌐 Frontend (React 18 + Vite + Tailwind)\nPort 5173"]
        direction TB
        Nav[("🧭 Navigation\nBuy / Track / Admin")]
        BuyPage[("🛒 BuyPage\nForm: name + destination")]
        TrackPage[("📦 TrackPage\nInput: tracking code")]
        AdminPage[("⚙️ AdminPage\nForm: event recording")]
        APIClient[("🔌 API Client\nTwo Axios instances")]
        Timeline[("📅 Timeline\nOrdered event list")]
    end

    %% Orders Service
    subgraph OrdersService["📦 Orders Service (NestJS 11)\nPort 3001"]
        direction TB
        OMain[("main.ts\nValidationPipe + CORS\nPrisma $connect")]
        OAppModule[("AppModule\nPrismaModule + OrdersModule")]
        OPrismaModule[("PrismaModule (Global)\nPrismaService + Pg Adapter")]
        OOrdersModule[("OrdersModule\nOrdersController + OrdersService")]
        OController[("OrdersController\nPOST /orders, GET /orders, GET /orders/:code")]
        OService[("OrdersService\ngenerateUniqueTrackingCode()\ncreate/findByCode/findAll")]
        ODTO[("CreateOrderDto\ncustomerName, destination")]
    end

    %% Tracking Service
    subgraph TrackingService["🚚 Tracking Service (NestJS 11)\nPort 3002"]
        direction TB
        TMain[("main.ts\nValidationPipe + CORS\nPrisma $connect")]
        TAppModule[("AppModule\nPrismaModule + StationsModule + EventsModule")]
        TPrismaModule[("PrismaModule (Global)\nPrismaService + Pg Adapter")]
        TStationsModule[("StationsModule\nStationsController + StationsService\nexports: StationsService")]
        TStationsController[("StationsController\nGET /stations, POST /stations")]
        TStationsService[("StationsService\nfindAll() ordered by province/city\nfindOrCreate() upsert")]
        TEventsModule[("EventsModule\nEventsController + EventsService\nimports: StationsModule")]
        TEventsController[("EventsController\nPOST /events, GET /events/:code, GET /events/:code/latest")]
        TEventsService[("EventsService\nverifyOrderExists() → fetch orders-service\ncreate() with station upsert\nfindByCode/latestByCode")]
        TDTO[("CreateEventDto\ntrackingCode, province, city, status")]
    end

    %% Databases
    subgraph Databases["🐘 PostgreSQL 16 (Docker Compose)"]
        direction TB
        OrdersDB[("orders_db\nPort 5433\nUser: orders\nSchema: public")]
        TrackingDB[("tracking_db\nPort 5434\nUser: tracking\nSchema: public")]
    end

    %% Data Models
    subgraph Models["📊 Data Models"]
        direction TB
        OrderModel[("Order\nid, trackingCode@unique,\ncustomerName, destination, createdAt")]
        StationModel[("Station\nid, province, city\n@@unique([province, city])"])
        EventModel[("TrackingEvent\nid, trackingCode@@index,\nstationId → Station, status, occurredAt")]
    end

    %% === Connections: User to Frontend ===
    User --> Nav
    Nav --> BuyPage
    Nav --> TrackPage
    Nav --> AdminPage

    %% === Frontend internal ===
    BuyPage --> APIClient
    TrackPage --> APIClient
    AdminPage --> APIClient
    TrackPage --> Timeline

    %% === Frontend to Services ===
    APIClient -.->|ordersApi (http://localhost:3001)| OController
    APIClient -.->|trackingApi (http://localhost:3002)| TStationsController
    APIClient -.->|trackingApi (http://localhost:3002)| TEventsController

    %% === Orders Service internal ===
    OMain --> OAppModule
    OAppModule --> OPrismaModule
    OAppModule --> OOrdersModule
    OOrdersModule --> OController
    OOrdersModule --> OService
    OOrdersModule --> ODTO
    OController --> OService
    OService --> OPrismaModule

    %% === Tracking Service internal ===
    TMain --> TAppModule
    TAppModule --> TPrismaModule
    TAppModule --> TStationsModule
    TAppModule --> TEventsModule
    TStationsModule --> TStationsController
    TStationsModule --> TStationsService
    TStationsController --> TStationsService
    TEventsModule --> TEventsController
    TEventsModule --> TEventsService
    TEventsModule --> TDTO
    TEventsController --> TEventsService
    TEventsService --> TStationsService
    TEventsService --> TPrismaModule
    TEventsService -.->|HTTP fetch verifyOrderExists()| OController

    %% === Services to Databases ===
    OPrismaModule --> OrdersDB
    TPrismaModule --> TrackingDB

    %% === Database to Models ===
    OrdersDB --> OrderModel
    TrackingDB --> StationModel
    TrackingDB --> EventModel

    %% === Styling ===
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

## Component Summary

| Layer | Components | Key Responsibilities |
|-------|-----------|----------------------|
| **Presentation** | Frontend (React/Vite/Tailwind) | User UI, API communication via Axios, responsive design |
| **Application** | Orders Service (NestJS) | Order creation with unique tracking code generation, order CRUD |
| **Application** | Tracking Service (NestJS) | Station management, event recording with cross-service validation, event querying |
| **Persistence** | Two PostgreSQL DBs (Docker) | Separate databases per service — orders_db and tracking_db |
| **Infrastructure** | Docker Compose | Two isolated PostgreSQL containers with persistent volumes |
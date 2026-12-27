# Frontend Architecture

This diagram illustrates the React frontend composition, including pages, components, API clients, and routing.

```mermaid
flowchart TB
    %% Router & Layout
    Router[("🧭 React Router v6\n<BrowserRouter>\n<Routes>"])

    %% API Clients
    ordersApi[("🔌 ordersApi\nAxios instance\nbaseURL: http://localhost:3001")]
    trackingApi[("🔌 trackingApi\nAxios instance\nbaseURL: http://localhost:3002")]

    %% Pages
    subgraph Pages["📄 Pages"]
        direction TB
        BuyPage[("🛒 BuyPage\nForm: customerName + destination\nOrders: POST /orders")]
        TrackPage[("📦 TrackPage\nInput: tracking code\nGET /events/:code\nTimeline display")]
        AdminPage[("⚙️ AdminPage\nForm: trackingCode + station + status\nPOST /events\nStation dropdown fetch")]
    end

    %% Components
    subgraph Components["🧩 Components"]
        direction TB
        Timeline[("📅 Timeline\n<ol> with blue dots\nStation names + status + timestamps")]
    end

    %% Constants & Types
    STATUSES[("📊 STATUSES\n['Registered', 'Departed', 'In transit',\n'Arrived', 'Out for delivery', 'Delivered']")]

    %% === Routing ===
    Router -->|/| BuyPage
    Router -->|/track| TrackPage
    Router -->|/admin| AdminPage

    %% === API Client Connections ===
    BuyPage -->|POST /orders| ordersApi
    TrackPage -->|GET /events/:code| trackingApi
    AdminPage -->|GET /stations| trackingApi
    AdminPage -->|POST /events| trackingApi

    %% === Page-internal flows ===
    BuyPage --> setTrackingCode
    TrackPage --> setEvents + setError
    TrackPage --> setLatestCard
    AdminPage --> fetchStations (useEffect)
    AdminPage --> handleSubmit → POST /events

    %% === Component connections ===
    TrackPage --> Timeline
    AdminPage --> STATUSES

    %% === Styling ===
    classDef frontend fill:#e1f5fe,stroke:#01579b,stroke-width:2px;
    classDef api fill:#fff3e0,stroke:#e65100,stroke-width:2px;
    classDef page fill:#f3e5f5,stroke:#4a148c,stroke-width:2px;
    classDef component fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px;

    class Frontend frontend;
    class ordersApi, trackingApi api;
    class BuyPage, TrackPage, AdminPage page;
    class Timeline, STATUSES component;
```

## Frontend Component Details

### Page Components

| Page | Key Props/State | Primary API Calls |
|------|----------------|-------------------|
| **BuyPage** | `customerName`, `destination`, `trackingCode`, `loading` | `POST /orders` → returns `{ trackingCode }` |
| **TrackPage** | `code`, `events`, `error`, `loading` | `GET /events/:code` → returns `Event[]` with station |
| **AdminPage** | `stations[]`, `form` (trackingCode, stationId, status), `message`, `error` | `GET /stations` → station dropdown<br>`POST /events` → event recording |

### Shared Types (from source)

```typescript
// TrackPage Event type
Event = {
    id: string;
    status: string;
    occurredAt: string;
    station: { province: string; city: string };
};

// AdminPage Station type
Station = {
    id: string;
    province: string;
    city: string;
};
```

### API Client (src/api/client.ts)

Two pre-configured Axios instances:

```typescript
export const ordersApi = axios.create({
    baseURL: 'http://localhost:3001',
});

export const trackingApi = axios.create({
    baseURL: 'http://localhost:3002',
});
```

- `ordersApi`: Used by BuyPage for order creation
- `trackingApi`: Used by TrackPage/AdminPage for events and stations

### Navigation (src/App.tsx)

Top navigation bar with three links:

- 🛒 **Buy** → routes to `/` → BuyPage
- 📦 **Track** → routes to `/track` → TrackPage
- ⚙️ **Admin** → routes to `/admin` → AdminPage

### Notes

- **No authentication**: All API calls are unauthenticated (CORS-enabled NestJS services)
- **Two Axios instances**: Separate base URLs for orders (3001) and tracking (3002) services
- **Station fetching**: AdminPage fetches stations on mount via `useEffect` → `GET /stations`
- **Status constants**: AdminPage uses hardcoded STATUSES array for status dropdown
- **Timeline component**: Reusable ordered list with positioned dots, station names, status, and formatted timestamps
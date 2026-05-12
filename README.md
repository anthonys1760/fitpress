# FitPress — Full-Stack Headless WordPress Fitness Tracker

## What It Is

FitPress is a headless WordPress application for tracking workouts and fitness metrics. It consists of two tightly integrated parts that run as one project:

1. **WordPress Plugin** (`/plugin`) — The backend: PHP custom post types, REST API endpoints, and a React-based Gutenberg block for the WordPress admin experience.
2. **Next.js Frontend** (`/frontend`) — The decoupled frontend: a TypeScript/React dashboard that consumes the WordPress REST API through a BFF (Backend-for-Frontend) proxy layer.

Together they demonstrate a modern headless WordPress architecture where WordPress serves as the content management backend and API layer, while Next.js handles the public-facing frontend.

## Technologies Covered

| Requirement | Where to Find It |
|---|---|
| **PHP / WordPress Plugin** | `plugin/fitpress.php`, `plugin/includes/*.php` |
| **Gutenberg Block** | `plugin/blocks/fitness-stats/` (block.json + React editor) |
| **TypeScript** | `frontend/types/`, `frontend/lib/`, all `.ts`/`.tsx` files |
| **React — Data Fetching** | `frontend/app/(dashboard)/hooks/useWorkouts.ts` (AbortController, debounced search, stale-while-revalidate) |
| **React — State Management** | `frontend/app/(dashboard)/context/DashboardContext.tsx` (useReducer + Context, discriminated unions) |
| **React — Complex Components** | `frontend/app/(dashboard)/components/WorkoutTable.tsx` (sortable, filterable, paginated data table with optimistic updates) |
| **React Hooks** | Custom hooks (`useWorkouts`, `useStats`), memoization (`useMemo`, `useCallback`, `memo`) |
| **Automated Testing** | `plugin/tests/test-rest-api.php` (PHPUnit), `frontend/__tests__/` (Jest + RTL) |
| **Node.js / Next.js** | `frontend/app/api/` (BFF proxy routes), `frontend/lib/wp-client.ts` (server-side WP API client) |

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (User)                        │
│                                                         │
│  ┌─────────────────────────────────────────────────┐    │
│  │         Next.js Frontend (React + TS)            │    │
│  │  Dashboard → Hooks → api-client → /api/* routes  │    │
│  └───────────────────────┬─────────────────────────┘    │
│                          │ fetch()                       │
│  ┌───────────────────────▼─────────────────────────┐    │
│  │      Next.js BFF Layer (Node.js API Routes)      │    │
│  │  /api/workouts → wp-client.ts → WordPress        │    │
│  │  /api/stats    → wp-client.ts → WordPress        │    │
│  └───────────────────────┬─────────────────────────┘    │
└──────────────────────────┼──────────────────────────────┘
                           │ HTTP (REST)
┌──────────────────────────▼──────────────────────────────┐
│              WordPress (Local by Flywheel)                │
│                                                         │
│  FitPress Plugin                                        │
│  ├── Custom Post Type (fp_workout)                      │
│  ├── REST API: /wp/v2/workouts (CRUD)                   │
│  ├── REST API: /fitpress/v1/stats (aggregated)          │
│  ├── REST API: /fitpress/v1/stats/weekly                │
│  ├── REST API: /fitpress/v1/leaderboard                 │
│  ├── REST API: /fitpress/v1/workouts/:id/complete       │
│  ├── Gutenberg Block: fitpress/fitness-stats            │
│  └── CORS Handler (allows Next.js origin)               │
└─────────────────────────────────────────────────────────┘
```

## What to Look For

### PHP / WordPress (plugin/)
- **PSR-4-style autoloading** with namespaced classes and single-responsibility design
- **Custom Post Type** with 6 registered meta fields, each with `show_in_rest`, sanitization callbacks, and auth checks
- **Custom REST API endpoints** with proper permission callbacks, input validation, and `$wpdb->prepare` for direct queries
- **CORS handler** enabling the decoupled frontend architecture
- **Gutenberg block** using block.json API v3, React-based editor with `InspectorControls`, live data fetching, and server-side render fallback

### TypeScript / React (frontend/)
- **DashboardContext** — `useReducer` with discriminated union actions, exhaustive switch checking, memoized context value
- **useWorkouts hook** — AbortController cleanup, debounced search (300ms), optimistic UI with rollback, pagination clamping
- **useStats hook** — Stale-while-revalidate pattern (shows old data while refetching)
- **WorkoutTable** — Compound component pattern, sortable headers with `aria-sort`, skeleton loading, empty/error states, controlled inputs
- **WeeklyChart** — Custom SVG data visualization with hover tooltips, responsive ViewBox, no charting library dependency

### Node.js / Next.js (frontend/app/api/)
- **BFF proxy pattern** — Next.js API routes call WordPress, keeping auth credentials server-side
- **wp-client.ts** — WordPress-specific fetch wrapper with data normalization (transforms `title.rendered` into `title`, parses JSON meta fields, extracts pagination headers)
- **Error propagation** — WordPress API errors map to appropriate HTTP status codes at the BFF layer

### Automated Testing
- **PHPUnit** (`plugin/tests/`) — REST endpoint tests covering auth, validation, aggregation, meta sanitization
- **Jest + RTL** (`frontend/__tests__/`) — Hook tests (loading/error/optimistic updates), component integration tests (user interactions, accessibility), API route tests (pagination, sorting, validation)

## Running Locally

### 1. WordPress Backend (Local by Flywheel)
1. Create a new site in Local (e.g., "fitpress-dev")
2. Copy the `plugin/` folder into `~/Local Sites/fitpress-dev/app/public/wp-content/plugins/fitpress`
3. Activate the plugin in WP Admin → Plugins
4. Create some workout posts in WP Admin → FitPress → Add New Workout
5. Generate an Application Password: WP Admin → Users → Profile → Application Passwords

### 2. Next.js Frontend
1. `cd frontend`
2. `npm install`
3. Copy `.env.local` and update with your Local site URL and Application Password
4. `npm run dev` → opens at http://localhost:3000

### 3. Run Tests
- **PHP:** `cd plugin && phpunit` (requires WP test suite)
- **JS:** `cd frontend && npm test`

## File Structure

```
fitpress/
├── README.md                                    # This file
├── plugin/                                      # WordPress Plugin
│   ├── fitpress.php                             # Plugin entry point
│   ├── includes/
│   │   ├── class-post-type.php                  # CPT + taxonomy + meta fields
│   │   ├── class-rest-api.php                   # Custom REST endpoints
│   │   ├── class-block-registrar.php            # Gutenberg block registration
│   │   └── class-cors.php                       # CORS for decoupled frontend
│   ├── blocks/fitness-stats/
│   │   ├── block.json                           # Block metadata (API v3)
│   │   ├── src/index.js                         # React editor component
│   │   ├── src/editor.css                       # Editor-only styles
│   │   ├── src/style.css                        # Shared styles
│   │   └── render.php                           # Server-side render
│   └── tests/
│       └── test-rest-api.php                    # PHPUnit tests
│
└── frontend/                                    # Next.js Frontend
    ├── .env.local                               # WordPress API config
    ├── package.json
    ├── tsconfig.json
    ├── types/index.ts                           # Shared TypeScript types
    ├── lib/
    │   ├── wp-client.ts                         # WordPress REST API client
    │   └── api-client.ts                        # Frontend fetch client
    ├── app/
    │   ├── api/
    │   │   ├── workouts/route.ts                # BFF proxy for workouts
    │   │   └── stats/route.ts                   # BFF proxy for stats
    │   └── (dashboard)/
    │       ├── layout.tsx                        # Dashboard layout + provider
    │       ├── page.tsx                          # Main dashboard page
    │       ├── context/DashboardContext.tsx      # State management
    │       ├── hooks/
    │       │   ├── useWorkouts.ts                # Workout data hook
    │       │   └── useStats.ts                   # Stats data hook
    │       └── components/
    │           ├── StatsOverview.tsx             # Stat cards + period selector
    │           ├── WeeklyChart.tsx               # SVG bar chart
    │           └── WorkoutTable.tsx              # Data table
    └── __tests__/
        ├── hooks/useWorkouts.test.ts            # Hook unit tests
        ├── components/WorkoutTable.test.tsx      # Component integration tests
        └── api/workouts-route.test.ts           # API route tests
```

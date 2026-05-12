# FitPress Architecture

A decoupled system with two clients (web + mobile) talking to a WordPress backend. WordPress is the source of truth for workout data. The web client uses a Next.js BFF to hide credentials; the mobile client talks to WP directly.

## System overview

```mermaid
flowchart LR
    subgraph Web["Web — Browser"]
        UI["Next.js Dashboard<br/>(React Server + Client)"]
    end

    subgraph Mobile["Mobile — Expo / React Native"]
        RN["Expo Router screens<br/>app/index · app/workout/[id]"]
        RNHook["lib/useWorkouts<br/>(optimistic update)"]
        RNApi["lib/api.ts<br/>(direct WP REST client,<br/>Basic Auth)"]
    end

    subgraph Next["Next.js (App Router)"]
        direction TB
        Page["app/(dashboard)/page.tsx<br/>StatsOverview · WeeklyChart · WorkoutTable"]
        Hooks["hooks/<br/>useWorkouts · useStats"]
        BFF["app/api/* (BFF routes)<br/>GET /api/workouts<br/>GET /api/stats"]
        WPClient["lib/wp-client.ts<br/>(server-only, holds WP credentials)"]
    end

    subgraph WP["WordPress (fitpress-dev.local)"]
        direction TB
        CoreREST["Core REST<br/>/wp/v2/workouts"]
        CustomREST["FitPress REST<br/>fitpress/v1/*"]
        CPT["CPT: fp_workout<br/>(rest_base: workouts)<br/>Taxonomy: fp_exercise_type"]
        Meta["postmeta:<br/>fp_duration_minutes<br/>fp_calories_burned<br/>fp_heart_rate_avg<br/>fp_difficulty<br/>fp_workout_date<br/>fp_completed_at<br/>fp_exercises"]
        Editor["Block editor<br/>(meta sidebar, blocks)"]
        Block["Gutenberg block<br/>fitness-stats (server render)"]
    end

    DB[("MySQL<br/>wp_posts · wp_postmeta")]

    UI -->|"fetch /api/*"| BFF
    Page --> Hooks
    Hooks --> BFF
    BFF --> WPClient
    WPClient -->|"Basic Auth<br/>(App Password,<br/>server-side only)"| CoreREST
    WPClient -->|"Basic Auth"| CustomREST

    RN --> RNHook
    RNHook --> RNApi
    RNApi -->|"Basic Auth<br/>(App Password,<br/>bundled in app)"| CoreREST
    RNApi -->|"Basic Auth"| CustomREST

    CoreREST --> CPT
    CustomREST --> CPT
    CustomREST --> Meta
    CPT --> DB
    Meta --> DB

    Editor -->|"author workouts"| CPT
    Block -->|"reads stats"| CustomREST
```

## Client comparison

| Aspect | Web (Next.js) | Mobile (Expo) |
|---|---|---|
| Talks to WP via | Server-side BFF (`/api/*`) | Direct fetch from device |
| Credential location | `WP_APP_PASSWORD` in `.env.local`, server-only | Bundled into the app JS |
| Auth pattern | Basic Auth, never exposed to browser | Basic Auth, extractable from APK/IPA |
| Hooks | `useWorkouts`, `useStats` | `useWorkouts` (optimistic complete) |
| Routing | App Router (`app/(dashboard)/`) | Expo Router (`app/`, `app/workout/[id]`) |
| Production-ready auth | Yes (server-only secret) | No — production would need per-user tokens after login |

## Request paths

### Web — read flow (dashboard load)

```mermaid
sequenceDiagram
    participant U as Browser
    participant N as Next.js BFF<br/>(/api/workouts)
    participant W as WP REST<br/>(/wp/v2/workouts)
    participant DB as MySQL

    U->>N: GET /api/workouts?page=1&difficulty=hard
    N->>N: parse + clamp query params
    N->>W: GET /wp/v2/workouts?...<br/>Authorization: Basic ****
    W->>DB: SELECT posts + meta
    DB-->>W: rows
    W-->>N: WP post array
    N->>N: normalize, apply meta-field sort
    N-->>U: { data, pagination }<br/>Cache-Control: private, max-age=30
```

### Mobile — read flow (workouts list)

```mermaid
sequenceDiagram
    participant App as Expo app<br/>(app/index.tsx)
    participant H as useWorkouts
    participant API as lib/api.ts
    participant W as WP REST<br/>(/wp/v2/workouts)

    App->>H: mount
    H->>API: fetchWorkouts(signal)
    API->>W: GET /wp/v2/workouts?per_page=50&_embed<br/>Authorization: Basic ****
    W-->>API: WPWorkoutRaw[]
    API->>API: normalizeWorkout()<br/>(parse fp_exercises JSON,<br/>flatten meta)
    API-->>H: Workout[]
    H->>H: setWorkouts (if not cancelled)
    H-->>App: { workouts, isLoading, error }
```

### Mobile — write flow (mark complete, optimistic)

```mermaid
sequenceDiagram
    participant App as Detail screen<br/>(workout/[id].tsx)
    participant H as useWorkouts
    participant API as lib/api.ts
    participant W as WP REST<br/>(fitpress/v1)

    App->>H: completeWorkout(id)
    H->>H: optimistic: setWorkouts<br/>(mark completed_at = now)
    H->>API: completeWorkout(id)
    API->>W: POST /fitpress/v1/workouts/:id/complete
    W->>W: check_write_permission<br/>+ ownership check
    W->>W: update_post_meta fp_completed_at
    W-->>API: 200 OK
    Note over H,API: On failure: rollback to previous state,<br/>set error
```

## Component responsibilities

| Layer | Component | Role |
|---|---|---|
| Web | `app/(dashboard)/page.tsx` | Server component composing the dashboard |
| Web | `components/StatsOverview · WeeklyChart · WorkoutTable` | Client components consuming hooks |
| Web | `hooks/useWorkouts · useStats` | Client-side fetch + state for `/api/*` |
| Web | `context/DashboardContext` | Shared filter / pagination state |
| BFF | `app/api/workouts/route.ts` | Proxy, param validation, sort fallback |
| BFF | `app/api/stats/route.ts` | Proxy to `fitpress/v1/stats` |
| BFF | `lib/wp-client.ts` | Server-only WP fetcher, holds `WP_APP_PASSWORD` |
| Mobile | `app/_layout.tsx` | Expo Router native stack |
| Mobile | `app/index.tsx` · `app/workout/[id].tsx` | List + detail screens |
| Mobile | `lib/useWorkouts.ts` | Hook with optimistic complete + rollback |
| Mobile | `lib/api.ts` | Direct WP REST client + workout normalizer |
| Mobile | `lib/types.ts` · `lib/theme.ts` | Shared types and design tokens |
| Plugin | `class-post-type.php` | Registers `fp_workout` CPT (`rest_base: workouts`) + taxonomy + meta |
| Plugin | `class-rest-api.php` | Custom `fitpress/v1` routes: stats, weekly, leaderboard, complete |
| Plugin | `class-cors.php` | Allows the Next.js + Expo origins to call the REST API |
| Plugin | `class-meta-sidebar.php` | Gutenberg sidebar for editing workout meta |
| Plugin | `blocks/fitness-stats/` | Server-rendered block embeddable in any WP page |

## Trust boundaries

- **Public reads** — `check_read_permission` returns true so both clients can fetch stats without a user session.
- **Authenticated writes** — `complete_workout` requires `edit_posts` and an ownership check (or `edit_others_posts`).
- **Credentials**
  - **Web**: `WP_APP_USERNAME` / `WP_APP_PASSWORD` are read only by `lib/wp-client.ts` inside Next.js route handlers; the browser only talks to `/api/*`.
  - **Mobile**: credentials are currently bundled into `lib/api.ts` for the dev demo. A production build would replace this with a login flow that exchanges user credentials for a token (e.g. JWT), so each install carries only its own user's token.

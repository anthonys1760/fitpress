# FitPress Architecture

A decoupled WordPress + Next.js application. WordPress is the source of truth for workout data; Next.js renders the dashboard and proxies API calls server-side so credentials never reach the browser.

## System overview

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["Dashboard UI<br/>(React Server + Client Components)"]
        Block["Gutenberg Block<br/>fitness-stats (frontend render)"]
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
        CoreREST["Core REST API<br/>/wp/v2/fp_workout"]
        CustomREST["FitPress REST<br/>fitpress/v1/*"]
        CPT["CPT: fp_workout<br/>Taxonomy: fp_exercise_type"]
        Meta["postmeta:<br/>fp_duration_minutes<br/>fp_calories_burned<br/>fp_heart_rate_avg<br/>fp_difficulty<br/>fp_workout_date<br/>fp_completed_at"]
        Editor["Block editor<br/>(meta sidebar, blocks)"]
    end

    DB[("MySQL<br/>wp_posts · wp_postmeta")]

    UI -->|"fetch /api/*"| BFF
    BFF --> WPClient
    WPClient -->|"Basic Auth<br/>(App Password)"| CoreREST
    WPClient -->|"Basic Auth"| CustomREST
    Hooks --> BFF
    Page --> Hooks

    CoreREST --> CPT
    CustomREST --> CPT
    CustomREST --> Meta
    CPT --> DB
    Meta --> DB

    Editor -->|"author workouts"| CPT
    Block -->|"server-rendered PHP<br/>reads stats directly"| CustomREST
```

## Request paths

### Read flow (dashboard load)

```mermaid
sequenceDiagram
    participant U as User
    participant N as Next.js BFF<br/>(/api/workouts)
    participant W as WP REST<br/>(/wp/v2/fp_workout)
    participant DB as MySQL

    U->>N: GET /api/workouts?page=1&difficulty=hard
    N->>N: parse + clamp query params
    N->>W: GET /wp/v2/fp_workout?...<br/>Authorization: Basic ****
    W->>DB: SELECT posts + meta
    DB-->>W: rows
    W-->>N: WP post array + headers
    N->>N: normalize shape,<br/>apply meta-field sort
    N-->>U: { data, pagination }<br/>Cache-Control: private, max-age=30
```

### Write flow (mark workout complete)

```mermaid
sequenceDiagram
    participant U as User
    participant N as Next.js BFF
    participant W as WP REST<br/>(fitpress/v1)
    participant H as do_action<br/>fitpress_workout_completed

    U->>N: POST /api/workouts/:id/complete
    N->>W: POST /fitpress/v1/workouts/:id/complete<br/>(authed)
    W->>W: check_write_permission<br/>(current_user_can edit_posts)
    W->>W: update_post_meta fp_completed_at
    W-->>H: fire action hook
    W-->>N: { id, completed_at }
    N-->>U: 200 OK
```

## Component responsibilities

| Layer | Component | Role |
|---|---|---|
| Frontend | `app/(dashboard)/page.tsx` | Server component that composes the dashboard |
| Frontend | `components/StatsOverview · WeeklyChart · WorkoutTable` | Client components consuming hooks |
| Frontend | `hooks/useWorkouts · useStats` | Client-side fetch + state for `/api/*` |
| Frontend | `context/DashboardContext` | Shared filter / pagination state |
| BFF | `app/api/workouts/route.ts` | Proxy, param validation, sort fallback |
| BFF | `app/api/stats/route.ts` | Proxy to `fitpress/v1/stats` |
| BFF | `lib/wp-client.ts` | Server-only WP fetcher, holds `WP_APP_PASSWORD` |
| Plugin | `class-post-type.php` | Registers `fp_workout` CPT + `fp_exercise_type` taxonomy + meta |
| Plugin | `class-rest-api.php` | Custom `fitpress/v1` routes: stats, weekly, leaderboard, complete |
| Plugin | `class-cors.php` | Allows the Next.js origin to call the REST API |
| Plugin | `class-meta-sidebar.php` | Gutenberg sidebar for editing workout meta |
| Plugin | `blocks/fitness-stats/` | Server-rendered block embeddable in any WP page |

## Trust boundaries

- **Public reads** — `check_read_permission` returns true so the decoupled frontend can fetch stats anonymously.
- **Authenticated writes** — `complete_workout` requires `edit_posts` and ownership check (or `edit_others_posts`).
- **Credentials never leave the server** — `WP_APP_USERNAME` / `WP_APP_PASSWORD` are read only by `lib/wp-client.ts` inside Next.js route handlers; the browser only talks to `/api/*`.

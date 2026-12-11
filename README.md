# Table Organizer

Plan your wedding seating in minutes — drag guests to tables and export a printable floor plan.

[![CI](https://github.com/josuecova2708/table-organizer/actions/workflows/ci.yml/badge.svg)](https://github.com/josuecova2708/table-organizer/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma)
![Neon Postgres](https://img.shields.io/badge/Postgres-Neon-00E599?logo=postgresql&logoColor=white)

## Live demo

**[table-organizer-five.vercel.app](https://table-organizer-five.vercel.app)** — click **Try the live demo**. No signup needed: you get your own sandbox with 40 sample guests, and it resets daily.

<!-- TODO(Josue): record docs/demo.gif (see "Recording the demo GIF" below), then uncomment the next line. -->
<!-- ![Dragging guests onto tables and exporting the PDF](docs/demo.gif) -->

## Why I built it

<!-- TODO(Josue): 2–3 sentences in your own words: the real story of planning the seating for your wedding, what was painful, and what this app solved. -->

I built Table Organizer to plan the seating for my own wedding, and then turned it into a public, self-contained demo.

## Features

- **Drag & drop seating**: drag guests onto any chair, or click a chair to pick a guest. Moving someone into an occupied seat swaps the previous guest back to the list.
- **Round and rectangular tables** with 2–12 seats; rename, duplicate, delete, snap to grid, zoom and pan.
- **Groups** (family, friends, coworkers…) with colors, filters and search.
- **Bulk import**: paste a list of names, one per line.
- **Printable PDF**: the floor plan plus a table-by-table guest list.
- **Public demo mode**: every visitor gets an isolated, seeded workspace with a *Reset demo* button; old demos are cleaned up daily.
- **Private workspace** behind a password, fully separate from demo data.
- **English and Spanish UI** with a language switcher.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Route Handlers, `proxy.ts`), React 19, TypeScript |
| UI | Tailwind CSS 4, @dnd-kit, lucide-react |
| Data | Prisma 5, PostgreSQL on Neon (pooled runtime connection, direct connection for migrations) |
| Auth | iron-session (encrypted cookie), constant-time password check, Postgres-backed rate limiting |
| Validation | zod on every request body |
| PDF | jsPDF + html2canvas |
| Quality | Vitest (unit + integration), ESLint, GitHub Actions |
| Hosting | Vercel (+ Vercel Cron) |

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>(React 19 client)"] -->|"page requests"| Proxy["proxy.ts<br/>session check"]
    Proxy --> Pages["App Router pages<br/>/ · /login · /planner"]
    Browser -->|"fetch /api/*"| Proxy
    Proxy --> API["Route handlers<br/>/api/auth · /api/layout<br/>/api/demo · /api/demo/reset"]
    Cron["Vercel Cron<br/>daily"] -->|"Bearer CRON_SECRET"| CronAPI["/api/cron/cleanup-demos"]
    API --> Session["iron-session cookie<br/>{ workspaceId, mode }"]
    API --> Data["workspace-data.ts<br/>every query scoped<br/>to the session's workspace"]
    CronAPI --> Prisma
    Data --> Prisma["Prisma Client"]
    Prisma --> Neon[("Neon Postgres")]
```

**Workspaces.** All data belongs to a workspace. The private workspace has the fixed id `private`; each demo visitor gets a fresh one. The workspace id always comes from the encrypted session cookie, never from the request body. Isolation is enforced at three levels:

1. **Session:** route handlers resolve the workspace with `requireWorkspace()`. A demo that was cleaned up returns `demo_expired`.
2. **Data access:** all reads and writes go through `src/lib/workspace-data.ts`, filtered by that id.
3. **Database:** primary keys are `(workspaceId, id)`, and guests reference tables and groups through composite foreign keys. Ids chosen by one client can never address another workspace's rows, and a guest can never point at another workspace's table.

**Demo limits.** Each IP can start `DEMO_MAX_PER_IP` demos per 24h (default 3). At most `DEMO_MAX_ACTIVE` demos exist at once (default 300); past that, the oldest is recycled. Demo saves are capped at 15 tables and 150 guests. A daily cron deletes demos older than 24h.

### Data model

```mermaid
erDiagram
    Workspace ||--o{ Table : has
    Workspace ||--o{ Group : has
    Workspace ||--o{ Guest : has
    Table |o--o{ Guest : "seats (workspaceId, tableId)"
    Group |o--o{ Guest : "groups (workspaceId, groupId)"

    Workspace {
        string id PK
        string name
        boolean isDemo
        datetime createdAt
    }
    Table {
        string workspaceId PK
        string id PK
        string name
        enum type "ROUND | RECTANGULAR"
        int seats
        float x
        float y
        int order
    }
    Guest {
        string workspaceId PK
        string id PK
        string name
        int order
        string tableId FK
        int seatIndex
        string groupId FK
    }
    Group {
        string workspaceId PK
        string id PK
        string name "unique per workspace"
        string color
    }
    RateLimitBucket {
        string key PK "login:ip / demo:ip"
        int count
        datetime windowStart
    }
```

### Security notes

- No secrets in code. The app fails closed: without `AUTH_PASSWORD`, private login is disabled; without a 32+ character `SESSION_SECRET`, requests fail.
- Passwords are compared in constant time (SHA-256 + `timingSafeEqual`). Failed logins are rate-limited per IP (5 per 15 minutes) in Postgres, so the limit holds across serverless instances.
- `proxy.ts` guards `/planner` and `/api/*`, and every route handler checks the session again.
- Request bodies are validated with zod (ids, lengths, seat ranges, colors, array sizes); errors return `400` with readable issues, and database errors are never echoed to the client.

## How I built it with Claude Code

I used [Claude Code](https://claude.com/claude-code) as a pair programmer and reviewed every change myself.

- **Project instructions.** `CLAUDE.md` points to `AGENTS.md`, which warns that this Next.js version has breaking changes and says to read the docs bundled in `node_modules/next/dist/docs/` before touching routing or server APIs. That is how the middleware was migrated to the Next 16 `proxy.ts` convention, for example.
- **Plan first, then phases.** Before any code, Claude explored the repo and proposed a phased plan (security → Neon → demo mode → landing/i18n → tests/CI → docs). I approved it and made the decisions with trade-offs, such as per-visitor demo workspaces over one shared demo, and rate limits in Postgres over in-memory. Each phase ended with lint, type-check, tests and a production build, and became one commit.
- **Guardrails.** No pushes or destructive database commands without my confirmation, no connection strings in output or commits, and invented names only in seeds and tests.

<!-- TODO(Josue): add 2–3 concrete examples in your own words, e.g. a prompt you wrote, something you pushed back on or changed in a proposed plan, and a bug or risk you caught while reviewing. -->
<!-- TODO(Josue): describe what you reviewed by hand (e.g. the workspace isolation design, the migration SQL, the demo limits). -->

## Running locally

Requirements: Node.js 22+, and a PostgreSQL database (a free [Neon](https://neon.tech) project works).

```bash
git clone https://github.com/josuecova2708/table-organizer.git
cd table-organizer
npm ci
cp .env.example .env.local   # then fill in the values
npm run db:migrate           # apply migrations (uses DIRECT_URL)
npm run db:seed              # private workspace + a sample demo workspace
npm run dev                  # http://localhost:3000
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled connection string (Neon host with `-pooler`), used at runtime |
| `DIRECT_URL` | yes | Direct connection string, used by Prisma Migrate |
| `SESSION_SECRET` | yes | 32+ random characters for encrypting the session cookie |
| `AUTH_PASSWORD` | no | Password for the private workspace; private login is disabled without it |
| `CRON_SECRET` | no | Secret Vercel Cron sends to the cleanup endpoint; cleanup is disabled without it |
| `DEMO_MAX_PER_IP` | no | New demos per IP per 24h (default `3`) |
| `DEMO_MAX_ACTIVE` | no | Active demos before the oldest is recycled (default `300`) |
| `TEST_DATABASE_URL` | tests | Disposable database for integration tests (see below) |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Unit tests (no database needed) |
| `npm run test:integration` | Route handlers against a real Postgres. **Deletes all data** in `TEST_DATABASE_URL`; refuses to run unless the database name contains `test` (or `ALLOW_NON_TEST_DATABASE=1` is set) |
| `npm run db:migrate` / `db:status` / `db:seed` | Prisma migrate deploy / status / seed, reading `.env.local` |
| `npm run build` | Production build |

## Deployment (Vercel + Neon)

1. Create a Neon project and copy both connection strings: the **pooled** one and the **direct** one.
2. Import the repo in Vercel. Under *Settings → Environment Variables* add `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `SESSION_SECRET`, `AUTH_PASSWORD` and `CRON_SECRET`.
3. Apply migrations and seed from your machine: `npm run db:migrate && npm run db:seed`. Migrations run deliberately, not on every build.
4. Deploy. `vercel.json` registers a daily cron (`0 4 * * *`) for `/api/cron/cleanup-demos`; Vercel sends `CRON_SECRET` as a bearer token.

### Recording the demo GIF

Use [ScreenToGif](https://www.screentogif.com/) (Windows) or [Kap](https://getkap.co/) (macOS):

1. Open the live demo in a ~1280×720 browser window.
2. Record about 15 seconds: drag two or three guests onto chairs, add a table, then click **Save as PDF**.
3. Export at 10–15 fps, keep it under ~5 MB, save it as `docs/demo.gif`, and uncomment the image line at the top of this README.

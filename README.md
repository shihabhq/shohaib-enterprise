# Shohaib Enterprise

A mobile-first **inventory management and point-of-sale (POS)** web app for a single electronics shop in Bangladesh. Shop owners and staff use it daily on phones (and occasionally desktop) to manage products, record sales, print invoices, and review reports.

**Single-tenant by design** — one shop, multiple authenticated users. This is a small-business tool, not multi-tenant SaaS.

## Features

| Area | What it does |
|------|----------------|
| **Products** | CRUD with images (camera/upload), SKU, costs, stock, categories, low-stock alerts. Soft-delete via `isActive`. Search by name, SKU, or brand. |
| **Point of sale** | Cart-style flow: search products, override prices per line, discounts, optional customer name/phone. Stock decrements atomically on completion. |
| **Invoices** | Printable A4 invoices (`/sales/[id]/invoice`) with shop details, line items, totals, and signature line. Print via `window.print()`. |
| **Reports** | Daily, weekly, and **calendar-monthly** views (Asia/Dhaka). Revenue, profit, transaction counts, top sellers. |
| **Sales history** | Browse and filter past sales; owners can edit or void (with stock reversal and audit logging). |
| **Settings** | Shop name, address, phone, logo, invoice prefix (singleton `ShopSettings`). |
| **Localization** | English and Bengali UI via [next-intl](https://next-intl-docs.vercel.app/). Product names and other database content are **not** translated. |
| **PWA** | Web app manifest and icons for installability on mobile and desktop. |

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Server Components, API routes) |
| Language | TypeScript (strict) |
| UI | React 19, Tailwind CSS 4, [Lucide](https://lucide.dev/) icons |
| Database | [Prisma 7](https://www.prisma.io/) + [Prisma Postgres](https://www.prisma.io/postgres) |
| Auth | [Supabase Auth](https://supabase.com/docs/guides/auth) (email/password) |
| File storage | Supabase Storage (product images) |
| Forms | react-hook-form + Zod |
| i18n | next-intl (`en`, `bn`) |
| Dates | date-fns + date-fns-tz (`Asia/Dhaka`) |

## Prerequisites

- **Node.js** 20+ (LTS recommended)
- **npm** (lockfile: `package-lock.json`)
- A [Prisma Postgres](https://www.prisma.io/postgres) database (or compatible PostgreSQL with `DATABASE_URL`)
- A [Supabase](https://supabase.com/) project for authentication and image storage

## Getting started

### 1. Clone and install

```bash
git clone <repository-url>
cd shohaib-enterprise
npm install
```

### 2. Environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string (Prisma Postgres or direct Postgres) |
| `DIRECT_URL` | Direct connection for migrations (if different from `DATABASE_URL`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key (client-safe) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for uploads and admin operations |
| `NEXT_PUBLIC_APP_URL` | App origin, e.g. `http://localhost:3000` |

Never commit `.env` — it is already ignored via `.env*`.

### 3. Database setup

Generate the Prisma client, apply migrations, and seed sample data:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Optional: open Prisma Studio to inspect data:

```bash
npm run db:studio
```

Verify the database connection:

```bash
npx tsx scripts/verify-prisma.ts
```

### 4. Supabase configuration

1. Enable **Email** auth in the Supabase dashboard.
2. Create a public Storage bucket named `products` for product images.
3. Create staff users in Supabase Auth, then ensure matching rows exist in the `User` table (the app reconciles Supabase `auth.users` IDs on first login; seed data includes sample users if you use `db:seed`).

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Routes are locale-prefixed (`/en/...`, `/bn/...`); the default locale is English.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Regenerate Prisma Client (`generated/prisma`) |
| `npm run db:migrate` | Run migrations in development |
| `npm run db:seed` | Seed shop settings and sample products |
| `npm run db:studio` | Open Prisma Studio |

For production deployments, run `npx prisma migrate deploy` instead of `db:migrate`.

## Project structure

```
shohaib-enterprise/
├── prisma/
│   ├── schema.prisma       # Data models
│   ├── migrations/         # SQL migrations
│   └── seed.ts             # Dev seed data
├── generated/prisma/       # Generated Prisma Client (do not edit)
├── messages/
│   ├── en.json             # English UI strings
│   └── bn.json             # Bengali UI strings
├── public/
│   ├── manifest.json       # PWA manifest
│   └── icons/              # App icons
├── scripts/
│   └── verify-prisma.ts    # DB connectivity check
├── src/
│   ├── app/
│   │   ├── [locale]/       # Localized pages
│   │   │   ├── (auth)/login
│   │   │   └── (dashboard)/  # products, sales, reports, history, settings
│   │   └── api/            # REST API (outside locale segment)
│   ├── components/         # React components
│   ├── i18n/               # next-intl routing and request config
│   ├── lib/
│   │   ├── prisma.ts       # Prisma singleton (server-only)
│   │   ├── auth.ts         # Session helpers
│   │   ├── stock.ts        # Stock mutations (single source of truth)
│   │   ├── supabase/       # Supabase clients
│   │   └── utils/          # currency, date, SKU helpers
│   └── proxy.ts            # Locale middleware (next-intl)
├── prisma.config.ts        # Prisma CLI datasource config
└── next.config.ts
```

## Main routes

| Path | Description |
|------|-------------|
| `/{locale}/login` | Sign in |
| `/{locale}/sales/new` | Point of sale (default landing after login) |
| `/{locale}/products` | Product list |
| `/{locale}/products/new` | Add product |
| `/{locale}/products/[id]/edit` | Edit product |
| `/{locale}/sales/[id]` | Sale detail |
| `/{locale}/sales/[id]/invoice` | Printable invoice |
| `/{locale}/history` | Sales history |
| `/{locale}/reports` | Reports hub |
| `/{locale}/reports/daily` | Daily report |
| `/{locale}/reports/weekly` | Weekly report |
| `/{locale}/reports/monthly` | Calendar-month report (Dhaka timezone) |
| `/{locale}/settings` | Shop settings |

API routes live under `/api/` (products, sales, reports, settings, upload) and are not locale-scoped.

## Data model (overview)

- **User** — mirrors Supabase auth; roles `OWNER` | `STAFF`
- **Product** — inventory item with `Decimal` costs/prices and integer stock
- **Sale** / **SaleItem** — transactions with snapshotted names and costs for historical accuracy
- **AuditLog** — edits and voids
- **ShopSettings** — singleton (id = 1) for invoice header details

Money is stored as `Decimal` in PostgreSQL, never floating point. Invoice numbers follow `{prefix}-{year}-{6-digit}` (e.g. `INV-2026-000123`).

## Authorization

| Role | Typical permissions |
|------|-------------------|
| **OWNER** | Full access: void sales, edit historical sales, settings |
| **STAFF** | Create sales, manage products; cannot void or edit past sales |

Every API route should call `requireAuth()` from `src/lib/auth.ts` before handling requests.

## Development conventions

- **Stock changes** only through `src/lib/stock.ts` — never update `Product.stock` elsewhere.
- **Prisma Client** is server-only (`src/lib/prisma.ts`). Do not import it in client components.
- **Reports** use calendar months in `Asia/Dhaka`, not rolling 30-day windows.
- **i18n**: UI strings in `messages/*.json`; database content renders as stored.
- **Currency display**: ৳ (BDT) with Western Arabic numerals in both locales.
- **Dashboard pages** use `dynamic = "force-dynamic"` — do not statically cache authenticated views.

For deeper product rules, schema notes, and pitfalls, see [`CLAUDE.md`](./CLAUDE.md) (maintainer/agent reference).

## Deployment

1. Set all environment variables on your host (Vercel, etc.).
2. Run `npx prisma migrate deploy` against the production database.
3. Run `npm run build` and start with `npm run start` (or your platform’s equivalent).

Ensure `NEXT_PUBLIC_APP_URL` matches your production domain. Configure Supabase redirect URLs for production auth.

## License

Private — not for redistribution unless the owner specifies otherwise.

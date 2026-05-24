# CLAUDE.md

This file provides guidance to Claude Code (and future Claude instances) when working in this repository.

## Project Overview

**Type:** Progressive Web App (PWA)
**Purpose:** Inventory management and point-of-sale (POS) system for a local electronics shop in Bangladesh.
**Primary Users:** Shop owner and shop managers — mostly on mobile phones, occasionally on desktop.
**Scope:** Single-tenant — one shop, multiple authenticated staff users. This is a small-business tool, not a multi-tenant SaaS.

## Tech Stack

- **Framework:** Next.js 15+ (App Router, fullstack — UI + API routes + Server Actions)
- **Language:** TypeScript (strict mode)
- **ORM:** Prisma 7
- **Database:** Prisma Postgres (managed)
- **Authentication:** Supabase Auth (email/password)
- **Storage:** Supabase Storage (product images)
- **Styling:** Tailwind CSS
- **UI primitives:** shadcn/ui
- **Forms & validation:** react-hook-form + zod (shared schemas between client and server)
- **i18n:** next-intl (Bengali + English — UI strings only)
- **PWA:** @serwist/next (or next-pwa) — installable, offline shell
- **Date/time:** date-fns + date-fns-tz (Asia/Dhaka timezone)
- **Print:** Native `window.print()` with print-specific CSS — no PDF library needed for v1

## Core Features

### 1. Product Management

Add a product with:
- **Image** — camera capture OR file upload
  - Use `<input type="file" accept="image/*" capture="environment">` for native camera on mobile
  - Compress client-side (target ≤ 300 KB) before uploading to Supabase Storage
- **Name** (required)
- **SKU / Product code** (optional, auto-generate if blank)
- **Purchase cost** (required)
- **Selling price** (required — used as default at sale time, can be overridden per sale)
- **Stock quantity** (required)
- **Category, Brand/Model, Description** (optional)
- **Low-stock threshold** (optional — used for alerts)

Product list page:
- Mobile-first layout — cards on mobile, table on desktop
- **Searchable** — by name, SKU, brand. Debounced (~250 ms). Use Postgres `ILIKE`; add `pg_trgm` later if needed.
- Sortable (name, stock, last updated)
- **Editable** — every field. Stock especially is edited often (restocking is frequent). Treat "update stock" as a normal product edit; no separate restock screen is needed for v1.
- Soft-delete via `isActive` flag — never hard-delete a product that has sales referencing it.

### 2. Sales (Point of Sale)

POS flow:
1. Search/select a product from the database (typeahead — speed matters here)
2. Default selling price loads — user can override per line
3. Set quantity
4. Add more line items (cart pattern)
5. Optional discount on the whole sale
6. Optional customer info: name, phone number
7. **Complete Sale** →
   - Decrement stock atomically (DB transaction with row locking)
   - Create `Sale` + `SaleItem` records
   - Snapshot the purchase cost and product name onto each `SaleItem` (so historical sales stay accurate even if the product is later renamed/repriced)
   - Show the invoice preview with a Print button

### 3. Invoice

- Dedicated route: `/sales/[id]/invoice` (printable, minimal chrome)
- Contents:
  - Shop info (name, address, phone — pulled from `ShopSettings`)
  - Invoice number (human-readable, e.g. `INV-2026-000123`)
  - Date/time (Asia/Dhaka)
  - Customer name + phone (if provided)
  - Line items: product name, qty, unit price, line total
  - Subtotal, discount, **grand total**
  - **Signature field** — a labeled blank line near the footer for the customer's signature
  - "Thank you" footer
- Print via `window.print()` with a dedicated print stylesheet
- Default layout: A4. If thermal receipt printing is needed later, add a separate `/sales/[id]/invoice/thermal` view with 80 mm-width CSS — don't try to make one layout serve both.

### 4. Reports

All reports show:
- Total revenue
- Total profit (sum of `unitPrice − unitCostSnap` × qty across items)
- Number of transactions
- Top-selling products
- Optional CSV export

Three views:
- **Daily** — sales for a selected date (default: today)
- **Weekly** — sales for a selected week (Sat → Fri is conventional in BD; confirm with the user, default to last 7 days for now)
- **Monthly** — **CALENDAR month**: 1st day → last day of the selected month at Asia/Dhaka time. NOT rolling 30 days. This is explicit in the requirements.

Sales history page:
- Browsable by date range
- Each sale is editable (see "Returns / Edits" below)
- Filter by customer phone, invoice number, product

### 5. Returns / Edits

Customers return products after a few days — sales need to be editable.

- A sale can be edited: change quantity, change price, remove a line item
- A sale can be voided entirely (full return)
- **Every edit must reverse the original stock movement and apply the new one inside a single transaction.** Never mutate stock outside this helper.
- Every edit creates an `AuditLog` entry: who, when, before/after
- Voiding sets `isVoided = true` and restores stock — never hard-delete a sale (you'd lose history and break invoice numbering)

### 6. Localization (i18n)

Two locales: `en` (English), `bn` (Bengali).

**Strict rules:**
1. Every user-facing string flows through `useTranslations` / `getTranslations` from next-intl.
2. **Never translate database content.** Product names, descriptions, categories, customer names — render as entered. The shopkeeper types products in whatever language/script they prefer; that string is data, not UI.
3. Keep `messages/en.json` and `messages/bn.json` keys in perfect sync. A CI check should fail the build if keys diverge.
4. Numerals: use Western Arabic digits (1, 2, 3) for prices and stock in both locales — easier to read at a glance, regardless of language preference.
5. Currency symbol: ৳ (BDT) in both locales.
6. Language switcher in the header writes a `NEXT_LOCALE` cookie and triggers a route refresh.
7. For Bengali strings, prefer human-reviewed translations over machine output — auto-translated Bengali often reads awkwardly. When unsure, flag the string for human review rather than guessing.

### 7. PWA

- Installable on Android (primary target), iOS, desktop
- App icon + splash screen + manifest
- Offline shell — cached UI loads without network and shows a clear offline banner
- **Do NOT attempt offline sales.** Sync conflicts (two devices, same product, different stock) aren't worth the complexity for a single-shop app. Sales require network; degrade gracefully when offline.

## Database Schema (Prisma — baseline)

```prisma
model User {
  id        String   @id // matches Supabase auth.users.id
  email     String   @unique
  fullName  String?
  role      Role     @default(STAFF)
  createdAt DateTime @default(now())

  sales     Sale[]
  auditLogs AuditLog[]
}

enum Role {
  OWNER
  STAFF
}

model Product {
  id            String   @id @default(cuid())
  name          String
  sku           String?  @unique
  imageUrl      String?
  purchaseCost  Decimal  @db.Decimal(12, 2)
  sellingPrice  Decimal  @db.Decimal(12, 2)
  stock         Int      @default(0)
  lowStockAlert Int?
  category      String?
  brand         String?
  description   String?
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  saleItems     SaleItem[]

  @@index([name])
  @@index([sku])
  @@index([isActive])
}

model Sale {
  id            String   @id @default(cuid())
  invoiceNumber String   @unique // INV-2026-000123
  customerName  String?
  customerPhone String?
  subtotal      Decimal  @db.Decimal(12, 2)
  discount      Decimal  @default(0) @db.Decimal(12, 2)
  total         Decimal  @db.Decimal(12, 2)
  totalProfit   Decimal  @db.Decimal(12, 2) // snapshot at sale time
  notes         String?
  isVoided      Boolean  @default(false)
  voidedAt      DateTime?
  createdById   String
  createdBy     User     @relation(fields: [createdById], references: [id])
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  items         SaleItem[]

  @@index([createdAt])
  @@index([customerPhone])
  @@index([isVoided, createdAt])
}

model SaleItem {
  id              String   @id @default(cuid())
  saleId          String
  sale            Sale     @relation(fields: [saleId], references: [id], onDelete: Cascade)
  productId       String
  product         Product  @relation(fields: [productId], references: [id])
  productNameSnap String   // snapshot — survives renames
  quantity        Int
  unitPrice       Decimal  @db.Decimal(12, 2)
  unitCostSnap    Decimal  @db.Decimal(12, 2) // purchase cost at sale time
  lineTotal       Decimal  @db.Decimal(12, 2)

  @@index([saleId])
  @@index([productId])
}

model AuditLog {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  action     String   // SALE_EDIT, SALE_VOID, PRODUCT_UPDATE, STOCK_ADJUST
  entityType String
  entityId   String
  before     Json?
  after      Json?
  createdAt  DateTime @default(now())

  @@index([entityId])
  @@index([createdAt])
}

model ShopSettings {
  id            Int     @id @default(1) // singleton — enforce id = 1
  shopName      String
  address       String?
  phone         String?
  email         String?
  logoUrl       String?
  invoicePrefix String  @default("INV")
}
```

## Folder Structure

```
/app
  /[locale]                    # next-intl locale segment
    /(auth)
      /login
    /(dashboard)
      /products
        /new
        /[id]/edit
      /sales
        /new                   # POS screen
        /[id]                  # sale detail / edit
        /[id]/invoice          # printable invoice
      /reports
        /daily
        /weekly
        /monthly
      /history                 # date-wise sales history
      /settings
      layout.tsx
  /api
    /products
    /sales
    /reports
    /upload                    # signed-URL flow for Supabase Storage
/lib
  /prisma.ts                   # singleton Prisma client
  /supabase/{server,client}.ts
  /auth.ts
  /stock.ts                    # the ONLY place that mutates stock
  /utils/{currency,date,sku}.ts
/messages
  en.json
  bn.json
/prisma
  schema.prisma
  /migrations
/public
  manifest.json
  /icons
/components
  /ui                          # shadcn primitives
  /products
  /sales
  /reports
```

## Key Conventions

### Money
- **Always `Decimal`** in the database — never `Float`.
- Serialize Decimal to **string** at the API boundary (JSON has no native decimal; sending as number risks rounding).
- Display format: `৳ 1,250.00` (use `Intl.NumberFormat` with `en-US` numerals to keep digits consistent across locales).

### Time & Timezone
- All timestamps stored as UTC (Postgres default).
- **Display in Asia/Dhaka (UTC+6).**
- Report ranges are computed in Dhaka local time, then converted to UTC for the query:
  - "Today" → `startOfDay(now, 'Asia/Dhaka')` to `endOfDay(now, 'Asia/Dhaka')` → convert to UTC
  - "This month" → `startOfMonth` to `endOfMonth` of the selected date, in Dhaka time
- Use `date-fns-tz` (`zonedTimeToUtc`, `utcToZonedTime`) for conversions. Do not roll your own.

### Stock Mutations
- Centralized in `/lib/stock.ts`. **No other module mutates `Product.stock`.**
- Use Prisma's interactive transactions with `SELECT … FOR UPDATE` (raw query inside the transaction) to lock product rows during sale creation/edit.
- Stock check: reject any operation that would push stock below zero.
- Sale edit flow:
  1. Begin transaction
  2. Read the existing sale items
  3. Reverse: `stock += oldQty` for each item
  4. Apply: `stock -= newQty` for each item (re-check ≥ 0)
  5. Update sale + items
  6. Write audit log
  7. Commit

### Auth & Authorization
- Supabase Auth (email/password) for sessions.
- Use Supabase SSR helpers for server-side session reads. Never trust client-side claims.
- Every API route + server action verifies authentication first.
- Roles (suggested split — confirm before implementing):
  - **OWNER:** everything, including void sales, edit historical sales, change settings, manage users
  - **STAFF:** create sales, manage products. Cannot void or edit past sales.
- Mirror Supabase `auth.users` into the local `User` table on first login (via a server action or DB trigger).

### Images
- Compress on the client (`browser-image-compression`) before upload.
- Upload via signed URL to Supabase Storage bucket `products` (public read).
- Store only the public URL on `Product.imageUrl`. **Never store base64 in the database.**
- On mobile, `capture="environment"` opens the rear camera directly.

### Forms
- `react-hook-form` + `zod` schemas.
- Define the zod schema once, import in both client form and server action — never duplicate validation.
- Server always re-validates. Client validation is UX, not security.

### Invoice Numbering
- Format: `{prefix}-{year}-{6-digit zero-padded counter}` → `INV-2026-000123`
- Generated server-side inside the sale-creation transaction. Use a Postgres sequence or `SELECT MAX(...) FOR UPDATE` pattern to avoid race conditions.

### Search
- Product search is the hottest surface. Use Postgres `ILIKE` for v1. If it gets slow (>5k products), add a `pg_trgm` GIN index on `(name, sku, brand)`.

## i18n Rules (Strict)

| Rule | Applies to |
|---|---|
| Translate | Buttons, labels, headings, error messages, toast text, report titles, navigation, settings labels |
| **Do NOT translate** | Product names, product descriptions, customer names, customer phone numbers, invoice numbers, SKUs, any other DB-stored content |

If a field came out of Prisma, it renders as-is.

## Common Pitfalls — Avoid These

- ❌ Storing money as `Float`. Always `Decimal`.
- ❌ Computing reports in JS by fetching all sales. Aggregate in SQL (`groupBy`, `_sum`).
- ❌ Translating product names. They are data.
- ❌ Letting stock go negative.
- ❌ Editing a sale without reversing the original stock movement first.
- ❌ Trusting client-sent prices/costs without server-side sanity checks (non-negative, within plausible range).
- ❌ Using "last 30 days" for the monthly report. Spec says **calendar month** (1st → last day).
- ❌ Hard-deleting sales or products that have history.
- ❌ Caching authenticated dashboard pages. Use `dynamic = 'force-dynamic'` or appropriate `revalidate`.
- ❌ Mixing locale routing with API routes. Keep `/api/**` outside the `[locale]` segment.
- ❌ Building offline sales support. Don't.

## Development Workflow

```bash
# Setup
pnpm install
pnpm prisma generate
pnpm prisma migrate dev

# Dev
pnpm dev

# Deploy migrations
pnpm prisma migrate deploy
```

## Environment Variables

```
DATABASE_URL=                  # Prisma Postgres
DIRECT_URL=                    # for migrations if using Prisma Accelerate

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # server-only

NEXT_PUBLIC_APP_URL=
```

## UX Principles (Mobile-First)

- Tap targets ≥ 44 × 44 px.
- Avoid hover-only interactions.
- POS search must feel instant. Optimistic UI on sale completion is acceptable; show a clear "Saved" confirmation.
- Confirm destructive actions (void sale, delete product) with a dialog.
- Show clear toasts for success/error.
- Quiet, dense layouts beat marketing-style decoration. This is a daily-use tool — restraint matters more than polish.
- Lazy-load product images on the list page.
- Show an offline indicator the moment the network drops.

## Testing Priorities

Write tests in this order — value goes down sharply after the first three:
1. **Stock mutation helper** (`lib/stock.ts`) — sale create, edit, void. This is where the worst bugs live.
2. **Report aggregation** — daily/weekly/monthly totals, including timezone edge cases (month boundaries at midnight Dhaka).
3. **Invoice number generation** — uniqueness under concurrency.
4. Auth/role guards on API routes.
5. Form validation (zod schemas).

## When in Doubt

- Choose simplicity over cleverness — this is a small-shop tool, not a SaaS platform.
- Prefer server components for data fetching; client components only for interactivity.
- If a feature adds complexity but doesn't directly help a shop manager serve a customer faster, defer it.
- Ask before making schema changes that affect historical sales data.
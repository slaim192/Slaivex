---
name: Slaivex One Architecture
description: Key decisions and patterns for the Slaivex One business management app
---

## Stack
- Frontend: React + Vite artifact at `artifacts/slaivex-one/`, preview path `/`
- Backend: Express API server at `artifacts/api-server/`, port 8080
- DB: PostgreSQL via Drizzle ORM (`lib/db/src/schema/`)
- API client: Orval-generated hooks at `lib/api-client-react/` and Zod schemas at `lib/api-zod/`

## Auth
- Token-based: SHA-256 + static salt `"slaivex_salt_2026"` stored in in-memory Map
- Token store in `artifacts/api-server/src/lib/auth.ts`
- Frontend stores JWT in localStorage via `AuthContext`
- Logout correctly revokes token via `revokeToken()` (fixed in Phase 1)
- **Why:** No session library needed; kept simple for Phase 1; upgrade to bcrypt + Redis for production

## DB Schema
All tables live in `lib/db/src/schema/` with individual files per entity:
users, businesses, categories, suppliers, products, customers, sales, expenses, debts, goals

## Demo credentials
- Email: demo@slaivex.com  Password: demo1234 (Business: Juma General Store, Uganda)

## Design Theme
- Emerald Command Center: emerald #10b981 primary + gold #fbbf24 accents
- Fonts: Cabinet Grotesk (display) + Plus Jakarta Sans (body)
- Dark mode supported

## API Routes
All routes in `artifacts/api-server/src/routes/index.ts`:
/auth, /business, /dashboard, /sales, /products, /categories, /customers, /suppliers, /debts, /expenses, /reports, /goals, /ai

## OpenAPI Spec
`lib/api-spec/openapi.yaml` — codegen produces hooks + Zod schemas
- Removed `format: email` (causes zod.email() error in codegen)
- Changed nullable object `relatedData` to nullable string to avoid zod.looseObject errors

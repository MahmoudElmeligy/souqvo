# SOUQVO (سوقفو)

> Project name: Souqvo (Arabic: سوقفو). Earlier working title: Nova Market.

Multi-vendor e-commerce platform (customer storefront, seller dashboard, admin dashboard, delivery dashboard).
Stack: NestJS + Prisma + PostgreSQL (backend), React + TypeScript + Vite + Tailwind (frontend, upcoming).

> Built step by step with AI-assisted tooling, with tests per phase. Status below is honest.

## Status
| Phase | Status |
|---|---|
| 1 Project setup | Backend, Prisma, Postgres, Docker compose done. Frontend scaffold: not yet |
| 2 Authentication + RBAC | Done, 14 e2e tests passing (real PostgreSQL) |
| 3 Users & Sellers | Done (profiles, addresses, seller apply/verify/approve, per-seller commission), 21 e2e tests total passing |
| 4 Catalog (categories, brands, products, variants, inventory, moderation) | Done, 33 e2e tests total passing |
| 5-16 | Not started |

Not real yet: payment gateway, Redis/BullMQ, Socket.IO, real email provider (mail is logged in dev).

## Run
```
cd backend && npm install
npm run seed    # roles + permissions
npm run dev     # API on :3000, Swagger at /api/docs
npm test
```
Docs (Arabic): `docs/PHASE-2-AUTH-AR.md`.

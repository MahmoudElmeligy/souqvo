# SOUQVO (سوقفو)

> Project name: Souqvo (Arabic: سوقفو). Earlier working title: Nova Market.

Multi-vendor e-commerce platform (customer storefront, seller dashboard, admin dashboard, delivery dashboard).
Stack: NestJS + Prisma + PostgreSQL (backend), React + TypeScript + Vite + Tailwind (frontend, upcoming).

> Built step by step with AI-assisted tooling, with tests per phase. Status below is honest.

## Status
| Phase | Status |
|---|---|
| 1 Project setup | Done (backend + React frontend scaffold) |
| 2 Authentication + RBAC | Done, 14 e2e tests passing (real PostgreSQL) |
| 3 Users & Sellers | Done (profiles, addresses, seller apply/verify/approve, per-seller commission), 21 e2e tests total passing |
| 4 Catalog (categories, brands, products, variants, inventory, moderation) | Done, 33 e2e tests total passing |
| 5 Search (Arabic-aware, filters, sort, facets) | Done |
| 6-8 Cart, checkout with atomic stock reservation, sandbox payment (idempotent), orders | Done, 48 e2e tests total passing |
| Frontend: browse, search, product, cart, checkout, orders, seller + admin dashboards | Working slice, Arabic RTL + English |
| 9 Reviews (moderated, one per user) | Done |
| 10 Wishlist + Compare | Done |
| 11 Coupons (server-side pricing, one per user, race-safe) | Done |
| 12 Shipments + tracking timeline + returns | Done |
| 13 Notifications | Done |
| 14 Support tickets | Done |
| 15 Payouts + audit log + delivery board | Done, 55 e2e tests total passing |
| 16 Catalog expansion: 98 products, 9 categories, 14 brands, deals (compare-at pricing + /deals page + badges) | Done, 55 e2e tests total passing |
| 17 Brand pages, seller storefronts, rotating hero, store descriptions | Done, 57 e2e tests total passing |
| 18 Catalog growth: 150 products, demo banner removed (simulated-payment note kept at checkout) | Done, 57 e2e tests total passing |
| 18 | Not started |

Not real yet: payment gateway (sandbox only, no money moves), Redis/BullMQ, Socket.IO, real email provider (mail is logged in dev).

## Run
```
cd backend && npm install
npm run seed    # roles + permissions
npm run dev     # API on :3000, Swagger at /api/docs
npm test
```
Docs (Arabic): `docs/PHASE-2-AUTH-AR.md`.

## Demo
`npm run seed:demo:local` (backend) loads synthetic data. Public customer account: customer@souqvo.demo (password in the login page). Seller and admin demo accounts are read-only and their credentials are not published. Photos: Unsplash, credits in `docs/IMAGE-CREDITS.md`.
Docs (Arabic): `docs/PHASE-5-8-SEARCH-CART-ORDERS-AR.md`.

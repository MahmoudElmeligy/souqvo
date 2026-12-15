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
| 19 Catalog batch 1: 224 products, licensed photos + credits | Done, 57 e2e tests passing |
| 20 Catalog batch 2: 286 products | Done, 57 e2e tests passing |
| 21 Catalog batch 3: 351 products | Done, 57 e2e tests passing |
| 22 Security: demo staff accounts read-only, no PII reads, neutral no-payment note at checkout | Done, 57 e2e tests passing |
| 23 Catalog batch 4: 451 products, placeholder artwork for new batches | Done, 57 e2e tests passing |
| 24 Catalog batch 5: 552 products, placeholder artwork | Done, 57 e2e tests passing |
| 25 Catalog batch 6: 652 products, placeholder artwork | Done, 57 e2e tests passing |
| 26 Catalog batch 7: 752 products, placeholder artwork | Done, 57 e2e tests passing |
| 27 Security: cross-site request forgery guard on state-changing requests, 6 new tests | Done, 63 e2e tests passing |
| 28 Playwright browser suite (10 tests) seeded from the Jest coverage; fixes it caught: demo buyer could not add an address (checkout blocked), admin/seller routes were login-guarded but not permission-guarded | Done, 63 Jest + 10 Playwright tests passing |
| 29 Admin platform tools: banners, campaigns, editable pages and general settings (models, admin CRUD behind `settings:manage`, public storefront endpoints, admin "content" tab, banner strip on the home page, `/pages/:slug` view) | Done, 69 Jest + 12 Playwright tests passing |
| 30 Seller store settings: `GET/PATCH /seller/store` (name, slug with uniqueness check, description, logo, banner, theme colour) behind `products:manage_own`, audited; seller dashboard form; storefront shows logo, banner and theme colour | Done, 76 Jest + 13 Playwright tests passing |
| 31 Test isolation: every e2e suite truncates the shared database in `beforeAll`, so no suite depends on what another one created | Done, full suite green three runs back to back (76 Jest) |
| 32 Seller withdrawal requests: available balance (delivered earnings minus commission, minus payouts and open requests), `GET/POST /seller/withdrawals`, finance queue at `/admin/withdrawals` with approve/reject/paid in order, audit + notifications, seller dashboard card and admin tab | Done, 82 Jest + 13 Playwright tests passing |
| 33 Delivery board: search over order number, customer, phone, city and tracking; status filters with counts; cards with phone, street and last event | Done, 82 Jest + 15 Playwright tests passing |
| 34 Products without a real photo render a deliberate empty tile (neutral background, outline icon, "بدون صورة") instead of the purple placeholder illustration | Done, 82 Jest + 15 Playwright tests passing |
| 35 Inbound webhook receiver: `POST /webhooks/:provider` verifies an HMAC over the raw body, stores each provider event id once, and shows the deliveries at `GET /admin/webhooks` for staff. No money or order state is touched until the gateway is chosen | Done, 86 Jest + 15 Playwright tests passing |
| 36 Payment state machine and gateway seam: order statuses move only where `src/payments/transitions.ts` allows, payments are recorded once per attempt with the provider's name and receipt, refunds are one-way and finance-only, and `src/payments/gateway.ts` is the single interface a real gateway implements (`PaymentsModule` is the only file that changes) | Done, 93 Jest + 15 Playwright tests passing |
| 37 Security hardening: per-route rate limits on every auth endpoint and the webhook receiver, and an account-level login lockout (8 failures in 15 minutes locks that email, whatever address the attempts come from) with `auth.login_locked` in the audit log | Done, 97 Jest + 15 Playwright tests passing |
| 38 Sessions: each refresh-token family is a session with device, address and last use; `GET /auth/sessions`, `DELETE /auth/sessions/:id` (own only) and `DELETE /auth/sessions` (every other device), all audited; `/account` page lists the devices with a revoke button per row | Done, 102 Jest + 15 Playwright tests passing |
| 39 Empty and error states: one shared Loading / Empty / ErrorState set applied to products, product page (a wrong slug now says so instead of a bare error line), cart, orders, wishlist, notifications, stores, storefront and deals | Done, 102 Jest + 18 Playwright tests passing |
| 40 Mobile layout: every storefront page checked at 390x844 for sideways scrolling, and the pagination rebuilt as first/prev/around/next/last so 750 products no longer push the page 648px wide | Done, 102 Jest + 26 Playwright tests passing |
| 41 Accessibility: every control has a real name (aria-label or label, never a placeholder alone), images declare alt, one h1 per page, visible focus rings and reduced-motion support; a browser audit fails the build on unlabelled controls, missing alt or a wrong heading count | Done, 102 Jest + 37 Playwright tests passing |
| 42 Page weight: the shopping path stays eager and the rest (admin, seller, delivery, orders, checkout, support, compare, wishlist, account, stores) is split into on-demand chunks, and every remaining list image is lazy with async decoding. First-load JS went from 403 kB raw (113 kB gzip) to 257 kB raw (82 kB gzip) | Done, 102 Jest + 37 Playwright tests passing |
| 43 Seller and admin dashboards get the same empty/error treatment: every list (moderation queue, all orders, reviews, coupons, returns, tickets, payouts, withdrawals, seller orders, seller products) shows a spinner while loading, a panel when empty and a retry button on failure | Done |
| 44 Product grid loading skeleton: card-shaped placeholders instead of a spinner, so the first paint does not jump | Done |

## Remaining work that needs an account or spend
These four are deliberately not started: each needs an account, a paid service, or his decision. Costs are rough and worth confirming before signing up.

| Item | Why it needs him | Rough cost |
|---|---|---|
| Real payment gateway | Needs a merchant account and KYC in his name (Paymob or Fawry locally; Stripe does not settle in Egypt) | No monthly fee; per-transaction commission around 2.5-3% |
| Real email provider | Needs an account and a verified sending domain | Resend free tier covers about 3,000 emails/month; paid plans from about $20/month |
| Socket.IO real-time + Redis/BullMQ background jobs | Needs a Redis instance and a host that keeps connections alive | Upstash Redis has a free tier; a Render instance that stays awake is about $7/month |
| Payment and shipping webhooks | The receiver is built (phase 35: signed, idempotent, staff log), but the real thing needs the gateway's signing secret and its payload mapping | No separate cost |

Not real yet: payment gateway (sandbox adapter behind `PaymentGateway`; no money moves), Redis/BullMQ, Socket.IO, real email provider (mail is logged in dev).

The webhook receiver answers `503` until `WEBHOOK_SECRET` is set in the environment, so an unconfigured deploy cannot accept deliveries by accident.

## Security notes
- Auth tokens are Bearer JWTs kept in the SPA's storage, not cookies, so a third-party site cannot ride a logged-in session. On top of that, every state-changing request that carries an `Origin` or `Referer` must come from an allowed frontend origin (`FRONTEND_URL` / `ALLOWED_ORIGINS`, comma-separated); anything else gets 403.
- Demo staff accounts are read-only and cannot read visitor PII (phase 22).
- Login is limited per IP (20/min) and per account (8 failures in 15 minutes locks that email out for the rest of the window, even with the right password). Register, password reset, refresh and the webhook receiver each carry their own limit. Limits are relaxed only when `NODE_ENV=test`, where every request comes from one address.

## Run
```
cd backend && npm install
npm run seed    # roles + permissions
npm run dev     # API on :3000, Swagger at /api/docs
npm test
```

## Browser tests (Playwright)
```
cd frontend
npm install
npx playwright install chromium
npm run test:e2e     # boots its own Postgres + seeded demo data, API and preview build
```
The suite drives the real UI in Arabic RTL: storefront and search, product page, catalogue pagination/sorting/category, the full buyer path (cart, checkout, sandbox payment, order), the neutral no-payment notice, and the demo boundaries (only the customer demo login, no admin dashboard for a customer).
Docs (Arabic): `docs/PHASE-2-AUTH-AR.md`.

## Demo
`npm run seed:demo:local` (backend) loads synthetic data. Public customer account: customer@souqvo.demo (password in the login page). Seller and admin demo accounts are read-only and their credentials are not published. Photos: Unsplash for phases 16-21, credits in `docs/IMAGE-CREDITS.md`.

## Demo images
Catalogue imagery is demo material, not the sellers' real product photos. Phases 16-21 use free-licence stock photos (Unsplash), credited per file in `docs/IMAGE-CREDITS.md` and on the in-app credits page. From phase 23 on, new products use placeholder artwork drawn by the project: a category-tinted tile with the product name and the caption "صورة توضيحية" (illustrative image), so no third-party rights are involved.

Each product stores its own image row (`img` in `backend/prisma/catalog-data/*.json`, served from `frontend/public/images/<slug>.jpg`), so swapping a placeholder for a real photo is a one-line change plus the file.
Docs (Arabic): `docs/PHASE-5-8-SEARCH-CART-ORDERS-AR.md`.

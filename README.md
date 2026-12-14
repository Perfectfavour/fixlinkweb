# FixLink AutoTech

FixLink is currently a **frontend-only, interactive Abuja marketplace demo** for car owners, mechanics, spare-parts sellers, and administrators. Use **Explore demo / Demo workspaces** in the running app to enter a role-specific workspace. No real accounts or marketplace services are connected.

## Run locally

- `pnpm install`
- `pnpm dev` (development server; honors `PORT`, default 3000)
- `pnpm check` / `pnpm test`
- `pnpm build` / `pnpm start`

## Demo behavior and limits

- Listings and sample Abuja sellers are demonstration content. Demo edits use browser `localStorage` on this device only; they are not authoritative records and are not shared with other users/devices. Clearing browser storage resets the demo data.
- Seller applications, part requests, quotations, messages, inventory edits, and order-state changes demonstrate the intended journeys only. Selected files are not uploaded; only filenames may be shown locally.
- Checkout is explicitly sandbox-only. No payment is processed, no funds move, and no seller payout occurs.
- Role switching is a UI demonstration, not access control. Do not enter sensitive or real customer information.

## Later production setup

Backend, durable database records, real registration/login and server-enforced role authorization, seller verification, secure messaging, transactional order/commission/refund/payout handling, and payment-provider integration with server-side verification and webhooks are intentionally deferred until separately approved. The project includes starter Express/tRPC/Drizzle infrastructure, but the marketplace workflows do not currently use it for authoritative business records. Configure and test production secrets, migrations, authentication, and payment credentials before any live launch.

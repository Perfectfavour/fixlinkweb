# FixLink AutoTech

FixLink is a responsive Abuja automotive-parts marketplace frontend for car owners, mechanics, spare-parts sellers, and administrators.

## Run locally

- `pnpm install`
- `pnpm dev` (development server; honors `PORT`, default 3000)
- `pnpm check` / `pnpm test`
- `pnpm build` / `pnpm start`

## Frontend account access

The current frontend has local-only sign-in and registration for UI review. The following four built-in accounts share one password:

| Account | Email | Password |
| --- | --- | --- |
| Car owner | `owner@fixlink.test` | `FixLink123!` |
| Mechanic | `mechanic@fixlink.test` | `FixLink123!` |
| Spare-parts seller | `seller@fixlink.test` | `FixLink123!` |
| Administrator | `admin@fixlink.test` | `FixLink123!` |

These are sample credentials, not secure production accounts. Sign-in state, new registrations, cart, and orders are stored in this browser only. The role gate is client-side UI behavior, not server authorization. Do not use sensitive information. Guests can browse and add products to the cart; checkout prompts for sign-in or registration and retains the cart.

## Production setup still required

The marketplace UI does not yet use backend services for accounts, listings, requests, quotes, messages, inventory or orders. Production requires real authentication, server-enforced account roles, durable database records, secure seller verification and messaging, and transactional order/payment handling with provider verification and webhooks. Payment processing is not connected.

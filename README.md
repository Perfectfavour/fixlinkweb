# FixLink AutoTech

FixLink AutoTech is an Abuja-focused parts-and-services marketplace for car owners, mechanics, spare-parts sellers, and administrators. The React/Vite client uses the Express API for account sessions, listings, orders, service bookings, and Paystack checkout.

**Existing live site:** [fixlinkweb.vercel.app](https://fixlinkweb.vercel.app/). The backend-enabled source is being prepared separately; this branch does not update the production Vercel deployment.

## Local development

1. Install dependencies: `pnpm install`.
2. Set `MONGODB_URI` in a local, untracked `.env` file. Set `MONGODB_DATABASE` if the URI does not select the intended database.
3. Set the payment variables below to Paystack test credentials before testing checkout. Never commit `.env` files.
4. Start with `pnpm dev` (default port 3000). Run `pnpm check`, `pnpm test`, and `pnpm build` for validation.

To create an administrator, run `pnpm admin:create` with `FIXLINK_ALLOW_ADMIN_BOOTSTRAP=true`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` set through a secure environment. The password must be at least 10 characters. The utility refuses to overwrite an existing account and never prints the password.

## Marketplace API

- Authentication: `POST /api/marketplace/auth/register`, `POST /login`, `GET /me`, and `POST /logout`. Passwords use salted scrypt hashes; opaque session tokens are stored as hashes in MongoDB and issued only in an HTTP-only cookie. Seller registrations are pending review; public registration cannot create administrators.
- Catalog/orders/bookings/part requests: `/api/marketplace`. Reads of listings are public; writes and private records require an authenticated session and role checks.
- Payments: `POST /api/marketplace/payments/initialize` creates a Paystack checkout for an owned, pending order; `GET /api/marketplace/payments/verify/:reference` verifies status, reference, NGN currency, and exact amount server-side; `POST /api/marketplace/payments/webhook` verifies the raw-body signature and processes successful events idempotently.
- Readiness: `GET /api/health/ready` pings MongoDB and returns only a generic status.

MongoDB creates indexes lazily on first database use. Sample product listings are inserted on first catalog access if the products collection is empty; no sample users or shared production credentials are seeded.

## Environment variables

Backend (Render or local server):

- `MONGODB_URI` (required): MongoDB connection string; store as a secret.
- `MONGODB_DATABASE` (optional): explicit database name, if absent the URI's database is used.
- `CORS_ORIGIN` (required for separate frontend/backend origins): exact frontend origin, such as `https://your-site.vercel.app`; comma-separated origins are supported. Credentialed requests require the `X-FixLink-Request: 1` header on writes.
- `PAYSTACK_SECRET_KEY` (required for payment initialization and verification): Paystack test or live secret key; store as a secret.
- `PAYSTACK_WEBHOOK_SECRET` (optional): webhook signing secret for timestamped signatures; legacy `x-paystack-signature` HMAC uses `PAYSTACK_SECRET_KEY`.
- `PAYSTACK_CALLBACK_URL` (required for checkout): HTTPS frontend URL that returns to the app, e.g. `https://your-site.vercel.app/cart`.
- `PORT` is provided by Render; the server binds to `0.0.0.0`.

Frontend (Vercel):

- `VITE_API_BASE_URL`: the Render service origin, e.g. `https://your-api.onrender.com`, with no trailing slash. This value is public configuration, not a secret.

The current Vercel-to-Render cookie strategy uses credentialed cross-origin requests, `SameSite=None; Secure` session cookies, and exact CORS allowlisting. Browser privacy restrictions around third-party cookies may affect this split-domain arrangement; using a same-site custom domain or a same-origin Vercel proxy is preferable for production.

## Deployment outline

### Vercel frontend

Import the repository into Vercel, select Vite, set the build command to `pnpm build:static`, output directory to `dist/public`, and configure `VITE_API_BASE_URL`. `vercel.json` supplies the SPA fallback for client-side routes.

### Render backend

Create a Node web service from this repository with build command `pnpm install --frozen-lockfile && pnpm build` and start command `pnpm start`. Add MongoDB and Paystack secrets in Render's environment settings, set `CORS_ORIGIN` to the deployed Vercel origin and `PAYSTACK_CALLBACK_URL` to the frontend callback route, and use `/api/health/ready` as the health check. Configure Paystack to call `https://your-api.onrender.com/api/marketplace/payments/webhook`.

No Vercel or Render deployment has been performed. A live Paystack transaction has not been tested; payment operation requires the provider secrets and callback/webhook configuration above.

## Current limits

Some dashboard modules (for example messaging, quotations, seller review/application evidence, and parts of inventory fulfillment) remain browser-local UI state and are not yet durable backend workflows. Do not treat those screens as persisted production records until connected to server APIs. Backend and frontend code are ready for build/test but still require deployment-specific configuration and end-to-end verification.

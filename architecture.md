# FixLink AutoTech — Architecture & Design

## Product architecture

FixLink is a React 19 + TypeScript/Vite application and Express API. Authentication, products, orders, service bookings, and part requests use MongoDB through the official Node driver. Account passwords are stored as salted scrypt hashes; login creates an opaque random token whose hash is stored in MongoDB and whose value is sent only in an HTTP-only `SameSite=None; Secure` cookie. Browser write requests use an origin allowlist plus a custom request-verification header. Guest cart remains local so it survives registration/login.

Paystack is integrated server-side: the API initializes checkout against a server-created pending order, verifies transaction reference/status/amount/currency before marking payment paid, and accepts signed webhooks with raw-body HMAC verification and idempotent status transitions. `PAYSTACK_SECRET_KEY`, optional `PAYSTACK_WEBHOOK_SECRET`, and HTTPS `PAYSTACK_CALLBACK_URL` are server-only runtime configuration. The integration is not considered live-tested until provider credentials are configured and an end-to-end transaction succeeds.

Deployment is intended to use Vercel for the Vite SPA and Render for the Express API, with MongoDB Atlas (or another MongoDB deployment) for durable storage. Vercel uses `VITE_API_BASE_URL`; Render uses exact-origin credentialed CORS and `/api/health/ready`. Cross-site cookies may be restricted by browser privacy settings; same-site custom domains or a same-origin proxy are preferable. Neither provider deployment has been performed.

Some operational dashboard features—including messaging, quotations, seller review evidence, and parts of inventory/fulfillment—remain browser-local and must not be represented as durable production operations until their APIs are completed. No sample users or known shared production credentials are automatically seeded. Public registration cannot create administrators; the guarded `pnpm admin:create` command provisions an admin only when explicit environment confirmation and strong credentials are supplied.

## Design direction

Three low-frequency style options considered: industrial editorial workshop (0.06); warm Nigerian market journal (0.04); racing telemetry minimalism (0.03). Chosen: **industrial editorial workshop**, while using the user-requested deep green, white, charcoal and light grey.

**Design Movement:** Contemporary automotive editorial, where a trusted parts counter meets a modern industrial journal.

**Core Principles:** Trust is visible in seller verification and fitment details; discovery is faster than browsing market stalls; product photos remain calm and tactile; every primary action says exactly what will happen.

**Color Philosophy:** Deep forest green anchors reliability and Nigerian road-side resilience; soft warm-white surfaces keep parts clear; graphite carries workshop utility; restrained lime highlights action without the loudness of a generic discount marketplace.

**Layout Paradigm:** Broad editorial homepage with asymmetrical image-led hero, horizontal category rail and a wide product shelf; dashboard pages shift to compact navigation and high-density work panels.

**Signature Elements:** A slim lime locator line under active navigation; small vehicle-compatibility chips styled like workshop tags; green seller-verification stamps with a check.

**Interaction Philosophy:** Search-first, low-friction, informative. Keep cart and filter state visible. Confirm meaningful actions before advancing and explain when an action depends on future backend or payment setup.

**Animation:** Quick 160–220 ms fades and short 6 px lifts on cards; respect reduced motion. Avoid parallax, oversized loading animation and motion that hides operational status.

**Typography System:** Inter for navigation/forms/data; a sturdy condensed headline face (Barlow Condensed) for editorial titles, with generous line-height and tabular figures for NGN prices.

**Brand Essence:** Abuja's trusted shortcut from the right spare part to a verified local seller; practical, assured, resourceful.

**Brand Voice:** Clear, useful, mechanic-friendly. Example lines: “Find the right part. Keep the job moving.” “Verified sellers around Abuja, ready when you are.”

**Wordmark & Logo:** Compact chain-link/road-pin monogram followed by a sturdy FixLink wordmark; keep it typographic in HTML with a small custom mark so it remains sharp on mobile.

**Signature Brand Color:** FixLink forest green `#153F35`.

## Structure and runtime

Use the existing WebDev project, not a new scaffold. Main public route is `/`; `/parts` is the parts catalogue; `/mechanics` is the service-provider directory; account dashboards are stateful views within the same React app. Car owners and mechanics are separate account roles: mechanics also retain parts shopping while managing services and incoming requests. Keep the route manifest in sync. Preserve existing starter OAuth/tRPC code where used by the scaffold; the marketplace session system is separately backed by MongoDB. The frontend has a Vercel SPA rewrite in `vercel.json` and a Vite output directory of `dist/public`.

## Assets and responsive behavior

Use the generated managed-storage hero and unbranded sample-part photography. Keep images under `public/` managed URLs and use cover crops only for the wide hero; product photos use contain-style framing. At narrow widths, nav condenses to a menu, filters move into a sheet, product cards remain readable, and dashboard side navigation collapses to a horizontally scrollable rail.

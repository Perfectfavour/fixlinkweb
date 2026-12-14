# FixLink AutoTech — Architecture & Design

## Product architecture
FixLink is a React 19 + TypeScript app served by the initialized Express server, with tRPC and Drizzle/MySQL available for durable domain data The current approved scope is a frontend-only interactive demo: it does not use the available Express/tRPC/Drizzle/MySQL or identity infrastructure for marketplace features. Product seed data and demo-workspace mutations are stored in localStorage; they are intentionally not authoritative records. The frontend uses four sample email/password records stored in the client bundle, and browser-local session state to select a buyer, seller or admin account view. This is UI simulation, not authentication or access control. Guests can browse and add products; checkout requires local sign-in or registration. Real registration/authentication, server-enforced roles and durable marketplace records are deferred until separately approved.

No Paystack credentials are configured. Checkout is explicitly a local sandbox walkthrough, not a real financial transaction. Production payment requires a Nigerian provider, server-side payment initialization/verification or webhook, durable payment/order references, idempotency, and commission/payout accounting before orders can be marked paid.

## Design direction
Three low-frequency style options considered: industrial editorial workshop (0.06); warm Nigerian market journal (0.04); racing telemetry minimalism (0.03). Chosen: **industrial editorial workshop**, while using the user-requested deep green, white, charcoal and light grey.

**Design Movement:** Contemporary automotive editorial, where a trusted parts counter meets a modern industrial journal.

**Core Principles:** Trust is visible in seller verification and fitment details; discovery is faster than browsing market stalls; product photos remain calm and tactile; every primary action says exactly what will happen.

**Color Philosophy:** Deep forest green anchors reliability and Nigerian road-side resilience; soft warm-white surfaces keep parts clear; graphite carries workshop utility; restrained lime highlights action without the loudness of a generic discount marketplace.

**Layout Paradigm:** Broad editorial homepage with asymmetrical image-led hero, horizontal category rail and a wide product shelf; dashboard pages shift to compact navigation and high-density work panels.

**Signature Elements:** A slim lime locator line under active navigation; small vehicle-compatibility chips styled like workshop tags; green seller-verification stamps with a check.

**Interaction Philosophy:** Search-first, low-friction, informative. Keep cart and filter state visible. Confirm irreversible-looking demo steps before advancing and show when an action is local-only.

**Animation:** Quick 160–220 ms fades and short 6 px lifts on cards; respect reduced motion. Avoid parallax, oversized loading animation and motion that hides operational status.

**Typography System:** Inter for navigation/forms/data; a sturdy condensed headline face (Barlow Condensed) for editorial titles, with generous line-height and tabular figures for NGN prices.

**Brand Essence:** Abuja's trusted shortcut from the right spare part to a verified local seller; practical, assured, resourceful.

**Brand Voice:** Clear, useful, mechanic-friendly. Example lines: “Find the right part. Keep the job moving.” “Verified sellers around Abuja, ready when you are.”

**Wordmark & Logo:** Compact chain-link/road-pin monogram followed by a sturdy FixLink wordmark; keep it typographic in HTML with a small custom mark so it remains sharp on mobile.

**Signature Brand Color:** FixLink forest green `#153F35`.

## Structure and runtime
Use the existing web-db-user project, not a new scaffold. Main public route is `/`; dashboards are stateful workspaces within the same React app for the demo. Do not add a second static server or framework. Sample state is versioned in localStorage and should survive reload. Add the route manifest before the first dev start. Preserve starter OAuth code and the existing database connection pool.

## Assets and responsive behavior
Use the generated managed-storage hero and unbranded sample-part photography. Keep images under `public/` managed URLs and use cover crops only for the wide hero; product photos use contain-style framing. At narrow widths, nav condenses to a menu, filters move into a sheet, product cards remain readable, and dashboard side navigation collapses to a horizontally scrollable rail.

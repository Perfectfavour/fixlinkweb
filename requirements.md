# FixLink AutoTech — Frontend Product Requirements

## Product
FixLink AutoTech is an Abuja-focused parts-and-services marketplace. Car owners source spare parts and find mechanics; mechanics can buy parts and offer repair services; spare-parts sellers list and fulfil parts; administrators oversee marketplace operations. The frontend should feel like a complete marketplace, while its data and account flows remain placeholder-only until backend work is separately approved.

## Users and account access
- Four distinct account types: car owner, mechanic, spare-parts seller, and administrator.
- Car owners and mechanics both have parts-shopping capabilities, but separate dashboards and primary journeys. Car owners focus on parts, service discovery, bookings, and orders. Mechanics focus on service listings, incoming service requests, and their parts orders.
- Spare-parts sellers manage listings, stock, buyer requests, quotations, messages, and order fulfilment. Administrators manage seller review, listings, transaction records, commission settings, and reported issues.
- Visitors may browse listings and add parts to a cart. Checkout requires sign-in or registration. Preserve the cart across the account gate and resume checkout afterward.
- Four built-in frontend account records use a shared password for role-specific journey review. Credentials are communicated outside the product UI and must not be displayed in the website or project README.
- Current accounts, registration, orders, requests, service bookings, inventory, and messages are browser-local placeholders. They are not real authentication, authorization, durable records, or provider-verified transactions. Full backend, identity, and persistence implementation is deferred until separately approved.

## Marketplace journeys
- Home, Abuja-focused parts catalogue search/filter/sort, product details, seller contact, and cart quantity controls.
- Car owners can discover mechanics in a public directory, filter by Abuja location/specialty, inspect listed services, and request service appointments.
- Mechanics have a distinct account dashboard with their services and incoming service requests, while retaining the ability to browse and buy spare parts.
- A completed frontend order confirmation recommends mechanics whose service categories match the purchased parts (for example, brake parts surface brake specialists) and offers a direct service-request path.
- Car owners can request hard-to-find parts; sellers can submit quotations; buyers can review quotations and message sellers.
- Checkout supports pickup or seller delivery selection, order review, and a clear payment-not-connected notice. Orders are frontend records only; no real payment or paid state may be implied.
- Seller onboarding, listing/inventory controls, and fulfilment statuses; admin review and moderation surfaces.
- Responsive navigation, profiles, notifications, and complete empty, success, and error states.

## Product and transaction safeguards
- Display money in NGN. Keep order totals, fees, seller payout, refunds, and cancellations distinct when those flows are added.
- Do not assume commission or payout policy. Commission configuration belongs to the administrator.
- Never represent frontend order placement as a verified payment. Payment processing and payment verification are not connected.
- Use illustrative Abuja parts, providers, ratings, and availability. Do not claim independent verification or real-world availability unless a future service verifies it.

## Out of scope for this frontend phase
Native iOS/Android, AI/image recognition, automated fitment integrations, delivery fleet management, loyalty, subscriptions, advanced analytics, and backend/authentication/payment implementation.

## Acceptance
Responsive on mobile, tablet, and desktop. The distinct car-owner, mechanic, seller, and admin account journeys work; logout works; mechanics are searchable and bookable; mechanic requests are visible in the mechanic account; guests can add to cart but must authenticate before checkout, with cart and checkout preserved; successful part orders show category-matched mechanics; no login credentials or demo-workspace framing appear in the product UI. Type checks, tests, build, route-manifest JSON/HTTP validation, and account/checkout/service smoke tests pass.

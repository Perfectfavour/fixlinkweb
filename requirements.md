# FixLink AutoTech — Frontend Product Requirements

## Product
FixLink AutoTech is an Abuja-focused parts-and-services marketplace. Car owners source spare parts and find mechanics; mechanics can buy parts and offer repair services; spare-parts sellers list and fulfil parts; administrators oversee marketplace operations. The frontend should feel like a complete marketplace, while its data and account flows remain placeholder-only until backend work is separately approved.

## Users and account access
- Four distinct account types: car owner, mechanic, spare-parts seller, and administrator.
- Car owners and mechanics both have parts-shopping capabilities, but separate dashboards and primary journeys. Car owners focus on parts, service discovery, bookings, and orders. Mechanics focus on service listings, incoming service requests, and their parts orders.
- Spare-parts sellers manage listings, stock, buyer requests, quotations, messages, and order fulfilment. Administrators manage seller review, listings, transaction records, commission settings, and reported issues.
- Visitors may browse listings and add parts to a cart. Checkout requires sign-in or registration. Preserve the cart across the account gate and resume checkout afterward.
- Account credentials are never displayed in the product UI or public documentation. Registration and login use the MongoDB-backed auth API, salted password hashes, opaque hashed sessions in HTTP-only cookies, and server-enforced account roles. Administrator signup is not public; administrators are provisioned with the guarded CLI bootstrap tool.
- Guest cart state remains browser-local and is preserved through the login gate. Accounts and server-side records are stored in MongoDB. Sessions and server records are not replaced by browser-local passwords.

## Marketplace journeys
- Home, Abuja-focused parts catalogue search/filter/sort, product details, seller contact, and cart quantity controls.
- Car owners can discover mechanics in a public directory, filter by Abuja location/specialty, inspect listed services, and request service appointments.
- Mechanics have a distinct account dashboard with their services and incoming service requests, while retaining the ability to browse and buy spare parts.
- A completed frontend order confirmation recommends mechanics whose service categories match the purchased parts (for example, brake parts surface brake specialists) and offers a direct service-request path.
- Car owners can request hard-to-find parts; sellers can submit quotations; buyers can review quotations and message sellers.
- Checkout supports pickup or seller delivery selection, creates a server-side pending order, redirects to Paystack, and marks the order paid only after backend verification of status, reference, NGN currency, and exact amount or a valid webhook. Payment availability depends on securely configured provider credentials and callback/webhook URLs.
- Seller onboarding, listing/inventory controls, and fulfilment statuses; admin review and moderation surfaces.
- Responsive navigation, profiles, notifications, and complete empty, success, and error states. On phone-width screens, product-card lists use one column; interface text remains comfortably readable (14px body where practical, 13px minimum for supporting text, with display headings retaining their hierarchy).

## Product and transaction safeguards
- Display money in NGN. Keep order totals, fees, seller payout, refunds, and cancellations distinct when those flows are added.
- Do not assume commission or payout policy. Commission configuration belongs to the administrator.
- Never represent a redirect alone as successful payment. Payment is confirmed only from server-side provider verification or a verified webhook. Paystack live/test keys must remain server-only.
- Use illustrative Abuja parts, providers, ratings, and availability. Do not claim independent verification or real-world availability unless a future service verifies it.

## Deployment and remaining work
- Frontend deployment is planned for Vercel; backend deployment is planned for Render. Neither deployment is complete. Cross-origin cookies require credentialed CORS, exact frontend origin allowlisting, and secure cookie support; a same-site custom domain or same-origin proxy is preferable where possible.
- MongoDB authentication, seeded catalog listing reads, pending-order creation, Paystack checkout initialization/verification, and signed webhook handling are implemented. No live Paystack transaction has been tested until credentials are configured.
- Messaging, quotations, seller-application evidence/review, some inventory/fulfillment controls, and some dashboard records still use browser-local UI state and are not yet durable backend workflows.

## Out of scope
Native iOS/Android, AI/image recognition, automated fitment integrations, delivery fleet management, loyalty, subscriptions, and advanced analytics.

## Acceptance
Responsive on mobile, tablet, and desktop. The distinct car-owner, mechanic, seller, and admin account journeys work; logout works; mechanics are searchable and bookable; mechanic requests are visible in the mechanic account; guests can add to cart but must authenticate before checkout, with cart and checkout preserved; successful part orders show category-matched mechanics; no login credentials or demo-workspace framing appear in the product UI. Type checks, tests, build, route-manifest JSON/HTTP validation, and account/checkout/service smoke tests pass.

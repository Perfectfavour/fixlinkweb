# FixLink AutoTech — First Release Requirements

## Product
A responsive web marketplace connecting mechanics, car owners and verified spare-parts sellers in Abuja, Nigeria. Primary outcomes: find and compare parts, contact sellers, request unavailable items, buy through checkout and follow orders.

## Users and access
- Account types: mechanic, car owner and seller. Admin is a protected role.
- Current phase is a frontend-only demo: no registration, login, backend API or real marketplace accounts. Provide clear role-specific demo entry points for car owners, mechanics, spare-parts sellers and administrators.
- Public visitors can browse and add products to a cart. A sign-in or registration gate is required before checkout and preserves the cart. Four local sample accounts (car owner, mechanic, seller, administrator) use one shared password to open their corresponding account views; logout returns to the public state. This client-only session is for UI review and is not secure authentication. Real authentication, authorization and durable data are deferred until separately approved.
- Only approved sellers may publish active listings. Admin can review sellers and moderate listings.

## First-release flows
- Homepage, Abuja-focused catalogue search/filter/sort, product details and seller contact.
- Buyer part requests and seller quotations; buyer and seller dashboards; basic message composer.
- Cart quantity controls, pickup/delivery choice, order review and an explicitly labelled sandbox checkout only. A successful sandbox simulation must not be represented as a real payment.
- Seller listing/inventory controls and order fulfilment statuses.
- Admin seller review, listing moderation, order/transaction visibility and configurable commission records.
- Profile and notification surfaces; usable empty, loading, success and error states.

## Product and payment safeguards
- Money in NGN; distinguish order total, platform commission, fees, seller payout, refunds and cancellation.
- Do not assume a commission rate or payout schedule. Commission configuration belongs to the administrator.
- Never mark a real order paid before provider-side verification. No live payment keys are configured; clearly label sandbox-only checkout.
- Use realistic but illustrative Abuja sample listings; do not imply seller verification or commercial availability is independently confirmed.

## Out of scope
Native iOS/Android, image-recognition/AI, automated fitment integrations, third-party delivery fleet management, loyalty, subscriptions, recommendations and advanced analytics.

## Acceptance
Responsive in mobile/tablet/desktop; primary navigation, searches, controls, forms, dashboards and demo journeys work; main buyer, seller and admin paths are smoke-tested; project/setup notes clearly state demo-mode boundaries and payment limitations.

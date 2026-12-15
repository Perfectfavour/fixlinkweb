# FixLink AutoTech

FixLink AutoTech is an Abuja-focused marketplace for car owners, mechanics, spare-parts sellers, and administrators. Backend services and persistent accounts are planned for a later phase.

**Live site:** [fixlinkweb.vercel.app](https://fixlinkweb.vercel.app/)

## Features

- Browse and filter auto parts, manage a cart, and try the checkout flow.
- Discover mechanics and create service requests.
- Explore buyer, mechanic, seller, and administrator dashboards.
- Create local product listings and submit demo seller applications.

## Run locally

Install [Node.js](https://nodejs.org/) and pnpm, then run:

```sh
pnpm install
pnpm dev
```

Vite prints the local development URL after startup. Other available commands:

```sh
pnpm check    # TypeScript validation
pnpm test     # Run Vitest (there are currently no test files)
pnpm build    # Create the production site in dist/
pnpm preview  # Preview the production build
```

## Demo data and limitations

The current build uses browser-side demo behavior for authentication and marketplace activity. Some demo state is saved in browser local storage; durable accounts and marketplace records will be connected when backend services are added. This is not real authentication or payment processing. File inputs do not upload files.

Clear this site's local storage in your browser to reset locally saved demo state.

## Images and deployment

Placeholder images are bundled in `client/public/images/`; the image sources and credits are listed in `client/public/images/credits.txt`. No external image service is needed at runtime.

The production build is a static site in `dist/`. When deploying to a static host, configure it to serve `index.html` for app routes so client-side navigation works on direct visits and refreshes.

# Angular QR Code Restaurant [![CI](https://github.com/delitamakanda/angular-qrcode-restaurant/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/delitamakanda/angular-qrcode-restaurant/actions/workflows/ci.yml)

Angular application for restaurant ordering via QR code. The project simulates the main customer journey: choosing an order mode, browsing the menu, customizing a product, reviewing the cart, submitting checkout information, and confirming an order, with a mock API available locally or through Cloudflare Pages Functions.

## QRCODE

<img src="angular-qrcode-restaurant-1024.png" alt="QR code vers https://angular-qrcode-restaurant.pages.dev/store/demo/welcome" width="200" height="200">

Regénérer le QR code localement (sans service tiers) : `npm run qrcode` (ou `npm run qrcode -- <url>` pour une autre URL).

## Features

- restaurant landing page with order mode selection (`dine_in`, `take_away`, `delivery`)
- product catalog with category filtering and search
- product customization with modifier groups and options
- cart management and total calculation
- checkout flow with customer details, payment method, and coupon code
- order confirmation with access to the tracking page
- mock API backed by `mock-api/db.json` and exposed under `/api/*`

## Demo

<img src="docs/demo/demo.gif" alt="Animated customer journey on mobile: welcome page, dine-in choice, menu, Classic Milk Tea customization, cart, checkout, order confirmation and order tracking" width="360" height="799">

Regenerate it with `npm run demo` (starts the app and mock API if needed, records the journey with Playwright and converts it with `ffmpeg`, which must be installed; orders are stubbed, `mock-api/db.json` is never modified).

## Screenshots

Customer journey on mobile (Pixel 7 viewport, `demo` store):

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-welcome.png" alt="Welcome page with the dine-in, take-away and delivery order mode buttons" width="200" height="433"><br>Welcome</td>
    <td align="center"><img src="docs/screenshots/02-menu.png" alt="Menu page listing products by category with add-to-cart buttons" width="200" height="433"><br>Menu</td>
    <td align="center"><img src="docs/screenshots/03-product-customization.png" alt="Product customization dialog for a Classic Milk Tea with size, sugar and ice options" width="200" height="433"><br>Customization</td>
    <td align="center"><img src="docs/screenshots/04-cart.png" alt="Cart sheet showing the selected Classic Milk Tea and the checkout button" width="200" height="433"><br>Cart</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-checkout.png" alt="Checkout form with customer name, phone number and payment method" width="200" height="433"><br>Checkout</td>
    <td align="center"><img src="docs/screenshots/06-order-confirmation.png" alt="Order confirmation page with the order number and a link to track the order" width="200" height="433"><br>Confirmation</td>
    <td align="center"><img src="docs/screenshots/07-order-tracking.png" alt="Order tracking page with the order status timeline" width="200" height="433"><br>Tracking</td>
    <td></td>
  </tr>
</table>

Regenerate them with `npm run screenshots` (starts the app and mock API if needed; orders are stubbed, `mock-api/db.json` is never modified).

## Tech stack

- Angular 21 with standalone components
- Angular Signals for application state
- Taiga UI for part of the interface
- `json-server` for the local mock API
- Cloudflare Pages Functions to serve the frontend and mock API from one project

## Repository structure

```text
.
├── functions/api/[[path]].ts   # Cloudflare Pages-compatible mock API
├── mock-api/                   # local data and json-server configuration
├── public/                     # static files (_redirects, images...)
└── src/app/                    # Angular application
```

## Architecture Diagram

```mermaid
flowchart LR
    B[Customer browser]
    A[Angular app<br/>src/app]
    P[Cloudflare Pages Function<br/>functions/api/#91;#91;path#93;#93;.ts]
    M[Local mock API<br/>mock-api/db.json]

    B -->|HTTP| A
    A -->|/api/*| P
    P -->|read/write demo data| M
```

## Prerequisites

- Node.js 20+
- npm 11+

## Installation

```bash
npm ci
cd mock-api && npm ci
```

## Run locally

1. Start the mock API in a first terminal:

   ```bash
   cd mock-api
   npm start
   ```

2. From the project root, start the Angular application in a second terminal:

   ```bash
   npm start
   ```

3. Open `http://localhost:4200/`.

The Angular dev server proxies `/api` requests to `http://localhost:3000` through `proxy.conf.json`.

## Available flow

The default route redirects to:

```text
/store/demo/welcome
```

Main routes:

- `/store/:storeId/welcome`
- `/store/:storeId/menu`
- `/store/:storeId/cart`
- `/store/:storeId/checkout`
- `/store/:storeId/confirmation/:orderId`
- `/store/:storeId/tracking/:orderId`

## Mock data and API

Demo data is defined in `mock-api/db.json`.

Available resources:

- `GET /api/stores/:id`
- `GET /api/categories?store_id=demo&sort=sort_order`
- `GET /api/menus?store_id=demo`
- `GET /api/menus/:id`
- `GET /api/groups?menu_item_id=...`
- `GET /api/options?group_id=...`
- `GET /api/orders/:id`
- `POST /api/orders`

- `GET /api/<stores|categories|menus|groups|options|promotions>/:id` and the matching list endpoints

> Orders created locally are kept in memory only while the mock process is running.

### Local vs deployed parity

The Cloudflare Function (`functions/api/_handler.ts`, wrapped by `functions/api/[[path]].ts`) bundles `db.json` at build time: **any change to `mock-api/db.json` only shows up on Cloudflare Pages after a new deployment**. The service worker may also keep `/api/categories` (24h) and `/api/menus` (1h) responses; unregister it or clear site data to rule out stale cache.

#### Order persistence (Cloudflare D1)

On Cloudflare, `POST /api/orders` is stored in a D1 database bound as `ORDERS_DB` (`wrangler.toml`); the seed orders from `db.json` stay readable and are merged with the persisted ones. Without the binding (tests, `wrangler pages dev` without config) the Function falls back to in-memory storage. One-time setup by a maintainer:

```bash
npx wrangler d1 create angular-qrcode-restaurant-orders   # copy the database_id into wrangler.toml and uncomment the [[d1_databases]] block
npx wrangler d1 migrations apply angular-qrcode-restaurant-orders --remote
npx wrangler d1 migrations apply angular-qrcode-restaurant-orders --local   # for `wrangler pages dev`
```

#### Real-time order tracking (WebSocket + Durable Object)

The tracking page opens a WebSocket on `GET /api/orders/:id/ws` and falls back to HTTP polling (5 s, capped backoff) when it fails, closes early or receives a malformed message. **`json-server` does not support WebSockets**, so locally (`npm start`) the app polls directly (`ORDER_SOCKET_ENABLED: false` in `src/environments/environment*.ts`) instead of logging a failed handshake; that gap is intentional.

On Cloudflare, one `OrderRoom` Durable Object per order keeps the latest order and broadcasts it to every connected client (`workers/order-room/`). A Pages Function cannot define a Durable Object class, so it is a separate Worker, deployed **before** Pages. The `ORDER_ROOM` binding is commented out in `wrangler.toml` (like `ORDERS_DB`); without it `/api/orders/:id/ws` answers `501` and clients poll.

```bash
npx wrangler deploy --config workers/order-room/wrangler.toml   # then uncomment [[durable_objects.bindings]] in wrangler.toml
npx wrangler pages secret put ORDER_STATUS_TOKEN                  # required to change order statuses
curl -X POST -H "Authorization: Bearer $TOKEN" -d '{"status":"preparing"}' https://<site>/api/orders/<id>/status
```

Every status change (`PATCH /api/orders/:id` and `POST /api/orders/:id/status`) follows the same path: authenticate, validate the transition, **persist**, then broadcast to the room.

- Transitions are strictly the next step of `pending → accepted → preparing → ready → completed`, or `cancelled` from any non-final status. A forbidden transition (including from `completed`/`cancelled`, or to the same status) answers `409`, an unknown status `400`, an unknown order `404`. The table lives in `functions/api/_order-status.ts`; `order.constants.spec.ts` fails if the client copy diverges.
- In deployment (as soon as `ORDERS_DB`, `ORDER_ROOM` or `ORDER_STATUS_TOKEN` is bound) writes require `Authorization: Bearer $ORDER_STATUS_TOKEN`: `401` for a wrong token, `403` when the secret is not set (fail closed). The secret is never embedded in the Angular bundle, so the deployed dashboard is read-only (it shows a "read-only" message) until an access layer (e.g. Cloudflare Access in front of `/admin`) is configured; this is not part of this repo yet. Locally (no binding) writes stay open.
- A broadcast failure after persistence is logged and ignored (`200`): the database is the source of truth, and the room is re-synced from it on every WebSocket connection, so WebSocket and polling clients see the same status.
- Parity gap: json-server cannot refuse invalid transitions (`409`) or authenticate; locally only the dashboard's own client-side checks apply.

To compare both environments (needs `jq`, mock API running on `:3000`):

```bash
for q in "categories?store_id=demo&_sort=sort_order" "menus?store_id=demo"; do
  diff <(curl -s "http://localhost:3000/$q" | jq -S .) \
       <(curl -s "https://angular-qrcode-restaurant.pages.dev/api/${q/_sort/sort}" | jq -S .) && echo "OK $q"
done
```

`src/app/core/api/api-parity.spec.ts` checks the Function against `db.json` for every request issued by `core/api`.

## Useful commands

```bash
npm start                     # start the Angular frontend
npm run format               # format files with Prettier
npm run format:check         # check formatting with Prettier
npm run build                 # create a production build
npx ng test --watch=false     # run Angular/Vitest unit tests
npm run screenshots           # regenerate the README screenshots in docs/screenshots
```

## Agentic workflow

Issues are used as specs: a Claude agent refines them into specifications, implements one ticket at a time and opens a pull request for human review, while a GitHub Project board is kept in sync. See [docs/agentic-workflow.md](docs/agentic-workflow.md) for the lifecycle, labels and one-time setup.

## Deploy to Cloudflare Pages

The repository is ready to serve both the frontend and the mock API from a single Cloudflare Pages project.

- **Build command**: `npm run build`
- **Build output directory**: `dist/angular-qrcode-restaurant/browser`
- **Function**: `functions/api/[[path]].ts`
- **Redirects**: `public/_redirects`

## Additional resources

- Angular CLI: <https://angular.dev/tools/cli>
- Cloudflare Pages Functions: <https://developers.cloudflare.com/pages/functions/>

# Bechedaw.com — Server

Backend API for **Bechedaw.com**, a role-based community marketplace for buying and selling pre-owned goods. The server stores marketplace data in MongoDB, verifies BetterAuth-issued JWTs, enforces role-based access, processes Stripe Checkout payments, and serves AI product recommendations through the Google Gemini API.

This repository contains the Express API only. The Next.js frontend in the client repository calls this API under `/api/v1`.

## Live API

Client	https://assignment-ten-client-xi.vercel.app
Server	https://assignment-ten-server-ruhulamin1.vercel.app


## Repositories

| Part | Repository |
|---|---|
| Server | https://github.com/ruhulaminislam/assignment-10-server |
| Client | https://github.com/ruhulaminislam/assignment-10-client |

## Implemented Features

### Listings

- Public listing browse with server-side search, category, price range, condition, location filter, sorting (`price_asc`, `price_desc`, `newest`, `popular`), and pagination.
- Public listing details by ID.
- Seller listing management: list own listings, create, update, and delete own listings. Ownership and sold-status checks run in the service layer.
- Admin moderation: list all listings, approve/reject via status update, toggle featured state, and delete any listing.

### Categories

- Public popular categories endpoint (used by the home page).
- Category list endpoint with optional authentication. Admin callers receive all categories; other callers receive active categories only.
- Admin create, update, and delete.

### Users, sellers, and applications

- Profile update for the signed-in user.
- Seller business profile update (approved sellers only).
- Admin user list, seller list, single user detail with order summary, ban/unban, promote user to seller, and seller registration status update.
- Seller application flow: submit an application, read own application, admin application list, and admin approve/reject with a review note.

### Orders

- Buyers create orders for a listing with a shipping address.
- Order statuses: `pending`, `confirmed`, `shipped`, `delivered`, `cancelled`, `refunded`.
- Payment statuses are tracked separately: `unpaid`, `paid`, `failed`, `refunded`.
- Buyer order list and order detail.
- Seller sales list.
- Admin order list with search, status, payment status, date range, and pagination.
- Order status update with role and transition checks.

### Payments (Stripe)

- Stripe Checkout session creation for an order. The amount is read from the database, not from the client.
- Checkout session status lookup.
- Stripe webhook handling with raw-body signature verification, mounted before the JSON body parser.
- Payment records for buyer, seller, and admin views, payment detail, and admin refunds.
- Payment handlers update order payment status and listing state.

### Reviews

- Public testimonials endpoint.
- Public seller review list.
- Buyers submit a review against a delivered order, once per order.
- Buyer review list, admin review list, and admin review deletion.

### Wishlist

- Read, add, and remove wishlist items. The wishlist is stored as a `Listing` reference array on the user document.

### AI assistant

- `POST /api/v1/assistant/chat` sends the conversation to Google Gemini and returns listing recommendations taken from real marketplace search results.

### Analytics

- User, seller, and admin dashboard overview endpoints. Statistics are produced with MongoDB aggregation pipelines.

### Cross-cutting

- JWT verification with `jose` against the BetterAuth JWKS endpoint.
- Role guards for `user`, `seller`, and `admin`; the `seller` guard also requires `sellerStatus = approved`.
- Banned accounts are rejected during authentication.
- Central error class (`AppError`) and a global error handler; async controllers are wrapped with `catchAsync`.
- CORS enabled on the Express app.
- MongoDB connection is established lazily on `server.ts` startup and on each `/api/v1` request.

## Tech Stack

| Area | Technology |
|---|---|
| Runtime | Node.js, TypeScript (ESM) |
| Framework | Express 5 |
| Database | MongoDB with Mongoose |
| Authentication | BetterAuth JWT verified with `jose` (remote JWKS) |
| Payments | Stripe |
| AI | Google Gemini via `@google/genai` |
| Dev tooling | `tsx`, `nodemon`, `tsc` |

### npm packages

**Dependencies**

- `@google/genai`
- `cors`
- `dotenv`
- `express`
- `jose`
- `mongodb`
- `mongoose`
- `stripe`

**Dev dependencies**

- `@types/cors`
- `@types/express`
- `@types/node`
- `nodemon`
- `tsx`
- `typescript`

## Project Structure

```
assignment_ten_server/
├── src/
│   ├── server.ts                 # Entry point: connect DB, start listener
│   ├── app.ts                    # Express app, middleware, webhook, route mounting
│   ├── config/
│   │   ├── db.ts                 # Mongoose connection and index initialization
│   │   ├── env.ts                # Environment variable loading and validation
│   │   └── stripe.ts             # Shared Stripe client
│   ├── errors/
│   │   └── AppError.ts           # Error class with HTTP status code
│   ├── middlewares/
│   │   ├── authenticate.ts       # Required JWT authentication
│   │   ├── authenticateOptional.ts # Optional authentication
│   │   ├── authorize.ts          # Role and seller-approval guard
│   │   └── globalErrorHandler.ts # Central error response handler
│   ├── modules/                  # Feature modules
│   │   ├── analytics/
│   │   ├── assistant/
│   │   ├── categories/
│   │   ├── listings/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── reviews/
│   │   ├── seller-applications/
│   │   ├── test/
│   │   ├── users/
│   │   └── wishlist/
│   ├── routes/
│   │   └── index.ts              # Registers all modules under /api/v1
│   ├── types/
│   │   └── express.d.ts          # Express Request.user type extension
│   └── utils/
│       └── catchAsync.ts         # Async controller wrapper
├── tsconfig.json
└── package.json
```

Each module folder follows the same pattern: `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.interface.ts`, and `*.model.ts` where the module owns a collection.

## Installation

```bash
cd assignment_ten_server
npm install
```

Create a `.env` file in `assignment_ten_server/` with the variables listed in [Environment Variables](#environment-variables). All variables marked **required** are read at startup, and the server exits or throws when they are missing.

## Commands

```bash
# Development (nodemon + tsx, watches src)
npm run dev

# Type-check only
npm run type-check

# Compile TypeScript to dist/
npm run build

# Run the compiled build
npm start
```

- `npm run dev` starts the API with `tsx` and restarts on changes in `src`.
- `npm run type-check` runs `tsc --noEmit`.
- `npm run build` compiles to `dist/`.
- `npm start` runs `node dist/server.js`. Run `npm run build` first.
- There is **no test script**. `npm test` only prints `Error: no test specified` and exits with a failure code.

## Environment Variables

Do not commit real values. `.env` is ignored by `.gitignore`.

| Name | Required | Description |
|---|---|---|
| `PORT` | No | Port for the HTTP listener. Defaults to `5000`. |
| `NODE_ENV` | No | `development`, `production`, or `test`. Defaults to `development`. |
| `DATABASE_URL` | Yes | MongoDB connection string. |
| `BETTER_AUTH_URL` | Yes | Base URL of the BetterAuth instance. The server fetches JWKS from `${BETTER_AUTH_URL}/api/auth/jwks`. |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key used by the Stripe client. |
| `STRIPE_WEBHOOK_SECRET` | Yes | Signing secret used to verify Stripe webhook events. |
| `CLIENT_URL` | No | Client origin used for Stripe Checkout `success_url` and `cancel_url`. Defaults to `http://localhost:3000`. |
| `GEMINI_API_KEY` | Yes | Google Gemini API key. The assistant module throws at startup when it is missing. |
| `GEMINI_AI_MODEL` | Yes | Gemini model name used by the assistant module. The module throws at startup when it is missing. |

## API

**Base URL (local):** `http://localhost:5000`
**Base path:** `/api/v1`

Health check outside the versioned router:

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Public | Returns `{ success: true, message: "Express TypeScript API is running" }`. |
| GET | `/api/v1/test` | Public | Test route for the API setup. |

### Listings — `/api/v1/listings`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Public | Browse approved or active listings with query filters: `search`, `category`, `minPrice`, `maxPrice`, `condition`, `location`, `sort`, `page`, `limit`. |
| GET | `/:id` | Public | Listing details. |
| GET | `/my` | Seller (approved) | Listings owned by the caller. |
| GET | `/admin` | Admin | All listings regardless of status. |
| POST | `/` | Seller (approved) | Create a listing. |
| PATCH | `/:id` | Seller (approved) | Update own listing. |
| PATCH | `/:id/status` | Admin | Approve or reject a listing. |
| PATCH | `/:id/feature` | Admin | Toggle the featured flag. |
| DELETE | `/:id` | Seller (owner, not sold) or Admin | Delete a listing. |

### Categories — `/api/v1/categories`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/popular` | Public | Popular categories. |
| GET | `/` | Public / Optional auth | Active categories; admins receive all categories. |
| POST | `/` | Admin | Create a category. |
| PATCH | `/:id` | Admin | Update a category. |
| DELETE | `/:id` | Admin | Delete a category. |

### Users — `/api/v1/users`

| Method | Path | Access | Description |
|---|---|---|---|
| PATCH | `/me` | Authenticated | Update own profile. |
| PATCH | `/me/seller-profile` | Seller (approved) | Update seller business profile. |
| GET | `/` | Admin | User list. |
| GET | `/sellers` | Admin | Seller list. |
| GET | `/:id` | Admin | User detail with order summary. |
| PATCH | `/:id/ban` | Admin | Ban or unban a user. |
| PATCH | `/:id/promote` | Admin | Promote a user to seller. |
| PATCH | `/:id/seller-status` | Admin | Update seller registration status. |

### Seller applications — `/api/v1/seller-applications`

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/` | Authenticated | Submit a seller application. |
| GET | `/my` | Authenticated | Read own application. |
| GET | `/` | Admin | Application list. |
| PATCH | `/:id/review` | Admin | Approve or reject an application. |

### Orders — `/api/v1/orders`

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/` | Authenticated | Create an order with a shipping address. |
| GET | `/my` | Authenticated | Own orders as a buyer. |
| GET | `/sales` | Seller (approved) | Orders received by the seller. |
| GET | `/:id` | Authenticated | Order detail. |
| PATCH | `/:id/status` | Authenticated | Update order status. |
| GET | `/` | Admin | All orders with filters and pagination. |

### Payments — `/api/v1/payments`

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/webhook` | Stripe signature | Stripe webhook. Uses `express.raw` body parsing. |
| POST | `/create-checkout-session` | Authenticated | Create a Stripe Checkout session for an order. |
| GET | `/checkout-session/:sessionId` | Authenticated | Checkout session status. |
| GET | `/my` | Authenticated | Own payments. |
| GET | `/sales` | Seller (approved) | Payments for the seller's sales. |
| GET | `/:id` | Authenticated | Payment detail. |
| POST | `/:id/refund` | Admin | Refund a payment. |
| GET | `/` | Admin | All payments. |

### Reviews — `/api/v1/reviews`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/testimonials` | Public | Public testimonials for the home page. |
| GET | `/seller/:sellerId` | Public | Reviews for a seller. |
| POST | `/` | Authenticated | Submit a review for a delivered order (once per order). |
| GET | `/my` | Authenticated | Own reviews. |
| GET | `/` | Admin | All reviews. |
| DELETE | `/:id` | Admin | Delete a review. |

### Wishlist — `/api/v1/wishlist`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Authenticated | Read the wishlist. |
| POST | `/:listingId` | Authenticated | Add a listing. |
| DELETE | `/:listingId` | Authenticated | Remove a listing. |

### Assistant — `/api/v1/assistant`

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/chat` | Public (no auth middleware) | Send a chat message; returns Gemini text and listing recommendations. |

### Analytics — `/api/v1/analytics`

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/user` | Authenticated | Buyer dashboard overview. |
| GET | `/seller` | Seller (approved) | Seller dashboard overview. |
| GET | `/admin` | Admin | Admin dashboard overview. |

## Authentication and Authorization

- Authentication is handled by **BetterAuth on the client app**. The client issues a JWT, and this server only verifies it.
- The server verifies tokens with `jose` against a remote JWKS set created from `${BETTER_AUTH_URL}/api/auth/jwks`. There is no shared secret in this repository.
- Authenticated requests must send `Authorization: Bearer <jwt>`. The JWT subject is the MongoDB ObjectId of the user.
- After verification, the server loads the user from the BetterAuth `user` collection and attaches `id`, `email`, `role`, `sellerStatus`, `isBanned`, and `isSuspended` to `req.user`.
- Roles are `user`, `seller`, and `admin`.
- `authorize('seller')` requires `role = seller` **and** `sellerStatus = approved`. Unapproved sellers get 403 `Seller account not approved`.
- Banned users get 403 `Account is banned` on authenticated routes.
- `authenticateOptional` attaches the user when a valid token is present and continues without a user otherwise. It is used by `GET /api/v1/categories`.
- Some checks live in services rather than middleware, for example listing ownership, sold-listing deletion, duplicate reviews, and allowed order status transitions.

## Database

- MongoDB through **Mongoose**, connected with `DATABASE_URL`.
- `src/config/db.ts` caches the connection promise, so requests do not open new connections. It also runs `init()` on the `Listing`, `Order`, `Payment`, and `Review` models to build indexes.
- Mongoose models in this repository: `User`, `Category`, `Listing`, `Order`, `Payment`, `Review`, `SellerApplication`.
- The `User` model maps to the singular `user` collection owned by BetterAuth, so this server reads the same user documents that BetterAuth writes. Authentication reads that collection directly.
- Product images are stored as URL strings on the listing document. File storage is not configured in this repository.
- No migration tool is used.

## Deployment

- No deployment configuration file exists in this repository. The Vercel project `assignment-ten-server` is linked in `.vercel/project.json` (gitignored).
- For a production deploy, set every required environment variable above on the host, run `npm run build`, and start with `npm start`.
- `CLIENT_URL` must point to the deployed client origin so Stripe redirects return to the correct pages.
- The Stripe webhook endpoint must be registered at `POST /api/v1/payments/webhook` and its signing secret stored in `STRIPE_WEBHOOK_SECRET`.
- **Live API URL: not verified.** See [Live API](#live-api).

## Test Accounts

The site is seeded with demo accounts for the three roles. These credentials are the ones shown on the client login page (`assignment_ten_client/src/lib/demo-accounts.ts`).

| Role | Email | Password |
|---|---|---|
| Admin | `abmdruhulamin@gmail.com` | `ruhulaminA` |
| Seller | `ruhulaminislam575@gmail.com` | `ruhulaminA` |
| Buyer (User) | `jssujon42768@gmail.com` | `ruhulaminA` |

These are demo logins, not API keys. API access still requires a JWT issued by BetterAuth for that account.

## Notes and Limitations

- No automated test suite exists.
- Client and server share one MongoDB database; BetterAuth owns the `user` collection.
- The assistant module throws at startup when `GEMINI_API_KEY` or `GEMINI_AI_MODEL` is missing, so both are required for the server to boot.

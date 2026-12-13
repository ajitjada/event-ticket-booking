# TicketFlow — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with TypeScript, React, Vite, Tailwind CSS, Node.js, Express, and MongoDB Atlas (Mongoose) using strict **Test-Driven Development (TDD)**, clean **MVC architecture**, and transactional concurrency protection.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Key Features](#3-key-features)
4. [Technology Stack](#4-technology-stack)
5. [Project Architecture](#5-project-architecture)
6. [Folder Structure](#6-folder-structure)
7. [Database Schema](#7-database-schema)
8. [API Endpoint Documentation](#8-api-endpoint-documentation)
9. [Authentication & Authorization](#9-authentication--authorization)
10. [Business Rules](#10-business-rules)
11. [Environment Variable Setup](#11-environment-variable-setup)
12. [MongoDB Atlas Configuration](#12-mongodb-atlas-configuration)
13. [Backend Installation & Startup](#13-backend-installation--startup)
14. [Frontend Installation & Startup](#14-frontend-installation--startup)
15. [How to Run Tests](#15-how-to-run-tests)
16. [Test Coverage & Actual Test Results](#16-test-coverage--actual-test-results)
17. [Screenshots](#17-screenshots)
18. [Sample User & Admin Setup Instructions](#18-sample-user--admin-setup-instructions)
19. [Future Improvements](#19-future-improvements)
20. [My AI Usage](#my-ai-usage)

---

## 1. Project Overview

**TicketFlow** enables users to browse upcoming live events, search and filter by venue, category, date range, and ticket price, reserve tickets with real-time seat inventory updates, and cancel eligible bookings before an event starts. Administrators can manage the event catalog, prevent duplicate event codes, update schedules or pricing, and add seats dynamically.

---

## 2. Problem Statement

Event ticketing platforms must solve several critical engineering challenges:
- **Preventing Overbooking & Race Conditions**: Concurrent booking requests for limited seats must never reduce `availableSeats` below zero or allow double-booking.
- **Transactional Consistency**: Seat inventory updates and booking persistence (or cancellation status transitions and seat restorations) must succeed or fail atomically together.
- **Role-Based Access Control**: Event creation, modification, deletion, and seat expansion must be restricted strictly to administrators, while users can only view and cancel their own bookings.
- **Input & State Integrity**: Ticket quantities, event codes, seat bounds, and upcoming-only event visibility must be validated consistently at both the API boundary and database layer.

---

## 3. Key Features

### User Capabilities
- Secure registration and login with `bcrypt` password hashing and JWT authentication.
- Browse upcoming events (past events are excluded automatically).
- Search by event name and venue; filter by category, date range, and price range; sort and paginate results.
- View full event details, capacity progress, and reserve whole-number ticket quantities.
- View personal booking history (`My Bookings`) with total price locked at booking time and cancel confirmed future bookings.

### Admin Capabilities
- Role-protected Admin Dashboard with summary metrics, search, and pagination.
- Create events with unique, case-normalized `eventCode`.
- Update existing event details while enforcing code uniqueness and seat consistency.
- Add seats atomically (`$inc` on both `totalSeats` and `availableSeats`).
- Delete events with confirmation dialogs.

---

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, React Router (`react-router-dom`), Tailwind CSS v4, Axios, Lucide React |
| **Backend** | Node.js, Express 5, TypeScript, Helmet, CORS |
| **Database** | MongoDB Atlas with Mongoose ODM |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`) & `bcrypt` |
| **Validation** | Zod |
| **Testing** | Jest, `ts-jest`, Supertest |

---

## 5. Project Architecture

The repository is split into independent `backend/` and `frontend/` applications:

- **Backend (Layered MVC + Service Pattern)**:
  - **Routes (`src/routes/`)**: Define API endpoints and attach authentication, role authorization, and Zod validation middleware.
  - **Validators (`src/validators/`)**: Zod schemas validating request `body`, `params`, and `query`.
  - **Middleware (`src/middleware/`)**: JWT authentication (`authenticate`), role checks (`authorizeRoles`, `requireAdmin`), validation (`validateRequest`), and centralized error handling (`notFoundHandler`, `errorHandler`).
  - **Controllers (`src/controllers/`)**: Thin HTTP handlers translating requests into service calls and formatting responses.
  - **Services (`src/services/`)**: Business logic, MongoDB transactions (`runInTransaction`), atomic conditional updates, and DTO mapping.
  - **Models (`src/models/`)**: Mongoose schemas, field constraints, serialization transforms, and MongoDB indexes.

- **Frontend (Component-Driven SPA)**:
  - **Services (`src/services/`)**: Centralized Axios client (`apiClient`) with Bearer token injection, `401` handling, and domain service modules (`auth.service.ts`, `event.service.ts`, `booking.service.ts`).
  - **Context (`src/context/AuthContext.tsx`)**: Persists JWT/user state in `localStorage` and verifies active sessions via `GET /api/auth/me`.
  - **Components (`src/components/`)**: Reusable layout shell (`AppLayout`), route guards (`ProtectedRoute`, `PublicOnlyRoute`, `RoleHomeRedirect`), `EventCard`, `BookingForm`, `BookTicketsModal`, `EventForm`, `AddSeatsModal`, `ConfirmModal`, `LoadingSpinner`, `StatusAlert`, `EmptyState`.
  - **Pages (`src/pages/`)**: `LoginPage`, `RegisterPage`, `EventsDashboardPage`, `EventDetailsPage`, `MyBookingsPage`, `AdminDashboardPage`, `CreateEventPage`, `EditEventPage`.

---

## 6. Folder Structure

```text
event-ticket-booking/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── jest.config.js
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── config/
│   │   │   ├── database.ts
│   │   │   └── env.ts
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   ├── booking.controller.ts
│   │   │   ├── event.controller.ts
│   │   │   └── health.controller.ts
│   │   ├── middleware/
│   │   │   ├── admin.middleware.ts
│   │   │   ├── auth.middleware.ts
│   │   │   ├── error.middleware.ts
│   │   │   └── validate.middleware.ts
│   │   ├── models/
│   │   │   ├── booking.model.ts
│   │   │   ├── event.model.ts
│   │   │   └── user.model.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── booking.routes.ts
│   │   │   ├── event.routes.ts
│   │   │   ├── health.routes.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── booking.service.ts
│   │   │   ├── event.service.ts
│   │   │   └── health.service.ts
│   │   ├── types/
│   │   │   └── express.d.ts
│   │   ├── utils/
│   │   │   ├── app-error.ts
│   │   │   └── mongo-errors.ts
│   │   └── validators/
│   │       ├── auth.validator.ts
│   │       ├── booking.validator.ts
│   │       └── event.validator.ts
│   └── tests/
│       ├── auth.middleware.test.ts
│       ├── auth.test.ts
│       ├── booking.model.test.ts
│       ├── booking.test.ts
│       ├── config.test.ts
│       ├── error.middleware.test.ts
│       ├── event.model.test.ts
│       ├── event.test.ts
│       ├── health.test.ts
│       ├── user.model.test.ts
│       └── validate.middleware.test.ts
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.app.json
    ├── tsconfig.json
    ├── tsconfig.node.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── vite-env.d.ts
        ├── components/
        │   ├── AddSeatsModal.tsx
        │   ├── AppLayout.tsx
        │   ├── BookTicketsModal.tsx
        │   ├── BookingForm.tsx
        │   ├── ConfirmModal.tsx
        │   ├── EmptyState.tsx
        │   ├── EventCard.tsx
        │   ├── EventForm.tsx
        │   ├── LoadingSpinner.tsx
        │   ├── ProtectedRoute.tsx
        │   └── StatusAlert.tsx
        ├── context/
        │   └── AuthContext.tsx
        ├── pages/
        │   ├── AdminDashboardPage.tsx
        │   ├── CreateEventPage.tsx
        │   ├── EditEventPage.tsx
        │   ├── EventDetailsPage.tsx
        │   ├── EventsDashboardPage.tsx
        │   ├── LoginPage.tsx
        │   ├── MyBookingsPage.tsx
        │   └── RegisterPage.tsx
        ├── services/
        │   ├── api.ts
        │   ├── auth.service.ts
        │   ├── booking.service.ts
        │   └── event.service.ts
        ├── types/
        │   └── index.ts
        └── utils/
            └── format.ts
```

---

## 7. Database Schema

### `User` (`backend/src/models/user.model.ts`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | `String` | Required, trimmed, 2–100 chars |
| `email` | `String` | Required, unique, lowercased, trimmed, email regex |
| `password` | `String` | Required, `select: false`, bcrypt-hashed, stripped in `toJSON`/`toObject` |
| `role` | `String` | Enum `['user', 'admin']`, default `'user'` |
| `createdAt`, `updatedAt` | `Date` | Managed via Mongoose `timestamps: true` |

### `Event` (`backend/src/models/event.model.ts`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `eventCode` | `String` | Required, trimmed, uppercased, 2–50 chars |
| `name` | `String` | Required, trimmed, 2–150 chars |
| `venue` | `String` | Required, trimmed, 2–200 chars |
| `category` | `String` | Required, trimmed, 2–100 chars |
| `dateTime` | `Date` | Required |
| `ticketPrice` | `Number` | Required, `min: 0` |
| `totalSeats` | `Number` | Required, integer `>= 1` |
| `availableSeats` | `Number` | Required, integer `>= 0`, validated `<= totalSeats` |
| `createdAt`, `updatedAt` | `Date` | Managed via Mongoose `timestamps: true` |

**MongoDB Indexes (`Event`)**:
- `{ eventCode: 1 }` (`unique: true`)
- `{ dateTime: 1 }`
- `{ category: 1, dateTime: 1 }`
- `{ venue: 1, dateTime: 1 }`
- `{ ticketPrice: 1 }`

### `Booking` (`backend/src/models/booking.model.ts`)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user` | `ObjectId` | Ref `'User'`, required |
| `event` | `ObjectId` | Ref `'Event'`, required |
| `tickets` | `Number` | Required, integer `>= 1` |
| `totalPrice` | `Number` | Required, `min: 0` (`tickets * event.ticketPrice` at booking time) |
| `status` | `String` | Enum `['confirmed', 'cancelled']`, default `'confirmed'` |
| `bookedAt` | `Date` | Required, default `Date.now` |
| `cancelledAt` | `Date` | Optional, set upon cancellation |
| `createdAt`, `updatedAt` | `Date` | Managed via Mongoose `timestamps: true` |

**MongoDB Indexes (`Booking`)**:
- `{ user: 1, bookedAt: -1 }`
- `{ event: 1, status: 1 }`

---

## 8. API Endpoint Documentation

Base URL: `http://localhost:5000/api`

All error responses follow a consistent structure:
```json
{
  "success": false,
  "message": "Descriptive error message"
}
```

### Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns service health (`status: "ok"`, `service`, `timestamp`, `uptime`) |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Request Body | Success Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` | `201` `{ success: true, data: { user, token } }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200` `{ success: true, data: { user, token } }` |
| `GET` | `/api/auth/me` | Bearer JWT | — | `200` `{ success: true, data: { user } }` |

### Events (`/api/events`)
| Method | Endpoint | Auth | Description / Params | Success Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/events` | Bearer JWT | List upcoming events. Query: `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, `limit`, `sortBy`, `sortOrder` | `200` `{ success: true, data: { events, pagination } }` |
| `GET` | `/api/events/:id` | Bearer JWT | Fetch single event by ObjectId | `200` `{ success: true, data: { event } }` |
| `POST` | `/api/events` | Admin JWT | Create event (`eventCode, name, venue, category, dateTime, ticketPrice, totalSeats, availableSeats?`) | `201` `{ success: true, data: { event } }` |
| `PUT` | `/api/events/:id` | Admin JWT | Update event fields (at least one field required) | `200` `{ success: true, data: { event } }` |
| `PATCH` | `/api/events/:id/seats` | Admin JWT | Atomically add seats (`{ seats }`, integer `>= 1`) | `200` `{ success: true, data: { event } }` |
| `DELETE` | `/api/events/:id` | Admin JWT | Delete an event by ID | `200` `{ success: true, message }` |

### Bookings (`/api/bookings`)
| Method | Endpoint | Auth | Description | Success Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/bookings` | Bearer JWT | Book tickets (`{ eventId, tickets }`) inside a MongoDB transaction | `201` `{ success: true, data: { booking, availableSeats } }` |
| `GET` | `/api/bookings` | Bearer JWT | List bookings owned by authenticated user (newest first) | `200` `{ success: true, data: { bookings } }` |
| `GET` | `/api/bookings/:id` | Bearer JWT | Get booking details (owner only; `403` for other users) | `200` `{ success: true, data: { booking } }` |
| `PATCH` | `/api/bookings/:id/cancel` | Bearer JWT | Cancel confirmed booking before event starts (owner only) | `200` `{ success: true, data: { booking, availableSeats } }` |

---

## 9. Authentication & Authorization

- **Password Security**: Passwords are hashed using `bcrypt` (10 salt rounds) prior to storage. The `User` schema sets `password` to `select: false`, strips `password` in `toJSON`/`toObject`, and `AuthService` returns explicit DTOs (`{ id, name, email, role }`) so hashes are never returned in API responses.
- **JWT Tokens**: Signed using `JWT_SECRET` and `JWT_EXPIRES_IN` environment variables with claims `{ sub, email, role }`.
- **Middleware**:
  - `authenticate` validates the `Authorization: Bearer <token>` header, verifies signature and expiration, and attaches `req.user` (`{ userId, email, role }`), returning `401` on missing, invalid, or expired tokens.
  - `authorizeRoles(...roles)` and `requireAdmin` (`authorizeRoles('admin')`) return `403 Forbidden` if an authenticated user lacks the required role.
- **Privilege Escalation Prevention**: Public registration (`POST /api/auth/register`) always assigns `role: 'user'` regardless of client input.
- **Frontend Route Protection**: `ProtectedRoute` restricts authenticated routes and enforces `allowedRoles={['admin']}` on `/admin/*`, redirecting normal users to `/events` and unauthenticated visitors to `/login`.

---

## 10. Business Rules

1. **Unique Event Codes**: `eventCode` is normalized (`trim().toUpperCase()`), backed by a unique MongoDB index, and checked on both creation and updates (`409 Conflict` on duplicates).
2. **Upcoming Events Only**: `GET /api/events` always enforces `dateTime > now`, ensuring past events never appear in the upcoming events catalog even if an earlier `startDate` filter is passed.
3. **Strict Ticket Quantity Validation**: Ticket quantities must be whole numbers `>= 1`; missing, zero, negative, decimal, or non-numeric values are rejected with `400 Bad Request`.
4. **Concurrency-Safe Atomic Booking**:
   - Executed inside a MongoDB transaction (`mongoose.startSession()` / `startTransaction()`).
   - Decrements seats with an atomic conditional update: `EventModel.findOneAndUpdate({ _id, dateTime: { $gt: now }, availableSeats: { $gte: tickets } }, { $inc: { availableSeats: -tickets } })`.
   - Rejects past events, sold-out events, and requests exceeding `availableSeats` without ever decreasing seats.
   - Commits or aborts seat decrement and booking creation together.
5. **Immutable Booking Price**: `totalPrice` is calculated server-side as `tickets * event.ticketPrice` at booking time.
6. **Cancellation Rules & Seat Bounds**:
   - Only the booking owner can view (`GET /api/bookings/:id`) or cancel (`PATCH /api/bookings/:id/cancel`) their booking (`403` for other users).
   - Cancellation is rejected after the event has started (`400`) or if the booking is already cancelled (`400`).
   - Status transition (`confirmed` → `cancelled`) uses an atomic filter `{ _id, user, status: 'confirmed' }` so concurrent cancel requests cannot restore seats twice.
   - Seat restoration uses `$expr: { $lte: [{ $add: ['$availableSeats', tickets] }, '$totalSeats'] }` inside the transaction so `availableSeats` can never exceed `totalSeats`.
7. **Admin Seat Expansion**: Only admins can call `PATCH /api/events/:id/seats` with a positive whole number `seats >= 1`, atomically incrementing `totalSeats` and `availableSeats`.

---

## 11. Environment Variable Setup

### Backend (`backend/.env`)
Create `backend/.env` from [backend/.env.example](file:///c:/Users/abc/Documents/projects/event-ticket-booking/backend/.env.example):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/event_ticket_booking?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
```

### Frontend (`frontend/.env`)
Create `frontend/.env` from [frontend/.env.example](file:///c:/Users/abc/Documents/projects/event-ticket-booking/frontend/.env.example):

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

> Never commit `.env` files containing real credentials or secrets. `.gitignore` excludes all `.env` files.

---

## 12. MongoDB Atlas Configuration

Because `BookingService` uses MongoDB multi-document transactions (`startTransaction`), your database must run as a replica set—**MongoDB Atlas** clusters provide replica-set support by default.

1. Create a free M0 (or higher) cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with `Read and write to any database` permissions (or scoped to `event_ticket_booking`).
3. Under **Network Access**, add your IP address (or `0.0.0.0/0` temporarily for local assessment testing).
4. Under **Database → Connect → Drivers**, copy the `mongodb+srv://...` connection string, substitute your username, password, and database name (`event_ticket_booking`), and set it as `MONGODB_URI` in `backend/.env`.

---

## 13. Backend Installation & Startup

```powershell
cd backend
npm install
# Create backend/.env from backend/.env.example and set MONGODB_URI & JWT_SECRET
npm run dev
```

Available backend scripts:
- `npm run dev` — Start development server with `tsx watch src/server.ts` on `http://localhost:5000`
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server (`node dist/server.js`)
- `npm run typecheck` — Type-check without emitting files

---

## 14. Frontend Installation & Startup

```powershell
cd frontend
npm install
# Optional: create frontend/.env from frontend/.env.example
npm run dev
```

Available frontend scripts:
- `npm run dev` — Start Vite dev server on `http://localhost:5173`
- `npm run build` — Type-check (`tsc -b`) and build production bundle to `dist/`
- `npm run preview` — Preview production build locally
- `npm run typecheck` — Run `tsc -b --noEmit`

---

## 15. How to Run Tests

### Backend Tests (Jest & Supertest)
```powershell
cd backend
npm test
```

Run with verbose test names and coverage report:
```powershell
cd backend
npx jest --coverage --verbose
```

Run strict TypeScript compiler checks:
```powershell
cd backend
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run build
```

### Frontend Verification
```powershell
cd frontend
npm run typecheck
npm run build
```

---

## 16. Test Coverage & Actual Test Results

### Observed Backend Test Run (`npx jest --coverage --verbose`)
- **Test Suites**: `11 passed, 11 total`
- **Tests**: `81 passed, 81 total` (`0` failed, `0` skipped)
- **TypeScript Build & Strict Unused Checks**: `tsc --noEmit --noUnusedLocals --noUnusedParameters` and `npm run build` both exited with code `0`.

| Metric | Coverage |
| --- | --- |
| **Statements** | `92.54%` |
| **Branches** | `82.11%` |
| **Functions** | `97.22%` |
| **Lines** | `92.52%` |

Breakdown by test suite (`backend/tests/`):
- `auth.test.ts` — Registration, duplicate email rejection (`409`), input validation (`400`), bcrypt hashing, login, invalid password/unknown email (`401`), JWT verification, `/api/auth/me` (`200`/`401`/`404`)
- `auth.middleware.test.ts` — Missing/empty Bearer token (`401`), wrong secret/expired/invalid payload (`401`), role authorization (`403` vs `200`)
- `event.test.ts` — Admin CRUD (`201`/`200`/`404`), normal user restriction (`403`), duplicate `eventCode` (`409`), ticket price & seat validation (`400`), upcoming-only filtering, search by name/venue/category/date range/price range, pagination & sorting, and admin-only `PATCH /api/events/:id/seats`
- `booking.test.ts` — Booking creation, ticket quantity validation (`0`, negative, decimal, missing, exceeding available seats), past-event & sold-out rejection, transaction commit/abort rollback, concurrent race simulation (`Promise.all`), viewing own bookings vs other users' (`403`), cancellation before/after start, double-cancel prevention, and `availableSeats <= totalSeats` guard
- `user.model.test.ts`, `event.model.test.ts`, `booking.model.test.ts` — Real Mongoose schema validation, field normalization, sensitive field stripping, and index definitions
- `error.middleware.test.ts`, `validate.middleware.test.ts`, `config.test.ts`, `health.test.ts` — Centralized error formatting (`AppError`, Mongoose `ValidationError`, duplicate key `11000`, malformed JSON `SyntaxError`, `500`), Zod middleware, env/DB helpers, and `/api/health`

> **Testing Scope Note**: The 11 Jest suites run deterministically without an in-memory database by mocking Mongoose persistence/session calls in HTTP integration tests and running real Mongoose schema/index validation offline. Full end-to-end integration tests against a live MongoDB Atlas cluster have **not** been executed in this environment because `backend/.env` credentials were not provisioned here.

### Observed Frontend Verification
- `npm run typecheck` (`tsc -b --noEmit`): exited with code `0`
- `npm run build` (`tsc -b && vite build`): exited with code `0` (`dist/` built in `1.66s`)
- Live dev server check: `http://localhost:5173/login` served HTTP `200` and `http://localhost:5000/api/health` served HTTP `200`.

---

## 17. Screenshots

> Screenshots have not yet been captured against a live MongoDB Atlas-connected session. Once both servers are running with `backend/.env` configured, capture and add screenshots to `docs/screenshots/` and link them below:

- **Login & Registration Pages**: `[Placeholder: Add docs/screenshots/login.png]`
- **Upcoming Events Dashboard (Search, Filters & Pagination)**: `[Placeholder: Add docs/screenshots/events-dashboard.png]`
- **Event Details & Ticket Booking**: `[Placeholder: Add docs/screenshots/event-details.png]`
- **My Bookings & Cancellation Confirmation**: `[Placeholder: Add docs/screenshots/my-bookings.png]`
- **Admin Dashboard, Create/Edit Event & Add Seats**: `[Placeholder: Add docs/screenshots/admin-dashboard.png]`

---

## 18. Sample User & Admin Setup Instructions

No default credentials are hardcoded in the codebase.

1. **Create a Normal User**:
   - Open `http://localhost:5173/register` (or `POST /api/auth/register`) and register a new account.
   - Public registration always assigns `role: "user"` and redirects to `/events`.

2. **Create an Admin User**:
   - Register an account normally via `/register` (e.g., `admin@example.com`).
   - Promote that user's `role` to `"admin"` directly in MongoDB Atlas (**Browse Collections → `event_ticket_booking.users`**) or via `mongosh`:
     ```javascript
     db.users.updateOne(
       { email: "admin@example.com" },
       { $set: { role: "admin" } }
     );
     ```
   - Log in at `http://localhost:5173/login` with that account; the app will redirect to `/admin`.

---

## 19. Future Improvements

- Execute full live end-to-end Playwright/Supertest integration tests against a dedicated MongoDB Atlas test database in CI.
- Add ESLint + Prettier configuration across both `backend/` and `frontend/`.
- Add frontend unit/component tests with Vitest and React Testing Library.
- Support password reset / email verification and refresh tokens.
- Add booking receipt downloads (PDF/QR ticket codes) and admin booking analytics.

---

## My AI Usage

### AI Tools Used
- **Antigravity**: Used inside the IDE workspace for project scaffolding, incremental TDD implementation, test writing, frontend component development, and debugging.
- **ChatGPT**: Used externally for upfront requirement planning, architectural breakdowns, technical explanations (such as MongoDB transaction behavior and concurrency strategies), and preparing structured development prompts.

### How Antigravity Helped
- **Project Structure & Boilerplate**: Generated the separated `backend/` and `frontend/` folder structures, TypeScript configurations, `.gitignore`, `.env.example` templates, and Jest/Vite/Tailwind configurations.
- **Implementation**: Implemented the Express MVC backend modules (Authentication, Event Management, Ticket Booking) and the 8-page React + Tailwind CSS frontend connected to the backend API contracts.
- **Testing & Debugging**: Wrote Jest + Supertest suites following a Red-Green-Refactor workflow, audited coverage gaps, and resolved tooling issues such as pinning `typescript@~5.9.3` for `ts-jest` compatibility, adapting Mongoose v9 validator `this` typing (`IEventDocument | Query`), adding `vite-env.d.ts`, and adding malformed JSON `SyntaxError` handling in centralized error middleware.

### How ChatGPT Helped
- **Planning**: Helped sequence the assessment into incremental milestones (scaffolding → auth → events → booking → audit → frontend → integration verification → documentation).
- **Technical Explanations**: Clarified trade-offs around atomic conditional updates (`findOneAndUpdate`) combined with MongoDB transactions to prevent race conditions and overbooking.
- **Prompt Preparation**: Helped structure clear, detailed prompts specifying TDD test cases, security constraints, and API contracts for each development stage.

### What I Manually Reviewed, Changed, and Verified
- Reviewed all functional requirements, business rules, and security rules (no hardcoded secrets, no plain-text passwords, no in-memory database, strict role checks).
- Verified API contracts between frontend services and backend routes/validators so query parameters and error formats match cleanly.
- Verified which checks were genuinely executed (unit/mocked-persistence Supertest suites, schema validations, TypeScript builds, and dev server startup) versus what remains dependent on live MongoDB Atlas credentials (live Atlas E2E tests and live UI screenshots).

### Reflection on AI Impact
- **Development Speed**: AI significantly accelerated repetitive scaffolding, Zod/Mongoose boilerplate, and writing comprehensive test cases across 11 backend suites and 8 frontend pages.
- **Learning**: Working step-by-step with strict Red-Green-Refactor prompts and reviewing tool outputs deepened my understanding of Mongoose v9 typing, Express 5 read-only `req.query` behavior, atomic MongoDB updates, and transactional rollback design.
- **Code Quality**: Enforcing TDD, centralized error handling, shared utilities (`mongo-errors.ts`, `EventForm`, `BookingForm`), and an explicit backend quality audit kept the codebase modular and high in test coverage, while reminding me that AI-generated tests with mocked persistence still require live database verification before final deployment.

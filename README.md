# 🎟️ TicketFlow – Event Ticket Booking System

A full-stack, concurrency-safe event discovery and ticket booking web application built with TypeScript, React, Express, and MongoDB.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9%20%2F%207.0-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Jest](https://img.shields.io/badge/Jest_%26_Supertest-Tested-C21325?style=flat-square&logo=jest&logoColor=white)

## 📌 About the Project

TicketFlow lets users browse upcoming events, filter by venue, category, date, or price, reserve tickets with real-time seat updates, and cancel bookings before an event begins. Administrators manage the event catalog, expand seat capacity, and protect booking history through role-based access control.

## ✨ Key Features

- **User**: Register and log in, search/filter/paginate upcoming events, book whole-number tickets, view booking history, and cancel confirmed future bookings.
- **Admin**: Role-gated Admin Dashboard, create/edit upcoming events, atomically add seats, and delete events that have no existing bookings.
- **Security**: `bcrypt` password hashing, JWT authentication with live database role verification, Zod input validation, forced `"user"` role on signup, and atomic seat updates preventing overbooking.

## 🛠️ Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios |
| **Backend** | Node.js, Express 5, TypeScript 5.9, Zod, Helmet, CORS, `dotenv` |
| **Database** | MongoDB (Atlas or standalone) with Mongoose 9 |
| **Testing** | Jest 30, `ts-jest`, Supertest 7 |

## 📸 Screenshots

> Screenshots are not yet captured in [`screenshots/`](screenshots/). Add images below once captured from the running app:

- **Login & Registration**: `<!-- Placeholder: screenshots/01-login.png | screenshots/02-register.png -->`
- **Upcoming Events & Booking Modal**: `<!-- Placeholder: screenshots/03-events-dashboard.png | screenshots/04-booking-modal.png -->`
- **My Bookings**: `<!-- Placeholder: screenshots/05-my-bookings.png -->`
- **Admin Dashboard & Create Event**: `<!-- Placeholder: screenshots/06-admin-dashboard.png | screenshots/07-create-event.png -->`

## 🚀 Installation & Setup

### 1. Environment Variables
Create `backend/.env` from [`backend/.env.example`](backend/.env.example) (never commit secrets):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/event_ticket_booking?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
```
*(Optional)* Create `frontend/.env` from [`frontend/.env.example`](frontend/.env.example) with `VITE_API_BASE_URL=http://localhost:5000/api`.

### 2. MongoDB, Seed Data & Admin Initialization
`BookingService` uses MongoDB transactions on replica sets (MongoDB Atlas) and atomic conditional fallback with compensating rollback on standalone MongoDB.
```powershell
cd backend
npm install
npm run seed:events                       # Inserts 5 upcoming sample events (idempotent)
npm run seed:admin -- user@example.com    # Promotes an existing registered user to admin
npm run dev                               # Starts API at http://localhost:5000
```

### 3. Frontend Startup
```powershell
cd frontend
npm install
npm run dev                               # Starts UI at http://localhost:5173
```

## 🔌 API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & database connection health status |
| `POST` | `/api/auth/register` | Public | Register a new `"user"` account |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Fetch current user profile |
| `GET` | `/api/events` | Authenticated | List, search, filter, sort, and paginate upcoming events |
| `GET` | `/api/events/:id` | Authenticated | Get single event details |
| `POST` | `/api/events` | Admin | Create a new future event |
| `PUT` | `/api/events/:id` | Admin | Update event details (`totalSeats >= bookedSeats`) |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically increase `totalSeats` and `availableSeats` |
| `DELETE` | `/api/events/:id` | Admin | Delete an event (rejected with `409` if bookings exist) |
| `POST` | `/api/bookings` | Authenticated | Book tickets atomically (`{ eventId, tickets }`) |
| `GET` | `/api/bookings` | Authenticated | List logged-in user's bookings |
| `GET` | `/api/bookings/:id` | Owner | Get booking details |
| `PATCH` | `/api/bookings/:id/cancel` | Owner | Cancel confirmed booking before event start & restore seats |

## 🧪 Testing

```powershell
# Backend tests & coverage
cd backend
npm test
npx jest --coverage

# Frontend typecheck & production build
cd frontend
npm run typecheck
npm run build
```

- **Backend (`npx jest --coverage`)**: `12 / 12` test suites passed, `97 / 97` tests passed (`90.29%` statements, `80.92%` branches, `95.18%` functions, `90.28%` lines; HTTP suites mock Mongoose persistence/sessions while model suites validate schemas/indexes directly).
- **Frontend**: `tsc -b --noEmit` and `tsc -b && vite build` exited with code `0` (`0` frontend unit tests configured).

# My AI Usage

- **Antigravity**: Assisted with project scaffolding, backend MVC implementation, React/Tailwind UI components, Jest/Supertest test suites, and debugging issues such as CWD-independent `.env` loading, standalone MongoDB transaction fallback, and authoritative DB role resolution in auth middleware.
- **ChatGPT**: Assisted with assessment requirement breakdown, milestone planning, technical explanations, prompt preparation, and documentation structure.
- **Verification**: All AI-generated suggestions, configurations, and fixes were manually reviewed, configured with my own environment credentials, and verified via test runs and live API checks.

## 👤 Author

**Ajit** — B.E. Information Technology  
GitHub: [github.com/ajitjada/event-ticket-booking](https://github.com/ajitjada/event-ticket-booking)

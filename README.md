# Military Asset Management System

A full-stack MVP for tracking military assets across bases, with JWT authentication, role-based access, inventory movements, and an audit trail.

## Demo accounts

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `password` |
| Base Commander | `commander` | `password` |
| Logistics Officer | `logistics` | `password` |

## Run locally

Backend:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm start
```

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Current mode

The included demo API runs with in-memory sample data when `DATABASE_URL` is not set. `backend/schema.sql` contains the PostgreSQL schema for a real deployment. Set `DATABASE_URL` and `JWT_SECRET` before deploying.

## Main API routes

- `POST /api/auth/login`
- `GET /api/dashboard`
- `GET|POST /api/purchases`
- `GET|POST /api/transfers`
- `GET|POST /api/assignments`
- `GET|POST /api/expenditures`
- `GET /api/audit` (admin only)

# Campus Sentinel

This repository now includes:
1. Next.js frontend (`src/`)
2. FastAPI CCTV backend (`backend/`)

## Prerequisites
- Node.js 18+
- Python 3.10+
- npm

## 1) Run Backend (FastAPI)
First change directory into the `backend` folder:
```bash
cd backend
python -m venv .venv
# Activate venv (.venv\Scripts\activate on Windows)
pip install -r requirements.txt
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```
*Note: If running uvicorn from the root directory instead of inside `backend/`, run:*
```bash
uvicorn backend.app:app --reload --host 0.0.0.0 --port 8000
```

## 2) Run Frontend (Next.js)
In the project root directory:
```bash
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.


## Auth Flow
- `/dashboard` is protected by Supabase login.
- Go to `/login` to sign up or sign in.

## Connected Backend Flow
- After login, frontend calls `POST /api/admin/bootstrap` (first run) to create an in-memory tenant key.
- API key is stored in browser `localStorage` and used as `x-api-key` for tenant APIs.
- Dashboard loads:
  - `GET /api/tenant/dashboard`
  - `GET /api/tenant/cameras`
  - `GET /api/tenant/alerts`
- Realtime alerts stream over:
  - `ws://localhost:8000/ws/alerts/{api_key}`

## Using Cameras
- Add camera from dashboard using RTSP URL.
- Click Start/Stop to control stream processing.
- AI alerts appear in Dashboard and Alerts pages in realtime.
- Alert types include `person_detected`, `loitering`, and `crowd_detected`.

## Notifications
- Free local mode (default): alerts are logged to `backend/local_notifications.log` and shown as browser desktop notifications.
- Optional Twilio SMS mode: configure Twilio variables in `backend/.env` (see `backend/.env.example`).

## API Docs
- Swagger UI: `http://localhost:8000/docs`

# Backend

This repository contains two backend services in `Backend/`:

1. Python FastAPI service for ambulance detection websocket processing.
2. Node.js Twilio SMS service for sending real SMS messages.

## Python FastAPI backend

The Python backend lives in `Backend/src/`.

### Run locally

```powershell
cd Backend
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python -m uvicorn src.app:app --reload --host 0.0.0.0 --port 8000
```

From the `Backend` directory you can also use npm to start the Python service if you want a single command:

```powershell
npm run py:dev
```

## Node SMS backend

The Twilio SMS backend is in `Backend/sms-server.js`.

### Run locally

```powershell
cd Backend
npm install
npm run dev
```

The SMS server listens on port `3001` by default and exposes:

- `POST /send-sms`
- `GET /health`

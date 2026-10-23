# Areos AI — Cloud Deployment & Hosting Guide

This guide covers deploying the full-stack **Areos AI** platform (Vite Frontend SPA + Node.js Express Orchestration Server + Python FastAPI ML Service) across leading cloud hosting providers.

---

## Architecture Overview

```
                         Internet (HTTPS)
                                │
                                ▼
         ┌──────────────────────────────────────────────┐
         │             Unified Cloud Container          │
         │                                              │
         │  ┌────────────────────────────────────────┐  │
         │  │       Node.js Express Server           │  │
         │  │   • Serves built Vite SPA (dist/)      │  │
         │  │   • Secure Gemini 3.8 Flash Proxy      │  │
         │  │   • Market Data & Portfolio APIs       │  │
         │  │   • Bound to public $PORT (8080/10000) │  │
         │  └───────────────────┬────────────────────┘  │
         │                      │ Internal HTTP         │
         │                      ▼                       │
         │  ┌────────────────────────────────────────┐  │
         │  │        Python FastAPI ML Service       │  │
         │  │   • LSTM Forecasting & Monte Carlo     │  │
         │  │   • NLP Intent & Sentiment Classifier  │  │
         │  │   • Portfolio Optimization Engine      │  │
         │  │   • Bound to 127.0.0.1:8000            │  │
         │  └────────────────────────────────────────┘  │
         └──────────────────────────────────────────────┘
```

---

## 1. Deploying to Render (Recommended & Fastest)

Render offers free web service hosting and natively supports the provided [`render.yaml`](../render.yaml) Blueprint.

### Step-by-Step:
1. Push your code to your GitHub / GitLab repository.
2. Sign in to [Render Dashboard](https://dashboard.render.com/).
3. Click **New +** → **Blueprint**.
4. Connect your Areos AI repository.
5. Render detects [`render.yaml`](../render.yaml) and creates the service automatically.
6. In **Environment Variables**, set:
   - `GEMINI_API_KEY`: Your Google Gemini API Key.
7. Click **Apply**.
8. Render builds the multi-stage Docker container and provides an HTTPS live URL (e.g., `https://areos-ai.onrender.com`).

---

## 2. Deploying to Railway

Railway provides instant container builds directly from GitHub.

### Step-by-Step:
1. Go to [Railway.app](https://railway.app/) and create a **New Project**.
2. Select **Deploy from GitHub repo** and pick `Areos-AI`.
3. Railway automatically detects [`railway.json`](../railway.json) and [`Dockerfile`](../Dockerfile).
4. Go to **Variables** tab and add:
   - `GEMINI_API_KEY`: `<Your-Gemini-API-Key>`
5. Go to **Settings** → **Networking** → Click **Generate Domain** to get a public HTTPS address.
6. Deployments trigger automatically on every `git push`.

---

## 3. Deploying to Google Cloud Run

Google Cloud Run is a managed serverless container runtime that scales to zero when idle, offering high performance and cost efficiency.

### Prerequisites:
- [Google Cloud SDK (`gcloud`)](https://cloud.google.com/sdk/docs/install) installed and authenticated.
- A Google Cloud Project with billing and Cloud Run API enabled.

### Deployment Commands:

```bash
# 1. Authenticate with Google Cloud
gcloud auth login
gcloud config set project YOUR_PROJECT_ID

# 2. Deploy directly from source via Cloud Build & Cloud Run
gcloud run deploy areos-ai \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 1Gi \
  --cpu 1 \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-3.8-flash" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

Cloud Run returns your secure live URL:
```text
Service [areos-ai] revision [areos-ai-00001-abc] has been deployed and is serving 100 percent of traffic.
Service URL: https://areos-ai-xxxxxxxx-uc.a.run.app
```

---

## 4. Deploying with Docker & Docker Compose (Self-Hosted / VPS)

For AWS EC2, DigitalOcean Droplet, Hetzner, or local testing:

### Local / Single Command Run:
```bash
# 1. Build and run in background
GEMINI_API_KEY="your-api-key" docker compose up --build -d

# 2. Check logs
docker compose logs -f

# 3. Access in browser
http://localhost:8080
```

### Manual Docker Build:
```bash
# Build
docker build -t areos-ai:latest .

# Run container
docker run -d \
  -p 8080:8080 \
  -e GEMINI_API_KEY="your-api-key" \
  -e PORT=8080 \
  --name areos-ai-prod \
  areos-ai:latest
```

---

## 5. Environment Variables Reference

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Yes** | — | Google Gemini API Key for LLM inference |
| `PORT` | Optional | `8080` (container) / `3001` (dev) | Public port the Express server binds to |
| `NODE_ENV` | Optional | `production` | Set to `production` in cloud environments |
| `GEMINI_MODEL` | Optional | `gemini-3.8-flash` | Gemini model variant |
| `ML_SERVICE_URL` | Optional | `http://127.0.0.1:8000` | Internal URL to Python FastAPI service |

---

## 6. Health & Diagnostics

Once deployed, verify your service:

- **Health Check**: `GET /api/health`
  ```json
  {
    "status": "ok",
    "configured": true,
    "model": "gemini-3.8-flash",
    "mlService": "ok",
    "serverTime": "2026-10-23T07:15:00.000Z"
  }
  ```
- **Web Interface**: `GET /` serves the Areos AI dashboard SPA.

<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4a202536-510e-4605-9ff7-59521dd61832

## Run Locally

**Prerequisites:**
- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://python.org/) (v3.10+)

### Setup & Run
1. Install dependencies:
   ```bash
   npm install
   pip install -r ml-service/requirements.txt
   ```
2. Configure environment variables:
   - Create a `.env` file in the root directory (copy from `.env.example`).
   - Add your `GEMINI_API_KEY`.
3. Start all services (Vite frontend, Express server, and Python ML service):
   ```bash
   npm run dev
   ```

## Cloud Deployment & Hosting

Areos AI is containerized and cloud-ready for instant deployment on major platforms:

- **Render**: Supports 1-click Blueprint deployment via [`render.yaml`](render.yaml)
- **Railway**: Automatic container builds via [`railway.json`](railway.json)
- **Google Cloud Run**: Serverless container deployment via [`cloudbuild.yaml`](cloudbuild.yaml) or `gcloud run deploy`
- **Docker**: Unified multi-stage container via [`Dockerfile`](Dockerfile) & [`docker-compose.yml`](docker-compose.yml)

For full step-by-step instructions, see the [Deployment Guide](docs/DEPLOYMENT_GUIDE.md).

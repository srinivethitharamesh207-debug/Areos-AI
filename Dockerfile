# ====================================================================
# Areos AI - Unified Cloud Production Dockerfile
# Supports: Google Cloud Run, Render, Railway, AWS ECS, Fly.io, Self-Hosted
# ====================================================================

# Step 1: Frontend Build Stage
FROM node:20-bookworm-slim AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Step 2: Unified Production Runtime Stage (Python 3.11 + Node.js 20)
FROM python:3.11-slim-bookworm AS production
WORKDIR /app

# Install Node.js 20 runtime and essential utilities
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    gnupg \
    && mkdir -p /etc/apt/keyrings \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list \
    && apt-get update && apt-get install -y --no-install-recommends nodejs \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install Python ML dependencies
COPY ml-service/requirements.txt ./ml-service/
RUN pip install --no-cache-dir -r ml-service/requirements.txt

# Install production Node dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source & built frontend assets from builder
COPY --from=frontend-builder /app/dist ./dist
COPY server/ ./server/
COPY ml-service/ ./ml-service/
COPY scripts/start-cloud.sh ./scripts/start-cloud.sh
RUN chmod +x ./scripts/start-cloud.sh

# Environment settings
ENV NODE_ENV=production
ENV PORT=8080
ENV ML_SERVICE_URL=http://127.0.0.1:8000

EXPOSE 8080

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://127.0.0.1:${PORT}/api/health || exit 1

ENTRYPOINT ["/bin/sh", "./scripts/start-cloud.sh"]

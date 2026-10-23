#!/bin/sh
set -e

export PORT="${PORT:-8080}"
export ML_SERVICE_URL="http://127.0.0.1:8000"

# Graceful process termination
cleanup() {
  echo "Stopping Areos AI background services..."
  kill -TERM "$ML_PID" 2>/dev/null || true
  exit 0
}
trap cleanup INT TERM

echo "=============================================="
echo " Starting Areos AI Cloud Container Engine"
echo " Public Port: $PORT"
echo " Internal ML Service: $ML_SERVICE_URL"
echo "=============================================="

# Launch Python FastAPI ML Service in background
python3 ml-service/main.py &
ML_PID=$!

# Give ML service a moment to initialize
sleep 1

# Launch Node.js Orchestration & Frontend Server in foreground
node server/index.js &
NODE_PID=$!

# Wait on either process
wait -n $ML_PID $NODE_PID
cleanup

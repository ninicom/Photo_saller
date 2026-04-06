#!/usr/bin/env bash
# ==============================================================================
# Photo Marketplace - Master Setup Script
# Description: Resolves 502/504 errors by strictly orchestrating container startup.
# ==============================================================================

set -e

# ==================== LOGGING ====================
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

echo -e "${BLUE}"
cat << "EOF"
  _____  _           _           __  __            _        _          _                  
 |  __ \| |         | |         |  \/  |          | |      | |        | |                 
 | |__) | |__   ___ | |_ ___    | \  / | __ _ _ __| | _____| |_ _ __ | | __ _  ___ ___  
 |  ___/| '_ \ / _ \| __/ _ \   | |\/| |/ _` | '__| |/ / _ \ __| '_ \| |/ _` |/ __/ _ \ 
 | |    | | | | (_) | || (_) |  | |  | | (_| | |  |   <  __/ |_| |_) | | (_| | (_|  __/ 
 |_|    |_| |_|\___/ \__\___/   |_|  |_|\__,_|_|  |_|\_\___|\__| .__/|_|\__,_|\___\___| 
                                                               | |                      
                                                               |_|                      
EOF
echo -e "${NC}"
log_info "Initializing Setup Protocol... This script will orchestrate exactly when dependencies start to avoid 502/504 gateways. 🚀\n"

# ==================== STEP 1: ENVIRONMENT ====================
if [ ! -f .env ]; then
  log_warn "No .env file found in root!"
  if [ -f .env.example ]; then
    cp .env.example .env
    log_success "Created .env file from .env.example. (Please review the keys before production deployment)"
  else
    log_error "No .env.example found to copy from. Ensure you've created your .env configuration."
  fi
else
  log_info ".env file exists ✅"
fi

# ==================== STEP 2: DOCKER BUILD ====================
log_info "Building all Docker images (Frontend React, Node.js, Python AI)..."
# Adding --parallel makes it build independent images simultaneously to save time
docker compose build --parallel || log_error "Docker Build failed! Review logs above."
log_success "Docker Images built successfully.\n"

# ==================== HELPER FUNCTION ====================
wait_for_healthy() {
  local container_name=$1
  log_info "Waiting for ${container_name} to report 'healthy' status..."
  
  local attempt=1
  local max_attempts=40 # 120 seconds max
  
  while [ $attempt -le $max_attempts ]; do
    status=$(docker inspect --format='{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_name" 2>/dev/null || echo "missing")
    
    if [ "$status" == "healthy" ]; then
      log_success "${container_name} is fully healthy! ✅"
      return 0
    elif [ "$status" == "running" ]; then
      log_warn "${container_name} is running, but no explicit Healthcheck was defined. Proceeding..."
      return 0
    fi
    
    sleep 3
    ((attempt++))
  done

  log_error "Timeout (${max_attempts} attempts) waiting for ${container_name} to be healthy. Check logs using: docker compose logs ${container_name}"
}

# ==================== STEP 3: INFRASTRUCTURE ====================
log_info "Bringing up Core Infrastructure (PostgreSQL, MinIO Layer, Redis)..."
# Start core infra. minio_init will auto-run when minio gets healthy because of Compose dependencies.
docker compose up -d postgres minio redis minio_init

wait_for_healthy pm_postgres
wait_for_healthy pm_minio
wait_for_healthy pm_redis
log_success "Database, S3 Bucket Storage, and Cache are all UP and healthy.\n"

# ==================== STEP 4: MIGRATION & INIT ====================
log_info "Running Prisma Database Migrations to apply structures..."
# We run this on a temporary backend container to ensure db structure exists BEFORE our main APIs start
docker compose run --rm backend npm run prisma:push || log_error "Failed to synchronize Prisma Database schema."
log_success "Database structure synced perfectly.\n"

# ==================== STEP 5: APPLICATION LOGIC ====================
log_info "Starting Application Logic (Node REST APIs & FastAPI AI Worker)..."
docker compose up -d backend ai_service

wait_for_healthy pm_backend
wait_for_healthy pm_ai_service
log_success "Microservices are actively handling routes and queues.\n"

# ==================== STEP 6: ROUTING & FRONTEND ====================
log_info "Starting Frontend and Nginx Reverse Proxy..."
docker compose up -d frontend nginx

wait_for_healthy pm_frontend
wait_for_healthy pm_nginx
log_success "Nginx proxy rules applied and Frontend bundled.\n"

# ==================== DONE ====================
echo -e "\n============================================================"
echo -e "${GREEN}🎉 Photo Marketplace is Live and Healthy! 🎉${NC}"
echo -e "============================================================"
echo -e "🔗 User Interface:     ${BLUE}http://localhost/${NC}"
echo -e "🔗 API Root:           ${BLUE}http://localhost/api/v1/health${NC}"
echo -e "🔗 Admin / Monitor:    ${BLUE}http://localhost/admin${NC}"
echo -e "🔗 MinIO S3 Console:   ${BLUE}http://localhost:9001${NC} (Use credentials from .env)"
echo -e "🔗 Backend Health:     ${BLUE}http://localhost:3000/health${NC}"
echo -e "🔗 AI Swagger Docs:    ${BLUE}http://localhost:8000/docs${NC}"
echo -e "============================================================"
echo -e "To view a live feed of all service logs simultaneously, run:"
echo -e "${YELLOW}docker compose logs -f${NC}\n"

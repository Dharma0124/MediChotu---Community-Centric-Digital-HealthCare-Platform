# 🐳 Docker Commands Cheatsheet for MediChotu

Quick reference for all Docker-related commands during development and deployment.

---

## 🚀 Quick Start

```bash
# One command to start everything
docker-compose up --build

# Stop everything
docker-compose down
```

---

## 📦 BUILDING IMAGES

### Build Backend Only
```bash
docker build -t medichotu-backend:latest .
```

### Build Frontend Only
```bash
docker build -t medichotu-frontend:latest ./frontend
```

### Build Both Services (using compose)
```bash
docker-compose build
```

### Build with No Cache (fresh build)
```bash
docker-compose build --no-cache
```

### Rebuild Specific Service
```bash
docker-compose build backend
docker-compose build frontend
```

---

## ▶️ RUNNING SERVICES

### Start All Services
```bash
# Foreground (see logs)
docker-compose up

# Background (daemon mode)
docker-compose up -d

# Rebuild and start
docker-compose up --build

# Build, don't start
docker-compose build
```

### Start Specific Service
```bash
docker-compose up backend
docker-compose up frontend
```

### Stop All Services
```bash
docker-compose down
```

### Stop Specific Service
```bash
docker-compose stop backend
docker-compose stop frontend
```

### Restart Services
```bash
# Restart all
docker-compose restart

# Restart specific
docker-compose restart backend
```

---

## 📊 MONITORING & LOGGING

### View Logs
```bash
# All services
docker-compose logs

# Follow logs (live)
docker-compose logs -f

# Last 100 lines
docker-compose logs --tail=100

# Specific service
docker-compose logs backend
docker-compose logs frontend

# Follow frontend logs
docker-compose logs -f frontend

# Logs with timestamps
docker-compose logs --timestamps
```

### Check Service Status
```bash
docker-compose ps

# More detailed info
docker-compose ps -a
```

### Check Service Health
```bash
# Backend health check
curl http://localhost:8080/api/actuator/health

# Frontend health check
curl http://localhost:5173
```

### Inspect Container
```bash
docker inspect medichotu-backend
docker inspect medichotu-frontend
```

---

## 🔧 ACCESSING CONTAINERS

### Execute Commands Inside Container
```bash
# Open bash in backend
docker exec -it medichotu-backend bash

# Open shell in frontend
docker exec -it medichotu-frontend sh

# Run single command
docker exec medichotu-backend ls /app
```

### View Running Processes
```bash
docker top medichotu-backend
docker top medichotu-frontend
```

### Check Container Resource Usage
```bash
docker stats
```

---

## 💾 VOLUME & DATA MANAGEMENT

### List Volumes
```bash
docker volume ls
```

### Inspect Volume
```bash
docker volume inspect medichotu_uploads_volume
docker volume inspect medichotu_logs_volume
```

### Access Volume Data
```bash
# View uploads
ls -la /var/lib/docker/volumes/medichotu_uploads_volume/_data/

# View logs
ls -la /var/lib/docker/volumes/medichotu_logs_volume/_data/
```

### Clean Up Volumes (DESTRUCTIVE!)
```bash
# Remove all unused volumes
docker volume prune

# Remove specific volume
docker volume rm medichotu_uploads_volume

# Remove ALL volumes (caution!)
docker-compose down -v
```

---

## 🧹 CLEANUP & MAINTENANCE

### Remove Stopped Containers
```bash
docker container prune
```

### Remove Unused Images
```bash
docker image prune
```

### Remove Everything (⚠️ Careful!)
```bash
# Remove containers
docker-compose down

# Also remove volumes
docker-compose down -v

# Also remove orphan containers
docker-compose down --remove-orphans

# Nuclear option - remove all containers (not in compose)
docker rm $(docker ps -a -q)
```

### Clean All Docker Artifacts
```bash
# Remove unused images, containers, volumes
docker system prune -a --volumes
```

---

## 🔄 COMMON FIXES

### Container exits immediately
```bash
# Check why it failed
docker-compose logs backend

# Rebuild from scratch
docker-compose down -v
docker-compose build --no-cache
docker-compose up
```

### Port already in use
```bash
# Find what's using port 8080
lsof -i :8080

# Kill the process
kill -9 <PID>

# Or use different port in docker-compose.yml
# Change: ports: - "8080:8080"
# To:    ports: - "9090:8080"
```

### Database connection fails
```bash
# Check MongoDB connection
docker exec medichotu-backend curl $MONGODB_URI

# Check environment variables
docker-compose config | grep -A 20 "environment:"
```

### Frontend can't reach backend
```bash
# Test from frontend container
docker exec medichotu-frontend wget http://backend:8080/api/actuator/health

# Check network
docker network inspect medichotu_medichotu-network
```

---

## 🔐 ENVIRONMENT VARIABLES

### Pass Environment File
```bash
docker-compose --env-file .env.production up
```

### Set Variables in Docker Compose
```bash
# In command line
PORT=8080 DATABASE_URL=... docker-compose up

# In .env file (automatically loaded)
cat > .env << EOF
MONGODB_URI=mongodb+srv://...
PORT=8080
EOF
docker-compose up
```

### View Set Variables in Container
```bash
docker exec medichotu-backend env | sort
```

---

## 📈 PRODUCTION DEPLOYMENT

### Build Production Image
```bash
# Tag for registry
docker build -t medichotu-backend:1.0.0 .
docker tag medichotu-backend:1.0.0 your-registry/medichotu-backend:1.0.0
```

### Push to Registry
```bash
# Login to Docker Hub
docker login

# Push image
docker push your-registry/medichotu-backend:1.0.0
```

### Run in Production
```bash
docker run -d \
  --name medichotu-backend \
  -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e MONGODB_URI=$MONGODB_URI \
  -e JWT_SECRET=$JWT_SECRET \
  -v uploads:/var/uploads \
  -v logs:/var/log/medichotu \
  medichotu-backend:1.0.0
```

---

## 🚢 DOCKER-COMPOSE SPECIFIC

### View Compose File
```bash
docker-compose config

# Show just services
docker-compose config --services

# Show just volumes
docker-compose config --volumes
```

### Validate Compose File
```bash
docker-compose config --quiet
```

### Scale Services (if applicable)
```bash
docker-compose up --scale backend=3
```

### View Service Dependencies
```bash
docker-compose config --resolve-image-digests
```

---

## 📋 HEALTH CHECKS

### Test Backend Health
```bash
# Quick check
docker exec medichotu-backend curl http://localhost:8080/api/actuator/health

# Detailed health
docker exec medichotu-backend curl http://localhost:8080/api/actuator/health | jq .
```

### Test Frontend
```bash
docker exec medichotu-frontend wget -q -O - http://localhost:5173 | head -20
```

### Test Both Services from Host
```bash
# Need to wait for services to be ready
sleep 5

# Backend
curl http://localhost:8080/api/actuator/health
curl -v http://localhost:8080/api/actuator/health 2>&1 | head -20

# Frontend
curl http://localhost:5173
```

---

## 🎯 DAILY WORKFLOWS

### Start Development
```bash
# Morning: Start fresh
docker-compose up -d
docker-compose logs -f backend

# Keep this terminal open to see logs
```

### Rebuild After Code Changes
```bash
# If you changed APPLICATION CODE:
docker-compose build backend
docker-compose up backend

# If you changed DEPENDENCIES (pom.xml):
docker-compose build --no-cache backend
docker-compose up backend
```

### Stop and Cleanup
```bash
# Evening: Stop services
docker-compose down

# Before day ends, clean up
docker volume prune -f
docker image prune -f
```

### Fresh Start (after bugs)
```bash
# Nuclear reset
docker-compose down -v --remove-orphans
docker-compose build --no-cache
docker-compose up
```

---

## 🆘 TROUBLESHOOTING COMMAND FLOW

```bash
# 1. Check if services are running
docker-compose ps

# 2. Check recent logs
docker-compose logs --tail=50 backend

# 3. Check health
curl http://localhost:8080/api/actuator/health

# 4. Access container
docker exec -it medichotu-backend bash

# 5. Check environment variables inside container
docker exec medichotu-backend env | grep MONGODB

# 6. Test from container
docker exec medichotu-backend curl http://localhost:8080

# 7. Restart service
docker-compose restart backend

# 8. Full rebuild if still broken
docker-compose down -v
docker-compose build --no-cache
docker-compose up
```

---

## 📊 MONITORING SETUP

### View real-time metrics
```bash
docker stats

# For specific container
docker stats medichotu-backend

# Update every 2 seconds
watch -n 2 'docker stats --no-stream'
```

### Save logs to file
```bash
docker-compose logs > deployment.log 2>&1
```

### Monitor logs in real-time
```bash
docker-compose logs -f | tee logs.txt
```

---

## 🎓 LEARNING RESOURCES

```bash
# Get help on any command
docker-compose --help
docker --help
docker run --help

# Version info
docker --version
docker-compose --version

# System info
docker info
```

---

**Save this file for quick reference during development! 📌**

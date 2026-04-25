# Render Deployment Guide

## ✅ Docker Setup for Render

The Docker configuration has been optimized for Render deployment:

### Backend (Spring Boot)
- **Dockerfile**: Multi-stage build for optimal performance
- **Memory**: Limited to 350MB xmx (Render free tier safe)
- **Port**: Uses Render's `PORT` environment variable
- **GridFS**: Images stored in MongoDB Atlas (no ephemeral filesystem)
- **Health Check**: Enabled for automatic restarts

### Frontend (React + Vite)
- **Dockerfile**: Node.js 20 Alpine (optimized for size)
- **Build**: Production build with optimizations
- **Server**: Uses `serve` package to run built static files
- **Port**: Uses Render's `PORT` environment variable

## 🚀 Deployment Steps

### 1. Create Backend Service on Render
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Configure:
   - **Name**: `medichotu-backend`
   - **Runtime**: `Docker`
   - **Region**: Choose closest to users
   - **Build Command**: (leave default)
   - **Start Command**: (leave default)

### 2. Set Environment Variables for Backend
In Render Dashboard → Backend Service → Environment:

```plaintext
SPRING_PROFILES_ACTIVE=prod
PORT=8080
JAVA_OPTS=-Xmx350m -Xms256m

# MongoDB Atlas (get from connection string)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/HealthCareDB?retryWrites=true&w=majority
MONGODB_DATABASE=HealthCareDB

# JWT Secret (generate new or use existing)
JWT_SECRET=your-jwt-secret-key-here

# Gemini API
GEMINI_API_KEY=your-gemini-api-key

# Email Service
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-app-password
MAIL_FROM=noreply@medichotu.com
MAIL_BRAND_NAME=MediChotu

# Admin
ADMIN_SECRET_KEY=your-admin-secret

# CORS (update after frontend deploy)
FRONTEND_URL=https://medichotu-frontend.onrender.com
CORS_ALLOWED_ORIGINS=https://medichotu-frontend.onrender.com

LOG_LEVEL=INFO
```

### 3. Create Frontend Service on Render
1. Click "New +" → "Web Service"
2. Connect same GitHub repository
3. Configure:
   - **Name**: `medichotu-frontend`
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `frontend/Dockerfile`
   - **Region**: Same as backend

### 4. Set Environment Variables for Frontend
In Render Dashboard → Frontend Service → Environment:

```plaintext
VITE_API_BASE_URL=https://medichotu-backend.onrender.com/api
VITE_API_URL=https://medichotu-backend.onrender.com/api
```

### 5. Update Backend CORS After Frontend Deploy
Once frontend is deployed and you have its URL:

1. Go to Backend Service → Environment
2. Update:
   - `FRONTEND_URL`: Your frontend's render URL
   - `CORS_ALLOWED_ORIGINS`: Your frontend's render URL
3. Redeploy backend

## 📊 Memory & Performance Considerations

### Backend
- **JVM Settings**: `-Xmx350m -Xms256m` (keeps within Render free tier 512MB limit)
- **Flyway/LiquiBase**: Not included - relying on MongoDB schema
- **GridFS**: All file uploads stored in MongoDB Atlas (no ephemeral storage)

### Frontend
- **Build Output**: ~200-300KB (production optimized)
- **Node Runtime**: 20-Alpine (~150MB)
- **Total Size**: ~350MB after build cache

## 🗄️ Database Setup

### MongoDB Atlas
1. Create free cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create database: `HealthCareDB`
3. Create user with password
4. Whitelist Render IPs (or allow all: 0.0.0.0/0 for non-production)
5. Get connection string: `mongodb+srv://user:password@cluster.mongodb.net/HealthCareDB`

### Collections
The app creates collections automatically:
- `users` (doctors, patients, receptionists)
- `appointments`
- `hospitals`
- `doctor_schedules`
- `notifications`
- `fs.files` and `fs.chunks` (GridFS for profile pictures)

## 🖼️ Profile Picture Storage
- **Method**: MongoDB GridFS
- **Location**: `fs.files` and `fs.chunks` collections
- **Access**: `GET /api/uploads/profile-pictures/{objectId}`
- **Upload**: `POST /api/profile/doctor/picture` or `/api/profile/patient/picture`
- **Limit**: 2MB per file
- **Formats**: JPG, PNG, GIF

## ⚠️ Important Notes

1. **No Local File Storage**: Render containers are ephemeral (restart randomly)
   - ✅ GridFS persists in MongoDB
   - ❌ Local filesystem won't survive restarts

2. **Health Checks**: Backend has health check endpoint for auto-restart
   - Endpoint: `GET /api/actuator/health`

3. **Cold Starts**: First request takes ~30-40 seconds (Java startup)
   - Health check waits 40 seconds before declaring unhealthy

4. **Render Limitations**:
   - Free tier: 0.5GB RAM, 0.5GB disk, no SSL per service
   - Paid tier: More resources, auto-scaling, custom domains

5. **MongoDB Atlas**: 
   - Free tier: 512MB storage (good for testing)
   - Paid tier: Full storage, backups, automated scaling

## 🔧 Troubleshooting

### Backend won't start
1. Check logs: `docker build -t medichotu-backend .`
2. Verify MONGODB_URI is correct (test connection locally first)
3. Ensure all required environment variables are set

### Frontend won't load
1. Check Network tab in browser DevTools
2. Verify `VITE_API_URL` points to correct backend
3. Check CORS_ALLOWED_ORIGINS in backend

### Images not loading
1. Verify MongoDB connection is working
2. Check GridFS collections exist in MongoDB: `fs.files` and `fs.chunks`
3. Try uploading a test image and check with: `db.fs.files.find()`
4. Verify GET `/api/uploads/profile-pictures/{objectId}` returns image

### High memory usage
1. Adjust `-Xmx` value in `JAVA_OPTS` (currently 350m)
2. Monitor with `docker stats` locally
3. Consider upgrading from free to paid Render tier

## 📝 Configuration Files

- **Dockerfile**: Backend Java build
- **frontend/Dockerfile**: Frontend Node.js build
- **.dockerignore**: Excludes unnecessary files from Docker image
- **docker-compose.yml**: Local development with Docker
- **render.yaml**: Infrastructure as Code for Render (optional)
- **application-prod.properties**: Production Spring Boot config

## ✅ Verification Checklist

- [ ] Backend builds successfully: `mvn clean package`
- [ ] Frontend builds successfully: `npm run build` in frontend/
- [ ] Docker builds locally: `docker build -t medichotu-backend .`
- [ ] docker-compose up works: All services start
- [ ] MongoDB Atlas cluster created and accessible
- [ ] Environment variables configured in Render
- [ ] Both services deployed and running on Render
- [ ] CORS configured for frontend URL
- [ ] Profile picture upload works
- [ ] Images display on doctor profiles

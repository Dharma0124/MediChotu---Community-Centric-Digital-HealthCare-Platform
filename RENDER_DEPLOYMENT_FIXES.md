# Render Deployment Fixes & Debugging Guide

## Issues Found & Fixed

### 1. **PORT Environment Variable Not Passed Correctly** ❌→✅
**Problem**: 
```bash
# Old render.yaml command - NO FALLBACK
dockerCommand: /bin/sh -c 'java $JAVA_OPTS -Dserver.port=${PORT} -jar app.jar'
```
- If `PORT` env var not provided, server.port becomes empty
- Renders warning: `No open ports detected`
- App fails to bind to a port

**Fix Applied**:
```bash
# New render.yaml command - WITH FALLBACK
dockerCommand: /bin/sh -c 'java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar'
```
✅ Ensures server binds to port 8080 if PORT not provided

---

### 2. **Hardcoded PORT Override** ❌→✅
**Problem**:
```yaml
envVars:
  - key: PORT
    value: "8080"  # Overrides Render's dynamic PORT variable
```

**Fix Applied**:
```yaml
# Removed hardcoded PORT
# Render provides PORT env var automatically
```
✅ Let Render provide PORT dynamically

---

### 3. **Frontend API URL Not Properly Configured** ❌→✅
**Problem**: 
- Frontend `VITE_API_URL` was set to `https://medichotu-backend.onrender.com/api`
- Frontend routes like `/api/chat/message` would result in double `/api`
- Actual URL: `https://medichotu-backend.onrender.com/api/api/chat/message` ❌

**Fix Applied**:
```yaml
envVars:
  - key: VITE_API_URL
    value: https://medichotu-backend.onrender.com  # Without /api
```

**Frontend api.js updated**:
```javascript
const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const api = axios.create({
  baseURL: apiUrl,  // Will be: https://medichotu-backend.onrender.com
});
// Routes then add /api: POST https://medichotu-backend.onrender.com/api/chat/message ✅
```

---

### 4. **Frontend Health Check Missing** ❌→✅
**Fix Applied** - Added to frontend Dockerfile:
```dockerfile
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-5173}/ || exit 1
```

---

## Complete Configuration Checklist

### Backend (render.yaml)
```yaml
- type: web
  name: medichotu-backend
  runtime: docker
  dockerCommand: /bin/sh -c 'java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar'
  envVars:
    - key: SPRING_PROFILES_ACTIVE
      value: prod
    - key: MONGODB_URI
      sync: false  # ✅ SET IN RENDER DASHBOARD
    - key: JWT_SECRET
      sync: false  # ✅ SET IN RENDER DASHBOARD
    - key: GEMINI_API_KEY
      sync: false  # ✅ SET IN RENDER DASHBOARD
    - key: MAIL_USERNAME
      sync: false  # ✅ SET IN RENDER DASHBOARD
    - key: MAIL_PASSWORD
      sync: false  # ✅ SET IN RENDER DASHBOARD
    - key: CORS_ALLOWED_ORIGINS
      value: https://medichotu-frontend.onrender.com  # ✅ UPDATE WITH YOUR URL
```

### Frontend (render.yaml)
```yaml
- type: web
  name: medichotu-frontend
  runtime: docker
  envVars:
    - key: VITE_API_URL
      value: https://medichotu-backend.onrender.com  # No /api! ✅
```

---

## Required Render Dashboard Setup

Before deploying, set these encrypted environment variables in Render:

### Backend Service
| Variable | Value | Source |
|----------|-------|--------|
| MONGODB_URI | `mongodb+srv://user:pass@cluster.mongodb.net/` | MongoDB Atlas |
| MONGODB_DATABASE | `HealthCareDB` | Your choice |
| JWT_SECRET | Generate: `openssl rand -hex 32` | Generate locally |
| GEMINI_API_KEY | From Google AI Studio | https://aistudio.google.com |
| MAIL_USERNAME | Your Gmail address | Gmail account |
| MAIL_PASSWORD | Your Gmail app password | Gmail settings |
| ADMIN_SECRET_KEY | Generate: `openssl rand -hex 32` | Generate locally |
| CORS_ALLOWED_ORIGINS | `https://medichotu-frontend.onrender.com` | Your frontend URL |

---

## Deployment Steps

### Step 1: Verify Configuration Locally
```bash
# Backend
cd backend
mvn clean package -DskipTests

# Test with Docker locally
docker build -f Dockerfile -t medichotu-backend .
docker run -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e PORT=8080 \
  -e MONGODB_URI=mongodb://localhost:27017/HealthCareDB \
  -e JWT_SECRET=test-secret \
  -e GEMINI_API_KEY=test-key \
  medichotu-backend
```

### Step 2: Configure Render Environment Variables
1. Go to Render Dashboard > medichotu-backend service
2. Go to "Environment" tab
3. Add all required variables (see table above)
4. **Save** (Redeploy triggered)

### Step 3: Check Backend Logs
```
Render Dashboard > medichotu-backend > Logs
```
Look for:
```
✅ SUCCESS: 
- Started HealthcareApplication
- MongoDB connection established
- Server started on port 8080

❌ ERRORS to look for:
- "No database connection" → Fix MONGODB_URI
- "Failed to initialize security" → Fix JWT_SECRET
- "Cannot bind to port" → Backend port issue
```

### Step 4: Test Backend Endpoints
```bash
# Health check
curl https://medichotu-backend.onrender.com/api/actuator/health

# Should return: {"status":"UP"}
```

### Step 5: Deploy Frontend
- Render will auto-deploy when you push `frontend/Dockerfile` changes
- Verify VITE_API_URL is set correctly
- Check frontend logs for build errors

### Step 6: Test Frontend
```
https://medichotu-frontend.onrender.com
```
- Open browser DevTools > Network tab
- Try login/API call
- Verify API URL in network requests: `https://medichotu-backend.onrender.com/api/...`

---

## Troubleshooting

### "No open ports detected"
**Cause**: PORT environment variable not set or not used in startup command
**Solution**: ✅ FIXED - Using `${PORT:-8080}` fallback now

### 404: NOT_FOUND
**Possible Causes**:
1. Frontend serving but backend API unreachable
   - Check frontend network tab: Is API URL correct?
   - Check VITE_API_URL env var in Render dashboard
   
2. Backend not accepting requests
   - Check backend logs for errors
   - Verify CORS_ALLOWED_ORIGINS matches frontend URL
   - Check JWT_SECRET is set (if app requires it)

3. Wrong context path
   - Backend has `server.servlet.context-path=/api`
   - All routes need `/api` prefix
   - Frontend should call `/api/chat/message` not just `/chat/message`

### Connection Refused
**Cause**: Frontend trying to reach backend on wrong domain/port
**Solution**:
```bash
# Check frontend environment
# Render Dashboard > medichotu-frontend > Environment
# VITE_API_URL=https://medichotu-backend.onrender.com (NOT localhost)
```

### Health Check Failing
**Check Render logs for**:
```
wget: unable to resolve host
```
**Solution**: 
- Health check endpoint must be accessible
- Backend: `/api/actuator/health`
- Frontend: `/` (root)

---

## Important Notes

1. **VITE Environment Variables**: Set during build time in render.yaml, not at runtime
2. **Frontend vs Backend URLs**: Must update `CORS_ALLOWED_ORIGINS` if frontend URL changes
3. **Database**: Ensure MongoDB Atlas connection string is correct
4. **Memory**: Backend limited to 350MB (change in JAVA_OPTS if needed)
5. **Auto-deploy**: Enabled for both services (deploys on git push)

---

## Files Modified
- ✅ `render.yaml` - Fixed PORT, API URL, health checks
- ✅ `frontend/Dockerfile` - Added health check
- ✅ `frontend/src/api.js` - Updated baseURL configuration
- ✅ `Dockerfile` (backend) - No changes (already correct)

---

## Next Steps After Deployment

1. ✅ Set all environment variables in Render dashboard
2. ✅ Push changes to GitHub (auto-triggers Render deploy)
3. ✅ Monitor Render logs for both services
4. ✅ Test API endpoints from frontend
5. ✅ Set up domain SSL (if using custom domain)
6. ✅ Enable Render database backups (if using)

---

Generated: April 25, 2026
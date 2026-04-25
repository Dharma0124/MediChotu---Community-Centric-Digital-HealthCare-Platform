# 🔐 Environment Variables Setup Guide
**For Local Development & Production Deployment**

---

## 📋 Overview

MediChotu requires environment variables for:
- ✅ Database connections
- ✅ API keys (Gemini, JWT)
- ✅ Email credentials
- ✅ Deployment URLs
- ✅ File upload paths

**Important:** These should NEVER be hardcoded. Use:
- `.env` files for local development
- Platform environment variables for cloud deployment
- Docker Compose environment for containerized setup

---

## 🎯 QUICK SETUP (5 minutes)

### Option A: Docker Compose (Easiest)

Create `.env` file in project root:

```bash
cat > .env << 'EOF'
# Database
MONGODB_URI=mongodb+srv://allamrakeshroshan_db_user:nahsor3124@healthcaredb.t9qp4ig.mongodb.net/healthcare?appName=HealthCareDB
MONGODB_DATABASE=HealthCareDB

# JWT
JWT_SECRET=645267556B58703273357638792F423F4528482B4D6251655468576D5A713474

# AI API
GEMINI_API_KEY=AIzaSyAn7RDNiC8NbxhTHGaefHu64PPUZO9sE7U

# Email
MAIL_USERNAME=medichotu.testmail@gmail.com
MAIL_PASSWORD=tvffaccjltibjnkb
MAIL_FROM=noreply@medichotu.com
MAIL_BRAND_NAME=MediChotu

# Admin
ADMIN_SECRET_KEY=MediChotu-Admin-CCDHP

# Deployment
FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
VITE_API_URL=http://localhost:8080/api

# Server
PORT=8080
SPRING_PROFILES_ACTIVE=prod
UPLOADS_DIRECTORY=/var/uploads/profile-pictures
LOG_LEVEL=INFO
EOF
```

Then start:
```bash
docker-compose up --build
```

---

### Option B: Manual Environment Variables

**For Linux/Mac:**

```bash
# Add to ~/.bashrc or ~/.zshrc
export MONGODB_URI="mongodb+srv://allamrakeshroshan_db_user:nahsor3124@healthcaredb.t9qp4ig.mongodb.net/healthcare"
export MONGODB_DATABASE="HealthCareDB"
export JWT_SECRET="645267556B58703273357638792F423F4528482B4D6251655468576D5A713474"
export GEMINI_API_KEY="AIzaSyAn7RDNiC8NbxhTHGaefHu64PPUZO9sE7U"
export MAIL_USERNAME="medichotu.testmail@gmail.com"
export MAIL_PASSWORD="tvffaccjltibjnkb"
export MAIL_FROM="noreply@medichotu.com"
export MAIL_BRAND_NAME="MediChotu"
export ADMIN_SECRET_KEY="MediChotu-Admin-CCDHP"
export FRONTEND_URL="http://localhost:5173"
export CORS_ALLOWED_ORIGINS="http://localhost:5173"
export SPRING_PROFILES_ACTIVE="prod"

# Reload shell
source ~/.bashrc
```

**For Windows PowerShell:**

```powershell
$env:MONGODB_URI = "mongodb+srv://allamrakeshroshan_db_user:nahsor3124@healthcaredb.t9qp4ig.mongodb.net/healthcare"
$env:JWT_SECRET = "645267556B58703273357638792F423F4528482B4D6251655468576D5A713474"
# ... continue with other variables

# Verify
Get-ChildItem env: | Where-Object {$_.Name -like "*MONGODB*"}
```

**For Windows Command Prompt:**

```cmd
setx MONGODB_URI "mongodb+srv://allamrakeshroshan_db_user:nahsor3124@healthcaredb.t9qp4ig.mongodb.net/healthcare"
setx JWT_SECRET "645267556B58703273357638792F423F4528482B4D6251655468576D5A713474"
# Requires restart to take effect
```

---

## 📚 COMPLETE ENVIRONMENT VARIABLES REFERENCE

### Database Configuration

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `MONGODB_URI` | `mongodb+srv://...` | MongoDB Atlas connection string | ✅ Yes |
| `MONGODB_DATABASE` | `HealthCareDB` | Database name | ✅ Yes |

**Get MongoDB URI:**
1. Go to https://cloud.mongodb.com
2. Database → Connect → Copy connection string
3. Format: `mongodb+srv://username:password@cluster.mongodb.net/database`
4. Replace: `<password>` with your actual password

### Security & Authentication

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `JWT_SECRET` | 64-char hex string | JWT token signing key | ✅ Yes |
| `ADMIN_SECRET_KEY` | 32-char hex string | Admin panel secret | ✅ Yes |

**Generate new secrets:**
```bash
# Generate JWT_SECRET (64 chars)
openssl rand -hex 32

# Generate ADMIN_SECRET_KEY (32 chars)
openssl rand -hex 16

# Alternative (online)
# Use: https://www.random.org/strings/
```

### AI & API Integration

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `GEMINI_API_KEY` | `AIzaSy...` | Google Gemini API key | ✅ Yes |

**Get Gemini API Key:**
1. Go to https://console.cloud.google.com
2. APIs & Services → Credentials
3. Create API Key for "Generative Language API"
4. Copy the key

### Email Service

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `MAIL_USERNAME` | Gmail address | Email account for sending | ✅ Yes |
| `MAIL_PASSWORD` | App password | Gmail app-specific password | ✅ Yes |
| `MAIL_FROM` | Email address | From address in emails | ✅ Yes |
| `MAIL_BRAND_NAME` | "MediChotu" | Brand name in emails | ✅ Yes |

**Get Gmail App Password:**
1. Go to https://myaccount.google.com/
2. Security → 2-Step Verification (enable if not already)
3. App passwords → Select "Mail" and "Windows Computer"
4. Copy the generated password (use this, not your regular password)

### Deployment & URLs

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `FRONTEND_URL` | `http://localhost:5173` or `https://...` | Frontend URL for email links | ✅ Yes |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` or domain | CORS allowed origins | ✅ Yes |
| `VITE_API_URL` | `http://localhost:8080/api` | Backend API URL | ✅ Yes (Frontend) |

**Examples:**

Local Development:
```
FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
VITE_API_URL=http://localhost:8080/api
```

Docker Compose:
```
FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
VITE_API_URL=http://localhost:8080/api
```

Cloud Deployment (Render/Railway):
```
FRONTEND_URL=https://medichotu-frontend.onrender.com
CORS_ALLOWED_ORIGINS=https://medichotu-frontend.onrender.com
VITE_API_URL=https://medichotu-backend.onrender.com/api
```

### File Upload & Logging

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `UPLOADS_DIRECTORY` | `/var/uploads/profile-pictures` | Where to save uploaded files | ⚠️ Optional (has default) |
| `LOG_LEVEL` | `INFO`, `DEBUG`, `WARN` | Logging level | ⚠️ Optional (default: INFO) |

### Server Configuration

| Variable | Value | Purpose | Required |
|----------|-------|---------|----------|
| `PORT` | `8080` | Server port | ⚠️ Optional (default: 8080) |
| `SPRING_PROFILES_ACTIVE` | `prod` or `dev` | Spring profile | ⚠️ Optional (default: dev) |

---

## 🛠️ CONFIGURATION BY ENVIRONMENT

### Local Development

**File:** `backend/src/main/resources/application-dev.properties`
(Git ignored - never committed)

```properties
spring.data.mongodb.uri=mongodb+srv://allamrakeshroshan_db_user:nahsor3124@healthcaredb.t9qp4ig.mongodb.net/healthcare
spring.data.mongodb.database=HealthCareDB

jwt.secret=645267556B58703273357638792F423F4528482B4D6251655468576D5A713474

spring.ai.openai.api-key=AIzaSyAn7RDNiC8NbxhTHGaefHu64PPUZO9sE7U

spring.mail.username=medichotu.testmail@gmail.com
spring.mail.password=tvffaccjltibjnkb
medichotu.mail.from=medichotu.testmail@gmail.com
medichotu.mail.brand-name=MediChotu

medichotu.admin.secret-key=MediChotu-Admin-CCDHP

cors.allowed-origins=http://localhost:5173,http://127.0.0.1:5173

medichotu.uploads.directory=./uploads/profile-pictures
medichotu.frontend.url=http://localhost:5173

logging.level.org.springframework.security=DEBUG
```

**Start backend:**
```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.arguments="--spring.profiles.active=dev"
```

### Docker Compose Deployment

**File:** `.env` (in project root)

```bash
# All variables from above
# docker-compose.yml will load this automatically
```

**Start:**
```bash
docker-compose up --build
```

### Production Deployment (Cloud)

**Platform:** Render.com / Railway.app / AWS / Azure

Set environment variables in platform dashboard:

```
MONGODB_URI=mongodb+srv://...
JWT_SECRET=...
GEMINI_API_KEY=...
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM=noreply@medichotu.com
MAIL_BRAND_NAME=MediChotu
ADMIN_SECRET_KEY=...
FRONTEND_URL=https://medichotu-frontend.onrender.com
CORS_ALLOWED_ORIGINS=https://medichotu-frontend.onrender.com
VITE_API_URL=https://medichotu-api.onrender.com/api
```

---

## ✅ VERIFICATION CHECKLIST

### Verify MongoDB Connection
```bash
# Check if environment variable is set
echo $MONGODB_URI

# Test connection (install mongodb tools first)
mongosh "$MONGODB_URI"

# Or test via curl
curl https://healthcaredb.mongodb.net/
```

### Verify Gemini API Key
```bash
# Test API key
curl -X POST https://generativelanguage.googleapis.com/v1beta/openai/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-2.5-flash",
    "messages": [{"role": "user", "content": "test"}]
  }' \
  -H "Authorization: Bearer $GEMINI_API_KEY"
```

### Verify Gmail Credentials
```bash
# Test email sending (from application)
# Login to app and send test email
# Check inbox & spam folder

# Manual test (requires sendmail installed)
echo "test" | mail -s "Test" your-email@gmail.com
```

### Verify Backend Health
```bash
# After starting backend
curl http://localhost:8080/api/actuator/health

# Expected output:
# {"status":"UP","components":{...}}
```

---

## 🚨 COMMON MISTAKES

### ❌ Committing .env file to Git
```bash
# WRONG: This exposes secrets!
git add .env
git commit -m "Add env file"

# RIGHT: Add to .gitignore
echo ".env" >> .gitignore
git rm --cached .env
git add .gitignore
git commit -m "Remove env from git"
```

### ❌ Using regular Gmail password
Gmail requires:
- ✅ "App password" (generated in Google Account security)
- ❌ Your regular Gmail password (won't work)

### ❌ Missing trailing slashes in URLs
```
# WRONG
FRONTEND_URL=http://localhost:5173/
VITE_API_URL=http://localhost:8080/api/

# RIGHT
FRONTEND_URL=http://localhost:5173
VITE_API_URL=http://localhost:8080/api
```

### ❌ Expired MongoDB Atlas IP Whitelist
MongoDB Atlas requires your IP to be whitelisted:
1. Go to Security → IP Address
2. Add your current IP
3. Or use 0.0.0.0/0 (less secure but works anywhere)

---

## 📞 TROUBLESHOOTING

### "MONGODB_URI not found"
```bash
# Verify variable is set
env | grep MONGODB_URI

# If not set, check .env file exists
cat .env

# For Docker, check docker-compose.yml loads .env
docker-compose config | grep -A 5 MONGODB_URI
```

### "API key invalid"
```bash
# Verify Gemini key format starts with AIzaSy
echo $GEMINI_API_KEY

# Regenerate from Google Console if expired
```

### "Email not sending"
```bash
# Verify Gmail settings:
# 1. 2-Step Verification enabled?
# 2. Using app password (not regular password)?
# 3. "Less secure app access" enabled (if not using app password)?

# Check logs
docker-compose logs backend | grep -i mail
```

---

## 📝 ENVIRONMENT VARIABLES SUMMARY TABLE

```
┌─────────────────────┬──────────────────────────┬──────────┬─────────────┐
│ Variable            │ Example Value            │ Required │ Sensitive   │
├─────────────────────┼──────────────────────────┼──────────┼─────────────┤
│ MONGODB_URI         │ mongodb+srv://...        │ Yes      │ Yes (🔐)    │
│ MONGODB_DATABASE    │ HealthCareDB             │ Yes      │ No          │
│ JWT_SECRET          │ 645267556B58703...       │ Yes      │ Yes (🔐)    │
│ GEMINI_API_KEY      │ AIzaSyAn7RDNiC8N...      │ Yes      │ Yes (🔐)    │
│ MAIL_USERNAME       │ email@gmail.com          │ Yes      │ No          │
│ MAIL_PASSWORD       │ app-specific-pwd         │ Yes      │ Yes (🔐)    │
│ MAIL_FROM           │ noreply@medichotu.com    │ Yes      │ No          │
│ MAIL_BRAND_NAME     │ MediChotu                │ Yes      │ No          │
│ ADMIN_SECRET_KEY    │ MediChotu-Admin-CCDHP    │ Yes      │ Yes (🔐)    │
│ FRONTEND_URL        │ http://localhost:5173    │ Yes      │ No          │
│ CORS_ALLOWED_ORIGINS│ http://localhost:5173    │ Yes      │ No          │
│ VITE_API_URL        │ http://localhost:8080/api│ Yes      │ No          │
│ UPLOADS_DIRECTORY   │ /var/uploads/...         │ No       │ No          │
│ PORT                │ 8080                     │ No       │ No          │
│ LOG_LEVEL           │ INFO                     │ No       │ No          │
│ SPRING_PROFILES_..  │ prod                     │ No       │ No          │
└─────────────────────┴──────────────────────────┴──────────┴─────────────┘
```

---

**Never commit sensitive environment variables! Use .gitignore for .env files. 🔐**

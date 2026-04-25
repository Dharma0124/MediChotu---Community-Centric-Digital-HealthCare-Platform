# 🏥 MediChotu - Community Centric Digital Healthcare Platform

![Status](https://img.shields.io/badge/Status-FYP%20Ready-brightgreen)
![Java](https://img.shields.io/badge/Java-17-green)
![Spring Boot](https://img.shields.io/badge/SpringBoot-3.4.1-green)
![React](https://img.shields.io/badge/React-19.2-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

## 📖 Project Overview

**MediChotu** is a comprehensive healthcare management platform connecting patients with doctors for seamless appointment booking, AI-powered consultations, and health management. Built as a Final Year Project using modern full-stack technologies.

### 🎯 Key Features

✅ **Multi-Role Authentication**
- Patient, Doctor, Receptionist, Admin (SuperAdmin)
- JWT-based secure authentication
- Email verification for new users

✅ **Appointment Management**
- Real-time slot availability
- Appointment booking & confirmation
- Automated email reminders
- Appointment history tracking

✅ **AI-Powered Chat**
- Real-time chat with doctors
- Google Gemini AI integration
- Health consulting assistance
- Conversation history

✅ **Profile Management**
- Profile picture upload & deletion
- User profile editing
- Role-specific dashboards
- Personal health records

✅ **Notifications & Scheduling**
- Appointment reminders (before appointment)
- Follow-up reminders for patients
- Durable job worker with retry logic
- Batch processing of notifications

✅ **Location-Based Features**
- Geographic location filtering
- Hospital search by area
- Proximity-based doctor finder

✅ **Responsive Design**
- Works on desktop, tablet, mobile
- Modern UI with Tailwind CSS
- Accessibility optimized

---

## 🛠️ Technology Stack

### Backend
- **Framework:** Spring Boot 3.4.1
- **Language:** Java 17
- **Database:** MongoDB Atlas (cloud)
- **Authentication:** JWT + Spring Security
- **AI Integration:** Spring AI (Google Gemini)
- **Task Scheduling:** Spring Scheduler with Cron jobs
- **Build Tool:** Maven 3.9

### Frontend
- **Framework:** React 19.2.0
- **Build Tool:** Vite 7.2.4
- **Styling:** Tailwind CSS 4.1
- **Routing:** React Router v7
- **HTTP Client:** Axios
- **UI Components:** Lucide React Icons
- **Notifications:** React Hot Toast
- **Maps:** Leaflet + React Leaflet
- **Charts:** Recharts
- **Documents:** React Markdown, jsPDF

### DevOps
- **Containerization:** Docker (2-stage builds)
- **Orchestration:** Docker Compose
- **Web Server:** Nginx (frontend)
- **Cloud:** MongoDB Atlas, Render

---

## 📁 Project Structure

```
MediChotu/
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/myapps/healthcare/
│   │   │   │   ├── controller/          # REST endpoints
│   │   │   │   ├── service/             # Business logic
│   │   │   │   ├── repository/          # MongoDB queries
│   │   │   │   ├── model/               # Entity classes
│   │   │   │   ├── config/              # Spring configurations
│   │   │   │   ├── security/            # JWT & Auth
│   │   │   │   └── common/              # Utilities
│   │   │   └── resources/
│   │   │       ├── application.properties          # Shared config
│   │   │       ├── application-dev.properties      # Dev secrets (git-ignored)
│   │   │       └── application-prod.properties     # Prod config
│   │   └── test/
│   ├── pom.xml                          # Maven dependencies
│   └── Dockerfile                       # Backend container
│
├── frontend/
│   ├── src/
│   │   ├── components/                  # Reusable components
│   │   │   ├── ProfilePictureUpload.jsx # NEW: Profile pic upload
│   │   │   ├── SlotGrid.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── ...
│   │   ├── pages/                       # Application pages
│   │   │   ├── DoctorDashboard.jsx      # Doctor home
│   │   │   ├── DashboardPage.jsx        # Patient/admin dashboard
│   │   │   ├── SettingsPage.jsx         # User settings
│   │   │   ├── LoginPage.jsx
│   │   │   └── ...
│   │   ├── api.js                       # API client
│   │   ├── App.jsx                      # Main component
│   │   └── main.jsx
│   ├── public/                          # Static assets
│   ├── Dockerfile                       # Frontend container
│   ├── nginx.conf                       # Nginx configuration
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── docker-compose.yml                   # Local development stack
├── Dockerfile                           # Backend container
├── DEPLOYMENT_5DAY_PLAN.md              # Complete deployment guide
├── README.md                            # This file
└── .git/                               # Git repository

```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Java 17** or higher
- **Node.js 18+** with npm
- **MongoDB Atlas** account (free tier fine)
- **Git**

### Option 1: Docker Compose (Easiest)

```bash
# 1. Clone repository
git clone <repo-url>
cd MediChotu

# 2. Create .env file with your credentials
cat > .env << EOF
MONGODB_URI=mongodb+srv://your_user:your_password@your_cluster.mongodb.net/healthcare
MONGODB_DATABASE=HealthCareDB
JWT_SECRET=your_secret_key
GEMINI_API_KEY=your_gemini_key
MAIL_USERNAME=your_email@gmail.com
MAIL_PASSWORD=your_app_password
MAIL_FROM=noreply@medichotu.com
MAIL_BRAND_NAME=MediChotu
ADMIN_SECRET_KEY=your_admin_secret
FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
VITE_API_URL=http://localhost:8080/api
EOF

# 3. Start services
docker-compose up --build

# 4. Open browser
# Frontend: http://localhost:5173
# Backend API: http://localhost:8080/api
# Health: http://localhost:8080/api/actuator/health
```

### Option 2: Manual Setup

**Backend:**
```bash
cd backend

# Create application-dev.properties (not in git)
cat > src/main/resources/application-dev.properties << EOF
spring.data.mongodb.uri=mongodb+srv://...
spring.data.mongodb.database=HealthCareDB
jwt.secret=your-secret-key
spring.ai.openai.api-key=your-gemini-key
spring.mail.username=your-email
spring.mail.password=your-app-password
medichotu.mail.from=noreply@medichotu.com
medichotu.mail.brand-name=MediChotu
medichotu.admin.secret-key=your-admin-secret
cors.allowed-origins=http://localhost:5173
medichotu.frontend.url=http://localhost:5173
medichotu.uploads.directory=./uploads/profile-pictures
medichotu.uploads.max-size=2097152
EOF

# Build & run
mvn clean spring-boot:run
```

**Frontend:**
```bash
cd frontend

npm install
npm run dev

# Open http://localhost:5173
```

---

## 📖 API Documentation

### Key Endpoints

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/verify-email` - Verify email
- `POST /api/auth/logout` - Logout user

#### Profile Management
- `POST /api/profile/doctor/picture` - Upload doctor profile picture
- `DELETE /api/profile/doctor/picture` - Delete doctor picture
- `POST /api/profile/patient/picture` - Upload patient profile picture
- `DELETE /api/profile/patient/picture` - Delete patient picture
- `GET /api/uploads/profile-pictures/{filename}` - Get picture (public)

#### Appointments
- `GET /api/appointments` - List user appointments
- `POST /api/appointments` - Book appointment
- `PUT /api/appointments/{id}` - Update appointment
- `DELETE /api/appointments/{id}` - Cancel appointment

#### Doctors
- `GET /api/doctors` - List all doctors
- `GET /api/doctors/{id}` - Get doctor details
- `POST /api/doctors/{id}/slots` - Get available slots

#### Chat
- `POST /api/chat/send` - Send message to doctor/AI
- `GET /api/chat/{conversationId}` - Get chat history

#### Admin
- `GET /api/admin/users` - List all users
- `GET /api/admin/appointments` - List all appointments
- `GET /api/admin/dashboard` - Dashboard statistics

Full API documentation: See `/api/swagger-ui.html` when app is running (if Swagger enabled)

---

## 🔑 Test Credentials

### For Local Development:

**Admin Account**
```
Email: admin@example.com
Password: admin123
Role: Admin
```

**Doctor Account**
```
Email: doctor@example.com
Password: doctor123
Role: Doctor
```

**Patient Account**
```
Email: patient@example.com
Password: patient123
Role: Patient
```

---

## 📝 Configuration

### Environment Variables (Production)

All production secrets use environment variables (no hardcoded values):

```bash
# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/db
MONGODB_DATABASE=HealthCareDB

# Security
JWT_SECRET=<64-char hex string>
ADMIN_SECRET_KEY=<32-char hex string>

# AI
GEMINI_API_KEY=AIzaSy...

# Email
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=<app-specific-password>
MAIL_FROM=noreply@example.com
MAIL_BRAND_NAME=MediChotu

# Deployment
FRONTEND_URL=https://medichotu.example.com
CORS_ALLOWED_ORIGINS=https://medichotu.example.com

# File Uploads
UPLOADS_DIRECTORY=/var/uploads/profile-pictures

# Server
PORT=8080
SPRING_PROFILES_ACTIVE=prod
LOG_LEVEL=INFO
```

---

## 🧪 Testing

### Backend Unit Tests
```bash
cd backend
mvn test
```

### Frontend Linting
```bash
cd frontend
npm run lint
```

### Build Production Bundles
```bash
# Backend
cd backend && mvn clean package -DskipTests

# Frontend
cd frontend && npm run build
```

---

## 🐳 Docker Deployment

### Build Images
```bash
# Build backend
docker build -t medichotu-backend:latest .

# Build frontend
docker build -t medichotu-frontend:latest ./frontend
```

### Run with Docker Compose
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

---

## 🌐 Cloud Deployment (Optional)

### Option 1: Render.com (Free tier available)

1. Push code to GitHub
2. Go to render.com
3. New → Web Service → Connect GitHub
4. Configure environment variables
5. Deploy

### Option 2: Railway.app

Similar to Render, also free tier

### Option 3: Local Docker (For presentations)

Use `docker-compose up` on any machine

---

## ⚙️ Configuration Management

### Development (`application-dev.properties`)
- Local MongoDB connection
- Debug logging enabled
- Localhost CORS
- Local file uploads
- **Never commit:** Contains secrets

### Production (`application-prod.properties`)
- All secrets from environment variables
- Info logging level
- Production URLs
- Health check endpoints
- **Safe to commit:** No secrets

### Shared (`application.properties`)
- Common settings for all profiles
- Gemini AI configuration
- Gmail SMTP settings
- Scheduler configurations
- Reminder job settings
- **Safe to commit:** No secrets

---

## 🔐 Security Features

✅ **JWT Authentication**
- Token-based authentication
- 24-hour expiration
- Secure password hashing

✅ **Spring Security**
- CORS configuration
- Input validation
- SQL injection prevention

✅ **Data Protection**
- MongoDB connection pooling
- Secrets in environment variables
- No hardcoded credentials

✅ **File Upload Validation**
- MIME type checking
- File size limits (2MB profile, 5MB documents)
- Unique filename generation

---

## 🐛 Troubleshooting

### Backend won't start
```bash
# Check MongoDB connection
curl https://healthcaredb.mongodb.net/

# Check environment variables
env | grep MONGODB

# View logs
docker-compose logs backend
```

### Profile picture upload fails
```bash
# Check permissions
ls -la ./uploads/profile-pictures/

# Ensure directory exists
mkdir -p ./uploads/profile-pictures
chmod -R 755 ./uploads/
```

### Frontend can't connect to backend
```bash
# Check CORS setting
curl -i http://localhost:8080/api/actuator/health

# Check API URL
grep API_BASE_URL frontend/src/api.js
```

### Email not sending
```bash
# Verify Gmail app password (not regular password)
# Settings → Security → App passwords

# Test SMTP connection
telnet smtp.gmail.com 587
```

See `DEPLOYMENT_5DAY_PLAN.md` for comprehensive troubleshooting

---

## 👥 Team Members

| Role | Name | Email |
|------|------|-------|
| **Full Stack** | [Your Name] | [your.email@example.com] |
| **Backend** | [Team Member 2] | [email2@example.com] |
| **Frontend** | [Team Member 3] | [email3@example.com] |

---

## 📚 Documentation

- [Deployment Guide](./DEPLOYMENT_5DAY_PLAN.md) - Step-by-step deployment
- [Docker Commands](./DOCKER_COMMANDS.md) - Docker cheatsheet
- [Demo Script](./DEMO_SCRIPT.md) - Presentation guide
- [API Reference](./API_REFERENCE.md) - API endpoints
- [Architecture](./ARCHITECTURE.md) - System design

---

## 📋 Checklist for FYP Submission

- [x] All features working locally
- [x] Docker setup completed
- [x] Production configuration ready
- [x] Database properly configured
- [x] API endpoints documented
- [x] No hardcoded secrets
- [x] README comprehensive
- [x] Project structure clear
- [ ] Code comments added (if needed)
- [ ] Team members listed

---

## 📄 License

This project is licensed under the MIT License. See LICENSE file for details.

---

## 🙏 Acknowledgments

- Spring Boot documentation and community
- MongoDB Atlas for database hosting
- Google Gemini AI for intelligent features
- React and Tailwind CSS communities
- Final Year Project Guidelines

---

## 📞 Support

For issues or questions:
1. Check troubleshooting section above
2. Review API documentation
3. Check deployment guide
4. Contact team members

---

**🎉 Built with ❤️ for FYP Submission**

Last Updated: April 2026

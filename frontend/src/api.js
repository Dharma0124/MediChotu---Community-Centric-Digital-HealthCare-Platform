import axios from 'axios';

// Get API URL from environment, default to localhost for development
const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: apiUrl,
});

// Auto-attach Bearer token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses globally (expired/invalid token)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('userId');
      // Only redirect if not already on login/register
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// --- Chat API helpers ---
export const chatApi = {
  sendMessage: (message, sessionId, patientContext) =>
    api.post('/api/chat/message', { message, sessionId, patientContext }),

  searchDoctors: (specialty, city) =>
    api.get('/api/chat/doctors', { params: { specialty, city: city || undefined } }),

  getSlots: (doctorId, date) =>
    api.get('/api/chat/slots', { params: { doctorId, date } }),

  getCities: () => api.get('/api/chat/cities'),

  getSpecialties: () => api.get('/api/chat/specialties'),

  closeSession: (sessionId) =>
    api.post('/api/chat/session/close', { sessionId }),
};

// --- Auth API helpers (with email verification) ---
export const authApi = {
  login: (email, password) =>
    api.post('/api/auth/login', { email, password }),

  registerPatient: (data) =>
    api.post('/api/auth/register/patient', data),

  registerDoctor: (data) =>
    api.post('/api/auth/register/doctor', data),

  registerHospital: (data) =>
    api.post('/api/auth/register/hospital', data),

  verifyEmail: (email, token) =>
    api.post('/api/auth/verify-email', { email, token }),

  changePassword: (currentPassword, newPassword) =>
    api.post('/api/auth/change-password', { currentPassword, newPassword }),

  forgotPassword: (email) =>
    api.post('/api/auth/forgot-password', { email }),

  resetPassword: (email, otp, newPassword) =>
    api.post('/api/auth/reset-password', { email, otp, newPassword }),

  logout: (refreshToken) =>
    api.post('/api/auth/logout', { refreshToken }),

  refreshToken: (refreshToken) =>
    api.post('/api/auth/refresh', { refreshToken }),
};

// --- Profile API helpers (with picture upload) ---
export const profileApi = {
  uploadDoctorPicture: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/api/profile/doctor/picture', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  deleteDoctorPicture: () =>
    api.delete('/api/profile/doctor/picture'),

  uploadPatientPicture: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/api/profile/patient/picture', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  deletePatientPicture: () =>
    api.delete('/api/profile/patient/picture'),

  getProfilePicture: (filename) =>
    api.get(`/api/uploads/profile-pictures/${filename}`, { responseType: 'blob' }),
};

export default api;

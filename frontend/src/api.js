import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080',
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

export default api;

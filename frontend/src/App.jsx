import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Loading component for Suspense fallback
const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
    <div style={{ textAlign: 'center' }}>
      <div style={{ width: 50, height: 50, border: '4px solid #e2e8f0', borderTop: '4px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }}></div>
      <p style={{ color: '#64748b', fontSize: 14 }}>Loading...</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  </div>
);

// Error Boundary to catch runtime crashes
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('ErrorBoundary caught:', error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 40, textAlign: 'center' }}>
          <h2 style={{ color: 'red' }}>Something went wrong</h2>
          <pre style={{ textAlign: 'left', background: '#f1f5f9', padding: 16, borderRadius: 8, maxWidth: 600, margin: '16px auto', overflow: 'auto' }}>
            {this.state.error?.toString()}
          </pre>
          <button onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
            style={{ padding: '8px 24px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', marginTop: 12 }}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Lazy-loaded pages for code-splitting
const LoginPage = React.lazy(() => import('./pages/LoginPage'));
const RegisterPage = React.lazy(() => import('./pages/RegisterPage'));
const VerifyEmailPage = React.lazy(() => import('./pages/VerifyEmailPage'));
const DashboardPage = React.lazy(() => import('./pages/DashboardPage'));
const ReceptionistDashboard = React.lazy(() => import('./pages/ReceptionistDashboard'));
const DoctorDashboard = React.lazy(() => import('./pages/DoctorDashboard'));
const HospitalDetailsPage = React.lazy(() => import('./pages/HospitalDetailsPage'));
const ChangePasswordPage = React.lazy(() => import('./pages/ChangePasswordPage'));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage'));
const HelpPage = React.lazy(() => import('./pages/HelpPage'));
const SuperAdminPage = React.lazy(() => import('./pages/SuperAdminPage'));

// Route Guard
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Toaster position="top-right" toastOptions={{ duration: 3000, style: { background: '#1e293b', color: '#fff' } }} />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/super-admin" element={
              <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR', 'RECEPTIONIST']}>
                <SuperAdminPage />
              </ProtectedRoute>
            } />

            {/* Shared Authenticated Routes (any logged-in user) */}
            <Route path="/change-password" element={
              <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR', 'RECEPTIONIST']}>
                <ChangePasswordPage />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR', 'RECEPTIONIST']}>
                <SettingsPage />
              </ProtectedRoute>
            } />
            <Route path="/help" element={
              <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR', 'RECEPTIONIST']}>
                <HelpPage />
              </ProtectedRoute>
            } />

            {/* Patient Routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <DashboardPage />
              </ProtectedRoute>
            } />
            <Route path="/hospital/:id" element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <HospitalDetailsPage />
              </ProtectedRoute>
            } />

            {/* Doctor Routes */}
            <Route path="/doctor-dashboard" element={
              <ProtectedRoute allowedRoles={['DOCTOR']}>
                <DoctorDashboard />
              </ProtectedRoute>
            } />

            {/* Receptionist Routes */}
            <Route path="/receptionist-dashboard" element={
              <ProtectedRoute allowedRoles={['RECEPTIONIST']}>
                <ReceptionistDashboard />
              </ProtectedRoute>
            } />

            {/* 404 Catch-all */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
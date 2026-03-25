import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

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

// Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import DashboardPage from './pages/DashboardPage'; // Patient Dashboard
import ReceptionistDashboard from './pages/ReceptionistDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import HospitalDetailsPage from './pages/HospitalDetailsPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import SettingsPage from './pages/SettingsPage';
import HelpPage from './pages/HelpPage';
import SuperAdminPage from './pages/SuperAdminPage';

// Route Guard
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <ErrorBoundary>
    <Router>
      <Toaster position="top-right" toastOptions={{ duration: 3000, style: { background: '#1e293b', color: '#fff' } }} />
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
    </Router>
    </ErrorBoundary>
  );
}

export default App;
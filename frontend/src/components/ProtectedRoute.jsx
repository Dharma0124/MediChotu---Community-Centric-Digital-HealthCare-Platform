import React from 'react';
import { Navigate } from 'react-router-dom';

/**
 * Route guard that checks authentication and role-based access.
 *
 * @param {React.ReactNode} children – the page element to render
 * @param {string[]} allowedRoles – roles permitted to view this route (e.g. ['PATIENT'])
 */
const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem('token');
  const role  = localStorage.getItem('role');

  // 1. Not logged in → send to login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // 2. Logged in but wrong role → redirect to their own dashboard
  if (allowedRoles && !allowedRoles.includes(role)) {
    const dashboardMap = {
      PATIENT:      '/dashboard',
      DOCTOR:       '/doctor-dashboard',
      RECEPTIONIST: '/receptionist-dashboard',
    };
    return <Navigate to={dashboardMap[role] || '/login'} replace />;
  }

  // 3. Authorised
  return children;
};

export default ProtectedRoute;

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, isProviderVerifiedAndActive } from '../context/AuthContext';
import Forbidden from '../pages/public/Forbidden';

export const RoleBasedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (!allowedRoles.includes(role)) {
    return <Forbidden />;
  }

  return children;
};

/**
 * Blocks unverified or inactive providers from accessing operational provider routes
 * (dashboard, bookings, services, availability, earnings, quotations, reviews, etc.),
 * redirecting them strictly to /provider/verification.
 */
export const VerifiedProviderRoute = ({ children }) => {
  const { isAuthenticated, user, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (role !== 'PROVIDER') {
    return <Forbidden />;
  }

  if (!isProviderVerifiedAndActive(user)) {
    return <Navigate to="/provider/verification" replace />;
  }

  return children;
};

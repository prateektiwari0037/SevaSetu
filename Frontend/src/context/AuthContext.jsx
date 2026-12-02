import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export const AuthContext = createContext(null);

export const isProviderVerifiedAndActive = (user) => {
  if (!user || user.role !== 'PROVIDER') return false;
  return (
    user.accountStatus === 'ACTIVE' &&
    user.providerProfile?.verificationStatus === 'APPROVED'
  );
};

export const getDashboardRoute = (role, user = null) => {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'PROVIDER':
      if (user && !isProviderVerifiedAndActive(user)) {
        return '/provider/verification';
      }
      return '/provider/dashboard';
    case 'CUSTOMER':
    default:
      return '/customer/dashboard';
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem('sevasetu_token');
      const saved = localStorage.getItem('sevasetu_user');
      return savedToken && saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('sevasetu_token') || null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('sevasetu_token')));

  const refreshUser = useCallback(async () => {
    if (!token || !localStorage.getItem('sevasetu_token')) return null;
    try {
      const res = await api.get('/auth/me');
      if (res?.data?.user) {
        setUser(res.data.user);
        localStorage.setItem('sevasetu_user', JSON.stringify(res.data.user));
        return res.data.user;
      }
    } catch (err) {
      if (err?.status !== 401) {
        console.error('Session validation error:', err);
      }
      setUser(null);
      setToken(null);
      localStorage.removeItem('sevasetu_token');
      localStorage.removeItem('sevasetu_user');
    }
    return null;
  }, [token]);

  useEffect(() => {
    const init = async () => {
      await refreshUser();
      setLoading(false);
    };
    init();
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: loggedInUser, token: authToken } = res.data;
    setUser(loggedInUser);
    setToken(authToken);
    localStorage.setItem('sevasetu_token', authToken);
    localStorage.setItem('sevasetu_user', JSON.stringify(loggedInUser));
    return loggedInUser;
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    const { user: registeredUser, token: authToken } = res.data;
    setUser(registeredUser);
    setToken(authToken);
    localStorage.setItem('sevasetu_token', authToken);
    localStorage.setItem('sevasetu_user', JSON.stringify(registeredUser));
    return registeredUser;
  };

  const googleLogin = async ({ credential, idToken, role = 'CUSTOMER', profile } = {}) => {
    const res = await api.post('/auth/google', { credential, idToken, role, profile });
    const { user: authUser, token: authToken } = res.data;
    setUser(authUser);
    setToken(authToken);
    localStorage.setItem('sevasetu_token', authToken);
    localStorage.setItem('sevasetu_user', JSON.stringify(authUser));
    return authUser;
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem('sevasetu_token');
      localStorage.removeItem('sevasetu_user');
      window.location.href = '/login';
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('sevasetu_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        role: user?.role,
        isVerifiedProvider: isProviderVerifiedAndActive(user),
        login,
        register,
        googleLogin,
        logout,
        updateUser,
        refreshUser,
        getDashboardRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

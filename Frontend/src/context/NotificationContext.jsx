import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

const notifId = (n) => n?.id || n?._id || '';

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestArrival, setLatestArrival] = useState(null);
  const seenIdsRef = useRef(new Set());
  const initializedRef = useRef(false);

  const fetchNotifications = useCallback(async () => {
    if (authLoading || !isAuthenticated || !localStorage.getItem('sevasetu_token')) return;
    try {
      const res = await api.get('/notifications');
      if (res.data) {
        const list = res.data.notifications || [];
        setNotifications(list);
        setUnreadCount(res.data.unreadCount || 0);

        if (!initializedRef.current) {
          list.forEach((n) => {
            const id = notifId(n);
            if (id) seenIdsRef.current.add(id);
          });
          initializedRef.current = true;
        } else {
          const newlyArrived = list.find((n) => {
            const id = notifId(n);
            return id && !seenIdsRef.current.has(id) && !n.isRead;
          });
          list.forEach((n) => {
            const id = notifId(n);
            if (id) seenIdsRef.current.add(id);
          });
          if (newlyArrived) {
            setLatestArrival(newlyArrived);
          }
        }
      }
    } catch (err) {
      if (err?.status === 401) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }
      console.error('Error fetching notifications:', err);
    }
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 8000); // 8s live refresh
      const handleVisibilityOrFocus = () => {
        if (document.visibilityState === 'visible') {
          fetchNotifications();
        }
      };
      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
      return () => {
        clearInterval(interval);
        window.removeEventListener('focus', handleVisibilityOrFocus);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      };
    } else if (!isAuthenticated) {
      seenIdsRef.current.clear();
      initializedRef.current = false;
      setNotifications([]);
      setUnreadCount(0);
      setLatestArrival(null);
    }
  }, [authLoading, isAuthenticated, fetchNotifications]);

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (notifId(n) === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const clearLatestArrival = useCallback(() => setLatestArrival(null), []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        latestArrival,
        clearLatestArrival,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

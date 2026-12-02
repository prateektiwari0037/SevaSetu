import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Wrench,
  LayoutDashboard,
  CalendarCheck,
  FileText,
  AlertCircle,
  MapPin,
  Star,
  Layers,
  Heart,
  LifeBuoy,
  User,
  Settings,
  Briefcase,
  DollarSign,
  ShieldCheck,
  Clock,
  Users,
  CheckCircle,
  Grid,
  CreditCard,
  BarChart3,
  Sliders,
  LogOut,
  Bell,
  Menu,
  X,
  Globe,
  ChevronRight,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth, isProviderVerifiedAndActive } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotifications } from '../../context/NotificationContext';
import LocationSyncBar from '../common/LocationSyncBar';
import { ThemeToggle, InstallAppButton, InstallAppBanner, InstallAppGuideModal } from '../ui';
import { Brand, UserAvatar } from '../ui/Experience';
import AccountMenu from './AccountMenu';
import MobileBottomNav from './MobileBottomNav';

export default function DashboardLayout() {
  const { user, role, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { notifications, unreadCount, latestArrival, clearLatestArrival, markAsRead, markAllAsRead } =
    useNotifications();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const sidebarRef = useRef(null);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
  useEffect(() => {
    const resize = () => { setIsMobile(window.innerWidth < 1024); if (window.innerWidth >= 1024) setSidebarOpen(false); };
    window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    if (!sidebarOpen || !isMobile) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector('a,button')?.focus();
    const key = e => {
      if (e.key === 'Escape') setSidebarOpen(false);
      if (e.key !== 'Tab') return;
      const items = sidebarRef.current?.querySelectorAll('a[href],button:not(:disabled)');
      if (!items?.length) return;
      const first = items[0], last = items[items.length-1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown',key);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown',key); previous?.focus?.(); };
  },[sidebarOpen,isMobile]);
  const location = useLocation();
  const navigate = useNavigate();

  const notificationsPath =
    role === 'CUSTOMER'
      ? '/customer/notifications'
      : role === 'PROVIDER'
      ? '/provider/notifications'
      : '/admin/dashboard';

  useEffect(() => {
    if (!notifOpen) return undefined;
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  useEffect(() => {
    if (!latestArrival) return undefined;
    const timer = setTimeout(() => clearLatestArrival?.(), 8000);
    return () => clearTimeout(timer);
  }, [latestArrival, clearLatestArrival]);

  const handleOpenNotification = (n) => {
    const id = n.id || n._id;
    if (!n.isRead && id) markAsRead(id);
    setNotifOpen(false);
    clearLatestArrival?.();
    if (n.link) {
      navigate(n.link);
    } else {
      navigate(notificationsPath);
    }
  };

  // Navigation configurations per role
  const customerLinks = [
    { name: t('cNavDashboard'), path: '/customer/dashboard', icon: LayoutDashboard },
    { name: t('cNavServices'), path: '/customer/services', icon: Wrench },
    { name: t('cNavBookings'), path: '/customer/bookings', icon: CalendarCheck },
    { name: t('cNavEmergency'), path: '/customer/emergency', icon: AlertCircle, alert: true },
    { name: t('cNavFavorites'), path: '/customer/favorites', icon: Heart },
    { name: t('cNavReviews'), path: '/customer/reviews', icon: Star },
    { name: t('cNavAddresses'), path: '/customer/addresses', icon: MapPin },
    { name: t('cNavNotifications'), path: '/customer/notifications', icon: Bell, badge: unreadCount },
    { name: t('cNavComplaints'), path: '/customer/complaints', icon: LifeBuoy },
    { name: t('cNavSubscriptions'), path: '/customer/subscriptions', icon: Layers },
    { name: t('cNavProfile'), path: '/customer/profile', icon: User },
    { name: t('cNavSettings'), path: '/customer/settings', icon: Settings },
    { name: 'Support', path: '/customer/support', icon: LifeBuoy },
  ];

  const providerLinks = [
    { name: 'Dashboard', path: '/provider/dashboard', icon: LayoutDashboard },
    { name: 'Booking Requests', path: '/provider/bookings', icon: CalendarCheck },
    { name: 'Multiple Quotations', path: '/provider/quotations', icon: FileText },
    { name: 'My Services', path: '/provider/services', icon: Briefcase },
    { name: 'Add Service', path: '/provider/services/add', icon: Wrench },
    { name: 'Availability', path: '/provider/availability', icon: Clock },
    { name: 'Earnings & Payouts', path: '/provider/earnings', icon: DollarSign },
    { name: 'Verification Desk', path: '/provider/verification', icon: ShieldCheck },
    { name: 'Customer Reviews', path: '/provider/reviews', icon: Star },
    { name: 'Notifications', path: '/provider/notifications', icon: Bell },
    { name: 'Provider Profile', path: '/provider/profile', icon: User },
    { name: 'Settings', path: '/provider/settings', icon: Settings },
  ];

  const adminLinks = [
    { name: 'Dashboard Overview', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Active Customers', path: '/admin/users', icon: Users },
    { name: 'Provider Management', path: '/admin/providers', icon: Briefcase },
    { name: 'Verification Desk', path: '/admin/verifications', icon: CheckCircle },
    { name: 'Category Management', path: '/admin/categories', icon: Grid },
    { name: 'Service Management', path: '/admin/services', icon: Layers },
    { name: 'Booking Monitor', path: '/admin/bookings', icon: CalendarCheck },
    { name: 'Quotation Monitor', path: '/admin/quotations', icon: FileText },
    { name: 'Complaints Resolution', path: '/admin/complaints', icon: LifeBuoy },
    { name: 'Payments & Comm.', path: '/admin/payments', icon: CreditCard },
    { name: 'Subscription Plans', path: '/admin/subscriptions', icon: Layers },
    { name: 'Analytics & Reports', path: '/admin/reports', icon: BarChart3 },
    { name: 'Platform Settings', path: '/admin/settings', icon: Sliders },
  ];

  const isProviderRestricted = role === 'PROVIDER' && !isProviderVerifiedAndActive(user);

  let currentLinks = customerLinks;
  if (role === 'PROVIDER') {
    currentLinks = isProviderRestricted
      ? [{ name: 'Verification Desk', path: '/provider/verification', icon: ShieldCheck }]
      : providerLinks;
  } else if (role === 'ADMIN') currentLinks = adminLinks;

  // Highlight the most specific link matching the current path (so /customer/bookings/123
  // highlights "My Bookings", and /provider/services/add highlights "Add Service" only).
  const activePath = currentLinks
    .map((l) => l.path)
    .filter((p) => location.pathname === p || location.pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];

  const roleBadgeColors = {
    ADMIN: 'bg-primary-100 text-primary-700 border-primary-200',
    PROVIDER: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    CUSTOMER: 'bg-amber-100 text-amber-700 border-amber-200',
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      <a href="#dashboard-content" className="skip-link">Skip to content</a>
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <Brand/>
        <div className="flex items-center space-x-2">
          <ThemeToggle />
          <Link
            to={notificationsPath}
            aria-label="Notifications"
            className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      {role !== 'ADMIN' && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-1.5">
          <LocationSyncBar variant="header" />
        </div>
      )}

      {/* Sidebar Navigation */}
      <aside ref={sidebarRef} role={isMobile ? "dialog" : undefined} aria-modal={isMobile && sidebarOpen ? true : undefined} aria-label="Workspace navigation" inert={isMobile && !sidebarOpen ? "" : undefined}
        className={`dashboard-sidebar fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="sidebar-brand flex items-center justify-between"><Brand light/><button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation menu" className="lg:hidden text-slate-200 min-w-11 min-h-11 flex items-center justify-center"><X size={20}/></button></div>
        <div className="sidebar-identity"><UserAvatar name={user?.customerProfile?.fullName || user?.providerProfile?.fullName || user?.adminProfile?.fullName || user?.email}/><div className="min-w-0"><p className="text-sm font-semibold text-white truncate">{user?.customerProfile?.fullName || user?.providerProfile?.fullName || user?.adminProfile?.fullName || user?.email}</p><p className="text-xs text-primary-200 mt-1">{role === 'ADMIN' ? 'Administration' : role === 'PROVIDER' ? 'Professional workspace' : 'Your personal workspace'}</p></div></div>

        {/* Navigation Links */}
        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {currentLinks.map((item) => {
            const Icon = item.icon;
            const isActive = item.path === activePath;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-3 py-2 text-xs font-medium rounded-xl transition ${
                  isActive
                    ? 'bg-primary-600 text-white shadow-xs font-semibold'
                    : item.alert
                    ? 'text-red-700 bg-red-50 hover:bg-red-100 font-bold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mr-2.5 shrink-0 ${
                    isActive ? 'text-white' : item.alert ? 'text-red-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.name}</span>
                {item.badge > 0 && (
                  <span
                    className={`ml-auto min-w-[1.25rem] px-1 text-center rounded-full text-xs font-bold ${
                      isActive ? 'bg-white/25 text-white' : 'bg-red-600 text-white'
                    }`}
                    aria-label={`${item.badge} unread`}
                  >
                    {item.badge}
                  </span>
                )}
                {isActive && !item.badge && <ChevronRight className="w-3.5 h-3.5 ml-auto text-primary-200" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Bar in Sidebar */}
        <div className="sidebar-bottom space-y-1">
          <InstallAppButton variant="sidebar" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={isDark}
            className="flex items-center w-full px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            {isDark ? (
              <Sun className="w-4 h-4 mr-2.5 text-coral-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 mr-2.5 text-primary-300" aria-hidden="true" />
            )}
            <span>Theme: {isDark ? 'Dark' : 'Light'}</span>
          </button>
          <button
            onClick={toggleLanguage}
            className="flex items-center w-full px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            <Globe className="w-4 h-4 mr-2.5 text-slate-400" />
            <span>Language: {lang === 'en' ? 'English' : 'हिन्दी'}</span>
          </button>
          <button
            onClick={logout}
            className="flex items-center w-full px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-xl transition"
          >
            <LogOut className="w-4 h-4 mr-2.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="dashboard-topbar hidden lg:flex items-center justify-between h-20 bg-white border-b border-slate-200 px-8 sticky top-0 z-20">
          <div className="flex items-center min-w-0">
            {role !== 'ADMIN' ? (
              <LocationSyncBar variant="header" />
            ) : (
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Admin Control Center
              </span>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <ThemeToggle />
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Toggle notifications"
                aria-expanded={notifOpen}
                aria-haspopup="true"
                className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <>
                    <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white shadow-xs">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  </>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Recent notifications"
                  className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 text-xs font-bold">
                          {unreadCount} unread
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="text-xs font-semibold text-primary-700 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center space-y-1">
                        <Bell className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
                        <p className="text-xs font-semibold text-slate-700">No notifications yet</p>
                        <p className="text-xs text-slate-400">
                          You will be notified here when a provider responds to your request.
                        </p>
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => {
                        const nid = n.id || n._id;
                        return (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => handleOpenNotification(n)}
                            className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 transition ${
                              n.isRead ? '' : 'bg-primary-50/40'
                            }`}
                          >
                            <div
                              className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                n.isRead ? 'bg-slate-100 text-slate-400' : 'bg-primary-100 text-primary-700'
                              }`}
                            >
                              {n.type === 'BOOKING' ? (
                                <CalendarCheck className="w-4 h-4" />
                              ) : (
                                <Bell className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p
                                  className={`text-xs truncate ${
                                    n.isRead ? 'font-medium text-slate-700' : 'font-bold text-slate-900'
                                  }`}
                                >
                                  {n.title}
                                </p>
                                {!n.isRead && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-primary-600 shrink-0"
                                    aria-label="Unread notification"
                                  />
                                )}
                              </div>
                              <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{n.message}</p>
                              {n.createdAt && (
                                <p className="text-xs text-slate-400 mt-1">
                                  {new Date(n.createdAt).toLocaleString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-center">
                    <Link
                      to={notificationsPath}
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-primary-700 hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>
            <AccountMenu user={user} role={role} logout={logout} restricted={isProviderRestricted} />
            <Link
              to="/"
              className="text-xs font-semibold text-slate-600 hover:text-primary-600 border border-slate-200 px-3 py-1.5 rounded-xl hover:bg-slate-50"
            >
              Public Website
            </Link>
          </div>
        </header>

        {/* Live Floating Notification Alert (appears when new notification arrives) */}
        {latestArrival && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-20 right-4 z-50 w-[calc(100%-2rem)] sm:w-96 bg-white border border-primary-200 rounded-2xl shadow-xl p-4 flex items-start gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">{latestArrival.title}</p>
              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{latestArrival.message}</p>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenNotification(latestArrival)}
                  className="text-xs font-bold text-primary-700 hover:underline"
                >
                  Open details
                </button>
                <button
                  type="button"
                  onClick={clearLatestArrival}
                  className="text-xs font-medium text-slate-400 hover:text-slate-600"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={clearLatestArrival}
              aria-label="Close alert"
              className="text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Page Content Viewport */}
        <main id="dashboard-content" tabIndex={-1} className="workspace-content flex-1">
          <div key={location.pathname} className="page-content"><Suspense fallback={<div role="status" className="p-10 text-slate-500">Loading page…</div>}><Outlet /></Suspense></div>
        </main>
      </div>

      {/* Backdrop overlay for mobile drawer */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-30 lg:hidden"
        />
      )}

      <InstallAppBanner />
      <MobileBottomNav variant="dashboard" />
      <InstallAppGuideModal />
    </div>
  );
}

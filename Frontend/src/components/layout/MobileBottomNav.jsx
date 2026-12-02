import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  DollarSign,
  FileText,
  Home,
  LayoutDashboard,
  ShieldCheck,
  Store,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth, getDashboardRoute, isProviderVerifiedAndActive } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function MobileBottomNav({ variant = 'public' }) {
  const { isAuthenticated, role, user } = useAuth();
  const { lang } = useLanguage();
  const hi = lang === 'hi';

  let items = [];

  if (variant === 'dashboard') {
    if (role === 'PROVIDER') {
      const restricted = !isProviderVerifiedAndActive(user);
      items = restricted
        ? [
            { to: '/provider/verification', label: 'Verify', icon: ShieldCheck },
            { to: '/', label: 'Website', icon: Home, end: true },
          ]
        : [
            { to: '/provider/dashboard', label: 'Home', icon: LayoutDashboard },
            { to: '/provider/bookings', label: 'Jobs', icon: CalendarCheck },
            { to: '/provider/quotations', label: 'Quotes', icon: FileText },
            { to: '/provider/earnings', label: 'Earnings', icon: DollarSign },
            { to: '/provider/profile', label: 'Profile', icon: User },
          ];
    } else if (role === 'ADMIN') {
      items = [
        { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/admin/verifications', label: 'Verify', icon: CheckCircle2 },
        { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
        { to: '/admin/users', label: 'Users', icon: Users },
        { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
      ];
    } else {
      items = [
        { to: '/customer/dashboard', label: hi ? 'होम' : 'Home', icon: LayoutDashboard },
        { to: '/customer/services', label: hi ? 'सेवाएँ' : 'Services', icon: Wrench },
        { to: '/customer/bookings', label: hi ? 'बुकिंग' : 'Bookings', icon: CalendarCheck },
        { to: '/customer/emergency', label: 'SOS', icon: AlertCircle, alert: true },
        { to: '/customer/profile', label: hi ? 'प्रोफ़ाइल' : 'Profile', icon: User },
      ];
    }
  } else {
    const accountPath = isAuthenticated ? getDashboardRoute(role, user) : '/login';
    const accountLabel = isAuthenticated ? (hi ? 'डैशबोर्ड' : 'Account') : (hi ? 'साइन इन' : 'Sign In');
    items = [
      { to: '/', label: hi ? 'होम' : 'Home', icon: Home, end: true },
      { to: '/services', label: hi ? 'सेवाएँ' : 'Services', icon: Wrench },
      { to: '/providers', label: hi ? 'पेशेवर' : 'Pros', icon: Briefcase },
      { to: '/shops', label: hi ? 'दुकानें' : 'Shops', icon: Store },
      { to: accountPath, label: accountLabel, icon: isAuthenticated ? LayoutDashboard : User },
    ];
  }

  return (
    <nav aria-label="Mobile bottom navigation" className="mobile-bottom-nav lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `mobile-tab ${isActive ? 'is-active' : ''} ${item.alert ? 'is-alert' : ''}`
            }
          >
            <span className="mobile-tab-icon">
              <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span className="mobile-tab-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

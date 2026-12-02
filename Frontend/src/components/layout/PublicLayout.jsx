import React, { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileBottomNav from './MobileBottomNav';
import { InstallAppBanner, InstallAppGuideModal } from '../ui';
import { FavoritesProvider } from '../../context/FavoritesContext';
import { useAuth } from '../../context/AuthContext';

export default function PublicLayout() {
  const { pathname, hash } = useLocation();
  const { role } = useAuth();
  const auth = ['/login', '/register', '/forgot-password'].includes(pathname) || pathname.startsWith('/reset-password');

  useEffect(() => {
    if (hash) {
      const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView?.());
      return () => cancelAnimationFrame(frame);
    }
    window.scrollTo?.(0, 0);
  }, [pathname, hash]);

  const content = (
    <div className={`flex flex-col min-h-screen ${!auth ? 'has-mobile-bottom-nav' : ''}`}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      {!auth && <Navbar />}
      <main id="main-content" tabIndex={-1} className="grow public-content">
        <Suspense fallback={<div role="status" className="p-10 text-slate-500">Loading page…</div>}>
          <Outlet />
        </Suspense>
      </main>
      {!auth && <Footer />}
      {!auth && <InstallAppBanner />}
      {!auth && <MobileBottomNav variant="public" />}
      <InstallAppGuideModal />
    </div>
  );

  return role === 'CUSTOMER' ? <FavoritesProvider>{content}</FavoritesProvider> : content;
}

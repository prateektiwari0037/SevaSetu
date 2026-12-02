import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Globe, Bell, User, LogOut, Menu, X, LayoutDashboard } from 'lucide-react';
import { useAuth, getDashboardRoute, isProviderVerifiedAndActive } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useNotifications } from '../../context/NotificationContext';
import { LinkButton, Modal, ThemeToggle, InstallAppButton } from '../ui';
import { Brand, UserAvatar } from '../ui/Experience';

export default function Navbar() {
  const { user, isAuthenticated, role, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const { unreadCount, notifications, markAsRead } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [popover, setPopover] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const popoverRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const hi = lang === 'hi';
  const dashboard = getDashboardRoute(role, user);
  const restricted = role === 'PROVIDER' && !isProviderVerifiedAndActive(user);
  const notificationPath = role === 'CUSTOMER' ? '/customer/notifications' : role === 'PROVIDER' && !restricted ? '/provider/notifications' : dashboard;
  const links = [['/',hi?'होम':'Home'],['/services',t('navServices')],['/providers',hi?'पेशेवर खोजें':'Find Professionals'],['/#how-it-works',hi?'कैसे काम करता है':'How It Works'],['/about',t('navAbout')],['/contact',hi?'संपर्क':'Contact']];
  useEffect(() => { setMobileOpen(false); setPopover(null); }, [location.pathname, location.hash]);
  useEffect(() => { const update = () => setScrolled(window.scrollY > 12); update(); window.addEventListener('scroll',update,{passive:true}); return () => window.removeEventListener('scroll',update); }, []);
  useEffect(() => {
    if (!popover) return;
    const close = e => { if (e.type === 'keydown' && e.key === 'Escape') { setPopover(null); popoverRef.current?.querySelector(`[data-trigger="${popover}"]`)?.focus(); } else if (e.type === 'pointerdown' && !popoverRef.current?.contains(e.target)) setPopover(null); };
    document.addEventListener('pointerdown',close); document.addEventListener('keydown',close);
    return () => { document.removeEventListener('pointerdown',close); document.removeEventListener('keydown',close); };
  },[popover]);
  const accountLinks = <><Link to={dashboard}><LayoutDashboard size={17}/>{hi?'डैशबोर्ड':'Dashboard'}</Link>{!restricted && role !== 'ADMIN' && <Link to={`/${role?.toLowerCase()}/profile`}><User size={17}/>{hi?'मेरी प्रोफ़ाइल':'My Profile'}</Link>}<button type="button" onClick={logout} className="text-red-700"><LogOut size={17}/>{hi?'साइन आउट':'Sign out'}</button></>;
  return <><header className={`sticky top-0 z-40 glass-nav border-b border-slate-200 ${scrolled?'nav-scrolled':''}`}><div className="site-container public-nav"><Brand/><nav aria-label="Main navigation" className="public-nav-links">{links.map(([path,label],i)=>path.includes('#') ? <Link key={path} to={path}>{label}</Link> : <NavLink key={path} to={path} end={path==='/'} className={i===0?'nav-home':''}>{label}</NavLink>)}</nav><div className="nav-actions" ref={popoverRef}><InstallAppButton className="hidden md:inline-flex"/><ThemeToggle/><button type="button" onClick={toggleLanguage} className="icon-control" aria-label="Switch Language / भाषा बदलें" title="Switch Language"><Globe size={18}/><span className="sr-only">{lang==='en'?'हिन्दी':'English'}</span></button>{isAuthenticated ? <><div className="relative"><button type="button" data-trigger="notifications" className="icon-control relative" aria-label="Notifications" aria-expanded={popover==='notifications'} onClick={()=>setPopover(popover==='notifications'?null:'notifications')}><Bell size={19}/>{unreadCount>0 && <span className="absolute top-1 right-1 min-w-4 rounded-full bg-red-600 text-white text-xs px-1">{unreadCount>9?'9+':unreadCount}</span>}</button>{popover==='notifications' && <div className="nav-popover" role="region" aria-label="Recent notifications"><p className="font-bold text-sm mb-3">Notifications</p>{notifications.length===0?<p className="text-sm text-slate-500 py-4">No notifications yet.</p>:notifications.slice(0,5).map(n=><button type="button" key={n.id||n._id} onClick={()=>{if(!n.isRead)markAsRead(n.id||n._id);setPopover(null);navigate(n.link||notificationPath);}} className="text-left"><span><strong className="text-sm block">{n.title}</strong><span className="text-xs text-slate-500">{n.message}</span></span></button>)}<Link to={notificationPath} className="text-primary-700 text-sm font-semibold">View all notifications</Link></div>}</div><div className="relative"><button type="button" data-trigger="account" className="icon-control" aria-label="Account options" aria-expanded={popover==='account'} onClick={()=>setPopover(popover==='account'?null:'account')}><UserAvatar name={user?.customerProfile?.fullName||user?.providerProfile?.fullName||user?.email} size="sm"/></button>{popover==='account'&&<div className="nav-popover text-sm" aria-label="Account navigation"><p className="px-2 pb-3 text-slate-500 truncate">{user?.email}</p>{accountLinks}</div>}</div></>:<><Link to="/login" className="mobile-auth text-sm font-semibold text-primary-700 px-2 py-2">{t('navLogin')}</Link><div className="desktop-auth flex items-center gap-2"><LinkButton to="/login" variant="secondary" size="sm">{t('navLogin')}</LinkButton><LinkButton to="/register" size="sm">{hi?'शुरू करें':'Get Started'}</LinkButton></div></>}<button type="button" onClick={()=>setMobileOpen(true)} className="icon-control lg:hidden" aria-label="Open navigation menu" aria-expanded={mobileOpen}><Menu size={21}/></button></div></div></header><Modal open={mobileOpen} onClose={()=>setMobileOpen(false)} title={hi?'नेविगेशन':'Explore SevaSetu'}><nav className="mobile-nav" aria-label="Mobile navigation">{links.map(([path,label])=><Link key={path} to={path} onClick={()=>setMobileOpen(false)}>{label}</Link>)}<Link to="/shops" onClick={()=>setMobileOpen(false)}>{t('navShops')}</Link><Link to="/customer/emergency" onClick={()=>setMobileOpen(false)}>{t('navEmergency')}</Link><div className="mt-3"><InstallAppButton variant="menu-item" onAfterClick={()=>setMobileOpen(false)}/></div><div className="border-t border-slate-200 mt-3 pt-3">{isAuthenticated ? accountLinks : <div className="grid grid-cols-2 gap-3"><LinkButton to="/login" variant="secondary">{t('navLogin')}</LinkButton><LinkButton to="/register">{t('navRegister')}</LinkButton></div>}</div></nav></Modal></>;
}

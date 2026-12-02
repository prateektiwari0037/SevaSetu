import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { UserAvatar } from '../ui/Experience';

export default function AccountMenu({ user, role, logout, restricted }) {
  const menu = useRef(null);
  useEffect(() => {
    const closeOutside = (event) => {
      if (!menu.current?.contains(event.target)) menu.current?.removeAttribute('open');
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);
  if (restricted) return null;
  const name = user?.customerProfile?.fullName || user?.providerProfile?.fullName || user?.adminProfile?.fullName || user?.email;
  const prefix = `/${role?.toLowerCase()}`;
  const close = () => menu.current?.removeAttribute('open');
  return (
    <details ref={menu} className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        close();
        menu.current?.querySelector('summary')?.focus();
      }
    }}>
      <summary aria-label="Account options" className="icon-control">
        <UserAvatar name={name} />
      </summary>
      <nav aria-label="Account navigation" className="nav-popover text-sm">
        <p className="px-2 pb-3 text-slate-500 truncate">{name}</p>
        <Link to={role === 'ADMIN' ? '/admin/settings' : `${prefix}/profile`} onClick={close}>My account</Link>
        <Link to={`${prefix}/settings`} onClick={close}>Settings</Link>
        <button type="button" onClick={logout} className="text-red-700">Sign out</button>
      </nav>
    </details>
  );
}

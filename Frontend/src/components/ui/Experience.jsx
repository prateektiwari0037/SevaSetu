import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Eye, EyeOff, Loader2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Field } from './Form';

export function Brand({ light = false, compact = false }) {
  return <Link to="/" aria-label="SevaSetu home" className={`brand ${light ? 'brand-light' : ''}`}>
    <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M6 23V13l10-7 10 7v10M10 23v-7m12 7v-7M6 23h20M10 18c4-5 8-5 12 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
    {!compact && <span>Seva<span className={light ? 'text-primary-300' : 'text-primary-600'}>Setu</span><span className="brand-dot">.</span></span>}
  </Link>;
}

export function AnimatedSection({ children, className = '', delay = 0, as = 'div', ...rest }) {
  const reduced = useReducedMotion();
  const Component = as === 'section' ? motion.section : motion.div;
  return <Component initial={reduced ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .08 }} transition={{ duration: .5, delay, ease: [.22, 1, .36, 1] }} className={className} {...rest}>{children}</Component>;
}

export function SectionHeading({ eyebrow, title, description, action, centered = false }) {
  return <div className={`section-heading ${centered ? 'section-heading-center' : ''}`}><div>{eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}<h2>{title}</h2>{description && <p className="mt-3 text-slate-600 max-w-xl">{description}</p>}</div>{action}</div>;
}

export function PasswordInput({ label = 'Password', hint, required, error, id, className, ...rest }) {
  const [visible, setVisible] = useState(false);
  return <Field label={label} hint={hint} required={required} error={error} id={id} className={className}>{props => <div className="relative"><input {...props} {...rest} type={visible ? 'text' : 'password'} required={required} className={`${props.className} pr-12`} /><button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase().replace('create ', '')}`} aria-pressed={visible} onClick={() => setVisible(v => !v)} className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-500 rounded-r-xl hover:text-primary-700">{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>}</Field>;
}

export function Accordion({ items, label = 'Frequently asked questions' }) {
  const [active, setActive] = useState(null);
  const id = useId();
  return <div aria-label={label} className="faq-list">{items.map((item, i) => <div key={item.question} className="faq-item"><h3><button type="button" id={`${id}-q-${i}`} aria-expanded={active === i} aria-controls={`${id}-a-${i}`} onClick={() => setActive(active === i ? null : i)}>{item.question}<ChevronDown size={20} className={active === i ? 'rotate-180' : ''} aria-hidden="true" /></button></h3><div className={`faq-answer ${active === i ? 'is-open' : ''}`}><div><div id={`${id}-a-${i}`} role="region" aria-labelledby={`${id}-q-${i}`} hidden={active !== i} className="pb-6 text-slate-600">{item.answer}</div></div></div></div>)}</div>;
}

export function UserAvatar({ name = '', size = 'md' }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'S';
  return <span aria-hidden="true" className={`user-avatar ${size === 'sm' ? 'user-avatar-sm' : ''}`}>{initials}</span>;
}

export function DashboardStatCard({ icon: Icon, label, value, detail, to }) {
  const Content = to ? Link : 'div';
  return <Content {...(to ? { to } : {})} className="stat-card block"><div className="flex items-center justify-between gap-3"><span className="text-sm text-slate-600 font-medium">{label}</span>{Icon && <span className="w-9 h-9 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0"><Icon size={18} aria-hidden="true" /></span>}</div><div className="mt-4 font-display text-3xl font-bold text-gray-900 tracking-tight tabular-nums">{value ?? '—'}</div>{detail && <p className="mt-2 text-xs text-slate-500">{detail}</p>}</Content>;
}

export function SearchBar({ value, onChange, onSubmit, placeholder = 'Search services', label = 'Search services', children }) {
  const id = useId();
  return <form onSubmit={onSubmit} role="search" className="search-bar"><Search size={20} aria-hidden="true" className="text-primary-600 shrink-0"/><label htmlFor={id} className="sr-only">{label}</label><input id={id} type="search" value={value} onChange={onChange} placeholder={placeholder}/>{children}</form>;
}
export function LoadingSpinner({ label = 'Loading…' }) { return <div role="status" className="flex items-center justify-center gap-3 p-8 text-slate-500"><Loader2 size={22} className="animate-spin" aria-hidden="true"/><span>{label}</span></div>; }

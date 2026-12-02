import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MapPin, CalendarCheck } from 'lucide-react';
import { Brand } from '../ui/Experience';
import { ThemeToggle } from '../ui';
import ServiceIllustration from '../brand/ServiceIllustration';
import { useLanguage } from '../../context/LanguageContext';

export default function AuthLayout({ children }) {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  return <div className="auth-layout"><aside className="auth-story"><Brand light/><div className="auth-story-copy"><p className="text-coral-400 text-xs font-bold uppercase tracking-widest mb-5">{hi ? 'आपका पड़ोस। आपके भरोसेमंद पेशेवर।' : 'YOUR NEIGHBORHOOD, CONNECTED.'}</p><h2>{hi ? 'घर का हर काम, अब थोड़ा आसान।' : <>A little help.<br/>A better everyday.</>}</h2><p>{hi ? 'स्थानीय पेशेवर खोजें और अपनी बुकिंग एक जगह संभालें।' : 'The right professional for your home. The right tools for your business. All in one place.'}</p></div><ServiceIllustration compact/><div className="auth-trust"><span><ShieldCheck size={17}/> {hi ? 'प्रोफ़ाइल सत्यापन' : 'Profile verification'}</span><span><MapPin size={17}/> {hi ? 'स्थानीय खोज' : 'Local discovery'}</span><span><CalendarCheck size={17}/> {hi ? 'आसान बुकिंग' : 'Simple booking'}</span></div></aside><div className="auth-form-side"><div className="auth-form-top"><span className="lg:hidden"><Brand/></span><div className="flex items-center gap-2"><ThemeToggle/><Link to="/" className="text-sm font-medium text-slate-500 hover:text-primary-700">{hi ? 'होम पर वापस जाएँ' : 'Back to Home'}</Link></div></div><div className="auth-form-content">{children}</div><p className="auth-legal">{hi ? 'आपकी गोपनीयता महत्वपूर्ण है।' : 'Your privacy matters.'} <Link to="/privacy">Privacy</Link><span aria-hidden="true">·</span><Link to="/terms">Terms</Link></p></div></div>;
}

import React, { useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import AuthLayout from '../../components/layout/AuthLayout';
import { Button, Alert, TextInput } from '../../components/ui';
import { PasswordInput } from '../../components/ui/Experience';
export default function Login() {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [error,setError]=useState(''); const [submitting,setSubmitting]=useState(false); const busy=useRef(false);
  const { login, getDashboardRoute }=useAuth(); const {lang}=useLanguage(); const hi=lang==='hi';
  const navigate=useNavigate(); const location=useLocation(); const params=new URLSearchParams(location.search);
  const handleSubmit=async e=>{e.preventDefault();if(busy.current)return;busy.current=true;setError('');setSubmitting(true);try{const user=await login(email.trim(),password);const redirect=params.get('redirect');navigate(redirect?.startsWith('/')&&!redirect.startsWith('//')?redirect:getDashboardRoute(user.role,user),{replace:true});}catch(err){setError(err.message||'Login failed. Please check your credentials.');}finally{busy.current=false;setSubmitting(false);}};
  return <AuthLayout><div className="space-y-7"><div><p className="eyebrow mb-3">{hi?'फिर से स्वागत है':'Welcome back'}</p><h1>{hi?'अपने खाते में साइन इन करें':'Sign in to your account'}</h1><p className="text-slate-500 text-sm mt-3">{hi?'आपकी सेवाएँ, बुकिंग और अगला काम — सब यहीं है।':'Your services, your bookings, your next to-do. Pick up where you left off.'}</p></div>{params.get('expired')&&<Alert tone="warning">Your session has expired. Please sign in again to continue.</Alert>}{error&&<Alert tone="error">{error}</Alert>}<form onSubmit={handleSubmit} aria-label="Sign in form" className="space-y-5"><TextInput id="login-email" label={hi?'ईमेल पता':'Email Address'} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/><PasswordInput id="login-password" label={hi?'पासवर्ड':'Password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><div className="flex justify-end"><Link to="/forgot-password" className="text-primary-700 font-semibold text-sm hover:underline">{hi?'पासवर्ड भूल गए?':'Forgot password?'}</Link></div><Button type="submit" block loading={submitting} size="lg">{submitting?(hi?'साइन इन हो रहा है…':'Authenticating…'):(hi?'साइन इन':'Sign In')}</Button></form><p className="text-sm text-slate-500 text-center border-t border-slate-200 pt-6">{hi?'अभी खाता नहीं है?':'New to SevaSetu?'} <Link to="/register" className="font-semibold text-primary-700 hover:underline">{hi?'खाता बनाएँ':'Create an account'}</Link></p></div></AuthLayout>;
}

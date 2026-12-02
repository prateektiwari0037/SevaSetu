import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import AuthLayout from '../../components/layout/AuthLayout';
import { Alert, Button, TextInput } from '../../components/ui';
export default function ForgotPassword() {
  const [email,setEmail]=useState('');const [sent,setSent]=useState(false);const [error,setError]=useState('');const [submitting,setSubmitting]=useState(false);
  const submit=async e=>{e.preventDefault();if(submitting)return;setError('');setSubmitting(true);try{await api.post('/auth/forgot-password',{email:email.trim()});setSent(true);}catch(err){setError(err.message||'Could not send reset instructions.');}finally{setSubmitting(false);}};
  return <AuthLayout><div className="space-y-6"><div><p className="eyebrow mb-3">Account recovery</p><h1>Forgot your password?</h1><p className="text-sm text-slate-500 mt-3">Enter the email address you use for SevaSetu. We’ll help you get back to your account.</p></div>{error&&<Alert tone="error">{error}</Alert>}{sent?<Alert tone="success" title="Check your email">If an account exists for this email, password reset instructions have been requested. Check your inbox and spam folder.</Alert>:<form onSubmit={submit} className="space-y-5"><TextInput label="Email Address" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/><Button type="submit" block loading={submitting}>Send Reset Link</Button></form>}<p className="text-sm text-center"><Link to="/login" className="font-semibold text-primary-700">Back to Login</Link></p></div></AuthLayout>;
}

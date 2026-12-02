import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import AuthLayout from '../../components/layout/AuthLayout';
import { Alert, Button, LinkButton, TextInput } from '../../components/ui';
import { PasswordInput } from '../../components/ui/Experience';
export default function ResetPassword() {
  const {token:routeToken}=useParams();const [params]=useSearchParams();const [token,setToken]=useState(routeToken||params.get('token')||'');
  const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [error,setError]=useState('');const [success,setSuccess]=useState(false);const [submitting,setSubmitting]=useState(false);
  const submit=async e=>{e.preventDefault();if(submitting)return;setError('');if(password.length<8){setError('Password must be at least 8 characters long');return;}if(password!==confirm){setError('Passwords do not match');return;}setSubmitting(true);try{await api.post('/auth/reset-password',{token,newPassword:password});setSuccess(true);}catch(err){setError(err.message||'Failed to reset password');}finally{setSubmitting(false);}};
  return <AuthLayout><div className="space-y-6"><div><p className="eyebrow mb-3">A fresh start</p><h1>Reset your password</h1><p className="text-sm text-slate-500 mt-3">Choose a new password with at least eight characters.</p></div>{error&&<Alert tone="error">{error}</Alert>}{success?<><Alert tone="success" title="Password updated">You can now sign in with your new password.</Alert><LinkButton to="/login" block>Sign In Now</LinkButton></>:<form onSubmit={submit} className="space-y-5" noValidate>{!routeToken&&!params.get('token')&&<TextInput label="Reset Security Token" required value={token} onChange={e=>setToken(e.target.value)}/>}<PasswordInput label="New Password" autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)}/><PasswordInput label="Confirm New Password" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/><Button type="submit" block loading={submitting}>Save New Password</Button></form>}</div></AuthLayout>;
}

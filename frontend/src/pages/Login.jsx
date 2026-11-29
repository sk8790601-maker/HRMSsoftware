import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Brand } from '../components/Sidebar';
import Loading from '../components/Loading';

export default function Login() {
  const { user, status, login, restoreSession, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  if (status === 'loading') return <Loading label="Checking your session..." />;
  if (status === 'error') return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-lg font-semibold">Could not verify your session</h1><p className="mt-2 text-sm text-slate-500">Check your connection and try again.</p><div className="mt-5 flex justify-center gap-3"><button className="btn-primary" onClick={restoreSession}>Try again</button><button className="btn-secondary" onClick={logout}>Sign out</button></div></div></main>;
  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    if (!email.trim() || !password) { setError('Please enter your email and password.'); return; }
    if (new TextEncoder().encode(password).length > 72) { setError('Password must be no longer than 72 UTF-8 bytes.'); return; }
    setSubmitting(true); setError('');
    try {
      await login(email.trim(), password);
      const destination = location.state?.from;
      navigate(typeof destination === 'string' && destination.startsWith('/') && !destination.startsWith('//') ? destination : '/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to connect. Please check your connection and try again.');
    } finally { setSubmitting(false); }
  }

  return <main className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(460px,1fr)_minmax(460px,1fr)]"><section className="flex min-h-screen flex-col px-6 py-7 sm:px-12 lg:px-16 xl:px-24"><Brand /><div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-16"><div className="mb-7 grid h-12 w-12 place-items-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600"><LockKeyhole size={21} /></div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">Welcome to PeopleDesk</p><h1 className="mt-3 text-[32px] font-semibold tracking-tight text-slate-900">Sign in to your account</h1><p className="mt-3 text-sm leading-6 text-slate-500">Your people, your workspace, all in one place.</p>
    <form onSubmit={handleSubmit} className="mt-9 space-y-5"><div><label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">Email address</label><div className="relative"><Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input id="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" className="field pl-11" /></div></div><div><label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">Password</label><div className="relative"><LockKeyhole size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" className="field pl-11 pr-12" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>{error && <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}<button type="submit" disabled={submitting} className="btn-primary flex w-full items-center justify-center gap-2 py-3.5">{submitting ? 'Signing in...' : 'Sign in'} {!submitting && <ArrowRight size={17} />}</button></form><div className="mt-8 flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={16} className="text-slate-400" />Secure access for your team</div></div><footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-xs text-slate-400"><span>© {new Date().getFullYear()} PeopleDesk</span><span>Made for better workdays</span></footer></section>
    <aside className="relative hidden overflow-hidden bg-[#101b31] px-16 py-16 text-white lg:flex lg:flex-col lg:justify-center xl:px-24"><div className="relative mx-auto w-full max-w-[520px]"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-200"><span className="h-1.5 w-1.5 rounded-full bg-blue-400" />A better way to work</span><h2 className="mt-8 max-w-md text-[42px] font-semibold leading-[1.15] tracking-tight">Good work starts with great people.</h2><p className="mt-5 max-w-md text-[15px] leading-7 text-slate-400">A thoughtful home for the everyday details that help your team do their best work.</p><div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.04] p-6"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Built for your team</p><div className="mt-5 space-y-4">{['A simpler way to manage your people', 'Attendance and leave in one place', 'A clear view of your workspace'].map(text => <div key={text} className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={17} className="text-blue-400" />{text}</div>)}</div></div><p className="mt-8 text-xs leading-5 text-slate-500">Employee and admin access · One connected workspace</p></div></aside>
  </main>;
}

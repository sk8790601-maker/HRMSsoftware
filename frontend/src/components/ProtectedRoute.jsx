import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loading from './Loading';

export default function ProtectedRoute({ roles }) {
  const { user, status, restoreSession, logout } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading label="Checking your session..." />;
  if (status === 'error') return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6"><div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"><h1 className="text-lg font-semibold">Could not verify your session</h1><p className="mt-2 text-sm text-slate-500">Check your connection and try again.</p><div className="mt-5 flex justify-center gap-3"><button className="btn-primary" onClick={restoreSession}>Try again</button><button className="btn-secondary" onClick={logout}>Sign out</button></div></div></main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

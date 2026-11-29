import { CalendarCheck, CalendarDays, ChevronRight, LayoutDashboard, LogOut, UsersRound, X, Building } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Brand({ dark = false }) {
  return <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><UsersRound size={21} strokeWidth={2.2} /></span><div><div className={`text-[17px] font-bold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>PeopleDesk<span className="text-blue-500">.</span></div><div className={`text-[10px] font-semibold uppercase tracking-[0.15em] ${dark ? 'text-slate-400' : 'text-slate-400'}`}>People operations</div></div></div>;
}

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  return <>
    {open && <button aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col bg-[#101b31] px-4 py-6 text-slate-300 transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex items-center justify-between px-2"><Brand dark /><button onClick={onClose} aria-label="Close menu" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"><X size={20} /></button></div>
      <div className="mt-12 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">Workspace</div>
      <nav aria-label="Main navigation" className="mt-3 space-y-1">
        <NavLink to="/" end onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${isActive ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white/5'}`}><LayoutDashboard size={19} />Overview<ChevronRight size={15} className="ml-auto opacity-70" /></NavLink>
                {user.role === 'admin' && (
          <>
            {/* Employees */}
            <NavLink
              to="/employees"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
                  isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/5'
                }`
              }
            >
              <UsersRound size={19} />
              Employees
            </NavLink>

            {/* Departments */}
            <NavLink
              to="/departments"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
                  isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/5'
                }`
              }
            >
              <Building size={19} />
              Departments
            </NavLink>
          </>
        )}

        <NavLink to="/attendance" onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/5'}`}><CalendarCheck size={19} />Attendance</NavLink>
        <NavLink to="/leaves" onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/5'}`}><CalendarDays size={19} />Leave requests</NavLink>
      </nav>
      <div className="mt-auto border-t border-white/10 pt-4"><div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">Account</div><div className="flex items-center gap-3 px-3 py-2"><div className="avatar bg-slate-700 text-white">{user.fullName?.trim().charAt(0).toUpperCase()}</div><div className="min-w-0"><p className="truncate text-sm font-medium text-white">{user.fullName}</p><p className="text-xs capitalize text-slate-400">{user.role}</p></div></div><button onClick={logout} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-slate-400 hover:bg-white/5 hover:text-white"><LogOut size={18} />Sign out</button></div>
    </aside>
  </>;
}

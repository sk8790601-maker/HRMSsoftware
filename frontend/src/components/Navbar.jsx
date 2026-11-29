import { Menu, ShieldCheck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onMenuOpen }) {
  const { user } = useAuth();
  const path = useLocation().pathname;
  const isEmployees = path.startsWith('/employees');
  const isAttendance = path.startsWith('/attendance');
  const isLeaves = path.startsWith('/leaves');
  return <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8 lg:px-10"><div className="flex items-center gap-3"><button onClick={onMenuOpen} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu size={21} /></button><div><p className="text-sm font-semibold text-slate-800">{isEmployees ? 'Employees' : isAttendance ? 'Attendance' : isLeaves ? 'Leave requests' : 'Overview'}</p><p className="mt-0.5 hidden text-xs text-slate-400 sm:block">{isEmployees ? 'Manage your team' : isAttendance ? 'Time and attendance' : isLeaves ? 'Manage time away' : 'Your workspace at a glance'}</p></div></div><div className="flex items-center gap-3"><span className="hidden items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium capitalize text-slate-600 sm:flex"><ShieldCheck size={14} className="text-blue-600" />{user.role} account</span><div className="h-8 w-px bg-slate-200" /><div className="avatar bg-blue-50 text-blue-700">{user.fullName?.trim().charAt(0).toUpperCase()}</div><div className="hidden max-w-36 sm:block"><p className="truncate text-sm font-semibold text-slate-800">{user.fullName}</p><p className="truncate text-xs text-slate-400">{user.email}</p></div></div></header>;
}

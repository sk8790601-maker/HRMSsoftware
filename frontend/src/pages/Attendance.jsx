import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Clock3, LogIn, LogOut, UsersRound } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Loading from '../components/Loading';

const time = (value) => value ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(new Date(value)) + ' UTC' : '—';
const Badge = ({ present }) => <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${present ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{present ? 'Present' : 'Absent'}</span>;

export default function Attendance() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    api.get(isAdmin ? '/attendance' : '/attendance/my', { ...(isAdmin ? { params: { date } } : {}), signal: controller.signal })
      .then(response => setData(response.data.data))
      .catch(err => { if (err.code !== 'ERR_CANCELED') setError(err.response?.data?.message || 'Could not load attendance. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [isAdmin, date, refresh]);

  async function action(type) {
    if (busy) return;
    setBusy(true);
    try {
      const response = type === 'in' ? await api.post('/attendance/check-in') : await api.put('/attendance/check-out');
      toast.success(response.data.message); reload();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not update attendance. Please try again.'); reload(); }
    finally { setBusy(false); }
  }
  const records = data?.records || [];
  const today = records.find(record => record.date === data?.date);
  const open = records.find(record => !record.checkOut);
  return <div className="space-y-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.13em] text-blue-600"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" />Time & attendance</div><h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">Attendance</h1><p className="mt-2 text-sm text-slate-500">{isAdmin ? 'Review your team’s daily attendance.' : 'Manage your workday and review your history.'}</p></div>{isAdmin && <label className="text-xs font-semibold text-slate-600">Select date (UTC)<input className="field mt-1 block h-10 w-auto" type="date" max={new Date().toISOString().slice(0, 10)} value={date} onChange={e => setDate(e.target.value)} /></label>}</div>
    <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">Attendance dates and times are shown in UTC. {isAdmin ? 'Absent means no check-in recorded, not an approved-leave determination. The overview includes currently active employees who had joined by the selected date.' : 'An open shift must be checked out before starting another, including across midnight.'}</div>
    {loading ? <Loading label="Loading attendance..." /> : error ? <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-red-700">{error}<div><button className="btn-secondary mt-4" onClick={reload}>Try again</button></div></div> : isAdmin ? <>
      <div className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Present</p><span className="rounded-lg bg-emerald-50 p-2 text-emerald-600"><CalendarCheck size={19} /></span></div><p className="mt-3 text-3xl font-semibold text-slate-900">{data.totals.present}</p><p className="mt-1 text-xs text-slate-400">Checked in on {data.date}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">Absent</p><span className="rounded-lg bg-slate-100 p-2 text-slate-500"><UsersRound size={19} /></span></div><p className="mt-3 text-3xl font-semibold text-slate-900">{data.totals.absent}</p><p className="mt-1 text-xs text-slate-400">No check-in recorded</p></div></div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 p-6"><h2 className="font-semibold text-slate-900">Daily overview</h2><p className="mt-1 text-sm text-slate-500">Attendance for {data.date} · UTC</p></div>{data.rows.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No eligible active employees found for this date.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-4">Employee</th><th className="px-4 py-4">Department</th><th className="px-4 py-4">Check in</th><th className="px-4 py-4">Check out</th><th className="px-6 py-4">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{data.rows.map(({employee, attendance}) => <tr key={employee._id}><td className="px-6 py-4"><p className="font-semibold text-slate-800">{employee.fullName}</p><p className="mt-1 text-xs text-slate-500">{employee.employeeId}</p></td><td className="px-4 py-4 text-slate-600">{employee.department || '—'}</td><td className="px-4 py-4 text-slate-600">{time(attendance?.checkIn)}</td><td className="px-4 py-4 text-slate-600">{time(attendance?.checkOut)}{attendance?.checkOut && attendance.checkOut.slice(0, 10) !== data.date && <span className="ml-1 text-xs text-slate-400">({attendance.checkOut.slice(0, 10)})</span>}</td><td className="px-6 py-4"><Badge present={!!attendance} /></td></tr>)}</tbody></table></div>}</section>
    </> : <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7"><div className="flex flex-wrap items-start justify-between gap-5"><div><div className="mb-4 inline-flex rounded-xl bg-blue-50 p-3 text-blue-600"><Clock3 size={21} /></div><h2 className="text-lg font-semibold text-slate-900">Your workday</h2><p className="mt-1 text-sm text-slate-500">UTC date: {data.date}</p></div><Badge present={!!today} /></div><div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2"><div><p className="text-xs font-medium text-slate-500">Today's check-in</p><p className="mt-1 font-semibold text-slate-800">{time(today?.checkIn)}</p></div><div><p className="text-xs font-medium text-slate-500">Today's check-out</p><p className="mt-1 font-semibold text-slate-800">{time(today?.checkOut)}</p></div></div>{open && open.date !== data.date && <p className="mt-4 text-sm text-amber-700">You have an open shift from {open.date}. Please check out first.</p>}<div className="mt-6 flex flex-wrap gap-3"><button className="btn-primary flex items-center gap-2" onClick={() => action('in')} disabled={busy || loading || !!today || !!open}><LogIn size={17} />{busy ? 'Updating...' : 'Check in'}</button><button className="btn-secondary flex items-center gap-2" onClick={() => action('out')} disabled={busy || loading || !open}><LogOut size={17} />Check out</button></div></section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 p-6"><h2 className="font-semibold text-slate-900">Attendance history</h2><p className="mt-1 text-sm text-slate-500">Your recorded check-ins and check-outs.</p></div>{records.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No attendance records yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-4">Date (UTC)</th><th className="px-4 py-4">Check in</th><th className="px-4 py-4">Check out</th><th className="px-6 py-4">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{records.map(record => <tr key={record._id}><td className="px-6 py-4 font-medium text-slate-800">{record.date}</td><td className="px-4 py-4 text-slate-600">{time(record.checkIn)}</td><td className="px-4 py-4 text-slate-600">{time(record.checkOut)}{record.checkOut && record.checkOut.slice(0, 10) !== record.date && <span className="ml-1 text-xs text-slate-400">({record.checkOut.slice(0, 10)})</span>}</td><td className="px-6 py-4"><Badge present /></td></tr>)}</tbody></table></div>}</section>
    </>}
  </div>;
}

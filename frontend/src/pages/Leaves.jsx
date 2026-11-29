import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Check, Plus, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Loading from '../components/Loading';
import LeaveForm from '../components/LeaveForm';

function StatusBadge({ status }) {
  const styles = { Pending: 'bg-amber-50 text-amber-700', Approved: 'bg-emerald-50 text-emerald-700', Rejected: 'bg-red-50 text-red-700' };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] || 'bg-slate-100 text-slate-600'}`}>{status}</span>;
}

export default function Leaves() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [status, setStatus] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [reviewing, setReviewing] = useState(null);
  const reload = useCallback(() => setRefresh(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    api.get(isAdmin ? '/leaves' : '/leaves/my', { ...(isAdmin && status ? { params: { status } } : {}), signal: controller.signal })
      .then(response => setLeaves(response.data.data.leaves))
      .catch(err => { if (err.code !== 'ERR_CANCELED') setError(err.response?.data?.message || 'Could not load leave requests. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [isAdmin, status, refresh]);

  async function submitLeave(values) {
    setSaving(true); setFormError('');
    try { await api.post('/leaves', values); setFormOpen(false); toast.success('Leave request submitted.'); reload(); }
    catch (err) { setFormError(err.response?.data?.message || 'Could not submit your request. Please try again.'); }
    finally { setSaving(false); }
  }
  async function review(id, decision) {
    if (reviewing) return;
    setReviewing(id);
    try { const response = await api.put(`/leaves/${id}/status`, { status: decision }); toast.success(response.data.message); reload(); }
    catch (err) { toast.error(err.response?.data?.message || 'Could not update the request. Please try again.'); reload(); }
    finally { setReviewing(null); }
  }
  return <div className="space-y-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.13em] text-blue-600"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" />Time away</div><h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">Leave requests</h1><p className="mt-2 text-sm text-slate-500">{isAdmin ? 'Review and manage your team’s requests.' : 'Request time away and track your leave status.'}</p></div>{!isAdmin && <button onClick={() => { setFormError(''); setFormOpen(true); }} className="btn-primary flex items-center gap-2"><Plus size={17} />Apply for leave</button>}</div>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 p-5 sm:p-6"><div><h2 className="font-semibold text-slate-900">{isAdmin ? 'All requests' : 'Your leave history'}</h2><p className="mt-1 text-xs text-slate-500">{isAdmin ? 'Review pending requests or filter by status.' : 'See all your submitted leave requests.'}</p></div>{isAdmin && <label className="text-xs font-semibold text-slate-600">Filter by status<select value={status} onChange={e => setStatus(e.target.value)} className="field mt-1 block h-10 w-44"><option value="">All statuses</option><option>Pending</option><option>Approved</option><option>Rejected</option></select></label>}</div>
    {loading ? <Loading label="Loading leave requests..." /> : error ? <div role="alert" className="p-10 text-center text-sm text-red-700">{error}<div><button onClick={reload} className="btn-secondary mt-4">Try again</button></div></div> : leaves.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center"><div className="rounded-xl bg-slate-100 p-3 text-slate-400"><CalendarDays size={23} /></div><p className="mt-4 font-semibold text-slate-800">No leave requests found</p><p className="mt-1 text-sm text-slate-500">{isAdmin ? 'Requests will appear here when submitted.' : 'Your requests will appear here once submitted.'}</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr>{isAdmin && <th className="px-6 py-4">Employee</th>}<th className="px-6 py-4">Leave type</th><th className="px-4 py-4">Dates</th><th className="px-4 py-4">Reason</th><th className="px-4 py-4">Status</th>{isAdmin && <th className="px-6 py-4 text-right">Actions</th>}</tr></thead><tbody className="divide-y divide-slate-100">{leaves.map(leave => <tr key={leave._id} className="align-top hover:bg-slate-50/60">{isAdmin && <td className="px-6 py-4"><p className="font-semibold text-slate-800">{leave.employee?.fullName || 'Unavailable employee'}</p><p className="mt-1 text-xs text-slate-500">{leave.employee?.employeeId || '—'}{leave.employee?.department ? ` · ${leave.employee.department}` : ''}</p></td>}<td className="px-6 py-4 font-semibold text-slate-800">{leave.leaveType}</td><td className="whitespace-nowrap px-4 py-4 text-slate-600">{leave.startDate}<span className="mx-1 text-slate-400">–</span>{leave.endDate}</td><td className="max-w-xs whitespace-pre-wrap break-words px-4 py-4 leading-5 text-slate-600">{leave.reason}</td><td className="px-4 py-4"><StatusBadge status={leave.status} /></td>{isAdmin && <td className="px-6 py-4"><div className="flex justify-end gap-2">{leave.status === 'Pending' ? reviewing === leave._id ? <span role="status" className="px-2 py-2 text-xs text-slate-500">Updating...</span> : <><button onClick={() => review(leave._id, 'Approved')} disabled={!!reviewing} aria-label={`Approve request from ${leave.employee?.fullName || 'employee'}`} className="flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"><Check size={14} />Approve</button><button onClick={() => review(leave._id, 'Rejected')} disabled={!!reviewing} aria-label={`Reject request from ${leave.employee?.fullName || 'employee'}`} className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><X size={14} />Reject</button></> : <span className="text-xs text-slate-400">Reviewed</span>}</div></td>}</tr>)}</tbody></table></div>}<div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">{loading || error ? ' ' : `${leaves.length} ${leaves.length === 1 ? 'request' : 'requests'} shown`}</div></section>
    {formOpen && <LeaveForm onClose={() => setFormOpen(false)} onSave={submitLeave} saving={saving} error={formError} />}
  </div>;
}

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export default function LeaveForm({ onClose, onSave, saving, error }) {
  const [form, setForm] = useState({ leaveType: '', startDate: '', endDate: '', reason: '' });
  const [validation, setValidation] = useState('');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);
  function change(event) { setForm(current => ({ ...current, [event.target.name]: event.target.value })); }
  function submit(event) {
    event.preventDefault();
    if (!form.leaveType || !form.startDate || !form.endDate || !form.reason.trim()) { setValidation('Please complete all fields.'); return; }
    if (form.endDate < form.startDate) { setValidation('End date cannot be before start date.'); return; }
    setValidation('');
    onSave({ ...form, reason: form.reason.trim() });
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={e => { if (e.target === e.currentTarget && !saving) onClose(); }}><div role="dialog" aria-modal="true" aria-labelledby="leave-form-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"><div className="flex items-start justify-between border-b border-slate-100 px-6 py-5"><div><h2 id="leave-form-title" className="text-lg font-semibold text-slate-900">Apply for leave</h2><p className="mt-1 text-sm text-slate-500">Your request will be sent to an admin for review.</p></div><button type="button" aria-label="Close" onClick={onClose} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={20} /></button></div><form onSubmit={submit}><div className="grid gap-5 p-6 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Leave type<select autoFocus required name="leaveType" value={form.leaveType} onChange={change} className="field mt-2"><option value="">Select leave type</option><option>Casual Leave</option><option>Sick Leave</option><option>Annual Leave</option></select></label><label className="block text-sm font-semibold text-slate-700">Start date<input required type="date" name="startDate" value={form.startDate} onChange={change} className="field mt-2" /></label><label className="block text-sm font-semibold text-slate-700">End date<input required type="date" name="endDate" min={form.startDate || undefined} value={form.endDate} onChange={change} className="field mt-2" /></label><label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Reason<textarea required maxLength={1000} name="reason" value={form.reason} onChange={change} rows={4} placeholder="Tell us briefly about your request" className="mt-2 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100" /></label><p className="text-xs leading-5 text-slate-500 sm:col-span-2">Dates are inclusive calendar dates. Past dates are allowed for retrospective requests.</p>{(validation || error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{validation || error}</p>}</div><div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4"><button type="button" className="btn-secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="btn-primary" disabled={saving}>{saving ? 'Submitting...' : 'Submit request'}</button></div></form></div></div>;
}

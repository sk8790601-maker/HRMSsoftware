import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UsersRound } from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../services/api';
import Loading from '../components/Loading';
import EmployeeForm from '../components/EmployeeForm';

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formEmployee, setFormEmployee] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh(n => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/employees', { params: { search: search.trim(), department }, signal: controller.signal });
        setEmployees(data.data.employees); setDepartments(data.data.departments);
      } catch (err) {
        if (err.code !== 'ERR_CANCELED') setError(err.response?.data?.message || 'Could not load employees. Please try again.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, department, refresh]);

  async function saveEmployee(values) {
    setSaving(true); setFormError('');
    try {
      if (formEmployee) await api.put(`/employees/${formEmployee._id}`, values);
      else await api.post('/employees', values);
      toast.success(formEmployee ? 'Employee updated.' : 'Employee added.');
      setFormOpen(false); reload();
    } catch (err) { setFormError(err.response?.data?.message || 'Could not save employee. Please try again.'); }
    finally { setSaving(false); }
  }
  async function deleteEmployee() {
    setDeleteBusy(true); setDeleteError('');
    try { await api.delete(`/employees/${deleting._id}`); toast.success('Employee deleted.'); setDeleting(null); reload(); }
    catch (err) { setDeleteError(err.response?.data?.message || 'Could not delete employee. Please try again.'); }
    finally { setDeleteBusy(false); }
  }
  function openForm(employee = null) { setFormEmployee(employee); setFormError(''); setFormOpen(true); }
  return <div className="space-y-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.13em] text-blue-600"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" />People directory</div><h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">Employees</h1><p className="mt-2 text-sm text-slate-500">Manage your team and their account details.</p></div><button onClick={() => openForm()} className="btn-primary flex items-center gap-2"><Plus size={17} />Add employee</button></div>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 sm:p-6"><div><h2 className="font-semibold text-slate-900">All employees</h2><p className="mt-1 text-xs text-slate-500">Your organization's employee directory</p></div><div className="flex w-full flex-wrap gap-3 sm:w-auto"><div className="relative min-w-[200px] flex-1"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Search employees" value={search} maxLength={100} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or ID" className="field h-10 pl-10" /></div><select aria-label="Filter by department" value={department} onChange={e => setDepartment(e.target.value)} className="field h-10 w-auto min-w-[160px]"><option value="">All departments</option>{departments.map(d => <option key={d} value={d}>{d}</option>)}</select></div></div>
    {loading ? <Loading label="Loading employees..." /> : error ? <div role="alert" className="p-10 text-center text-sm text-red-700">{error}<div><button onClick={reload} className="btn-secondary mt-4">Try again</button></div></div> : employees.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center"><div className="rounded-xl bg-slate-100 p-3 text-slate-400"><UsersRound size={23} /></div><p className="mt-4 font-semibold text-slate-800">No employees found</p><p className="mt-1 text-sm text-slate-500">{search || department ? 'Try a different search or department.' : 'Add an employee to get started.'}</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-4">Employee</th><th className="px-4 py-4">Department</th><th className="px-4 py-4">Designation</th><th className="px-4 py-4">Phone</th><th className="px-4 py-4">Joined</th><th className="px-4 py-4">Salary</th><th className="px-4 py-4">Status</th><th className="px-6 py-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{employees.map(employee => <tr key={employee._id} className="hover:bg-slate-50/60"><td className="px-6 py-4"><div className="flex items-center gap-3"><div className="avatar bg-blue-50 text-blue-700">{employee.fullName.charAt(0).toUpperCase()}</div><div><div className="font-semibold text-slate-800">{employee.fullName}</div><div className="mt-1 text-xs text-slate-500">{employee.email} · {employee.employeeId}</div></div></div></td><td className="px-4 py-4 text-slate-600">{employee.department}</td><td className="px-4 py-4 text-slate-600">{employee.designation}</td><td className="px-4 py-4 text-slate-600">{employee.phone}</td><td className="px-4 py-4 text-slate-600">{employee.joiningDate}</td><td className="px-4 py-4 text-slate-600">{Number(employee.salary).toLocaleString()}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${employee.accountStatus === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{employee.accountStatus}</span></td><td className="px-6 py-4"><div className="flex justify-end gap-1"><button onClick={() => openForm(employee)} aria-label={`Edit ${employee.fullName}`} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"><Pencil size={17} /></button><button onClick={() => { setDeleteError(''); setDeleting(employee); }} aria-label={`Delete ${employee.fullName}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={17} /></button></div></td></tr>)}</tbody></table></div>}<div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">{loading || error ? ' ' : `${employees.length} ${employees.length === 1 ? 'employee' : 'employees'} shown`}</div></section>
    {formOpen && <EmployeeForm employee={formEmployee} onClose={() => setFormOpen(false)} onSave={saveEmployee} saving={saving} error={formError} />}
    {deleting && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"><div className="mb-4 inline-flex rounded-xl bg-red-50 p-3 text-red-600"><Trash2 size={21} /></div><h2 id="delete-title" className="text-lg font-semibold text-slate-900">Delete employee?</h2><p className="mt-2 text-sm leading-6 text-slate-500">This will permanently delete <strong className="text-slate-700">{deleting.fullName}</strong> and their account. This action cannot be undone.</p>{deleteError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{deleteError}</p>}<div className="mt-6 flex justify-end gap-3"><button className="btn-secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>Cancel</button><button className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60" disabled={deleteBusy} onClick={deleteEmployee}>{deleteBusy ? 'Deleting...' : 'Delete employee'}</button></div></div></div>}
  </div>;
}

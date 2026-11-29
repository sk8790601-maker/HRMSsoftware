import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { ArrowLeft, Save } from 'lucide-react';

export default function DepartmentForm() {
  const { id } = useParams(); // undefined for create
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [head, setHead] = useState(''); // user id
  const [heads, setHeads] = useState([]);
  const [loading, setLoading] = useState(isEdit);

  // Load data when editing
  useEffect(() => {
    if (isEdit) {
      api
        .get(`/departments/${id}`)
        .then((r) => {
          const d = r.data.data.department;
          setName(d.name);
          setDescription(d.description);
          setHead(d.head?._id ?? '');
        })
        .catch(() => alert('Failed to load department'))
        .finally(() => setLoading(false));
    }
  }, [isEdit, id]);

  // Load possible heads (any user)
  useEffect(() => {
    api
      .get('/employees?search=&department=')
      .then((r) => setHeads(r.data.data.employees))
      .catch(() => console.error('Cannot load employee list'));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return alert('Name is required');
    const payload = { name: name.trim(), description: description.trim(), head: head || null };
    try {
      if (isEdit) await api.put(`/departments/${id}`, payload);
      else await api.post('/departments', payload);
      navigate('/departments');
    } catch (err) {
      alert(err.response?.data?.message || 'Save failed');
    }
  };

  if (loading) return <p>Loading…</p>;

  return (
    <main className="p-6 max-w-xl mx-auto">
      <button className="mb-4 flex items-center text-blue-600" onClick={() => navigate(-1)}>
        <ArrowLeft size={16} className="mr-1" /> Back
      </button>

      <h1 className="text-2xl font-semibold mb-4">{isEdit ? 'Edit' : 'Create'} Department</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block font-medium mb-1">Name *</label>
          <input
            type="text"
            className="field w-full"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Description</label>
          <textarea
            className="field w-full"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Department Head (optional)</label>
          <select
            className="field w-full"
            value={head}
            onChange={(e) => setHead(e.target.value)}
          >
            <option value="">— none —</option>
            {heads.map((u) => (
              <option key={u._id} value={u._id}>
                {u.fullName} ({u.email})
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary flex items-center gap-2">
          <Save size={16} /> {isEdit ? 'Update' : 'Create'}
        </button>
      </form>
    </main>
  );
}

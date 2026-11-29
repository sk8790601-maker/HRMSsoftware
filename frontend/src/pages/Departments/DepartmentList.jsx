import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Building, Edit, Trash2, Plus } from 'lucide-react';

export default function DepartmentList() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetch = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/departments');
      setDepartments(data.data.departments);
    } catch (err) {
      console.error('Failed to load departments', err);
      alert('Unable to load departments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch();
  }, []);

  const confirmDelete = async (id, name) => {
    if (!window.confirm(`Delete department “${name}”?`)) return;
    try {
      await api.delete(`/departments/${id}`);
      fetch();
    } catch (e) {
      alert(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <main className="p-6">
      <header className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold">Departments</h1>
        <button
          className="btn-primary flex items-center gap-1"
          onClick={() => navigate('/departments/new')}
        >
          <Plus size={16} /> Add Department
        </button>
      </header>

      {loading ? (
        <p>Loading…</p>
      ) : (
        <table className="w-full table-auto border-collapse">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-2 text-left">Name</th>
              <th className="p-2 text-left">Description</th>
              <th className="p-2 text-left">Head</th>
              <th className="p-2 text-center">Employees</th>
              <th className="p-2 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {departments.map((d) => (
              <tr key={d._id} className="border-t">
                <td className="p-2">{d.name}</td>
                <td className="p-2">{d.description}</td>
                <td className="p-2">{d.head?.fullName ?? '-'}</td>
                <td className="p-2 text-center">{d.employeeCount ?? 0}</td>
                <td className="p-2 text-center space-x-2">
                  <button
                    className="btn-secondary btn-sm"
                    onClick={() => navigate(`/departments/${d._id}`)}
                  >
                    <Edit size={14} /> Edit
                  </button>
                  <button
                    className="btn-danger btn-sm"
                    onClick={() => confirmDelete(d._id, d.name)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </td>
              </tr>
            ))}
            {departments.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-500">
                  No departments defined yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </main>
  );
}

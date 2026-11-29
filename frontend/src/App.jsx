import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Employees from './pages/Employees';
import Attendance from './pages/Attendance';
import Leaves from './pages/Leaves';
import DepartmentList from './pages/Departments/DepartmentList.jsx';
import DepartmentForm from './pages/Departments/DepartmentForm.jsx';

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}> {/* general auth */}
          <Route element={<DashboardLayout />}> {/* layout wrapper */}
            <Route index element={<Dashboard />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="leaves" element={<Leaves />} />
            {/* Admin-only routes */}
            <Route element={<ProtectedRoute roles={['admin']} />}>
              <Route path="employees" element={<Employees />} />
              <Route path="departments" element={<DepartmentList />} />
              <Route path="departments/new" element={<DepartmentForm />} />
              <Route path="departments/:id" element={<DepartmentForm />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer position="top-right" autoClose={3000} />
    </>
  );
}


import { CollegePage } from './pages/CollegePage';
import { AdminPage } from './pages/AdminPage';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AppLayout } from './components/layout/AppLayout';

import { DashboardPage } from './pages/DashboardPage';
import { ServicesPage } from './pages/ServicesPage';
import { TiffinsPage } from './pages/TiffinsPage';
import { ResalePage } from './pages/ResalePage';
import { PartTimeJobsPage } from './pages/PartTimeJobsPage';
import { RidesPage } from './pages/RidesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { useAuth } from './context/AuthContext';


function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { student, loading } = useAuth();

  if (loading) return <p role="status" className="p-6">Loading your account...</p>;

  if (!student) {
    return <Navigate to="/login" replace />;
  }

  return children;
}


export function App() {
  const { student } = useAuth();

  return (
    <BrowserRouter>
      <Routes>

        {/* Public routes */}
        <Route path="/college" element={<CollegePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Protected application */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout key={student?.usn} />
            </ProtectedRoute>
          }
        >
          <Route path="admin" element={student?.is_admin ? <AdminPage /> : <Navigate to="/" replace />} />
          <Route index element={<DashboardPage />} />
          <Route path="services" element={<ServicesPage key={student?.usn} />} />
          <Route path="tiffins" element={<TiffinsPage key={student?.usn} />} />
          <Route path="rides" element={<RidesPage key={student?.usn} />} />
          <Route path="resale" element={<ResalePage />} />
          <Route path="jobs" element={<PartTimeJobsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;

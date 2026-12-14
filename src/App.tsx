import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RestaurantsPage from './pages/RestaurantsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import EnquiriesPage from './pages/EnquiriesPage';
import LoginActivityPage from './pages/LoginActivityPage';
import MoneyManagementPage from './pages/MoneyManagementPage';
import SupportQueriesPage from './pages/SupportQueriesPage';
import PlatformSupportSettingsPage from './pages/PlatformSupportSettingsPage';
import Layout from './components/Layout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen bg-gray-950" />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen bg-gray-950" />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route element={
            <ProtectedRoute>
              {/* NotificationProvider inside ProtectedRoute so it can call /api/leads
                  only when authenticated */}
              <NotificationProvider>
                <Layout />
              </NotificationProvider>
            </ProtectedRoute>
          }>
            <Route path="/dashboard"        element={<DashboardPage />} />
            <Route path="/restaurants"       element={<RestaurantsPage />} />
            <Route path="/enquiries"         element={<EnquiriesPage />} />
            <Route path="/audit-logs"        element={<AuditLogsPage />} />
            <Route path="/login-activity"    element={<LoginActivityPage />} />
            <Route path="/money-management"  element={<MoneyManagementPage />} />
            <Route path="/support-queries"   element={<SupportQueriesPage />} />
            <Route path="/support-settings"  element={<PlatformSupportSettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#1f2937',
              color: '#f9fafb',
              borderRadius: '12px',
              padding: '12px 16px',
              fontSize: '14px',
            },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

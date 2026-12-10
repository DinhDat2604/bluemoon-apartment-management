import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MainLayout } from './layouts/MainLayout';
import { ApartmentsPage } from './pages/ApartmentsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { ContributionsPage } from './pages/ContributionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeeConfigsPage } from './pages/FeeConfigsPage';
import { HouseholdsPage } from './pages/HouseholdsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { ResidentsPage } from './pages/ResidentsPage';
import { ResidentPortalPage } from './pages/ResidentPortalPage';
import { UsersPage } from './pages/UsersPage';

function RoleHomeRedirect() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Navigate
      to={user.role === 'RESIDENT' ? '/resident-portal' : '/dashboard'}
      replace
    />
  );
}

export function App() {
  return (
    <ConfigProvider
      locale={viVN}
      tag={{ variant: 'filled' }}
      theme={{
        token: {
          colorPrimary: '#1E3A8A',
          colorInfo: '#2563EB',
          colorSuccess: '#059669',
          colorWarning: '#D97706',
          colorError: '#DC2626',
          colorBgLayout: '#F8FAFC',
          colorText: '#0F172A',
          colorTextSecondary: '#64748B',
          borderRadius: 8,
          borderRadiusLG: 14,
          fontFamily:
            "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
        },
        components: {
          Card: {
            boxShadowTertiary:
              '0 1px 3px rgba(15,23,42,0.04), 0 6px 16px rgba(15,23,42,0.03)',
            colorBorderSecondary: 'transparent',
          },
          Table: {
            headerBg: '#F8FAFC',
            headerColor: '#475569',
            rowHoverBg: '#F1F5F9',
            borderColor: '#F1F5F9',
          },
          Button: {
            controlHeight: 38,
          },
          Input: {
            controlHeight: 38,
          },
          Select: {
            controlHeight: 38,
          },
          Menu: {
            darkItemBg: 'transparent',
            darkSubMenuItemBg: 'transparent',
            darkItemSelectedBg: '#2563EB',
            darkItemHoverBg: 'rgba(255, 255, 255, 0.08)',
            itemBorderRadius: 10,
            itemMarginInline: 12,
          },
        },
      }}
    >
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Cổng thông tin Di động Cư dân (chỉ RESIDENT) */}
            <Route
              path="/resident-portal"
              element={
                <ProtectedRoute allowedRoles={['RESIDENT']}>
                  <ResidentPortalPage />
                </ProtectedRoute>
              }
            />

            {/* Các route Quản trị Ban Quản Trị Chung cư (ADMIN_BQT & STAFF_BQT) */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['ADMIN_BQT', 'STAFF_BQT']}>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<RoleHomeRedirect />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/apartments" element={<ApartmentsPage />} />
              <Route path="/households" element={<HouseholdsPage />} />
              <Route path="/residents" element={<ResidentsPage />} />
              <Route path="/fee-configs" element={<FeeConfigsPage />} />
              <Route path="/invoices" element={<InvoicesPage />} />
              <Route path="/contributions" element={<ContributionsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route
                path="/users"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN_BQT']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit-logs"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN_BQT']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<RoleHomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default App;

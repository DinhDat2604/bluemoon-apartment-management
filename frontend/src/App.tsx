import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { MainLayout } from './layouts/MainLayout';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { HouseholdsPage } from './pages/HouseholdsPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResidentsPage } from './pages/ResidentsPage';
import { RoomsPage } from './pages/RoomsPage';
import { VehiclesPage } from './pages/VehiclesPage';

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

            <Route
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/households" element={<HouseholdsPage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/residents" element={<ResidentsPage />} />
              <Route path="/vehicles" element={<VehiclesPage />} />
              <Route path="/campaigns" element={<CampaignsPage />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/audit-logs" element={<AuditLogsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default App;

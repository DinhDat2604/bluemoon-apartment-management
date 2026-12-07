import { ToolOutlined } from '@ant-design/icons';
import { Card, ConfigProvider, Result, Tag } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { MainLayout } from './layouts/MainLayout';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';

function ModulePlaceholder({ title }: { title: string }) {
  return (
    <Card
      style={{
        borderRadius: 12,
        boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
      }}
    >
      <Result
        icon={<ToolOutlined style={{ color: '#1e3a8a' }} />}
        title={title}
        subTitle="Phân hệ này đang được phát triển và sẽ sớm hoàn thiện."
        extra={<Tag color="processing">Đang phát triển</Tag>}
      />
    </Card>
  );
}

export function App() {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#1e3a8a',
          borderRadius: 8,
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
              <Route
                path="/dashboard"
                element={<ModulePlaceholder title="Tổng quan & Thống kê" />}
              />
              <Route
                path="/households"
                element={<ModulePlaceholder title="Quản lý Hộ gia đình" />}
              />
              <Route
                path="/residents"
                element={<ModulePlaceholder title="Quản lý Nhân khẩu" />}
              />
              <Route
                path="/campaigns"
                element={<ModulePlaceholder title="Quản lý Khoản thu" />}
              />
              <Route
                path="/collections"
                element={<ModulePlaceholder title="Thu phí & Gạch nợ" />}
              />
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

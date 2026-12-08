import {
  BankOutlined,
  CarOutlined,
  DashboardOutlined,
  DollarOutlined,
  DownOutlined,
  FileTextOutlined,
  HomeOutlined,
  LockOutlined,
  LogoutOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Avatar,
  Dropdown,
  Layout,
  Menu,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import { useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const { Sider, Header, Content } = Layout;
const { Title, Text } = Typography;

const SIDEBAR_ITEMS: MenuProps['items'] = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: 'Tổng quan & Thống kê',
  },
  {
    key: '/households',
    icon: <HomeOutlined />,
    label: 'Quản lý Hộ gia đình',
  },
  {
    key: '/residents',
    icon: <TeamOutlined />,
    label: 'Quản lý Nhân khẩu',
  },
  {
    key: '/vehicles',
    icon: <CarOutlined />,
    label: 'Quản lý Phương tiện',
  },
  {
    key: '/campaigns',
    icon: <FileTextOutlined />,
    label: 'Quản lý Khoản thu',
  },
  {
    key: '/collections',
    icon: <DollarOutlined />,
    label: 'Thu phí & Gạch nợ',
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Tổng quan & Thống kê',
  '/households': 'Quản lý Hộ gia đình',
  '/residents': 'Quản lý Nhân khẩu',
  '/vehicles': 'Quản lý Phương tiện',
  '/campaigns': 'Quản lý Khoản thu',
  '/collections': 'Thu phí & Gạch nợ',
  '/profile': 'Hồ sơ cá nhân & Bảo mật',
};

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const currentPageTitle = useMemo(() => {
    const matched = Object.entries(PAGE_TITLES).find(([path]) =>
      location.pathname.startsWith(path),
    );
    return matched ? matched[1] : 'Chung cư BlueMoon';
  }, [location.pathname]);

  const selectedMenuKey = useMemo(() => {
    const keys = [
      '/dashboard',
      '/households',
      '/residents',
      '/vehicles',
      '/campaigns',
      '/collections',
    ];
    const matched = keys.find((key) => location.pathname.startsWith(key));
    return matched ? [matched] : [];
  }, [location.pathname]);

  const userDropdownItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Hồ sơ cá nhân',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'password',
      icon: <LockOutlined />,
      label: 'Đổi mật khẩu',
      onClick: () => navigate('/profile'),
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Đăng xuất',
      danger: true,
      onClick: () => {
        logout();
        navigate('/login', { replace: true });
      },
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={240}
        style={{
          background: '#0f294a',
          boxShadow: '2px 0 8px rgba(15, 41, 74, 0.15)',
        }}
      >
        <div
          onClick={() => navigate('/dashboard')}
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0 12px' : '0 20px',
            gap: 10,
            cursor: 'pointer',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: '#1e3a8a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <BankOutlined style={{ fontSize: 18, color: '#ffffff' }} />
          </div>
          {!collapsed && (
            <Text
              strong
              style={{
                color: '#ffffff',
                fontSize: 15,
                letterSpacing: 0.6,
                whiteSpace: 'nowrap',
              }}
            >
              BLUEMOON ADMIN
            </Text>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedMenuKey}
          items={SIDEBAR_ITEMS}
          onClick={({ key }) => navigate(key)}
          style={{
            background: '#0f294a',
            borderRight: 0,
            marginTop: 8,
          }}
        />
      </Sider>

      <Layout style={{ background: '#f5f7fa' }}>
        <Header
          style={{
            background: '#ffffff',
            padding: '0 24px',
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(15, 41, 74, 0.08)',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <Title
            level={4}
            style={{ margin: 0, color: '#0f294a', fontWeight: 600 }}
          >
            {currentPageTitle}
          </Title>

          <Dropdown
            menu={{ items: userDropdownItems }}
            trigger={['click']}
            placement="bottomRight"
          >
            <Space
              style={{
                cursor: 'pointer',
                padding: '6px 10px',
                borderRadius: 8,
              }}
            >
              <Avatar
                style={{ backgroundColor: '#1e3a8a' }}
                icon={<UserOutlined />}
              />
              <div style={{ lineHeight: 1.25 }}>
                <Text strong style={{ display: 'block', color: '#0f172a' }}>
                  {user?.fullName ?? 'Cán bộ BQT'}
                </Text>
              </div>
              <Tag
                color={user?.role === 'ADMIN_BQT' ? 'blue' : 'cyan'}
                style={{ marginInlineEnd: 0 }}
              >
                {user?.role === 'ADMIN_BQT' ? 'ADMIN_BQT' : 'STAFF_BQT'}
              </Tag>
              <DownOutlined style={{ fontSize: 11, color: '#64748b' }} />
            </Space>
          </Dropdown>
        </Header>

        <Content
          style={{
            padding: 24,
            minHeight: 'calc(100vh - 64px)',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}

import {
  ApartmentOutlined,
  BankOutlined,
  BarChartOutlined,
  DashboardOutlined,
  DollarOutlined,
  DownOutlined,
  FileTextOutlined,
  HistoryOutlined,
  LockOutlined,
  LogoutOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import {
  Avatar,
  Button,
  Descriptions,
  Drawer,
  Dropdown,
  Layout,
  Menu,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { roomsApi } from '../api/roomsApi';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import { useAuth } from '../context/AuthContext';
import type { Room, RoomActiveTenantItem } from '../types/api';
import { formatCurrency, formatDate } from '../utils/format';

const { Sider, Header, Content } = Layout;
const { Title, Text } = Typography;

const BASE_SIDEBAR_ITEMS: NonNullable<MenuProps['items']> = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: 'Tổng quan',
  },
  {
    key: '/rooms',
    icon: <ApartmentOutlined />,
    label: 'Quản lý Phòng',
  },
  {
    key: '/tenants',
    icon: <TeamOutlined />,
    label: 'Hồ sơ Khách thuê',
  },
  {
    key: '/fee-configs',
    icon: <DollarOutlined />,
    label: 'Cấu hình Đơn giá',
  },
  {
    key: '/invoices',
    icon: <FileTextOutlined />,
    label: 'Hóa đơn & Thu tiền',
  },
  {
    key: '/reports',
    icon: <BarChartOutlined />,
    label: 'Báo cáo Doanh thu',
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Tổng quan Hệ thống',
  '/rooms': 'Quản lý Phòng',
  '/tenants': 'Hồ sơ Khách thuê',
  '/fee-configs': 'Cấu hình Đơn giá',
  '/invoices': 'Hóa đơn & Thu tiền',
  '/reports': 'Báo cáo Doanh thu & Nợ đọng',
  '/users': 'Quản lý Tài khoản',
  '/audit-logs': 'Nhật ký thao tác',
  '/profile': 'Hồ sơ cá nhân & Bảo mật',
};

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // State tra cứu nhanh phòng từ Header
  const [roomsList, setRoomsList] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | undefined>(
    undefined,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [quickRoomDetail, setQuickRoomDetail] = useState<Room | null>(null);

  useEffect(() => {
    let mounted = true;
    setRoomsLoading(true);
    roomsApi
      .getRooms({ page: 1, limit: 100 })
      .then((res) => {
        if (mounted) {
          setRoomsList(res.items);
        }
      })
      .catch(() => {
        // Lỗi đã được xử lý qua axiosClient interceptor
      })
      .finally(() => {
        if (mounted) {
          setRoomsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  const sidebarItems = useMemo<MenuProps['items']>(() => {
    if (user?.role === 'ADMIN_BQT') {
      return [
        ...BASE_SIDEBAR_ITEMS,
        {
          key: '/users',
          icon: <UserSwitchOutlined />,
          label: 'Quản lý Tài khoản',
        },
        {
          key: '/audit-logs',
          icon: <HistoryOutlined />,
          label: 'Nhật ký thao tác',
        },
      ];
    }
    return BASE_SIDEBAR_ITEMS;
  }, [user?.role]);

  const currentPageTitle = useMemo(() => {
    const matched = Object.entries(PAGE_TITLES).find(([path]) =>
      location.pathname.startsWith(path),
    );
    return matched ? matched[1] : 'BlueMoon Residence';
  }, [location.pathname]);

  const selectedMenuKey = useMemo(() => {
    const keys = [
      '/dashboard',
      '/rooms',
      '/tenants',
      '/fee-configs',
      '/invoices',
      '/reports',
      '/users',
      '/audit-logs',
    ];
    const matched = keys.find((key) => location.pathname.startsWith(key));
    return matched ? [matched] : [];
  }, [location.pathname]);

  const handleQuickSelect = async (roomId: number | undefined) => {
    setSelectedRoomId(roomId);
    if (!roomId) {
      setDrawerOpen(false);
      return;
    }

    setDrawerOpen(true);
    setDrawerLoading(true);
    setQuickRoomDetail(null);
    try {
      const detail = await roomsApi.getRoomDetail(roomId);
      setQuickRoomDetail(detail);
    } catch {
      // Lỗi đã xử lý qua interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const quickSelectOptions = useMemo(
    () =>
      roomsList.map((r) => ({
        value: r.id,
        label: `${r.roomCode} — ${r.address} (Tầng ${r.floor})`,
        searchText:
          `${r.roomCode} ${r.address} ${r.primaryTenant?.fullName ?? ''} ${r.primaryTenant?.phone ?? ''}`.toLowerCase(),
      })),
    [roomsList],
  );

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
      onClick: () => setChangePwdOpen(true),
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

  const tenantColumns: ColumnsType<RoomActiveTenantItem> = [
    {
      title: 'Khách thuê',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, record) => (
        <Space size={6}>
          <Text strong>{name}</Text>
          {record.isPrimary ? (
            <Tag color="green">Người thuê chính</Tag>
          ) : (
            <Tag color="default">Ở cùng</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (cccd: string) => <Text className="tabular-nums">{cccd}</Text>,
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone: string) => <Text className="tabular-nums">{phone}</Text>,
    },
    {
      title: 'Ngày vào ở',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 110,
      render: (d: string) => formatDate(d),
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={248}
        style={{
          background: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)',
          boxShadow: '2px 0 12px rgba(15, 23, 42, 0.16)',
        }}
      >
        <div
          onClick={() => navigate('/dashboard')}
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            padding: collapsed ? '0 12px' : '0 18px',
            gap: 10,
            cursor: 'pointer',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #2563EB 0%, #1E3A8A 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 4px 10px rgba(37, 99, 235, 0.35)',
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
                  letterSpacing: 0.4,
                  whiteSpace: 'nowrap',
                }}
              >
                BlueMoon
              </Text>
            )}
          </div>
          {!collapsed && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: '#93C5FD',
                background: 'rgba(37, 99, 235, 0.22)',
                border: '1px solid rgba(147, 197, 253, 0.25)',
                padding: '2px 8px',
                borderRadius: 999,
                lineHeight: 1.4,
              }}
            >
              v3.0
            </span>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedMenuKey}
          items={sidebarItems}
          onClick={({ key }) => navigate(key)}
          style={{
            background: 'transparent',
            borderRight: 0,
            marginTop: 10,
          }}
        />
      </Sider>

      <Layout style={{ background: '#F8FAFC' }}>
        <Header
          style={{
            background: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            padding: '0 24px',
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            borderBottom: '1px solid #E2E8F0',
            position: 'sticky',
            top: 0,
            zIndex: 99,
          }}
        >
          <Title
            level={4}
            style={{ margin: 0, color: '#0f294a', fontWeight: 600 }}
          >
            {currentPageTitle}
          </Title>

          <Space size={16} align="center">
            <Select
              showSearch
              allowClear
              loading={roomsLoading}
              value={selectedRoomId}
              placeholder="Tìm nhanh phòng (mã phòng / địa chỉ / khách thuê)..."
              suffixIcon={<SearchOutlined />}
              style={{ width: 310 }}
              options={quickSelectOptions}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
              onChange={(val) => handleQuickSelect(val)}
            />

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
          </Space>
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

      <Drawer
        title={
          quickRoomDetail
            ? `Tra cứu nhanh Phòng ${quickRoomDetail.roomCode}`
            : 'Tra cứu nhanh Phòng'
        }
        width={680}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedRoomId(undefined);
        }}
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : quickRoomDetail ? (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã phòng">
                <Text strong style={{ color: '#1E3A8A' }}>
                  {quickRoomDetail.roomCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                {quickRoomDetail.status === 'CON_TRONG' ? (
                  <Tag color="green">Còn trống</Tag>
                ) : (
                  <Tag color="orange">Đã cho thuê</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ" span={2}>
                {quickRoomDetail.address}
              </Descriptions.Item>
              <Descriptions.Item label="Tầng">
                Tầng {quickRoomDetail.floor}
              </Descriptions.Item>
              <Descriptions.Item label="Giá thuê cơ bản">
                <Text strong style={{ color: '#059669' }}>
                  {formatCurrency(Number(quickRoomDetail.basePrice))}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Title level={5} style={{ margin: 0, color: '#0F172A' }}>
                Khách đang cư trú ({quickRoomDetail.activeTenants?.length ?? 0})
              </Title>
              <Button
                type="link"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate(`/tenants?roomId=${quickRoomDetail.id}`);
                }}
              >
                Xem hồ sơ khách thuê
              </Button>
            </div>

            <Table<RoomActiveTenantItem>
              rowKey="id"
              columns={tenantColumns}
              dataSource={quickRoomDetail.activeTenants ?? []}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Phòng hiện chưa có khách thuê' }}
            />
          </Space>
        ) : null}
      </Drawer>

      <ChangePasswordModal
        open={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
    </Layout>
  );
}

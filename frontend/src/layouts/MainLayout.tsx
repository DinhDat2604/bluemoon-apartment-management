import {
  ApartmentOutlined,
  BankOutlined,
  BarChartOutlined,
  DashboardOutlined,
  DollarOutlined,
  DownOutlined,
  FileTextOutlined,
  HeartOutlined,
  HistoryOutlined,
  HomeOutlined,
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
import { apartmentsApi } from '../api/apartmentsApi';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import { useAuth } from '../context/AuthContext';
import type {
  Apartment,
  ApartmentDetail,
  ApartmentResidentSummary,
  ApartmentStatus,
} from '../types/api';
import { formatDate } from '../utils/format';

const { Sider, Header, Content } = Layout;
const { Title, Text } = Typography;

const BASE_SIDEBAR_ITEMS: NonNullable<MenuProps['items']> = [
  {
    key: '/dashboard',
    icon: <DashboardOutlined />,
    label: 'Tổng quan',
  },
  {
    key: '/apartments',
    icon: <ApartmentOutlined />,
    label: 'Căn hộ & Sơ đồ 30 tầng',
  },
  {
    key: '/households',
    icon: <HomeOutlined />,
    label: 'Quản lý Hộ gia đình',
  },
  {
    key: '/residents',
    icon: <TeamOutlined />,
    label: 'Hồ sơ Cư dân',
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
    key: '/contributions',
    icon: <HeartOutlined />,
    label: 'Đóng góp & Quỹ tự nguyện',
  },
  {
    key: '/reports',
    icon: <BarChartOutlined />,
    label: 'Báo cáo Doanh thu',
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Tổng quan Khu chung cư BlueMoon',
  '/apartments': 'Căn hộ & Sơ đồ 30 tầng',
  '/households': 'Quản lý Hộ gia đình',
  '/residents': 'Hồ sơ Cư dân',
  '/fee-configs': 'Cấu hình Đơn giá',
  '/invoices': 'Hóa đơn & Thu tiền',
  '/contributions': 'Đóng góp & Quỹ tự nguyện',
  '/reports': 'Báo cáo Doanh thu & Nợ đọng',
  '/users': 'Quản lý Tài khoản',
  '/audit-logs': 'Nhật ký thao tác',
  '/profile': 'Hồ sơ cá nhân & Bảo mật',
};

const APARTMENT_STATUS_META: Record<
  ApartmentStatus,
  { label: string; color: string }
> = {
  TRONG: { label: 'Trống', color: 'green' },
  CHINH_CHU: { label: 'Chính chủ', color: 'blue' },
  CHO_THUE: { label: 'Cho thuê', color: 'orange' },
};

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // State tra cứu nhanh căn hộ từ Header
  const [apartmentsList, setApartmentsList] = useState<Apartment[]>([]);
  const [apartmentsLoading, setApartmentsLoading] = useState(false);
  const [selectedApartmentId, setSelectedApartmentId] = useState<
    number | undefined
  >(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [quickAptDetail, setQuickAptDetail] = useState<ApartmentDetail | null>(
    null,
  );

  useEffect(() => {
    let mounted = true;
    apartmentsApi
      .getApartments({ page: 1, limit: 100 })
      .then((res) => {
        if (mounted) {
          setApartmentsList(res.items);
        }
      })
      .catch(() => {
        // Lỗi đã được xử lý qua axiosClient interceptor
      })
      .finally(() => {
        if (mounted) {
          setApartmentsLoading(false);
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
    return matched ? matched[1] : 'BlueMoon Tower (30 Tầng)';
  }, [location.pathname]);

  const selectedMenuKey = useMemo(() => {
    const keys = [
      '/dashboard',
      '/apartments',
      '/households',
      '/residents',
      '/fee-configs',
      '/invoices',
      '/reports',
      '/users',
      '/audit-logs',
    ];
    const matched = keys.find((key) => location.pathname.startsWith(key));
    return matched ? [matched] : [];
  }, [location.pathname]);

  const handleQuickSelect = async (apartmentId: number | undefined) => {
    setSelectedApartmentId(apartmentId);
    if (!apartmentId) {
      setDrawerOpen(false);
      return;
    }

    setDrawerOpen(true);
    setDrawerLoading(true);
    setQuickAptDetail(null);
    try {
      const detail = await apartmentsApi.getApartmentDetail(apartmentId);
      setQuickAptDetail(detail);
    } catch {
      // Lỗi đã xử lý qua interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const quickSelectOptions = useMemo(
    () =>
      apartmentsList.map((apt) => ({
        value: apt.id,
        label: `${apt.apartmentCode} (Tầng ${apt.floor}, ${Number(apt.area)}m²)${apt.household ? ` — ${apt.household.headName}` : ' — Trống'}`,
        searchText:
          `${apt.apartmentCode} tang ${apt.floor} ${apt.household?.householdCode ?? ''} ${apt.household?.headName ?? ''} ${apt.household?.phone ?? ''}`.toLowerCase(),
      })),
    [apartmentsList],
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

  const residentColumns: ColumnsType<ApartmentResidentSummary> = [
    {
      title: 'Cư dân',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, record) => (
        <Space size={6}>
          <Text strong>{name}</Text>
          {record.isHead ? (
            <Tag color="blue">Chủ hộ</Tag>
          ) : (
            <Tag color="default">{record.relationship}</Tag>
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
      title: 'Cư trú',
      dataIndex: 'residenceType',
      key: 'residenceType',
      width: 110,
      render: (t: ApartmentResidentSummary['residenceType']) =>
        t === 'THUONG_TRU' ? (
          <Tag color="blue">Thường trú</Tag>
        ) : (
          <Tag color="orange">Tạm trú</Tag>
        ),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone: string | null) => (
        <Text className="tabular-nums">{phone || '—'}</Text>
      ),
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
        width={262}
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
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0 12px' : '0 16px',
            gap: 10,
            cursor: 'pointer',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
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
            <div style={{ minWidth: 0 }}>
              <Text
                strong
                style={{
                  color: '#ffffff',
                  fontSize: 14,
                  display: 'block',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                BlueMoon Tower (30 Tầng)
              </Text>
              <Text style={{ color: '#93C5FD', fontSize: 11 }}>
                Quản lý Chung cư &amp; Thu phí
              </Text>
            </div>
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
              loading={apartmentsLoading}
              value={selectedApartmentId}
              placeholder="Tìm nhanh căn hộ (P1501 / chủ hộ / mã hộ)..."
              suffixIcon={<SearchOutlined />}
              style={{ width: 320 }}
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
          quickAptDetail
            ? `Tra cứu nhanh Căn hộ ${quickAptDetail.apartmentCode}`
            : 'Tra cứu nhanh Căn hộ'
        }
        width={700}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedApartmentId(undefined);
        }}
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : quickAptDetail ? (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã căn hộ">
                <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
                  {quickAptDetail.apartmentCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={APARTMENT_STATUS_META[quickAptDetail.status].color}>
                  {APARTMENT_STATUS_META[quickAptDetail.status].label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Vị trí">
                Tầng {quickAptDetail.floor} — BlueMoon Tower
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                <Text strong className="tabular-nums">
                  {Number(quickAptDetail.area)} m²
                </Text>
              </Descriptions.Item>
              {quickAptDetail.household ? (
                <>
                  <Descriptions.Item label="Mã hộ gia đình">
                    <Text strong style={{ color: '#1E3A8A' }}>
                      {quickAptDetail.household.householdCode}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Chủ hộ / SĐT">
                    {quickAptDetail.household.headName} ({quickAptDetail.household.phone})
                  </Descriptions.Item>
                </>
              ) : (
                <Descriptions.Item label="Hộ gia đình" span={2}>
                  <Text type="secondary">Căn hộ hiện đang trống</Text>
                </Descriptions.Item>
              )}
            </Descriptions>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Title level={5} style={{ margin: 0, color: '#0F172A' }}>
                Thành viên trong hộ ({quickAptDetail.household?.residents.length ?? 0})
              </Title>
              <Button
                type="link"
                onClick={() => {
                  setDrawerOpen(false);
                  if (quickAptDetail.household) {
                    navigate(
                      `/residents?householdId=${quickAptDetail.household.id}`,
                    );
                  } else {
                    navigate(`/households?apartmentId=${quickAptDetail.id}`);
                  }
                }}
              >
                {quickAptDetail.household
                  ? 'Xem hồ sơ cư dân'
                  : 'Lập hộ gia đình'}
              </Button>
            </div>

            <Table<ApartmentResidentSummary>
              rowKey="id"
              columns={residentColumns}
              dataSource={quickAptDetail.household?.residents ?? []}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Căn hộ hiện chưa có cư dân sinh sống' }}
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

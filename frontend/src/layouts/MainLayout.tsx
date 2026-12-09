import {
  ApartmentOutlined,
  BankOutlined,
  CarOutlined,
  CheckCircleOutlined,
  DashboardOutlined,
  DollarOutlined,
  DownOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  HistoryOutlined,
  HomeOutlined,
  LockOutlined,
  LogoutOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Avatar,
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
import { householdsApi } from '../api/householdsApi';
import { vehiclesApi } from '../api/vehiclesApi';
import { useAuth } from '../context/AuthContext';
import type {
  FeeNoticeUnpaidItem,
  HouseholdDetail,
  HouseholdFeeNotice,
  HouseholdItem,
  HouseholdVehiclesResponse,
  ResidentItem,
  ResidentStatus,
  VehicleItem,
} from '../types/api';
import { FEE_TYPE_META, formatCurrency, formatDate } from '../utils/format';

const { Sider, Header, Content } = Layout;
const { Title, Text } = Typography;

const BASE_SIDEBAR_ITEMS: NonNullable<MenuProps['items']> = [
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
    key: '/rooms',
    icon: <ApartmentOutlined />,
    label: 'Quản lý Phòng',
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
  '/rooms': 'Quản lý Phòng',
  '/residents': 'Quản lý Nhân khẩu',
  '/vehicles': 'Quản lý Phương tiện',
  '/campaigns': 'Quản lý Khoản thu',
  '/collections': 'Thu phí & Gạch nợ',
  '/audit-logs': 'Nhật ký thao tác',
  '/profile': 'Hồ sơ cá nhân & Bảo mật',
};

const RESIDENT_STATUS_META: Record<
  ResidentStatus,
  { label: string; color: string }
> = {
  THUONG_TRU: { label: 'Thường trú', color: 'green' },
  TAM_TRU: { label: 'Tạm trú', color: 'blue' },
  TAM_VANG: { label: 'Tạm vắng', color: 'orange' },
  CHUYEN_DI: { label: 'Chuyển đi', color: 'default' },
};

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // State cho ô tìm nhanh căn hộ trên Header & Drawer tổng hợp
  const [householdOptionsList, setHouseholdOptionsList] = useState<
    HouseholdItem[]
  >([]);
  const [householdsLoading, setHouseholdsLoading] = useState(false);
  const [selectedQuickId, setSelectedQuickId] = useState<number | undefined>(
    undefined,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [quickDetail, setQuickDetail] = useState<HouseholdDetail | null>(null);
  const [quickVehicles, setQuickVehicles] =
    useState<HouseholdVehiclesResponse | null>(null);
  const [quickFeeNotice, setQuickFeeNotice] =
    useState<HouseholdFeeNotice | null>(null);

  useEffect(() => {
    let mounted = true;
    setHouseholdsLoading(true);
    householdsApi
      .getHouseholds({ page: 1, limit: 100 })
      .then((res) => {
        if (mounted) {
          setHouseholdOptionsList(res.items);
        }
      })
      .catch(() => {
        // Lỗi đã xử lý qua interceptor
      })
      .finally(() => {
        if (mounted) {
          setHouseholdsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const sidebarItems = useMemo<MenuProps['items']>(() => {
    if (user?.role === 'ADMIN_BQT') {
      return [
        ...BASE_SIDEBAR_ITEMS,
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
    return matched ? matched[1] : 'Chung cư BlueMoon';
  }, [location.pathname]);

  const selectedMenuKey = useMemo(() => {
    const keys = [
      '/dashboard',
      '/households',
      '/rooms',
      '/residents',
      '/vehicles',
      '/campaigns',
      '/collections',
      '/audit-logs',
    ];
    const matched = keys.find((key) => location.pathname.startsWith(key));
    return matched ? [matched] : [];
  }, [location.pathname]);

  const handleQuickSelect = async (householdId: number | undefined) => {
    setSelectedQuickId(householdId);
    if (!householdId) {
      setDrawerOpen(false);
      return;
    }

    setDrawerOpen(true);
    setDrawerLoading(true);
    setQuickDetail(null);
    setQuickVehicles(null);
    setQuickFeeNotice(null);

    try {
      const [detailRes, vehiclesRes, noticesRes] = await Promise.all([
        householdsApi.getHouseholdDetail(householdId),
        vehiclesApi.getHouseholdVehicles(householdId),
        householdsApi.getFeeNotices({ householdId }),
      ]);
      setQuickDetail(detailRes);
      setQuickVehicles(vehiclesRes);
      setQuickFeeNotice(noticesRes[0] ?? null);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const quickSelectOptions = useMemo(
    () =>
      householdOptionsList.map((h) => ({
        value: h.id,
        label: `${h.apartmentCode} — ${h.ownerName} (Tầng ${h.floor})`,
        searchText: `${h.apartmentCode} ${h.ownerName} Tầng ${h.floor}`.toLowerCase(),
      })),
    [householdOptionsList],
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

  const residentColumns: ColumnsType<ResidentItem> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 110,
      render: (dob: string) => formatDate(dob),
    },
    {
      title: 'Quan hệ',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 100,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: ResidentStatus) => {
        const meta = RESIDENT_STATUS_META[status];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
  ];

  const vehicleColumns: ColumnsType<VehicleItem> = [
    {
      title: 'Biển số',
      dataIndex: 'licensePlate',
      key: 'licensePlate',
      width: 135,
      render: (plate: string) => (
        <Tag color="blue" style={{ fontWeight: 600 }}>
          {plate}
        </Tag>
      ),
    },
    {
      title: 'Loại xe',
      dataIndex: 'vehicleType',
      key: 'vehicleType',
      width: 100,
      render: (type: 'XE_MAY' | 'O_TO') =>
        type === 'XE_MAY' ? (
          <Tag color="blue">Xe máy</Tag>
        ) : (
          <Tag color="purple">Ô tô</Tag>
        ),
    },
    {
      title: 'Nhãn hiệu',
      dataIndex: 'brand',
      key: 'brand',
      render: (brand: string | null) => brand || '—',
    },
    {
      title: 'Phí tháng',
      dataIndex: 'monthlyFee',
      key: 'monthlyFee',
      align: 'right',
      width: 130,
      render: (fee: number) => (
        <Text strong style={{ color: '#1e3a8a' }}>
          {formatCurrency(Number(fee))}
        </Text>
      ),
    },
  ];

  const unpaidColumns: ColumnsType<FeeNoticeUnpaidItem> = [
    {
      title: 'Khoản thu',
      dataIndex: 'campaignTitle',
      key: 'campaignTitle',
      render: (title: string, record) => {
        const meta = FEE_TYPE_META[record.feeType];
        return (
          <Space orientation="vertical" size={2}>
            <Text strong>{title}</Text>
            <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
              {meta.label}
            </Tag>
          </Space>
        );
      },
    },
    {
      title: 'Hạn nộp',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 105,
      render: (due: string) => formatDate(due),
    },
    {
      title: 'Còn thiếu',
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      align: 'right',
      width: 130,
      render: (amount: number) => (
        <Text strong style={{ color: '#dc2626' }}>
          {formatCurrency(Number(amount))}
        </Text>
      ),
    },
  ];

  const totalDebtAmount = Number(
    quickFeeNotice?.totalRemainingAmount ?? quickDetail?.unpaidAmount ?? 0,
  );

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
              loading={householdsLoading}
              value={selectedQuickId}
              placeholder="Tìm nhanh căn hộ (mã căn / chủ hộ)..."
              suffixIcon={<SearchOutlined />}
              style={{ width: 300 }}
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

      {/* Drawer Tra cứu nhanh Hộ gia đình từ Header */}
      <Drawer
        title={
          quickDetail
            ? `Tra cứu nhanh căn hộ ${quickDetail.apartmentCode}`
            : 'Tra cứu nhanh hộ gia đình'
        }
        width={720}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedQuickId(undefined);
        }}
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : quickDetail ? (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            {/* Phần 1: Thông tin căn hộ */}
            <Title level={5} style={{ margin: '4px 0 0', color: '#0f294a' }}>
              1. Thông tin căn hộ
            </Title>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã căn hộ">
                <Text strong style={{ color: '#1e3a8a' }}>
                  {quickDetail.apartmentCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Vị trí">
                Tầng {quickDetail.floor}
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                {Number(quickDetail.areaM2)} m²
              </Descriptions.Item>
              <Descriptions.Item label="Số nhân khẩu">
                {quickDetail.residents?.length ?? 0} người
              </Descriptions.Item>
              <Descriptions.Item label="Chủ hộ">
                <Text strong>{quickDetail.ownerName}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                {quickDetail.phone}
              </Descriptions.Item>
            </Descriptions>

            {/* Phần 2: Danh sách nhân khẩu */}
            <Title level={5} style={{ margin: '4px 0 0', color: '#0f294a' }}>
              2. Danh sách nhân khẩu ({quickDetail.residents?.length ?? 0})
            </Title>
            <Table<ResidentItem>
              rowKey="id"
              columns={residentColumns}
              dataSource={quickDetail.residents ?? []}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Chưa có nhân khẩu đăng ký' }}
            />

            {/* Phần 3: Danh sách xe đang gửi */}
            <Title level={5} style={{ margin: '4px 0 0', color: '#0f294a' }}>
              3. Danh sách xe đang gửi ({quickVehicles?.vehicles.length ?? 0} xe
              — {formatCurrency(Number(quickVehicles?.totalMonthlyFee ?? 0))}
              /tháng)
            </Title>
            <Table<VehicleItem>
              rowKey="id"
              columns={vehicleColumns}
              dataSource={quickVehicles?.vehicles ?? []}
              pagination={false}
              size="small"
              locale={{ emptyText: 'Hộ gia đình không có phương tiện đang gửi' }}
            />

            {/* Phần 4: Tổng công nợ chưa đóng hiện tại */}
            <Title level={5} style={{ margin: '4px 0 0', color: '#0f294a' }}>
              4. Tổng công nợ chưa đóng hiện tại
            </Title>
            {totalDebtAmount > 0 ? (
              <Alert
                type="warning"
                showIcon
                icon={<ExclamationCircleOutlined />}
                title={
                  <span>
                    Tổng số tiền đang nợ:{' '}
                    <Text strong style={{ color: '#dc2626', fontSize: 16 }}>
                      {formatCurrency(totalDebtAmount)}
                    </Text>
                  </span>
                }
              />
            ) : (
              <Alert
                type="success"
                showIcon
                icon={<CheckCircleOutlined />}
                title="Hộ gia đình đã hoàn thành toàn bộ các khoản phí!"
              />
            )}

            {(quickFeeNotice?.unpaidItems.length ?? 0) > 0 && (
              <Table<FeeNoticeUnpaidItem>
                rowKey="recordId"
                columns={unpaidColumns}
                dataSource={quickFeeNotice?.unpaidItems ?? []}
                pagination={false}
                size="small"
              />
            )}
          </Space>
        ) : null}
      </Drawer>
    </Layout>
  );
}

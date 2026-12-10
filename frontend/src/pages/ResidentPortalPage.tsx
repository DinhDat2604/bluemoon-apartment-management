import {
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DropboxOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  HeartOutlined,
  HomeOutlined,
  LockOutlined,
  LogoutOutlined,
  RightOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Divider,
  Drawer,
  Empty,
  Segmented,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { residentPortalApi } from '../api/residentPortalApi';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import { useAuth } from '../context/AuthContext';
import type {
  HouseholdType,
  InvoiceStatus,
  PaymentMethod,
  ResidenceType,
  ResidentPortalApartmentResponse,
  ResidentPortalContributionsResponse,
  ResidentPortalInvoiceItem,
} from '../types/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản',
};

const HOUSEHOLD_TYPE_LABELS: Record<HouseholdType, string> = {
  CHINH_CHU: 'Chính chủ',
  THUE_NHA: 'Thuê nhà',
};

const RESIDENCE_TYPE_LABELS: Record<ResidenceType, string> = {
  THUONG_TRU: 'Thường trú',
  TAM_TRU: 'Tạm trú',
};

export function ResidentPortalPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [initialLoading, setInitialLoading] = useState(true);
  const [apartmentData, setApartmentData] =
    useState<ResidentPortalApartmentResponse | null>(null);
  const [latestInvoice, setLatestInvoice] =
    useState<ResidentPortalInvoiceItem | null>(null);
  const [availableYears, setAvailableYears] = useState<number[]>([]);

  // Bộ lọc lịch sử hóa đơn theo tháng
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyInvoices, setHistoryInvoices] = useState<
    ResidentPortalInvoiceItem[]
  >([]);
  const [yearFilter, setYearFilter] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(
    undefined,
  );

  // Drawer xem chi tiết hóa đơn kỳ đã chọn
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] =
    useState<ResidentPortalInvoiceItem | null>(null);

  // Modal đổi mật khẩu
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  // Tab chuyển đổi trên giao diện di động (Hóa đơn vs Đóng góp tự nguyện)
  const [activePortalTab, setActivePortalTab] = useState<
    'INVOICES' | 'CONTRIBUTIONS'
  >('INVOICES');
  const [contributionsData, setContributionsData] =
    useState<ResidentPortalContributionsResponse | null>(null);

  const loadInitialData = useCallback(async () => {
    setInitialLoading(true);
    try {
      const [apartmentRes, invoicesRes, contributionsRes] = await Promise.all([
        residentPortalApi.getMyApartment(),
        residentPortalApi.getMyInvoices(),
        residentPortalApi.getMyContributions(),
      ]);
      setApartmentData(apartmentRes);
      setLatestInvoice(invoicesRes.items[0] ?? null);
      setHistoryInvoices(invoicesRes.items);
      setContributionsData(contributionsRes);

      const years = Array.from(
        new Set(invoicesRes.items.map((item) => item.year)),
      ).sort((a, b) => b - a);
      setAvailableYears(years);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const fetchFilteredHistory = useCallback(
    async (year?: number, status?: InvoiceStatus) => {
      setHistoryLoading(true);
      try {
        const res = await residentPortalApi.getMyInvoices({ year, status });
        setHistoryInvoices(res.items);
      } catch {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      } finally {
        setHistoryLoading(false);
      }
    },
    [],
  );

  const handleYearChange = (val: number | undefined) => {
    setYearFilter(val);
    fetchFilteredHistory(val, statusFilter);
  };

  const handleStatusChange = (val: InvoiceStatus | undefined) => {
    setStatusFilter(val);
    fetchFilteredHistory(yearFilter, val);
  };

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const yearSet = new Set([currentYear, currentYear - 1, ...availableYears]);
    return Array.from(yearSet)
      .sort((a, b) => b - a)
      .map((y) => ({ value: y, label: `Năm ${y}` }));
  }, [availableYears]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const openInvoiceDetail = (inv: ResidentPortalInvoiceItem) => {
    setSelectedInvoice(inv);
    setDetailDrawerOpen(true);
  };

  const renderInvoiceBreakdown = (inv: ResidentPortalInvoiceItem) => {
    const areaSnapshot = Number(inv.areaSnapshot);
    const managementFee = Number(inv.managementFee);
    const managementUnitPrice =
      areaSnapshot > 0 ? Math.round(managementFee / areaSnapshot) : 0;

    return (
      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
        {/* Phí quản lý & dịch vụ theo m2 */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            backgroundColor: '#F8FAFC',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              marginBottom: 4,
            }}
          >
            <Space size={8}>
              <HomeOutlined style={{ color: '#1E3A8A' }} />
              <Text strong style={{ fontSize: 13 }}>
                Phí quản lý &amp; dịch vụ
              </Text>
            </Space>
            <Text strong className="tabular-nums" style={{ color: '#0F172A' }}>
              {formatCurrency(managementFee)}
            </Text>
          </div>
          <Text
            type="secondary"
            style={{ fontSize: 12, display: 'block' }}
            className="tabular-nums"
          >
            Diện tích: <strong>{areaSnapshot} m²</strong> ×{' '}
            {formatCurrency(managementUnitPrice)}/m²
          </Text>
        </div>

        {/* Tiền điện */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            backgroundColor: '#FFFBEB',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              marginBottom: 4,
            }}
          >
            <Space size={8}>
              <ThunderboltOutlined style={{ color: '#D97706' }} />
              <Text strong style={{ color: '#92400E', fontSize: 13 }}>
                Tiền điện sinh hoạt
              </Text>
            </Space>
            <Text strong className="tabular-nums" style={{ color: '#92400E' }}>
              {formatCurrency(Number(inv.electricTotal))}
            </Text>
          </div>
          <Text
            type="secondary"
            style={{ fontSize: 12, display: 'block' }}
            className="tabular-nums"
          >
            Cũ: <strong>{inv.electricOld}</strong> → Mới:{' '}
            <strong>{inv.electricNew}</strong> | Dùng:{' '}
            <strong>{inv.electricUsage} kWh</strong> ×{' '}
            {formatCurrency(Number(inv.electricUnitPrice))}
          </Text>
        </div>

        {/* Tiền nước */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            backgroundColor: '#EFF6FF',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              marginBottom: 4,
            }}
          >
            <Space size={8}>
              <DropboxOutlined style={{ color: '#2563EB' }} />
              <Text strong style={{ color: '#1E3A8A', fontSize: 13 }}>
                Tiền nước sinh hoạt
              </Text>
            </Space>
            <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
              {formatCurrency(Number(inv.waterTotal))}
            </Text>
          </div>
          <Text
            type="secondary"
            style={{ fontSize: 12, display: 'block' }}
            className="tabular-nums"
          >
            Cũ: <strong>{inv.waterOld}</strong> → Mới:{' '}
            <strong>{inv.waterNew}</strong> | Dùng:{' '}
            <strong>{inv.waterUsage} m³</strong> ×{' '}
            {formatCurrency(Number(inv.waterUnitPrice))}
          </Text>
        </div>

        {/* Phí cố định */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            backgroundColor: '#F8FAFC',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              marginBottom: inv.fixedFeeItems?.length > 0 ? 6 : 0,
            }}
          >
            <Space size={8}>
              <FileTextOutlined style={{ color: '#64748B' }} />
              <Text strong style={{ fontSize: 13 }}>
                Các khoản phí cố định
              </Text>
            </Space>
            <Text strong className="tabular-nums" style={{ color: '#0F172A' }}>
              {formatCurrency(Number(inv.fixedFeeTotal))}
            </Text>
          </div>
          {inv.fixedFeeItems?.length > 0 && (
            <Space orientation="vertical" size={2} style={{ width: '100%' }}>
              {inv.fixedFeeItems.map((fee) => (
                <div
                  key={fee.code}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: '#64748B',
                  }}
                >
                  <span>• {fee.name}</span>
                  <span className="tabular-nums">
                    {formatCurrency(Number(fee.amount ?? fee.unitPrice))}
                  </span>
                </div>
              ))}
            </Space>
          )}
        </div>
      </Space>
    );
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F1F5F9',
        padding: '12px 10px 36px',
      }}
    >
      <div style={{ maxWidth: 460, margin: '0 auto' }}>
        {initialLoading ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <Spin size="large" tip="Đang tải thông tin căn hộ của bạn..." />
          </div>
        ) : (
          <Space orientation="vertical" size={14} style={{ width: '100%' }}>
            {/* 1. Header & Thông tin Căn hộ / Hộ gia đình (Mobile-First 375px-430px) */}
            <div
              style={{
                background:
                  'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)',
                borderRadius: 18,
                padding: '16px 16px 18px',
                color: '#FFFFFF',
                boxShadow: '0 10px 25px rgba(15, 23, 42, 0.22)',
              }}
            >
              {/* Thanh trên cùng: Brand + Nút Đổi mật khẩu / Đăng xuất */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 14,
                  paddingBottom: 12,
                  borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                <Space size={8} align="center">
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: 'rgba(255, 255, 255, 0.16)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <BankOutlined style={{ color: '#FFFFFF', fontSize: 16 }} />
                  </div>
                  <div>
                    <Text
                      strong
                      style={{
                        color: '#FFFFFF',
                        fontSize: 14,
                        display: 'block',
                        lineHeight: 1.2,
                      }}
                    >
                      BlueMoon Resident
                    </Text>
                    <Text style={{ color: '#93C5FD', fontSize: 11 }}>
                      @{user?.username}
                    </Text>
                  </div>
                </Space>

                <Space size={6}>
                  <Button
                    size="small"
                    icon={<LockOutlined />}
                    onClick={() => setChangePwdOpen(true)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.14)',
                      borderColor: 'rgba(255, 255, 255, 0.22)',
                      color: '#FFFFFF',
                      fontSize: 12,
                      paddingInline: 10,
                    }}
                  >
                    Đổi mật khẩu
                  </Button>
                  <Button
                    size="small"
                    icon={<LogoutOutlined />}
                    onClick={handleLogout}
                    style={{
                      background: 'rgba(220, 38, 38, 0.25)',
                      borderColor: 'rgba(248, 113, 113, 0.35)',
                      color: '#FECACA',
                      fontSize: 12,
                      paddingInline: 10,
                    }}
                  >
                    Đăng xuất
                  </Button>
                </Space>
              </div>

              {apartmentData?.linked &&
              apartmentData.apartment &&
              apartmentData.household &&
              apartmentData.resident ? (
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Text style={{ color: '#BFDBFE', fontSize: 12 }}>
                        Hộ {apartmentData.household.householdCode} ·{' '}
                        {HOUSEHOLD_TYPE_LABELS[apartmentData.household.type]}
                      </Text>
                      <Title
                        level={3}
                        style={{
                          color: '#FFFFFF',
                          margin: '2px 0 4px',
                          fontSize: 22,
                        }}
                      >
                        Căn hộ {apartmentData.apartment.apartmentCode}{' '}
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: '#93C5FD',
                          }}
                        >
                          (Tầng {apartmentData.apartment.floor})
                        </span>
                      </Title>
                      <Text style={{ color: '#E2E8F0', fontSize: 12 }}>
                        <EnvironmentOutlined /> BlueMoon Tower (30 Tầng) · Chủ hộ:{' '}
                        <strong>{apartmentData.household.headName}</strong>
                      </Text>
                    </div>
                    <Tag
                      variant="filled"
                      className="tabular-nums"
                      style={{
                        backgroundColor: 'rgba(16, 185, 129, 0.24)',
                        color: '#A7F3D0',
                        fontWeight: 600,
                        marginInlineEnd: 0,
                        flexShrink: 0,
                      }}
                    >
                      {Number(apartmentData.apartment.area)} m²
                    </Tag>
                  </div>

                  {/* Danh sách thành viên trong hộ gia đình */}
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      borderRadius: 12,
                      padding: '10px 12px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <Text strong style={{ color: '#FFFFFF', fontSize: 13 }}>
                        <TeamOutlined /> Thành viên trong hộ (
                        {apartmentData.members.length})
                      </Text>
                      <Text style={{ color: '#CBD5E1', fontSize: 11 }}>
                        Vào ở: {formatDate(apartmentData.household.moveInDate)}
                      </Text>
                    </div>

                    <Space
                      orientation="vertical"
                      size={6}
                      style={{ width: '100%' }}
                    >
                      {apartmentData.members.map((m) => (
                        <div
                          key={m.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 10px',
                            borderRadius: 8,
                            backgroundColor: m.isHead
                              ? 'rgba(59, 130, 246, 0.25)'
                              : 'rgba(255, 255, 255, 0.08)',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <Text
                              strong={m.isHead}
                              style={{ color: '#FFFFFF', fontSize: 13 }}
                            >
                              {m.fullName}
                            </Text>
                            <Text
                              style={{
                                color: '#CBD5E1',
                                fontSize: 11,
                                display: 'block',
                              }}
                            >
                              {m.relationship}
                              {m.isHead ? ' · Chủ hộ' : ''}
                            </Text>
                          </div>
                          <Tag
                            variant="filled"
                            style={{
                              marginInlineEnd: 0,
                              fontSize: 11,
                              backgroundColor:
                                m.residenceType === 'THUONG_TRU'
                                  ? 'rgba(16, 185, 129, 0.25)'
                                  : 'rgba(245, 158, 11, 0.28)',
                              color:
                                m.residenceType === 'THUONG_TRU'
                                  ? '#A7F3D0'
                                  : '#FDE68A',
                            }}
                          >
                            {RESIDENCE_TYPE_LABELS[m.residenceType]}
                          </Tag>
                        </div>
                      ))}
                    </Space>
                  </div>
                </Space>
              ) : (
                <Alert
                  type="warning"
                  showIcon
                  icon={<ExclamationCircleOutlined />}
                  title="Tài khoản chưa được Ban Quản Trị liên kết với căn hộ nào"
                  description={`Vui lòng cung cấp tên đăng nhập "${user?.username ?? ''}" cho Ban Quản Trị để liên kết với hồ sơ cư dân của hộ gia đình.`}
                />
              )}
            </div>

            {/* Thanh chuyển Tab Mobile-First: Hóa đơn vs Đóng góp tự nguyện */}
            <Segmented<'INVOICES' | 'CONTRIBUTIONS'>
              block
              size="large"
              value={activePortalTab}
              onChange={(val) => setActivePortalTab(val)}
              options={[
                {
                  value: 'INVOICES',
                  icon: <FileTextOutlined />,
                  label: 'Hóa đơn & Điện nước',
                },
                {
                  value: 'CONTRIBUTIONS',
                  icon: <HeartOutlined />,
                  label: 'Đóng góp tự nguyện',
                },
              ]}
              style={{
                padding: 4,
                borderRadius: 12,
                backgroundColor: '#E2E8F0',
              }}
            />

            {/* TAB 1: HÓA ĐƠN & ĐIỆN NƯỚC */}
            {activePortalTab === 'INVOICES' && apartmentData?.linked && (
              <>
                {/* 2. Thẻ Hóa đơn kỳ mới nhất */}
                <Card
                  style={{ borderRadius: 16 }}
                  styles={{ body: { padding: 16 } }}
                >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                    {latestInvoice
                      ? `Hóa đơn kỳ ${String(latestInvoice.month).padStart(2, '0')}/${latestInvoice.year}`
                      : 'Hóa đơn kỳ mới nhất'}
                  </Text>
                  {latestInvoice &&
                    (latestInvoice.status === 'DA_THANH_TOAN' ? (
                      <Tag
                        variant="filled"
                        icon={<CheckCircleOutlined />}
                        style={{
                          backgroundColor: '#ECFDF5',
                          color: '#047857',
                          fontWeight: 600,
                          marginInlineEnd: 0,
                        }}
                      >
                        Đã thanh toán
                      </Tag>
                    ) : (
                      <Tag
                        variant="filled"
                        icon={<ClockCircleOutlined />}
                        style={{
                          backgroundColor: '#FFF7ED',
                          color: '#C2410C',
                          fontWeight: 600,
                          marginInlineEnd: 0,
                        }}
                      >
                        Chưa thanh toán
                      </Tag>
                    ))}
                </div>

                {!latestInvoice ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Chưa có hóa đơn nào được phát hành cho căn hộ này"
                  />
                ) : (
                  <Space
                    orientation="vertical"
                    size={12}
                    style={{ width: '100%' }}
                  >
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: 12,
                        backgroundColor:
                          latestInvoice.status === 'DA_THANH_TOAN'
                            ? '#ECFDF5'
                            : '#FFF7ED',
                        border: `1px solid ${
                          latestInvoice.status === 'DA_THANH_TOAN'
                            ? '#A7F3D0'
                            : '#FED7AA'
                        }`,
                        textAlign: 'center',
                      }}
                    >
                      <Text
                        type="secondary"
                        style={{ fontSize: 12, display: 'block' }}
                      >
                        Tổng tiền thanh toán ({latestInvoice.invoiceCode})
                      </Text>
                      <div
                        className="tabular-nums"
                        style={{
                          fontSize: 26,
                          fontWeight: 700,
                          color:
                            latestInvoice.status === 'DA_THANH_TOAN'
                              ? '#059669'
                              : '#C2410C',
                          lineHeight: 1.25,
                          margin: '4px 0',
                        }}
                      >
                        {formatCurrency(Number(latestInvoice.totalAmount))}
                      </div>
                      <Text style={{ fontSize: 12, color: '#475569' }}>
                        {latestInvoice.status === 'DA_THANH_TOAN' ? (
                          <>
                            Đã đóng lúc {formatDateTime(latestInvoice.paidAt)}{' '}
                            {latestInvoice.paymentMethod
                              ? `• ${PAYMENT_METHOD_LABELS[latestInvoice.paymentMethod]}`
                              : ''}
                          </>
                        ) : (
                          <>
                            <CalendarOutlined /> Hạn thanh toán:{' '}
                            <strong>{formatDate(latestInvoice.dueDate)}</strong>
                          </>
                        )}
                      </Text>
                    </div>

                    {renderInvoiceBreakdown(latestInvoice)}
                  </Space>
                )}
              </Card>

              {/* 3. Lịch sử thanh toán theo tháng */}
              <Card
                style={{ borderRadius: 16 }}
                styles={{ body: { padding: 16 } }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                    Lịch sử thanh toán theo tháng
                  </Text>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <Select
                    allowClear
                    placeholder="Tất cả năm"
                    style={{ flex: 1 }}
                    options={yearOptions}
                    value={yearFilter}
                    onChange={handleYearChange}
                  />
                  <Select<InvoiceStatus | undefined>
                    allowClear
                    placeholder="Tất cả trạng thái"
                    style={{ flex: 1 }}
                    value={statusFilter}
                    onChange={handleStatusChange}
                    options={[
                      { value: 'CHUA_THANH_TOAN', label: 'Chưa thanh toán' },
                      { value: 'DA_THANH_TOAN', label: 'Đã thanh toán' },
                    ]}
                  />
                </div>

                {historyLoading ? (
                  <div style={{ textAlign: 'center', padding: 28 }}>
                    <Spin />
                  </div>
                ) : historyInvoices.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Không có hóa đơn phù hợp bộ lọc"
                  />
                ) : (
                  <Space
                    orientation="vertical"
                    size={10}
                    style={{ width: '100%' }}
                  >
                    {historyInvoices.map((inv) => {
                      const isPaid = inv.status === 'DA_THANH_TOAN';
                      return (
                        <div
                          key={inv.id}
                          onClick={() => openInvoiceDetail(inv)}
                          style={{
                            cursor: 'pointer',
                            padding: '12px 12px',
                            borderRadius: 12,
                            border: '1px solid #E2E8F0',
                            backgroundColor: '#FFFFFF',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <Space size={6} align="center" wrap>
                              <Text strong style={{ fontSize: 14 }}>
                                Kỳ {String(inv.month).padStart(2, '0')}/
                                {inv.year}
                              </Text>
                              <Text
                                type="secondary"
                                style={{ fontSize: 11 }}
                                className="tabular-nums"
                              >
                                ({inv.invoiceCode})
                              </Text>
                            </Space>
                            <div
                              style={{
                                fontSize: 12,
                                color: '#64748B',
                                marginTop: 2,
                              }}
                            >
                              {isPaid ? (
                                <>
                                  <WalletOutlined /> Đóng{' '}
                                  {formatDate(inv.paidAt)}
                                  {inv.paymentMethod
                                    ? ` · ${PAYMENT_METHOD_LABELS[inv.paymentMethod]}`
                                    : ''}
                                </>
                              ) : (
                                <>Hạn nộp: {formatDate(inv.dueDate)}</>
                              )}
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              flexShrink: 0,
                            }}
                          >
                            <div style={{ textAlign: 'right' }}>
                              <Text
                                strong
                                className="tabular-nums"
                                style={{
                                  display: 'block',
                                  fontSize: 14,
                                  color: isPaid ? '#059669' : '#C2410C',
                                }}
                              >
                                {formatCurrency(Number(inv.totalAmount))}
                              </Text>
                              <Tag
                                variant="filled"
                                style={{
                                  marginInlineEnd: 0,
                                  marginTop: 2,
                                  fontSize: 11,
                                  backgroundColor: isPaid
                                    ? '#ECFDF5'
                                    : '#FFF7ED',
                                  color: isPaid ? '#047857' : '#C2410C',
                                }}
                              >
                                {isPaid ? 'Đã đóng' : 'Chưa đóng'}
                              </Tag>
                            </div>
                            <RightOutlined
                              style={{ fontSize: 12, color: '#94A3B8' }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </Space>
                )}
              </Card>
              </>
            )}

            {/* TAB 2: ĐÓNG GÓP & QUỸ TỰ NGUYỆN */}
            {activePortalTab === 'CONTRIBUTIONS' && (
              <Space orientation="vertical" size={14} style={{ width: '100%' }}>
                {/* Các đợt quỹ tự nguyện của chung cư đang mở */}
                <Card
                  style={{ borderRadius: 16 }}
                  styles={{ body: { padding: 16 } }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <Space size={6}>
                      <HeartOutlined style={{ color: '#059669' }} />
                      <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                        Các đợt quỹ chung cư đang mở
                      </Text>
                    </Space>
                    <Tag color="green" style={{ marginInlineEnd: 0 }}>
                      Tự nguyện
                    </Tag>
                  </div>

                  {(() => {
                    const openCampaigns = (
                      contributionsData?.campaigns ?? []
                    ).filter((c) => c.status === 'DANG_MO');
                    const closedCampaigns = (
                      contributionsData?.campaigns ?? []
                    ).filter((c) => c.status === 'DA_DONG');

                    return (
                      <Space
                        orientation="vertical"
                        size={12}
                        style={{ width: '100%' }}
                      >
                        {openCampaigns.length === 0 ? (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="Hiện chưa có đợt quyên góp tự nguyện nào đang mở"
                          />
                        ) : (
                          openCampaigns.map((camp) => (
                            <div
                              key={camp.id}
                              style={{
                                padding: '14px 14px',
                                borderRadius: 14,
                                backgroundColor: '#F8FAFC',
                                border: '1px solid #CBD5E1',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'flex-start',
                                  gap: 8,
                                  marginBottom: 4,
                                }}
                              >
                                <Text
                                  strong
                                  style={{ fontSize: 14, color: '#0F172A' }}
                                >
                                  {camp.title}
                                </Text>
                                <Tag
                                  variant="filled"
                                  style={{
                                    backgroundColor: '#ECFDF5',
                                    color: '#047857',
                                    fontWeight: 600,
                                    marginInlineEnd: 0,
                                    flexShrink: 0,
                                  }}
                                >
                                  Đang mở
                                </Tag>
                              </div>

                              <Text
                                type="secondary"
                                style={{ fontSize: 12, display: 'block' }}
                              >
                                {camp.organizer}
                              </Text>
                              <Text
                                type="secondary"
                                className="tabular-nums"
                                style={{
                                  fontSize: 11,
                                  display: 'block',
                                  marginTop: 2,
                                }}
                              >
                                <CalendarOutlined /> {formatDate(camp.startDate)}
                                {camp.endDate
                                  ? ` – ${formatDate(camp.endDate)}`
                                  : ''}
                              </Text>

                              {camp.description && (
                                <Text
                                  style={{
                                    fontSize: 12,
                                    color: '#475569',
                                    display: 'block',
                                    marginTop: 6,
                                  }}
                                >
                                  {camp.description}
                                </Text>
                              )}

                              <div
                                style={{
                                  marginTop: 10,
                                  padding: '10px 12px',
                                  borderRadius: 10,
                                  backgroundColor: '#ECFDF5',
                                  border: '1px solid #A7F3D0',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <Text style={{ fontSize: 12, color: '#065F46' }}>
                                    Tổng quỹ toàn tòa nhà:
                                  </Text>
                                  <Text
                                    strong
                                    className="tabular-nums"
                                    style={{ fontSize: 15, color: '#059669' }}
                                  >
                                    {formatCurrency(Number(camp.totalAmount))}
                                  </Text>
                                </div>
                                <Text
                                  style={{
                                    fontSize: 11,
                                    color: '#047857',
                                    display: 'block',
                                    marginTop: 2,
                                  }}
                                  className="tabular-nums"
                                >
                                  {camp.participatingHouseholdsCount}/
                                  {camp.totalActiveHouseholds} hộ gia đình tham
                                  gia · {camp.totalRecords} lượt ủng hộ
                                </Text>
                              </div>

                              <div
                                style={{
                                  marginTop: 8,
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: 6,
                                }}
                              >
                                {Number(camp.myHouseholdTotal) > 0 ? (
                                  <Tag
                                    variant="filled"
                                    icon={<CheckCircleOutlined />}
                                    className="tabular-nums"
                                    style={{
                                      backgroundColor: '#EFF6FF',
                                      color: '#1E3A8A',
                                      marginInlineEnd: 0,
                                    }}
                                  >
                                    Hộ đã ủng hộ:{' '}
                                    {formatCurrency(
                                      Number(camp.myHouseholdTotal),
                                    )}{' '}
                                    ({camp.myHouseholdRecordsCount} lượt)
                                  </Tag>
                                ) : (
                                  <Text
                                    type="secondary"
                                    style={{ fontSize: 11 }}
                                  >
                                    {camp.suggestedAmount !== null &&
                                    Number(camp.suggestedAmount) > 0
                                      ? `Mức gợi ý tham khảo: ${formatCurrency(Number(camp.suggestedAmount))} (không bắt buộc)`
                                      : 'Ủng hộ tùy tâm trực tiếp tại văn phòng BQT'}
                                  </Text>
                                )}
                              </div>
                            </div>
                          ))
                        )}

                        {closedCampaigns.length > 0 && (
                          <div style={{ paddingTop: 4 }}>
                            <Text
                              type="secondary"
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                display: 'block',
                                marginBottom: 8,
                              }}
                            >
                              Các đợt quỹ đã tổng kết ({closedCampaigns.length})
                            </Text>
                            <Space
                              orientation="vertical"
                              size={8}
                              style={{ width: '100%' }}
                            >
                              {closedCampaigns.map((camp) => (
                                <div
                                  key={camp.id}
                                  style={{
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    border: '1px solid #E2E8F0',
                                    backgroundColor: '#FFFFFF',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <div style={{ minWidth: 0 }}>
                                    <Text strong style={{ fontSize: 13 }}>
                                      {camp.title}
                                    </Text>
                                    <Text
                                      type="secondary"
                                      className="tabular-nums"
                                      style={{ fontSize: 11, display: 'block' }}
                                    >
                                      {camp.participatingHouseholdsCount} hộ
                                      tham gia · {camp.totalRecords} lượt
                                    </Text>
                                  </div>
                                  <Text
                                    strong
                                    className="tabular-nums"
                                    style={{
                                      fontSize: 13,
                                      color: '#1E3A8A',
                                      flexShrink: 0,
                                    }}
                                  >
                                    {formatCurrency(Number(camp.totalAmount))}
                                  </Text>
                                </div>
                              ))}
                            </Space>
                          </div>
                        )}
                      </Space>
                    );
                  })()}
                </Card>

                {/* Lịch sử đóng góp tự nguyện của hộ gia đình mình */}
                {contributionsData?.linked && (
                  <Card
                    style={{ borderRadius: 16 }}
                    styles={{ body: { padding: 16 } }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                        Lịch sử ủng hộ của hộ gia đình
                      </Text>
                      <Text
                        strong
                        className="tabular-nums"
                        style={{ fontSize: 13, color: '#059669' }}
                      >
                        Tổng:{' '}
                        {formatCurrency(
                          contributionsData.myContributions.reduce(
                            (sum, item) => sum + Number(item.amount),
                            0,
                          ),
                        )}
                      </Text>
                    </div>

                    {contributionsData.myContributions.length === 0 ? (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Hộ gia đình chưa có lượt ghi nhận đóng góp tự nguyện nào"
                      />
                    ) : (
                      <Space
                        orientation="vertical"
                        size={10}
                        style={{ width: '100%' }}
                      >
                        {contributionsData.myContributions.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              padding: '12px 12px',
                              borderRadius: 12,
                              border: '1px solid #E2E8F0',
                              backgroundColor: '#FFFFFF',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: 8,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <Text strong style={{ fontSize: 13 }}>
                                  {item.campaign.title}
                                </Text>
                                <div
                                  style={{
                                    fontSize: 12,
                                    color: '#475569',
                                    marginTop: 2,
                                  }}
                                >
                                  Người ủng hộ:{' '}
                                  <strong>{item.contributorName}</strong>
                                  {item.relationship
                                    ? ` (${item.relationship})`
                                    : ''}
                                </div>
                                <div
                                  style={{
                                    fontSize: 11,
                                    color: '#64748B',
                                    marginTop: 2,
                                  }}
                                  className="tabular-nums"
                                >
                                  <WalletOutlined />{' '}
                                  {PAYMENT_METHOD_LABELS[item.paymentMethod]} ·{' '}
                                  {formatDateTime(item.contributedAt)}
                                </div>
                                {item.note && (
                                  <div
                                    style={{
                                      fontSize: 11,
                                      color: '#64748B',
                                      marginTop: 4,
                                      fontStyle: 'italic',
                                    }}
                                  >
                                    Ghi chú: {item.note}
                                  </div>
                                )}
                              </div>

                              <div
                                style={{ textAlign: 'right', flexShrink: 0 }}
                              >
                                <Text
                                  strong
                                  className="tabular-nums"
                                  style={{
                                    display: 'block',
                                    fontSize: 14,
                                    color: '#059669',
                                  }}
                                >
                                  {formatCurrency(Number(item.amount))}
                                </Text>
                                <Tag
                                  variant="filled"
                                  style={{
                                    marginInlineEnd: 0,
                                    marginTop: 4,
                                    fontSize: 11,
                                    backgroundColor: '#ECFDF5',
                                    color: '#047857',
                                  }}
                                >
                                  Đã ghi nhận
                                </Tag>
                              </div>
                            </div>
                          </div>
                        ))}
                      </Space>
                    )}
                  </Card>
                )}
              </Space>
            )}
          </Space>
        )}
      </div>

      {/* Drawer xem chi tiết hóa đơn kỳ đã chọn (Mobile-friendly) */}
      <Drawer
        placement="bottom"
        height="85vh"
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        title={
          selectedInvoice
            ? `Chi tiết hóa đơn Kỳ ${String(selectedInvoice.month).padStart(2, '0')}/${selectedInvoice.year}`
            : 'Chi tiết hóa đơn'
        }
      >
        {selectedInvoice && (
          <div style={{ maxWidth: 460, margin: '0 auto' }}>
            <Space orientation="vertical" size={14} style={{ width: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text
                  strong
                  className="tabular-nums"
                  style={{ color: '#1E3A8A' }}
                >
                  {selectedInvoice.invoiceCode}
                </Text>
                {selectedInvoice.status === 'DA_THANH_TOAN' ? (
                  <Tag color="green">Đã thanh toán</Tag>
                ) : (
                  <Tag color="orange">Chưa thanh toán</Tag>
                )}
              </div>

              {renderInvoiceBreakdown(selectedInvoice)}

              <Divider style={{ margin: '6px 0' }} />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 14px',
                  borderRadius: 12,
                  backgroundColor: '#EFF6FF',
                }}
              >
                <Text strong style={{ fontSize: 15 }}>
                  TỔNG CỘNG:
                </Text>
                <Text
                  strong
                  className="tabular-nums"
                  style={{ fontSize: 18, color: '#1E3A8A' }}
                >
                  {formatCurrency(Number(selectedInvoice.totalAmount))}
                </Text>
              </div>

              <div style={{ fontSize: 12, color: '#64748B' }}>
                <div>
                  Căn hộ:{' '}
                  <strong>{selectedInvoice.apartment.apartmentCode}</strong> — Tầng{' '}
                  {selectedInvoice.apartment.floor} (
                  {Number(selectedInvoice.areaSnapshot)} m²)
                </div>
                {selectedInvoice.household && (
                  <div>
                    Hộ gia đình: {selectedInvoice.household.householdCode} — Chủ
                    hộ: {selectedInvoice.household.headName}
                  </div>
                )}
                <div>
                  Hạn thanh toán: {formatDate(selectedInvoice.dueDate)}
                </div>
                {selectedInvoice.status === 'DA_THANH_TOAN' && (
                  <div>
                    Đã thanh toán lúc:{' '}
                    {formatDateTime(selectedInvoice.paidAt)} (
                    {selectedInvoice.paymentMethod
                      ? PAYMENT_METHOD_LABELS[selectedInvoice.paymentMethod]
                      : '—'}
                    )
                  </div>
                )}
              </div>
            </Space>
          </div>
        )}
      </Drawer>

      <ChangePasswordModal
        open={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
    </div>
  );
}

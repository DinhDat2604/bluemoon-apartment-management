import {
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DropboxOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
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
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tenantPortalApi } from '../api/tenantPortalApi';
import { ChangePasswordModal } from '../components/ChangePasswordModal';
import { useAuth } from '../context/AuthContext';
import type {
  InvoiceStatus,
  PaymentMethod,
  TenantPortalInvoiceItem,
  TenantPortalRoomResponse,
} from '../types/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản',
};

export function TenantPortalPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [initialLoading, setInitialLoading] = useState(true);
  const [roomData, setRoomData] = useState<TenantPortalRoomResponse | null>(
    null,
  );
  const [latestInvoice, setLatestInvoice] =
    useState<TenantPortalInvoiceItem | null>(null);
  const [availableYears, setAvailableYears] = useState<number[]>([]);

  // Bộ lọc lịch sử hóa đơn (FT-07)
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyInvoices, setHistoryInvoices] = useState<
    TenantPortalInvoiceItem[]
  >([]);
  const [yearFilter, setYearFilter] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(
    undefined,
  );

  // Drawer xem chi tiết hóa đơn kỳ đã chọn
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] =
    useState<TenantPortalInvoiceItem | null>(null);

  // Modal đổi mật khẩu
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  const loadInitialData = useCallback(async () => {
    setInitialLoading(true);
    try {
      const [roomRes, invoicesRes] = await Promise.all([
        tenantPortalApi.getMyRoom(),
        tenantPortalApi.getMyInvoices(),
      ]);
      setRoomData(roomRes);
      setLatestInvoice(invoicesRes.items[0] ?? null);
      setHistoryInvoices(invoicesRes.items);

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
        const res = await tenantPortalApi.getMyInvoices({ year, status });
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

  const openInvoiceDetail = (inv: TenantPortalInvoiceItem) => {
    setSelectedInvoice(inv);
    setDetailDrawerOpen(true);
  };

  const renderInvoiceBreakdown = (inv: TenantPortalInvoiceItem) => (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      {/* Tiền phòng */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 12px',
          borderRadius: 10,
          backgroundColor: '#F8FAFC',
        }}
      >
        <Space size={8}>
          <HomeOutlined style={{ color: '#1E3A8A' }} />
          <Text strong>Tiền thuê phòng</Text>
        </Space>
        <Text strong className="tabular-nums" style={{ color: '#0F172A' }}>
          {formatCurrency(Number(inv.roomPrice))}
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
            marginBottom: 4,
          }}
        >
          <Space size={8}>
            <ThunderboltOutlined style={{ color: '#D97706' }} />
            <Text strong style={{ color: '#92400E' }}>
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
          Số cũ: <strong>{inv.electricOld}</strong> → Số mới:{' '}
          <strong>{inv.electricNew}</strong> | Tiêu thụ:{' '}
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
            marginBottom: 4,
          }}
        >
          <Space size={8}>
            <DropboxOutlined style={{ color: '#2563EB' }} />
            <Text strong style={{ color: '#1E3A8A' }}>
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
          Số cũ: <strong>{inv.waterOld}</strong> → Số mới:{' '}
          <strong>{inv.waterNew}</strong> | Tiêu thụ:{' '}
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
            marginBottom: inv.fixedFeeItems?.length > 0 ? 6 : 0,
          }}
        >
          <Space size={8}>
            <FileTextOutlined style={{ color: '#64748B' }} />
            <Text strong>Các khoản phí cố định</Text>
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
                  {formatCurrency(Number(fee.unitPrice))}
                </span>
              </div>
            ))}
          </Space>
        )}
      </div>
    </Space>
  );

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F1F5F9',
        padding: '16px 12px 40px',
      }}
    >
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        {initialLoading ? (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <Spin size="large" tip="Đang tải thông tin phòng của bạn..." />
          </div>
        ) : (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            {/* 1. Header Card Gradient Navy */}
            <div
              style={{
                background:
                  'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)',
                borderRadius: 18,
                padding: '18px 18px 20px',
                color: '#FFFFFF',
                boxShadow: '0 10px 25px rgba(15, 23, 42, 0.22)',
              }}
            >
              {/* Thanh trên cùng: Brand + 2 nút Đổi mật khẩu / Đăng xuất */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 16,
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
                    }}
                  >
                    Đăng xuất
                  </Button>
                </Space>
              </div>

              {/* Thông tin phòng & khách thuê */}
              {roomData?.linked && roomData.room && roomData.tenant ? (
                <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div>
                      <Text style={{ color: '#BFDBFE', fontSize: 12 }}>
                        Phòng đang cư trú
                      </Text>
                      <Title
                        level={3}
                        style={{ color: '#FFFFFF', margin: '2px 0 4px' }}
                      >
                        Phòng {roomData.room.roomCode}{' '}
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: '#93C5FD',
                          }}
                        >
                          (Tầng {roomData.room.floor})
                        </span>
                      </Title>
                      <Text style={{ color: '#E2E8F0', fontSize: 12 }}>
                        <EnvironmentOutlined /> {roomData.room.address}
                      </Text>
                    </div>
                    <Tag
                      variant="filled"
                      style={{
                        backgroundColor: 'rgba(16, 185, 129, 0.24)',
                        color: '#A7F3D0',
                        fontWeight: 600,
                        marginInlineEnd: 0,
                      }}
                    >
                      {formatCurrency(Number(roomData.room.basePrice))}/tháng
                    </Tag>
                  </div>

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
                        marginBottom: 6,
                      }}
                    >
                      <Text strong style={{ color: '#FFFFFF', fontSize: 13 }}>
                        <TeamOutlined /> Thành viên trong phòng (
                        {roomData.roommates.length})
                      </Text>
                      <Text style={{ color: '#CBD5E1', fontSize: 11 }}>
                        Từ {formatDate(roomData.tenant.startDate)}
                      </Text>
                    </div>
                    <Space size={[6, 6]} wrap>
                      {roomData.roommates.map((m) => (
                        <Tag
                          key={m.id}
                          variant="filled"
                          style={{
                            backgroundColor: m.isPrimary
                              ? 'rgba(59, 130, 246, 0.35)'
                              : 'rgba(255, 255, 255, 0.14)',
                            color: '#FFFFFF',
                            marginInlineEnd: 0,
                            fontSize: 12,
                          }}
                        >
                          {m.fullName}
                          {m.isPrimary ? ' (Chính)' : ''}
                        </Tag>
                      ))}
                    </Space>
                  </div>
                </Space>
              ) : (
                <Alert
                  type="warning"
                  showIcon
                  icon={<ExclamationCircleOutlined />}
                  title="Tài khoản chưa được Chủ nhà liên kết với phòng nào"
                  description={`Vui lòng cung cấp tên đăng nhập "${user?.username ?? ''}" cho Chủ nhà để liên kết với hồ sơ phòng đang thuê.`}
                />
              )}
            </div>

            {/* 2. Thẻ Hóa đơn kỳ mới nhất (nổi bật) */}
            {roomData?.linked && (
              <Card
                style={{ borderRadius: 16 }}
                styles={{ body: { padding: 18 } }}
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
                    description="Chưa có hóa đơn nào được phát hành cho phòng này"
                  />
                ) : (
                  <Space
                    orientation="vertical"
                    size={14}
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
                          fontSize: 28,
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
            )}

            {/* 3. Lịch sử thanh toán theo tháng (FT-07) */}
            {roomData?.linked && (
              <Card
                style={{ borderRadius: 16 }}
                styles={{ body: { padding: 18 } }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                    Lịch sử hóa đơn theo tháng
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
                            padding: '12px 14px',
                            borderRadius: 12,
                            border: '1px solid #E2E8F0',
                            backgroundColor: '#FFFFFF',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 10,
                            transition: 'background-color 0.15s ease',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <Space size={6} align="center">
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
                              gap: 8,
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
            )}
          </Space>
        )}
      </div>

      {/* Drawer xem chi tiết hóa đơn kỳ đã chọn (trượt từ dưới lên thân thiện mobile) */}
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
          <div style={{ maxWidth: 520, margin: '0 auto' }}>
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
                  Phòng: <strong>{selectedInvoice.room.roomCode}</strong> —{' '}
                  {selectedInvoice.room.address}
                </div>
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

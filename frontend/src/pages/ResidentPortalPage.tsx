import {
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CopyOutlined,
  DownOutlined,
  DownloadOutlined,
  DropboxOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileDoneOutlined,
  FileTextOutlined,
  HeartOutlined,
  HomeOutlined,
  LockOutlined,
  LogoutOutlined,
  PrinterOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Collapse,
  Divider,
  Empty,
  Grid,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import dayjs from 'dayjs';
import html2canvas from 'html2canvas';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  ResidentPortalContributionCampaign,
  ResidentPortalContributionRecord,
  ResidentPortalContributionsResponse,
  ResidentPortalInvoiceItem,
} from '../types/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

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

const BQT_FEE_BANK = {
  bankName: 'Vietcombank — CN Hà Đông',
  accountNumber: '1039886868',
  accountName: 'BAN QUAN TRI CHUNG CU BLUEMOON',
};

const BQT_FUND_BANK = {
  bankName: 'Vietcombank — CN Hà Đông',
  accountNumber: '1039889999',
  accountName: 'QUY VAN DONG CONG DONG BLUEMOON',
};

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for non-HTTPS or restricted contexts
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ResidentPortalPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const screens = useBreakpoint();
  const isDesktop = Boolean(screens.lg);

  const [initialLoading, setInitialLoading] = useState(true);
  const [apartmentData, setApartmentData] =
    useState<ResidentPortalApartmentResponse | null>(null);
  const [allInvoices, setAllInvoices] = useState<ResidentPortalInvoiceItem[]>(
    [],
  );
  const [contributionsData, setContributionsData] =
    useState<ResidentPortalContributionsResponse | null>(null);

  // Tab chính bên cột phải
  const [activePortalTab, setActivePortalTab] = useState<
    'INVOICES' | 'CONTRIBUTIONS'
  >('INVOICES');

  // Bộ lọc & Chọn kỳ hóa đơn nhanh (Pill selector)
  const [yearFilter, setYearFilter] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(
    undefined,
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(
    null,
  );

  // Modal Đổi mật khẩu
  const [changePwdOpen, setChangePwdOpen] = useState(false);

  // Modal Xem & Tải Biên lai hóa đơn (DA_THANH_TOAN)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] =
    useState<ResidentPortalInvoiceItem | null>(null);
  const [downloadingReceiptPng, setDownloadingReceiptPng] = useState(false);
  const receiptRef = useRef<HTMLDivElement | null>(null);

  // Modal Xem & Tải Phiếu xác nhận đóng góp tự nguyện
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certRecord, setCertRecord] =
    useState<ResidentPortalContributionRecord | null>(null);
  const [downloadingCertPng, setDownloadingCertPng] = useState(false);
  const certRef = useRef<HTMLDivElement | null>(null);

  // Modal Thông tin chuyển khoản ủng hộ quỹ
  const [fundTransferCampaign, setFundTransferCampaign] =
    useState<ResidentPortalContributionCampaign | null>(null);

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      residentPortalApi.getMyApartment(),
      residentPortalApi.getMyInvoices(),
      residentPortalApi.getMyContributions(),
    ])
      .then(([apartmentRes, invoicesRes, contributionsRes]) => {
        if (!isMounted) return;
        setApartmentData(apartmentRes);
        setAllInvoices(invoicesRes.items);
        setContributionsData(contributionsRes);
        setSelectedInvoiceId(invoicesRes.items[0]?.id ?? null);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) {
          setInitialLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const yearOptions = useMemo(() => {
    const years = Array.from(new Set(allInvoices.map((i) => i.year))).sort(
      (a, b) => b - a,
    );
    return years.map((y) => ({ value: y, label: `Năm ${y}` }));
  }, [allInvoices]);

  const filteredInvoices = useMemo(() => {
    return allInvoices.filter((inv) => {
      if (yearFilter !== undefined && inv.year !== yearFilter) return false;
      if (statusFilter !== undefined && inv.status !== statusFilter) return false;
      return true;
    });
  }, [allInvoices, yearFilter, statusFilter]);

  const activeInvoice = useMemo(() => {
    if (filteredInvoices.length === 0) return null;
    return (
      filteredInvoices.find((inv) => inv.id === selectedInvoiceId) ??
      filteredInvoices[0]
    );
  }, [filteredInvoices, selectedInvoiceId]);

  const unpaidInvoices = useMemo(
    () => allInvoices.filter((inv) => inv.status === 'CHUA_THANH_TOAN'),
    [allInvoices],
  );

  const openCampaigns = useMemo(
    () =>
      (contributionsData?.campaigns ?? []).filter(
        (c) => c.status === 'DANG_MO',
      ),
    [contributionsData],
  );

  const closedCampaigns = useMemo(
    () =>
      (contributionsData?.campaigns ?? []).filter(
        (c) => c.status === 'DA_DONG',
      ),
    [contributionsData],
  );

  const totalFamilyContributed = useMemo(
    () =>
      (contributionsData?.myContributions ?? []).reduce(
        (sum, rec) => sum + Number(rec.amount),
        0,
      ),
    [contributionsData],
  );

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleCopy = async (value: string, successText: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      message.success(successText);
    } else {
      message.error('Trình duyệt không cho phép sao chép tự động');
    }
  };

  const openReceiptModal = (inv: ResidentPortalInvoiceItem) => {
    setReceiptInvoice(inv);
    setReceiptModalOpen(true);
  };

  const handleDownloadReceiptPng = async () => {
    if (!receiptRef.current || !receiptInvoice) return;
    setDownloadingReceiptPng(true);
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `bien-lai-${receiptInvoice.invoiceCode}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      message.success(`Đã tải ảnh biên lai ${receiptInvoice.invoiceCode}.png`);
    } catch {
      message.error('Không thể xuất ảnh biên lai, vui lòng thử lại');
    } finally {
      setDownloadingReceiptPng(false);
    }
  };

  const openCertModal = (rec: ResidentPortalContributionRecord) => {
    setCertRecord(rec);
    setCertModalOpen(true);
  };

  const handleDownloadCertPng = async () => {
    if (!certRef.current || !certRecord) return;
    setDownloadingCertPng(true);
    try {
      const canvas = await html2canvas(certRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `phieu-xac-nhan-${certRecord.campaign.code}-${certRecord.id}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      message.success('Đã tải ảnh Phiếu xác nhận đóng góp!');
    } catch {
      message.error('Không thể xuất ảnh phiếu xác nhận, vui lòng thử lại');
    } finally {
      setDownloadingCertPng(false);
    }
  };

  const renderInvoiceBreakdown = (inv: ResidentPortalInvoiceItem) => {
    const areaSnapshot = Number(inv.areaSnapshot);
    const managementFee = Number(inv.managementFee);
    const managementUnitPrice =
      areaSnapshot > 0 ? Math.round(managementFee / areaSnapshot) : 0;

    return (
      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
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

  const renderMembersList = () => {
    if (!apartmentData?.linked || !apartmentData.household) return null;
    const myResident = apartmentData.resident;

    return (
      <Space orientation="vertical" size={8} style={{ width: '100%' }}>
        {apartmentData.members.map((m) => {
          const birthYear =
            myResident && m.id === myResident.id && myResident.dob
              ? dayjs(myResident.dob).year()
              : null;

          return (
            <div
              key={m.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 10,
                backgroundColor: m.isHead
                  ? 'rgba(59, 130, 246, 0.25)'
                  : 'rgba(255, 255, 255, 0.08)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  <Text
                    strong={m.isHead}
                    style={{ color: '#FFFFFF', fontSize: 13 }}
                  >
                    {m.fullName}
                  </Text>
                  {m.isHead ? (
                    <Tag
                      variant="filled"
                      style={{
                        backgroundColor: 'rgba(250, 204, 21, 0.24)',
                        color: '#FEF08A',
                        fontWeight: 600,
                        fontSize: 11,
                        marginInlineEnd: 0,
                      }}
                    >
                      Chủ hộ
                    </Tag>
                  ) : (
                    <Text style={{ color: '#CBD5E1', fontSize: 11 }}>
                      ({m.relationship})
                    </Text>
                  )}
                </div>

                {(m.phone || birthYear) && (
                  <Text
                    className="tabular-nums"
                    style={{
                      color: '#BFDBFE',
                      fontSize: 11,
                      display: 'block',
                      marginTop: 2,
                    }}
                  >
                    {m.phone ? m.phone : ''}
                    {m.phone && birthYear ? ' · ' : ''}
                    {birthYear ? `Sinh năm ${birthYear}` : ''}
                  </Text>
                )}
              </div>

              <Tag
                variant="filled"
                style={{
                  marginInlineEnd: 0,
                  fontSize: 11,
                  flexShrink: 0,
                  backgroundColor:
                    m.residenceType === 'THUONG_TRU'
                      ? 'rgba(16, 185, 129, 0.25)'
                      : 'rgba(245, 158, 11, 0.28)',
                  color:
                    m.residenceType === 'THUONG_TRU' ? '#A7F3D0' : '#FDE68A',
                }}
              >
                {RESIDENCE_TYPE_LABELS[m.residenceType]}
              </Tag>
            </div>
          );
        })}
      </Space>
    );
  };

  const renderQuickInvoiceStatusPill = () => {
    if (!apartmentData?.linked) return null;

    if (allInvoices.length === 0) {
      return (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 10,
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            color: '#E2E8F0',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <FileTextOutlined />
          <span>Chưa phát sinh hóa đơn</span>
        </div>
      );
    }

    if (unpaidInvoices.length > 0) {
      return (
        <div
          onClick={() => setActivePortalTab('INVOICES')}
          style={{
            cursor: 'pointer',
            padding: '8px 12px',
            borderRadius: 10,
            backgroundColor: 'rgba(245, 158, 11, 0.22)',
            border: '1px solid rgba(251, 191, 36, 0.35)',
            color: '#FEF3C7',
            fontSize: 12,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ExclamationCircleOutlined style={{ color: '#FCD34D' }} />
          <span>Có {unpaidInvoices.length} hóa đơn chưa thanh toán</span>
        </div>
      );
    }

    const latest = allInvoices[0];
    return (
      <div
        style={{
          padding: '8px 12px',
          borderRadius: 10,
          backgroundColor: 'rgba(16, 185, 129, 0.2)',
          border: '1px solid rgba(52, 211, 153, 0.3)',
          color: '#D1FAE5',
          fontSize: 12,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <CheckCircleOutlined style={{ color: '#6EE7B7' }} />
        <span>
          Hóa đơn T{String(latest.month).padStart(2, '0')}/{latest.year}: Đã
          thanh toán
        </span>
      </div>
    );
  };

  const apartmentCodeDisplay =
    apartmentData?.apartment?.apartmentCode ??
    contributionsData?.household?.apartment?.apartmentCode ??
    'CANHO';

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F1F5F9',
      }}
    >
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: isDesktop ? '24px 16px' : '16px 12px 36px',
        }}
      >
        {initialLoading ? (
          <div style={{ textAlign: 'center', padding: 96 }}>
            <Spin size="large" tip="Đang tải cổng thông tin cư dân..." />
          </div>
        ) : (
          <Row gutter={[24, 24]} align="top">
            {/* CỘT TRÁI (xs=24 lg=9): THẺ CĂN HỘ & HỘ GIA ĐÌNH (Sticky trên Desktop) */}
            <Col xs={24} lg={9} className="resident-sticky-col">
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
                  <Space size={10} align="center">
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.16)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <BankOutlined style={{ color: '#FFFFFF', fontSize: 17 }} />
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
                        {apartmentData?.linked && apartmentData.household
                          ? `Cư dân BlueMoon · Mã hộ ${apartmentData.household.householdCode}`
                          : `Cư dân BlueMoon · @${user?.username ?? ''}`}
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
                  <Space
                    orientation="vertical"
                    size={12}
                    style={{ width: '100%' }}
                  >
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
                          Hình thức:{' '}
                          {HOUSEHOLD_TYPE_LABELS[apartmentData.household.type]} ·
                          Vào ở {formatDate(apartmentData.household.moveInDate)}
                        </Text>
                        <Title
                          level={3}
                          style={{
                            color: '#FFFFFF',
                            margin: '4px 0 4px',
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
                          <EnvironmentOutlined /> BlueMoon Tower (30 Tầng) · Chủ
                          hộ: <strong>{apartmentData.household.headName}</strong>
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

                    {/* Trạng thái nhanh hóa đơn mới nhất */}
                    {renderQuickInvoiceStatusPill()}

                    {/* Thành viên trong hộ: Full trên Desktop (>= 992px), Collapse đóng mặc định trên Mobile */}
                    <div
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        borderRadius: 12,
                        padding: isDesktop ? '12px' : '6px 12px',
                      }}
                    >
                      {isDesktop ? (
                        <>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <Text
                              strong
                              style={{ color: '#FFFFFF', fontSize: 13 }}
                            >
                              <TeamOutlined /> Thành viên trong hộ (
                              {apartmentData.members.length} người)
                            </Text>
                          </div>
                          {renderMembersList()}
                        </>
                      ) : (
                        <Collapse
                          ghost
                          defaultActiveKey={[]}
                          expandIcon={({ isActive }) => (
                            <DownOutlined
                              rotate={isActive ? 180 : 0}
                              style={{ color: '#FFFFFF', fontSize: 12 }}
                            />
                          )}
                          items={[
                            {
                              key: 'members',
                              label: (
                                <Text
                                  strong
                                  style={{ color: '#FFFFFF', fontSize: 13 }}
                                >
                                  <TeamOutlined /> Thành viên trong hộ (
                                  {apartmentData.members.length} người)
                                </Text>
                              ),
                              children: (
                                <div style={{ paddingTop: 6 }}>
                                  {renderMembersList()}
                                </div>
                              ),
                            },
                          ]}
                        />
                      )}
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
            </Col>

            {/* CỘT PHẢI (xs=24 lg=15): THANH TAB CHUYỂN ĐỔI + NỘI DUNG CHI TIẾT */}
            <Col xs={24} lg={15}>
              <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                {/* Thanh chuyển Tab lớn kèm Badge đếm số */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 8,
                    padding: 6,
                    borderRadius: 14,
                    backgroundColor: '#E2E8F0',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActivePortalTab('INVOICES')}
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      borderRadius: 10,
                      padding: '10px 12px',
                      backgroundColor:
                        activePortalTab === 'INVOICES'
                          ? '#FFFFFF'
                          : 'transparent',
                      color:
                        activePortalTab === 'INVOICES' ? '#1E3A8A' : '#475569',
                      fontWeight: activePortalTab === 'INVOICES' ? 700 : 600,
                      fontSize: 14,
                      boxShadow:
                        activePortalTab === 'INVOICES'
                          ? '0 2px 8px rgba(15, 23, 42, 0.08)'
                          : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <FileTextOutlined />
                    <span>Hóa đơn &amp; Điện nước</span>
                    {unpaidInvoices.length > 0 && (
                      <Badge
                        count={unpaidInvoices.length}
                        size="small"
                        color="#DC2626"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePortalTab('CONTRIBUTIONS')}
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      borderRadius: 10,
                      padding: '10px 12px',
                      backgroundColor:
                        activePortalTab === 'CONTRIBUTIONS'
                          ? '#FFFFFF'
                          : 'transparent',
                      color:
                        activePortalTab === 'CONTRIBUTIONS'
                          ? '#059669'
                          : '#475569',
                      fontWeight:
                        activePortalTab === 'CONTRIBUTIONS' ? 700 : 600,
                      fontSize: 14,
                      boxShadow:
                        activePortalTab === 'CONTRIBUTIONS'
                          ? '0 2px 8px rgba(15, 23, 42, 0.08)'
                          : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <HeartOutlined />
                    <span>Đóng góp tự nguyện</span>
                    {openCampaigns.length > 0 && (
                      <Badge
                        count={openCampaigns.length}
                        size="small"
                        color="#059669"
                      />
                    )}
                  </button>
                </div>

                {/* ================= TAB 1: HÓA ĐƠN & ĐIỆN NƯỚC ================= */}
                {activePortalTab === 'INVOICES' && (
                  <>
                    {!apartmentData?.linked ? (
                      <Card style={{ borderRadius: 16 }}>
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Cần liên kết tài khoản với căn hộ để xem hóa đơn điện nước hàng tháng"
                        />
                      </Card>
                    ) : (
                      <Space
                        orientation="vertical"
                        size={16}
                        style={{ width: '100%' }}
                      >
                        {/* Thanh chọn kỳ nhanh (Pill selector + Select năm) */}
                        <Card
                          style={{ borderRadius: 16 }}
                          styles={{ body: { padding: '14px 16px' } }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 10,
                              marginBottom: 12,
                            }}
                          >
                            <Text strong style={{ fontSize: 14 }}>
                              Chọn nhanh kỳ hóa đơn
                            </Text>
                            <Space size={8}>
                              <Select
                                allowClear
                                placeholder="Tất cả năm"
                                style={{ width: 120 }}
                                options={yearOptions}
                                value={yearFilter}
                                onChange={(val) => setYearFilter(val)}
                              />
                              <Select<InvoiceStatus | undefined>
                                allowClear
                                placeholder="Trạng thái"
                                style={{ width: 155 }}
                                value={statusFilter}
                                onChange={(val) => setStatusFilter(val)}
                                options={[
                                  {
                                    value: 'CHUA_THANH_TOAN',
                                    label: 'Chưa thanh toán',
                                  },
                                  {
                                    value: 'DA_THANH_TOAN',
                                    label: 'Đã thanh toán',
                                  },
                                ]}
                              />
                            </Space>
                          </div>

                          {filteredInvoices.length === 0 ? (
                            <Text type="secondary" style={{ fontSize: 13 }}>
                              Không có hóa đơn phù hợp bộ lọc hiện tại.
                            </Text>
                          ) : (
                            <div
                              style={{
                                display: 'flex',
                                gap: 8,
                                overflowX: 'auto',
                                paddingBottom: 4,
                              }}
                            >
                              {filteredInvoices.map((inv) => {
                                const isActive = activeInvoice?.id === inv.id;
                                const isPaid = inv.status === 'DA_THANH_TOAN';
                                return (
                                  <button
                                    key={inv.id}
                                    type="button"
                                    onClick={() => setSelectedInvoiceId(inv.id)}
                                    className="tabular-nums"
                                    style={{
                                      cursor: 'pointer',
                                      borderRadius: 999,
                                      padding: '6px 14px',
                                      fontSize: 13,
                                      fontWeight: isActive ? 700 : 500,
                                      whiteSpace: 'nowrap',
                                      border: isActive
                                        ? '1.5px solid #1E3A8A'
                                        : '1px solid #CBD5E1',
                                      backgroundColor: isActive
                                        ? '#1E3A8A'
                                        : '#FFFFFF',
                                      color: isActive ? '#FFFFFF' : '#334155',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 6,
                                      flexShrink: 0,
                                    }}
                                  >
                                    <span
                                      style={{
                                        width: 7,
                                        height: 7,
                                        borderRadius: '50%',
                                        backgroundColor: isPaid
                                          ? isActive
                                            ? '#6EE7B7'
                                            : '#10B981'
                                          : isActive
                                            ? '#FCD34D'
                                            : '#F59E0B',
                                      }}
                                    />
                                    T{String(inv.month).padStart(2, '0')}/
                                    {inv.year}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </Card>

                        {/* Thẻ chi tiết hóa đơn kỳ đang chọn */}
                        <Card
                          style={{ borderRadius: 16 }}
                          styles={{ body: { padding: 18 } }}
                        >
                          {!activeInvoice ? (
                            <Empty
                              image={Empty.PRESENTED_IMAGE_SIMPLE}
                              description="Chưa có hóa đơn nào phù hợp để hiển thị"
                            />
                          ) : (
                            <Space
                              orientation="vertical"
                              size={14}
                              style={{ width: '100%' }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: 8,
                                }}
                              >
                                <div>
                                  <Text
                                    strong
                                    style={{ fontSize: 16, color: '#0F172A' }}
                                  >
                                    Hóa đơn Kỳ{' '}
                                    {String(activeInvoice.month).padStart(
                                      2,
                                      '0',
                                    )}
                                    /{activeInvoice.year}
                                  </Text>
                                  <Text
                                    type="secondary"
                                    className="tabular-nums"
                                    style={{ fontSize: 12, display: 'block' }}
                                  >
                                    Mã: {activeInvoice.invoiceCode}
                                  </Text>
                                </div>

                                <Space size={8} wrap>
                                  {activeInvoice.status === 'DA_THANH_TOAN' ? (
                                    <>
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
                                      <Button
                                        type="primary"
                                        size="small"
                                        icon={<PrinterOutlined />}
                                        onClick={() =>
                                          openReceiptModal(activeInvoice)
                                        }
                                      >
                                        Xem &amp; Tải biên lai
                                      </Button>
                                    </>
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
                                  )}
                                </Space>
                              </div>

                              {/* Tổng tiền nổi bật */}
                              <div
                                style={{
                                  padding: '14px 16px',
                                  borderRadius: 12,
                                  backgroundColor:
                                    activeInvoice.status === 'DA_THANH_TOAN'
                                      ? '#ECFDF5'
                                      : '#FFF7ED',
                                  border: `1px solid ${
                                    activeInvoice.status === 'DA_THANH_TOAN'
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
                                  Tổng số tiền kỳ{' '}
                                  {String(activeInvoice.month).padStart(2, '0')}
                                  /{activeInvoice.year}
                                </Text>
                                <div
                                  className="tabular-nums"
                                  style={{
                                    fontSize: 28,
                                    fontWeight: 700,
                                    color:
                                      activeInvoice.status === 'DA_THANH_TOAN'
                                        ? '#059669'
                                        : '#C2410C',
                                    lineHeight: 1.25,
                                    margin: '4px 0',
                                  }}
                                >
                                  {formatCurrency(
                                    Number(activeInvoice.totalAmount),
                                  )}
                                </div>
                                <Text style={{ fontSize: 12, color: '#475569' }}>
                                  {activeInvoice.status === 'DA_THANH_TOAN' ? (
                                    <>
                                      Đã thanh toán lúc{' '}
                                      {formatDateTime(activeInvoice.paidAt)}{' '}
                                      {activeInvoice.paymentMethod
                                        ? `• ${PAYMENT_METHOD_LABELS[activeInvoice.paymentMethod]}`
                                        : ''}
                                    </>
                                  ) : (
                                    <>
                                      <CalendarOutlined /> Hạn thanh toán:{' '}
                                      <strong>
                                        {formatDate(activeInvoice.dueDate)}
                                      </strong>
                                    </>
                                  )}
                                </Text>
                              </div>

                              {/* Hướng dẫn chuyển khoản Ban Quản Trị khi CHUA_THANH_TOAN */}
                              {activeInvoice.status === 'CHUA_THANH_TOAN' && (
                                <div
                                  style={{
                                    padding: '14px 16px',
                                    borderRadius: 12,
                                    backgroundColor: '#EFF6FF',
                                    border: '1px solid #BFDBFE',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 8,
                                      marginBottom: 10,
                                    }}
                                  >
                                    <BankOutlined
                                      style={{ color: '#1E3A8A', fontSize: 16 }}
                                    />
                                    <Text
                                      strong
                                      style={{ color: '#1E3A8A', fontSize: 14 }}
                                    >
                                      Hướng dẫn chuyển khoản Ban Quản Trị
                                    </Text>
                                  </div>

                                  <Space
                                    orientation="vertical"
                                    size={4}
                                    style={{
                                      width: '100%',
                                      fontSize: 13,
                                      marginBottom: 12,
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                      }}
                                    >
                                      <Text type="secondary">Ngân hàng:</Text>
                                      <Text strong>{BQT_FEE_BANK.bankName}</Text>
                                    </div>
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                      }}
                                    >
                                      <Text type="secondary">
                                        Số tài khoản:
                                      </Text>
                                      <Text
                                        strong
                                        className="tabular-nums"
                                        style={{ color: '#1E3A8A' }}
                                      >
                                        {BQT_FEE_BANK.accountNumber}
                                      </Text>
                                    </div>
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                      }}
                                    >
                                      <Text type="secondary">
                                        Chủ tài khoản:
                                      </Text>
                                      <Text strong>
                                        {BQT_FEE_BANK.accountName}
                                      </Text>
                                    </div>
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                      }}
                                    >
                                      <Text type="secondary">
                                        Số tiền cần chuyển:
                                      </Text>
                                      <Text
                                        strong
                                        className="tabular-nums"
                                        style={{ color: '#C2410C' }}
                                      >
                                        {formatCurrency(
                                          Number(activeInvoice.totalAmount),
                                        )}
                                      </Text>
                                    </div>
                                    <div
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                      }}
                                    >
                                      <Text type="secondary">Nội dung CK:</Text>
                                      <Text
                                        code
                                        className="tabular-nums"
                                        style={{ fontSize: 12 }}
                                      >
                                        {`${activeInvoice.apartment.apartmentCode} thanh toan hoa don T${activeInvoice.month}/${activeInvoice.year}`}
                                      </Text>
                                    </div>
                                  </Space>

                                  <Space wrap size={8}>
                                    <Button
                                      size="small"
                                      icon={<CopyOutlined />}
                                      onClick={() =>
                                        handleCopy(
                                          BQT_FEE_BANK.accountNumber,
                                          'Đã sao chép số tài khoản BQT!',
                                        )
                                      }
                                    >
                                      Sao chép STK
                                    </Button>
                                    <Button
                                      size="small"
                                      type="primary"
                                      icon={<CopyOutlined />}
                                      onClick={() =>
                                        handleCopy(
                                          `${activeInvoice.apartment.apartmentCode} thanh toan hoa don T${activeInvoice.month}/${activeInvoice.year}`,
                                          'Đã sao chép nội dung chuyển khoản!',
                                        )
                                      }
                                    >
                                      Sao chép nội dung CK
                                    </Button>
                                  </Space>
                                </div>
                              )}

                              {renderInvoiceBreakdown(activeInvoice)}
                            </Space>
                          )}
                        </Card>
                      </Space>
                    )}
                  </>
                )}

                {/* ================= TAB 2: ĐÓNG GÓP TỰ NGUYỆN ================= */}
                {activePortalTab === 'CONTRIBUTIONS' && (
                  <Space
                    orientation="vertical"
                    size={16}
                    style={{ width: '100%' }}
                  >
                    {/* 1. Ưu tiên trên cùng: Lịch sử đóng góp của gia đình bạn */}
                    {contributionsData?.linked && (
                      <Card
                        style={{ borderRadius: 16 }}
                        styles={{ body: { padding: 18 } }}
                      >
                        <div
                          style={{
                            padding: '14px 16px',
                            borderRadius: 12,
                            background:
                              'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                            border: '1px solid #A7F3D0',
                            marginBottom: 16,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 12,
                          }}
                        >
                          <div>
                            <Space size={6}>
                              <HeartOutlined style={{ color: '#059669' }} />
                              <Text
                                strong
                                style={{ fontSize: 15, color: '#065F46' }}
                              >
                                Lịch sử đóng góp của gia đình bạn
                              </Text>
                            </Space>
                            <Text
                              style={{
                                fontSize: 12,
                                color: '#047857',
                                display: 'block',
                                marginTop: 2,
                              }}
                            >
                              Trân trọng cảm ơn sự chung tay đóng góp vì cộng đồng
                              cư dân BlueMoon!
                            </Text>
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <Text
                              strong
                              className="tabular-nums"
                              style={{
                                fontSize: 22,
                                color: '#059669',
                                display: 'block',
                                lineHeight: 1.15,
                              }}
                            >
                              {formatCurrency(totalFamilyContributed)}
                            </Text>
                            <Text
                              className="tabular-nums"
                              style={{ fontSize: 12, color: '#065F46' }}
                            >
                              {contributionsData.myContributions.length} lượt ủng
                              hộ đã ghi nhận
                            </Text>
                          </div>
                        </div>

                        {contributionsData.myContributions.length === 0 ? (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="Gia đình chưa có lượt đóng góp tự nguyện nào"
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
                                  padding: '12px 14px',
                                  borderRadius: 12,
                                  border: '1px solid #E2E8F0',
                                  backgroundColor: '#FFFFFF',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: 10,
                                }}
                              >
                                <div style={{ minWidth: 200, flex: 1 }}>
                                  <Text strong style={{ fontSize: 14 }}>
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
                                    {PAYMENT_METHOD_LABELS[item.paymentMethod]}{' '}
                                    · {formatDateTime(item.contributedAt)}
                                  </div>
                                  {item.note && (
                                    <div
                                      style={{
                                        fontSize: 11,
                                        color: '#64748B',
                                        marginTop: 3,
                                        fontStyle: 'italic',
                                      }}
                                    >
                                      Ghi chú: {item.note}
                                    </div>
                                  )}
                                </div>

                                <Space
                                  size={10}
                                  align="center"
                                  style={{ flexShrink: 0 }}
                                >
                                  <div style={{ textAlign: 'right' }}>
                                    <Text
                                      strong
                                      className="tabular-nums"
                                      style={{
                                        display: 'block',
                                        fontSize: 15,
                                        color: '#059669',
                                      }}
                                    >
                                      {formatCurrency(Number(item.amount))}
                                    </Text>
                                    <Tag
                                      variant="filled"
                                      style={{
                                        marginInlineEnd: 0,
                                        marginTop: 2,
                                        fontSize: 11,
                                        backgroundColor: '#ECFDF5',
                                        color: '#047857',
                                      }}
                                    >
                                      Đã ghi nhận
                                    </Tag>
                                  </div>

                                  <Button
                                    size="small"
                                    icon={<FileDoneOutlined />}
                                    onClick={() => openCertModal(item)}
                                  >
                                    Xem phiếu xác nhận
                                  </Button>
                                </Space>
                              </div>
                            ))}
                          </Space>
                        )}
                      </Card>
                    )}

                    {/* 2. Danh sách Các đợt quỹ chung cư đang mở */}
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
                          Các đợt quỹ chung cư đang mở
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Đóng góp tự nguyện · Không giới hạn mức tiền
                        </Text>
                      </div>

                      {openCampaigns.length === 0 ? (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Hiện chưa có đợt quyên góp tự nguyện nào đang mở"
                        />
                      ) : (
                        <Space
                          orientation="vertical"
                          size={14}
                          style={{ width: '100%' }}
                        >
                          {openCampaigns.map((camp) => {
                            const trimmedDesc = camp.description?.trim() ?? '';
                            const shouldShowDesc =
                              trimmedDesc.length > 0 &&
                              trimmedDesc.toLowerCase() !== 'test';
                            const participationRate =
                              camp.totalActiveHouseholds > 0
                                ? Math.min(
                                    100,
                                    Number(
                                      (
                                        (camp.participatingHouseholdsCount /
                                          camp.totalActiveHouseholds) *
                                        100
                                      ).toFixed(1),
                                    ),
                                  )
                                : 0;
                            const hasParticipated =
                              Number(camp.myHouseholdTotal) > 0;

                            return (
                              <div
                                key={camp.id}
                                style={{
                                  padding: '16px',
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
                                    flexWrap: 'wrap',
                                    gap: 8,
                                    marginBottom: 4,
                                  }}
                                >
                                  <Text
                                    strong
                                    style={{ fontSize: 15, color: '#0F172A' }}
                                  >
                                    {camp.title}
                                  </Text>
                                  <Space size={6} wrap>
                                    {hasParticipated && (
                                      <Tag
                                        variant="filled"
                                        style={{
                                          backgroundColor: '#EFF6FF',
                                          color: '#1E3A8A',
                                          fontWeight: 600,
                                          marginInlineEnd: 0,
                                        }}
                                      >
                                        ✓ Gia đình đã tham gia
                                      </Tag>
                                    )}
                                    <Tag
                                      variant="filled"
                                      style={{
                                        backgroundColor: '#ECFDF5',
                                        color: '#047857',
                                        fontWeight: 600,
                                        marginInlineEnd: 0,
                                      }}
                                    >
                                      Đang mở
                                    </Tag>
                                  </Space>
                                </div>

                                <Text
                                  type="secondary"
                                  style={{ fontSize: 12, display: 'block' }}
                                >
                                  {camp.organizer} ·{' '}
                                  <span className="tabular-nums">
                                    {formatDate(camp.startDate)}
                                    {camp.endDate
                                      ? ` – ${formatDate(camp.endDate)}`
                                      : ''}
                                  </span>
                                </Text>

                                {shouldShowDesc && (
                                  <Text
                                    style={{
                                      fontSize: 13,
                                      color: '#475569',
                                      display: 'block',
                                      marginTop: 8,
                                    }}
                                  >
                                    {trimmedDesc}
                                  </Text>
                                )}

                                {/* Tổng quỹ & Progress hưởng ứng của cư dân tòa nhà */}
                                <div
                                  style={{
                                    marginTop: 12,
                                    padding: '12px 14px',
                                    borderRadius: 12,
                                    backgroundColor: '#FFFFFF',
                                    border: '1px solid #E2E8F0',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'baseline',
                                      gap: 8,
                                      marginBottom: 6,
                                    }}
                                  >
                                    <Text
                                      type="secondary"
                                      style={{ fontSize: 12 }}
                                    >
                                      Tổng quỹ toàn tòa nhà đã quyên góp:
                                    </Text>
                                    <Text
                                      strong
                                      className="tabular-nums"
                                      style={{ fontSize: 16, color: '#059669' }}
                                    >
                                      {formatCurrency(Number(camp.totalAmount))}
                                    </Text>
                                  </div>

                                  <Progress
                                    percent={participationRate}
                                    showInfo={false}
                                    size="small"
                                    strokeColor="#059669"
                                    style={{ marginBottom: 4 }}
                                  />

                                  <div
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      fontSize: 12,
                                      color: '#475569',
                                    }}
                                    className="tabular-nums"
                                  >
                                    <span>
                                      <TeamOutlined />{' '}
                                      <strong>
                                        {camp.participatingHouseholdsCount}
                                      </strong>{' '}
                                      hộ gia đình đã tham gia (
                                      {participationRate}%)
                                    </span>
                                    <span>{camp.totalRecords} lượt ủng hộ</span>
                                  </div>
                                </div>

                                <div
                                  style={{
                                    marginTop: 12,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 8,
                                  }}
                                >
                                  <Text
                                    type="secondary"
                                    style={{ fontSize: 12 }}
                                  >
                                    Đóng góp tự nguyện · Không giới hạn mức tiền
                                  </Text>
                                  <Button
                                    size="small"
                                    type="primary"
                                    ghost
                                    icon={<BankOutlined />}
                                    onClick={() =>
                                      setFundTransferCampaign(camp)
                                    }
                                  >
                                    Thông tin CK ủng hộ
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </Space>
                      )}

                      {closedCampaigns.length > 0 && (
                        <div style={{ marginTop: 18 }}>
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
                                    {camp.participatingHouseholdsCount} hộ gia
                                    đình đã tham gia · {camp.totalRecords} lượt
                                  </Text>
                                </div>
                                <Text
                                  strong
                                  className="tabular-nums"
                                  style={{
                                    fontSize: 14,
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
                    </Card>
                  </Space>
                )}
              </Space>
            </Col>
          </Row>
        )}
      </div>

      {/* ================= MODAL BIÊN LAI HÓA ĐƠN (PNG + PRINT PDF) ================= */}
      <Modal
        title="Biên lai thanh toán phí căn hộ & dịch vụ"
        open={receiptModalOpen}
        onCancel={() => setReceiptModalOpen(false)}
        width={760}
        footer={[
          <Button key="close" onClick={() => setReceiptModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            icon={<PrinterOutlined />}
            disabled={!receiptInvoice}
            onClick={() => window.print()}
          >
            In / Lưu PDF
          </Button>,
          <Button
            key="png"
            type="primary"
            icon={<DownloadOutlined />}
            loading={downloadingReceiptPng}
            disabled={!receiptInvoice}
            onClick={handleDownloadReceiptPng}
          >
            Tải ảnh biên lai (.PNG)
          </Button>,
        ]}
      >
        {receiptInvoice && (
          <div
            id="resident-receipt-print-area"
            ref={receiptRef}
            style={{
              backgroundColor: '#ffffff',
              padding: '24px 28px',
              borderRadius: 12,
              border: '1px solid #E2E8F0',
              color: '#0F172A',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                borderBottom: '2px solid #1E3A8A',
                paddingBottom: 14,
                marginBottom: 16,
              }}
            >
              <div>
                <Text
                  strong
                  style={{ color: '#1E3A8A', fontSize: 13, letterSpacing: 0.4 }}
                >
                  BAN QUẢN TRỊ CHUNG CƯ BLUEMOON (30 TẦNG)
                </Text>
                <Title level={3} style={{ margin: '4px 0 2px', color: '#0F172A' }}>
                  BIÊN LAI THU PHÍ CĂN HỘ &amp; DỊCH VỤ
                </Title>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Kỳ thanh toán: Tháng{' '}
                  {String(receiptInvoice.month).padStart(2, '0')}/
                  {receiptInvoice.year}
                </Text>
              </div>
              <div style={{ textAlign: 'right' }}>
                <Text
                  strong
                  className="tabular-nums"
                  style={{ fontSize: 14, color: '#1E3A8A', display: 'block' }}
                >
                  {receiptInvoice.invoiceCode}
                </Text>
                <Tag
                  variant="filled"
                  style={{
                    backgroundColor: '#ECFDF5',
                    color: '#047857',
                    fontWeight: 600,
                    marginTop: 6,
                    marginInlineEnd: 0,
                  }}
                >
                  ĐÃ THANH TOÁN
                </Tag>
              </div>
            </div>

            <Row gutter={[16, 8]} style={{ marginBottom: 16, fontSize: 13 }}>
              <Col span={12}>
                <Text type="secondary">Căn hộ: </Text>
                <Text strong>{receiptInvoice.apartment.apartmentCode}</Text> (Tầng{' '}
                {receiptInvoice.apartment.floor} ·{' '}
                {Number(receiptInvoice.areaSnapshot)} m²)
              </Col>
              <Col span={12}>
                <Text type="secondary">Hình thức thanh toán: </Text>
                <Text strong>
                  {receiptInvoice.paymentMethod
                    ? PAYMENT_METHOD_LABELS[receiptInvoice.paymentMethod]
                    : '—'}
                </Text>
              </Col>
              <Col span={12}>
                <Text type="secondary">Chủ hộ: </Text>
                <Text strong>
                  {receiptInvoice.household?.headName ??
                    apartmentData?.household?.headName ??
                    '—'}
                </Text>
                <Text type="secondary">
                  {' '}
                  (
                  {receiptInvoice.household?.householdCode ??
                    apartmentData?.household?.householdCode ??
                    '—'}
                  )
                </Text>
              </Col>
              <Col span={12}>
                <Text type="secondary">Thời gian thanh toán: </Text>
                <Text strong className="tabular-nums">
                  {formatDateTime(receiptInvoice.paidAt)}
                </Text>
              </Col>
            </Row>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 13,
                marginBottom: 18,
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC' }}>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                      width: 44,
                    }}
                  >
                    STT
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'left',
                    }}
                  >
                    Nội dung khoản thu &amp; Chi tiết chỉ số
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                      width: 110,
                    }}
                  >
                    Số lượng
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      width: 135,
                    }}
                  >
                    Thành tiền
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    1
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                    }}
                  >
                    <strong>Phí quản lý &amp; dịch vụ chung cư</strong>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      Diện tích: {Number(receiptInvoice.areaSnapshot)} m² ×{' '}
                      {formatCurrency(
                        Number(receiptInvoice.areaSnapshot) > 0
                          ? Math.round(
                              Number(receiptInvoice.managementFee) /
                                Number(receiptInvoice.areaSnapshot),
                            )
                          : 0,
                      )}
                      /m²
                    </div>
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    {Number(receiptInvoice.areaSnapshot)} m²
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(Number(receiptInvoice.managementFee))}
                  </td>
                </tr>

                <tr>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    2
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                    }}
                  >
                    <strong>Tiền điện sinh hoạt</strong>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      Chỉ số cũ: {receiptInvoice.electricOld} → Chỉ số mới:{' '}
                      {receiptInvoice.electricNew} | Tiêu thụ:{' '}
                      {receiptInvoice.electricUsage} kWh ×{' '}
                      {formatCurrency(Number(receiptInvoice.electricUnitPrice))}
                    </div>
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {receiptInvoice.electricUsage} kWh
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(Number(receiptInvoice.electricTotal))}
                  </td>
                </tr>

                <tr>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    3
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                    }}
                  >
                    <strong>Tiền nước sinh hoạt</strong>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      Chỉ số cũ: {receiptInvoice.waterOld} → Chỉ số mới:{' '}
                      {receiptInvoice.waterNew} | Tiêu thụ:{' '}
                      {receiptInvoice.waterUsage} m³ ×{' '}
                      {formatCurrency(Number(receiptInvoice.waterUnitPrice))}
                    </div>
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {receiptInvoice.waterUsage} m³
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(Number(receiptInvoice.waterTotal))}
                  </td>
                </tr>

                <tr>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    4
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                    }}
                  >
                    <strong>Các khoản phí cố định hàng tháng</strong>
                    {receiptInvoice.fixedFeeItems?.length > 0 && (
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        {receiptInvoice.fixedFeeItems
                          .map(
                            (f) =>
                              `${f.name} (${formatCurrency(Number(f.amount ?? f.unitPrice))})`,
                          )
                          .join(' • ')}
                      </div>
                    )}
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    Trọn gói
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(Number(receiptInvoice.fixedFeeTotal))}
                  </td>
                </tr>

                <tr style={{ backgroundColor: '#EFF6FF' }}>
                  <td
                    colSpan={3}
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '10px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: '#0F172A',
                    }}
                  >
                    TỔNG TIỀN THANH TOÁN
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '10px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      fontSize: 15,
                      color: '#1E3A8A',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(Number(receiptInvoice.totalAmount))}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ textAlign: 'right', fontSize: 12, color: '#475569' }}>
              Xác nhận điện tử bởi Hệ thống Quản lý Chung cư BlueMoon
            </div>
          </div>
        )}
      </Modal>

      {/* ================= MODAL PHIẾU XÁC NHẬN ĐÓNG GÓP TỰ NGUYỆN ================= */}
      <Modal
        title="Phiếu xác nhận đóng góp tự nguyện"
        open={certModalOpen}
        onCancel={() => setCertModalOpen(false)}
        width={620}
        footer={[
          <Button key="close" onClick={() => setCertModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            icon={<PrinterOutlined />}
            disabled={!certRecord}
            onClick={() => window.print()}
          >
            In phiếu
          </Button>,
          <Button
            key="png"
            type="primary"
            icon={<DownloadOutlined />}
            loading={downloadingCertPng}
            disabled={!certRecord}
            onClick={handleDownloadCertPng}
          >
            Tải ảnh (.PNG)
          </Button>,
        ]}
      >
        {certRecord && (
          <div
            id="resident-cert-print-area"
            ref={certRef}
            style={{
              backgroundColor: '#ffffff',
              padding: '24px 28px',
              borderRadius: 12,
              border: '2px solid #059669',
              color: '#0F172A',
            }}
          >
            <div
              style={{
                textAlign: 'center',
                borderBottom: '1px dashed #CBD5E1',
                paddingBottom: 14,
                marginBottom: 16,
              }}
            >
              <Text
                strong
                style={{
                  color: '#1E3A8A',
                  fontSize: 12,
                  letterSpacing: 0.4,
                  display: 'block',
                }}
              >
                BAN QUẢN TRỊ CHUNG CƯ BLUEMOON (30 TẦNG)
              </Text>
              <Title level={3} style={{ margin: '6px 0 4px', color: '#059669' }}>
                PHIẾU XÁC NHẬN ĐÓNG GÓP TỰ NGUYỆN
              </Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                Đợt vận động: <strong>{certRecord.campaign.title}</strong> (
                {certRecord.campaign.code})
              </Text>
            </div>

            <div
              style={{
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: 12,
                padding: '14px 16px',
                textAlign: 'center',
                marginBottom: 16,
              }}
            >
              <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                Số tiền ủng hộ đã tiếp nhận
              </Text>
              <div
                className="tabular-nums"
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#059669',
                  marginTop: 2,
                }}
              >
                {formatCurrency(Number(certRecord.amount))}
              </div>
              <Tag
                variant="filled"
                color="green"
                style={{ marginTop: 6, marginInlineEnd: 0 }}
              >
                {PAYMENT_METHOD_LABELS[certRecord.paymentMethod]}
              </Tag>
            </div>

            <Row gutter={[16, 10]} style={{ fontSize: 13, marginBottom: 16 }}>
              <Col span={12}>
                <Text type="secondary">Họ tên người ủng hộ: </Text>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {certRecord.contributorName}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Vai trò trong hộ: </Text>
                <div style={{ fontWeight: 600 }}>
                  {certRecord.relationship ?? 'Cư dân'}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Căn hộ / Mã hộ: </Text>
                <div style={{ fontWeight: 600 }} className="tabular-nums">
                  {certRecord.apartmentCode ?? apartmentCodeDisplay} ·{' '}
                  {certRecord.householdCode ??
                    apartmentData?.household?.householdCode ??
                    '—'}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Thời gian ghi nhận: </Text>
                <div style={{ fontWeight: 600 }} className="tabular-nums">
                  {formatDateTime(certRecord.contributedAt)}
                </div>
              </Col>
              <Col span={24}>
                <Text type="secondary">Đơn vị tổ chức: </Text>
                <Text>{certRecord.campaign.organizer}</Text>
              </Col>
              {certRecord.note && (
                <Col span={24}>
                  <Text type="secondary">Ghi chú: </Text>
                  <Text>{certRecord.note}</Text>
                </Col>
              )}
            </Row>

            <div
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 10,
                padding: '12px 14px',
                fontSize: 13,
                color: '#334155',
                textAlign: 'center',
                fontStyle: 'italic',
              }}
            >
              Ban Quản Trị Chung cư BlueMoon cùng Tổ dân phố xin trân trọng cảm
              ơn tấm lòng nhân ái và sự chung tay đóng góp quý báu của Quý Cư
              dân!
            </div>
          </div>
        )}
      </Modal>

      {/* ================= MODAL THÔNG TIN CHUYỂN KHOẢN ỦNG HỘ QUỸ ================= */}
      <Modal
        title="Thông tin chuyển khoản ủng hộ quỹ tự nguyện"
        open={Boolean(fundTransferCampaign)}
        onCancel={() => setFundTransferCampaign(null)}
        width={520}
        footer={[
          <Button key="close" onClick={() => setFundTransferCampaign(null)}>
            Đóng
          </Button>,
          fundTransferCampaign && (
            <Button
              key="copy-stk"
              icon={<CopyOutlined />}
              onClick={() =>
                handleCopy(
                  BQT_FUND_BANK.accountNumber,
                  'Đã sao chép số tài khoản quỹ!',
                )
              }
            >
              Sao chép STK
            </Button>
          ),
          fundTransferCampaign && (
            <Button
              key="copy-syntax"
              type="primary"
              icon={<CopyOutlined />}
              onClick={() =>
                handleCopy(
                  `${apartmentCodeDisplay} UNG HO ${fundTransferCampaign.code}`,
                  'Đã sao chép cú pháp chuyển khoản ủng hộ!',
                )
              }
            >
              Sao chép cú pháp CK
            </Button>
          ),
        ]}
      >
        {fundTransferCampaign && (
          <Space
            orientation="vertical"
            size={12}
            style={{ width: '100%', marginTop: 8 }}
          >
            <Alert
              type="success"
              showIcon
              icon={<HeartOutlined />}
              title={fundTransferCampaign.title}
              description="Đóng góp hoàn toàn tự nguyện, không giới hạn mức tiền."
            />

            <div
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
              }}
            >
              <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Ngân hàng:</Text>
                  <Text strong>{BQT_FUND_BANK.bankName}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Số tài khoản nhận quỹ:</Text>
                  <Text
                    strong
                    className="tabular-nums"
                    style={{ color: '#059669' }}
                  >
                    {BQT_FUND_BANK.accountNumber}
                  </Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Chủ tài khoản:</Text>
                  <Text strong>{BQT_FUND_BANK.accountName}</Text>
                </div>
                <Divider style={{ margin: '6px 0' }} />
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <Text type="secondary">Cú pháp chuyển khoản:</Text>
                  <Text code className="tabular-nums">
                    {`${apartmentCodeDisplay} UNG HO ${fundTransferCampaign.code}`}
                  </Text>
                </div>
              </Space>
            </div>
          </Space>
        )}
      </Modal>

      <ChangePasswordModal
        open={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
      />
    </div>
  );
}

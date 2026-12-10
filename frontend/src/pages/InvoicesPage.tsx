import {
  BankOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  DollarOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  PlusOutlined,
  PrinterOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import html2canvas from 'html2canvas';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apartmentsApi } from '../api/apartmentsApi';
import { invoicesApi } from '../api/invoicesApi';
import { useAuth } from '../context/AuthContext';
import type {
  Apartment,
  CreateInvoicePayload,
  Invoice,
  InvoiceListSummary,
  InvoiceStatus,
  PaymentMethod,
  PrepareInvoiceResponse,
  UpdateInvoicePayload,
} from '../types/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;

interface InvoiceFormValues {
  apartmentId: number;
  period: Dayjs;
  dueDate: Dayjs;
  electricOld: number;
  electricNew: number;
  waterOld: number;
  waterNew: number;
}

const DEFAULT_SUMMARY: InvoiceListSummary = {
  totalInvoices: 0,
  paidCount: 0,
  unpaidCount: 0,
  totalExpected: 0,
  totalCollected: 0,
  totalDebt: 0,
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản',
};

export function InvoicesPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Invoice[]>([]);
  const [summary, setSummary] = useState<InvoiceListSummary>(DEFAULT_SUMMARY);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Bộ lọc
  const [periodFilter, setPeriodFilter] = useState<Dayjs | null>(null);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(
    () => {
      const s = searchParams.get('status');
      return s === 'CHUA_THANH_TOAN' || s === 'DA_THANH_TOAN' ? s : undefined;
    },
  );
  const [apartmentIdFilter, setApartmentIdFilter] = useState<
    number | undefined
  >(undefined);
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get('keyword') ?? '',
  );
  const [keyword, setKeyword] = useState(
    () => searchParams.get('keyword') ?? '',
  );
  const debounceRef = useRef<number | null>(null);

  // Danh sách căn hộ
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [apartmentsLoading, setApartmentsLoading] = useState(false);

  // Modal Lập / Sửa hóa đơn (FT-04)
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [submittingForm, setSubmittingForm] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [prepareLoading, setPrepareLoading] = useState(false);
  const [prepareData, setPrepareData] = useState<PrepareInvoiceResponse | null>(
    null,
  );
  const [form] = Form.useForm<InvoiceFormValues>();

  const watchedApartmentId = Form.useWatch('apartmentId', form);
  const watchedPeriod = Form.useWatch('period', form);
  const watchedElectricOld = Form.useWatch('electricOld', form);
  const watchedElectricNew = Form.useWatch('electricNew', form);
  const watchedWaterOld = Form.useWatch('waterOld', form);
  const watchedWaterNew = Form.useWatch('waterNew', form);

  // Modal Xác nhận thanh toán (FT-05)
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('CHUYEN_KHOAN');
  const [payingSubmit, setPayingSubmit] = useState(false);

  // Modal Xuất biên lai (FT-05)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const receiptRef = useRef<HTMLDivElement | null>(null);

  const fetchApartments = useCallback(async () => {
    setApartmentsLoading(true);
    try {
      const firstPage = await apartmentsApi.getApartments({
        page: 1,
        limit: 100,
      });
      const collected = [...firstPage.items];
      const totalPages = firstPage.meta?.totalPages ?? 1;
      for (let p = 2; p <= totalPages; p += 1) {
        const nextPage = await apartmentsApi.getApartments({
          page: p,
          limit: 100,
        });
        collected.push(...nextPage.items);
      }
      setApartments(collected);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setApartmentsLoading(false);
    }
  }, []);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.getInvoices({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        month: periodFilter ? periodFilter.month() + 1 : undefined,
        year: periodFilter ? periodFilter.year() : undefined,
        status: statusFilter,
        apartmentId: apartmentIdFilter,
      });
      setItems(res.items);
      setTotal(res.meta.total);
      setSummary(res.summary ?? DEFAULT_SUMMARY);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, periodFilter, statusFilter, apartmentIdFilter]);

  useEffect(() => {
    fetchApartments();
  }, [fetchApartments]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  // Tự động gọi GET /invoices/prepare khi chọn căn hộ hoặc đổi Tháng/Năm trong Modal Lập mới
  useEffect(() => {
    if (!formModalOpen || editingInvoice) return;
    if (!watchedApartmentId || !watchedPeriod) {
      setPrepareData(null);
      return;
    }

    let isMounted = true;
    setPrepareLoading(true);
    invoicesApi
      .prepareInvoice({
        apartmentId: watchedApartmentId,
        month: watchedPeriod.month() + 1,
        year: watchedPeriod.year(),
      })
      .then((res) => {
        if (!isMounted) return;
        setPrepareData(res);
        form.setFieldsValue({
          electricOld: res.electricOld,
          electricNew: res.electricOld,
          waterOld: res.waterOld,
          waterNew: res.waterOld,
        });
      })
      .catch(() => {
        if (isMounted) {
          setPrepareData(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setPrepareLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [formModalOpen, editingInvoice, watchedApartmentId, watchedPeriod, form]);

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setKeyword(value);
      setPage(1);
    }, 300);
  };

  const handleSearchImmediate = (value: string) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    setSearchInput(value);
    setKeyword(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingInvoice(null);
    setPrepareData(null);
    form.resetFields();
    const current = periodFilter ?? dayjs();
    form.setFieldsValue({
      period: current,
      dueDate: current.date(20),
      electricOld: 0,
      electricNew: 0,
      waterOld: 0,
      waterNew: 0,
    });
    setFormModalOpen(true);
  };

  const openEditModal = (record: Invoice) => {
    setEditingInvoice(record);
    setPrepareData(null);
    form.resetFields();
    form.setFieldsValue({
      apartmentId: record.apartmentId,
      period: dayjs()
        .year(record.year)
        .month(record.month - 1)
        .date(1),
      dueDate: dayjs(record.dueDate),
      electricOld: record.electricOld,
      electricNew: record.electricNew,
      waterOld: record.waterOld,
      waterNew: record.waterNew,
    });
    setFormModalOpen(true);
  };

  const handleFormSubmit = async (values: InvoiceFormValues) => {
    setSubmittingForm(true);
    try {
      if (editingInvoice) {
        const payload: UpdateInvoicePayload = {
          electricOld: Number(values.electricOld),
          electricNew: Number(values.electricNew),
          waterOld: Number(values.waterOld),
          waterNew: Number(values.waterNew),
          dueDate: values.dueDate.format('YYYY-MM-DD'),
        };
        await invoicesApi.updateInvoice(editingInvoice.id, payload);
        message.success('Cập nhật chỉ số hóa đơn thành công!');
      } else {
        const payload: CreateInvoicePayload = {
          apartmentId: values.apartmentId,
          month: values.period.month() + 1,
          year: values.period.year(),
          electricOld: Number(values.electricOld),
          electricNew: Number(values.electricNew),
          waterOld: Number(values.waterOld),
          waterNew: Number(values.waterNew),
          dueDate: values.dueDate.format('YYYY-MM-DD'),
        };
        await invoicesApi.createInvoice(payload);
        message.success('Lập hóa đơn mới thành công!');
      }
      setFormModalOpen(false);
      form.resetFields();
      await fetchInvoices();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingForm(false);
    }
  };

  const openPayModal = (record: Invoice) => {
    setPayingInvoice(record);
    setPaymentMethod('CHUYEN_KHOAN');
    setPayModalOpen(true);
  };

  const handleConfirmPay = async () => {
    if (!payingInvoice) return;
    setPayingSubmit(true);
    try {
      const paid = await invoicesApi.payInvoice(payingInvoice.id, {
        paymentMethod,
      });
      message.success(
        `Đã xác nhận thu tiền hóa đơn ${payingInvoice.invoiceCode}!`,
      );
      setPayModalOpen(false);
      await fetchInvoices();
      setReceiptInvoice(paid);
      setReceiptModalOpen(true);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setPayingSubmit(false);
    }
  };

  const openReceiptModal = async (invoiceId: number) => {
    setReceiptModalOpen(true);
    setReceiptLoading(true);
    setReceiptInvoice(null);
    try {
      const detail = await invoicesApi.getInvoiceDetail(invoiceId);
      setReceiptInvoice(detail);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await invoicesApi.deleteInvoice(id);
      message.success('Xóa hóa đơn thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchInvoices();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadPng = async () => {
    if (!receiptRef.current || !receiptInvoice) return;
    setDownloadingPng(true);
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${receiptInvoice.invoiceCode}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      message.success(`Đã tải ảnh biên lai ${receiptInvoice.invoiceCode}.png`);
    } catch {
      message.error('Không thể xuất ảnh biên lai, vui lòng thử lại');
    } finally {
      setDownloadingPng(false);
    }
  };

  // Tính toán xem trước thời gian thực trong Modal Lập / Sửa hóa đơn
  const livePreview = useMemo(() => {
    const eOld = Number(watchedElectricOld ?? 0);
    const eNew = Number(watchedElectricNew ?? 0);
    const wOld = Number(watchedWaterOld ?? 0);
    const wNew = Number(watchedWaterNew ?? 0);

    const electricUsage = Math.max(0, eNew - eOld);
    const waterUsage = Math.max(0, wNew - wOld);

    if (editingInvoice) {
      const areaSnapshot = Number(editingInvoice.areaSnapshot);
      const managementFee = Number(editingInvoice.managementFee);
      const managementUnitPrice =
        areaSnapshot > 0 ? Math.round(managementFee / areaSnapshot) : 0;
      const electricUnitPrice = Number(editingInvoice.electricUnitPrice);
      const waterUnitPrice = Number(editingInvoice.waterUnitPrice);
      const fixedFeeTotal = Number(editingInvoice.fixedFeeTotal);
      const electricTotal = electricUsage * electricUnitPrice;
      const waterTotal = waterUsage * waterUnitPrice;
      return {
        managementUnitPrice,
        managementFee,
        perM2Fees: [],
        areaSnapshot,
        electricUsage,
        electricUnitPrice,
        electricTotal,
        waterUsage,
        waterUnitPrice,
        waterTotal,
        fixedFeeTotal,
        fixedFees: editingInvoice.fixedFeeItems ?? [],
        totalAmount:
          managementFee + electricTotal + waterTotal + fixedFeeTotal,
      };
    }

    if (!prepareData) return null;

    const managementUnitPrice = Number(prepareData.managementUnitPrice);
    const managementFee = Number(prepareData.managementFee);
    const electricUnitPrice = Number(prepareData.electricUnitPrice);
    const waterUnitPrice = Number(prepareData.waterUnitPrice);
    const fixedFeeTotal = Number(prepareData.fixedFeeTotal);
    const electricTotal = electricUsage * electricUnitPrice;
    const waterTotal = waterUsage * waterUnitPrice;

    return {
      managementUnitPrice,
      managementFee,
      perM2Fees: prepareData.perM2Fees ?? [],
      areaSnapshot: Number(prepareData.areaSnapshot),
      electricUsage,
      electricUnitPrice,
      electricTotal,
      waterUsage,
      waterUnitPrice,
      waterTotal,
      fixedFeeTotal,
      fixedFees: prepareData.fixedFees,
      totalAmount:
        managementFee + electricTotal + waterTotal + fixedFeeTotal,
    };
  }, [
    editingInvoice,
    prepareData,
    watchedElectricOld,
    watchedElectricNew,
    watchedWaterOld,
    watchedWaterNew,
  ]);

  const allApartmentsOptions = apartments.map((apt) => ({
    value: apt.id,
    label: `${apt.apartmentCode} — Tầng ${apt.floor} (${Number(apt.area)} m²)`,
    searchText: `${apt.apartmentCode} tang ${apt.floor}`.toLowerCase(),
  }));

  const occupiedApartmentsOptions = apartments
    .filter((apt) => apt.status !== 'TRONG' && Boolean(apt.household?.isActive))
    .map((apt) => ({
      value: apt.id,
      label: `${apt.apartmentCode} — ${apt.household?.householdCode ?? ''} · ${apt.household?.headName ?? 'Đang ở'} (${Number(apt.area)} m²)`,
      searchText:
        `${apt.apartmentCode} tang ${apt.floor} ${apt.household?.headName ?? ''} ${apt.household?.householdCode ?? ''}`.toLowerCase(),
    }));

  const iconBoxStyle = (bg: string, color: string) => ({
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: bg,
    color,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 20,
    flexShrink: 0,
  });

  const columns: ColumnsType<Invoice> = [
    {
      title: 'Mã hóa đơn',
      dataIndex: 'invoiceCode',
      key: 'invoiceCode',
      width: 155,
      render: (code: string, record) => (
        <Text
          strong
          className="tabular-nums"
          style={{ color: '#1E3A8A', cursor: record.status === 'DA_THANH_TOAN' ? 'pointer' : 'default' }}
          onClick={() => {
            if (record.status === 'DA_THANH_TOAN') {
              openReceiptModal(record.id);
            }
          }}
        >
          {code}
        </Text>
      ),
    },
    {
      title: 'Căn hộ / Chủ hộ',
      key: 'apartmentHousehold',
      width: 195,
      render: (_, record) => (
        <Space orientation="vertical" size={0}>
          <Text strong className="tabular-nums">
            {record.apartment.apartmentCode}{' '}
            <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
              (Tầng {record.apartment.floor})
            </Text>
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.headResident?.fullName ??
              record.household?.headName ??
              '—'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Kỳ',
      key: 'period',
      width: 85,
      align: 'center',
      render: (_, record) => (
        <Text className="tabular-nums">
          {String(record.month).padStart(2, '0')}/{record.year}
        </Text>
      ),
    },
    {
      title: 'Phí quản lý (m²)',
      dataIndex: 'managementFee',
      key: 'managementFee',
      width: 135,
      align: 'right',
      render: (val: number | string, record) => (
        <Space orientation="vertical" size={0} style={{ width: '100%' }}>
          <Text className="tabular-nums">{formatCurrency(Number(val))}</Text>
          <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
            {Number(record.areaSnapshot)} m²
          </Text>
        </Space>
      ),
    },
    {
      title: 'Điện (kWh & tiền)',
      key: 'electric',
      width: 145,
      align: 'right',
      render: (_, record) => (
        <Space orientation="vertical" size={0} style={{ width: '100%' }}>
          <Text strong className="tabular-nums">
            {formatCurrency(Number(record.electricTotal))}
          </Text>
          <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
            {record.electricUsage} kWh ({record.electricOld}→{record.electricNew})
          </Text>
        </Space>
      ),
    },
    {
      title: 'Nước (m³ & tiền)',
      key: 'water',
      width: 135,
      align: 'right',
      render: (_, record) => (
        <Space orientation="vertical" size={0} style={{ width: '100%' }}>
          <Text strong className="tabular-nums">
            {formatCurrency(Number(record.waterTotal))}
          </Text>
          <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
            {record.waterUsage} m³ ({record.waterOld}→{record.waterNew})
          </Text>
        </Space>
      ),
    },
    {
      title: 'Phí cố định',
      dataIndex: 'fixedFeeTotal',
      key: 'fixedFeeTotal',
      width: 120,
      align: 'right',
      render: (val: number | string, record) => (
        <Tooltip
          title={
            record.fixedFeeItems?.length > 0
              ? record.fixedFeeItems
                  .map(
                    (f) =>
                      `${f.name}: ${formatCurrency(Number(f.amount ?? f.unitPrice))}`,
                  )
                  .join(' | ')
              : 'Không có phí cố định'
          }
        >
          <Text className="tabular-nums" style={{ cursor: 'help' }}>
            {formatCurrency(Number(val))}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: 'Tổng cộng',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 135,
      align: 'right',
      render: (val: number | string) => (
        <Text
          strong
          className="tabular-nums"
          style={{ color: '#0F172A', fontSize: 14 }}
        >
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 165,
      align: 'center',
      render: (status: InvoiceStatus, record) =>
        status === 'DA_THANH_TOAN' ? (
          <Space orientation="vertical" size={2}>
            <Tag
              variant="filled"
              style={{
                backgroundColor: '#ECFDF5',
                color: '#047857',
                fontWeight: 600,
                marginInlineEnd: 0,
              }}
            >
              Đã thanh toán
            </Tag>
            {record.paymentMethod && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {PAYMENT_METHOD_LABELS[record.paymentMethod]}
              </Text>
            )}
          </Space>
        ) : (
          <Space orientation="vertical" size={2}>
            <Tag
              variant="filled"
              style={{
                backgroundColor: '#FFF7ED',
                color: '#C2410C',
                fontWeight: 600,
                marginInlineEnd: 0,
              }}
            >
              Chưa thanh toán
            </Tag>
            <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
              Hạn: {formatDate(record.dueDate)}
            </Text>
          </Space>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 215,
      align: 'right',
      fixed: 'right',
      render: (_, record) =>
        record.status === 'DA_THANH_TOAN' ? (
          <Button
            size="small"
            icon={<PrinterOutlined />}
            onClick={() => openReceiptModal(record.id)}
          >
            Xuất biên lai
          </Button>
        ) : (
          <Space size={4}>
            <Button
              type="primary"
              size="small"
              icon={<DollarOutlined />}
              onClick={() => openPayModal(record)}
            >
              Thu tiền
            </Button>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            >
              Sửa
            </Button>
            {isAdmin && (
              <Popconfirm
                title="Xóa hóa đơn này?"
                description="Thao tác này không thể hoàn tác."
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleDelete(record.id)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        ),
    },
  ];

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 4 thẻ KPI tổng hợp kỳ đang lọc */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng hóa đơn"
                value={summary.totalInvoices}
                suffix="phiếu"
                styles={{ content: { color: '#0F172A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <FileTextOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              {periodFilter
                ? `Kỳ tháng ${periodFilter.format('MM/YYYY')}`
                : 'Tất cả các kỳ'}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Đã thanh toán"
                value={summary.paidCount}
                suffix="phiếu"
                styles={{ content: { color: '#059669', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#ECFDF5', '#059669')}>
                <CheckCircleOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Hoàn tất thu tiền
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Chưa thanh toán"
                value={summary.unpaidCount}
                suffix="phiếu"
                styles={{ content: { color: '#D97706', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#FFFBEB', '#D97706')}>
                <ClockCircleOutlined />
              </div>
            </div>
            <Text
              style={{
                fontSize: 13,
                color: '#DC2626',
                marginTop: 10,
                display: 'block',
                fontWeight: 500,
              }}
            >
              Còn nợ: {formatCurrency(Number(summary.totalDebt))}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng thực thu"
                value={formatCurrency(Number(summary.totalCollected))}
                styles={{ content: { color: '#059669', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#ECFDF5', '#059669')}>
                <DollarOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
              className="tabular-nums"
            >
              Dự kiến: {formatCurrency(Number(summary.totalExpected))}
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Bảng danh sách & Thanh công cụ */}
      <Card>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <Space wrap size={12}>
            <DatePicker
              picker="month"
              allowClear
              format="MM/YYYY"
              placeholder="Tất cả Tháng / Năm"
              style={{ width: 175 }}
              value={periodFilter}
              onChange={(val) => {
                setPeriodFilter(val);
                setPage(1);
              }}
            />

            <Select<InvoiceStatus | undefined>
              allowClear
              placeholder="Tất cả trạng thái"
              style={{ width: 170 }}
              value={statusFilter}
              options={[
                { value: 'CHUA_THANH_TOAN', label: 'Chưa thanh toán' },
                { value: 'DA_THANH_TOAN', label: 'Đã thanh toán' },
              ]}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            />

            <Select
              showSearch
              allowClear
              loading={apartmentsLoading}
              placeholder="Lọc theo căn hộ"
              style={{ width: 225 }}
              value={apartmentIdFilter}
              options={allApartmentsOptions}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
              onChange={(val) => {
                setApartmentIdFilter(val);
                setPage(1);
              }}
            />

            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm mã hóa đơn / mã căn hộ / chủ hộ..."
              style={{ width: 240 }}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Lập hóa đơn tháng
          </Button>
        </div>

        <Table<Invoice>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1380 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} hóa đơn`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Lập hóa đơn & Nhập chỉ số (FT-04) */}
      <Modal
        title={
          editingInvoice
            ? `Cập nhật chỉ số hóa đơn — ${editingInvoice.invoiceCode}`
            : 'Lập hóa đơn & Nhập chỉ số điện, nước'
        }
        open={formModalOpen}
        onCancel={() => setFormModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingInvoice ? 'Lưu chỉ số mới' : 'Xác nhận lập hóa đơn'}
        cancelText="Hủy"
        confirmLoading={submittingForm}
        okButtonProps={{
          disabled: Boolean(!editingInvoice && prepareData?.alreadyExists),
        }}
        width={720}
        destroyOnHidden
      >
        <Form<InvoiceFormValues>
          form={form}
          layout="vertical"
          onFinish={handleFormSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Căn hộ có hộ cư trú"
                name="apartmentId"
                rules={[{ required: true, message: 'Vui lòng chọn căn hộ' }]}
              >
                <Select
                  showSearch
                  disabled={Boolean(editingInvoice)}
                  loading={apartmentsLoading}
                  placeholder="Chọn căn hộ đang cư trú..."
                  options={
                    editingInvoice
                      ? allApartmentsOptions
                      : occupiedApartmentsOptions
                  }
                  filterOption={(input, option) =>
                    (option?.searchText ?? '').includes(
                      input.trim().toLowerCase(),
                    )
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6}>
              <Form.Item
                label="Kỳ (Tháng/Năm)"
                name="period"
                rules={[{ required: true, message: 'Vui lòng chọn kỳ' }]}
              >
                <DatePicker
                  picker="month"
                  format="MM/YYYY"
                  disabled={Boolean(editingInvoice)}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>

            <Col xs={12} sm={6}>
              <Form.Item
                label="Hạn thanh toán"
                name="dueDate"
                rules={[
                  { required: true, message: 'Vui lòng chọn hạn thanh toán' },
                ]}
              >
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {!editingInvoice && prepareLoading && (
            <div style={{ textAlign: 'center', padding: 16 }}>
              <Spin size="small" /> Đang tải chỉ số cũ &amp; đơn giá...
            </div>
          )}

          {!editingInvoice && prepareData && (
            <div
              style={{
                marginBottom: 14,
                padding: '10px 14px',
                borderRadius: 10,
                backgroundColor: '#EFF6FF',
                border: '1px solid #BFDBFE',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                fontSize: 13,
              }}
            >
              <div>
                <Text strong style={{ color: '#1E3A8A' }}>
                  {prepareData.apartment.apartmentCode}
                </Text>{' '}
                (Tầng {prepareData.apartment.floor} ·{' '}
                <strong className="tabular-nums">
                  {Number(prepareData.areaSnapshot)} m²
                </strong>
                ){' · '}
                <Text strong>
                  {prepareData.household?.householdCode ?? '—'}
                </Text>{' '}
                ({prepareData.household?.headName ?? '—'})
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {prepareData.previousPeriod
                  ? `Gợi ý từ kỳ ${String(prepareData.previousPeriod.month).padStart(2, '0')}/${prepareData.previousPeriod.year}: Điện ${prepareData.electricOld}, Nước ${prepareData.waterOld}`
                  : 'Chưa có kỳ trước (chỉ số gợi ý = 0)'}
              </Text>
            </div>
          )}

          {!editingInvoice && prepareData?.alreadyExists && (
            <Alert
              type="error"
              showIcon
              icon={<ExclamationCircleOutlined />}
              style={{ marginBottom: 14 }}
              title={`Căn hộ ${prepareData.apartment.apartmentCode} đã có hóa đơn kỳ ${String(prepareData.month).padStart(2, '0')}/${prepareData.year} (${prepareData.existingInvoiceCode}).`}
              description="Không thể lập trùng hóa đơn cho cùng một căn hộ trong cùng kỳ tháng/năm."
            />
          )}

          <Row gutter={16}>
            {/* Khối Điện */}
            <Col xs={24} sm={12}>
              <Card
                size="small"
                style={{ backgroundColor: '#FFFBEB', borderRadius: 10 }}
              >
                <Space style={{ marginBottom: 8 }}>
                  <ThunderboltOutlined style={{ color: '#D97706' }} />
                  <Text strong style={{ color: '#92400E' }}>
                    Chỉ số Điện (kWh)
                  </Text>
                </Space>
                <Row gutter={10}>
                  <Col span={12}>
                    <Form.Item
                      label="Số cũ"
                      name="electricOld"
                      rules={[{ required: true, message: 'Nhập số cũ' }]}
                    >
                      <InputNumber
                        min={0}
                        precision={0}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      label="Số mới"
                      name="electricNew"
                      dependencies={['electricOld']}
                      rules={[
                        { required: true, message: 'Nhập số mới' },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            const oldVal = Number(
                              getFieldValue('electricOld') ?? 0,
                            );
                            if (
                              value === undefined ||
                              value === null ||
                              Number(value) >= oldVal
                            ) {
                              return Promise.resolve();
                            }
                            return Promise.reject(
                              new Error(
                                `Số mới (${value}) không được nhỏ hơn số cũ (${oldVal})`,
                              ),
                            );
                          },
                        }),
                      ]}
                    >
                      <InputNumber
                        min={0}
                        precision={0}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Col>

            {/* Khối Nước */}
            <Col xs={24} sm={12}>
              <Card
                size="small"
                style={{ backgroundColor: '#EFF6FF', borderRadius: 10 }}
              >
                <Space style={{ marginBottom: 8 }}>
                  <FileTextOutlined style={{ color: '#2563EB' }} />
                  <Text strong style={{ color: '#1E3A8A' }}>
                    Chỉ số Nước (m³)
                  </Text>
                </Space>
                <Row gutter={10}>
                  <Col span={12}>
                    <Form.Item
                      label="Số cũ"
                      name="waterOld"
                      rules={[{ required: true, message: 'Nhập số cũ' }]}
                    >
                      <InputNumber
                        min={0}
                        precision={0}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      label="Số mới"
                      name="waterNew"
                      dependencies={['waterOld']}
                      rules={[
                        { required: true, message: 'Nhập số mới' },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            const oldVal = Number(
                              getFieldValue('waterOld') ?? 0,
                            );
                            if (
                              value === undefined ||
                              value === null ||
                              Number(value) >= oldVal
                            ) {
                              return Promise.resolve();
                            }
                            return Promise.reject(
                              new Error(
                                `Số mới (${value}) không được nhỏ hơn số cũ (${oldVal})`,
                              ),
                            );
                          },
                        }),
                      ]}
                    >
                      <InputNumber
                        min={0}
                        precision={0}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          {/* Bảng tính tiền trực tiếp thời gian thực */}
          {livePreview && (
            <div
              style={{
                marginTop: 16,
                padding: '14px 16px',
                backgroundColor: '#F8FAFC',
                borderRadius: 12,
                border: '1px solid #E2E8F0',
              }}
            >
              <Text
                strong
                style={{
                  display: 'block',
                  marginBottom: 10,
                  color: '#0F172A',
                }}
              >
                Dự tính chi tiết hóa đơn (Snapshot đơn giá hiện hành)
              </Text>

              <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                <div>
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between' }}
                  >
                    <Text type="secondary">
                      Phí quản lý &amp; dịch vụ ({livePreview.areaSnapshot} m² ×{' '}
                      {formatCurrency(livePreview.managementUnitPrice)}/m²):
                    </Text>
                    <Text strong className="tabular-nums">
                      {formatCurrency(livePreview.managementFee)}
                    </Text>
                  </div>
                  {livePreview.perM2Fees.length > 0 && (
                    <Text
                      type="secondary"
                      style={{ fontSize: 12, display: 'block', paddingLeft: 8 }}
                      className="tabular-nums"
                    >
                      (
                      {livePreview.perM2Fees
                        .map(
                          (f) =>
                            `${f.name}: ${formatCurrency(Number(f.unitPrice))}/m²`,
                        )
                        .join(' + ')}
                      )
                    </Text>
                  )}
                </div>

                <div
                  style={{ display: 'flex', justifyContent: 'space-between' }}
                >
                  <Text type="secondary">
                    Tiền điện ({livePreview.electricUsage} kWh ×{' '}
                    {formatCurrency(livePreview.electricUnitPrice)}):
                  </Text>
                  <Text strong className="tabular-nums">
                    {formatCurrency(livePreview.electricTotal)}
                  </Text>
                </div>

                <div
                  style={{ display: 'flex', justifyContent: 'space-between' }}
                >
                  <Text type="secondary">
                    Tiền nước ({livePreview.waterUsage} m³ ×{' '}
                    {formatCurrency(livePreview.waterUnitPrice)}):
                  </Text>
                  <Text strong className="tabular-nums">
                    {formatCurrency(livePreview.waterTotal)}
                  </Text>
                </div>

                <div
                  style={{ display: 'flex', justifyContent: 'space-between' }}
                >
                  <Text type="secondary">
                    Phí cố định (
                    {livePreview.fixedFees
                      .map((f) => f.name)
                      .join(', ') || 'Không có'}
                    ):
                  </Text>
                  <Text strong className="tabular-nums">
                    {formatCurrency(livePreview.fixedFeeTotal)}
                  </Text>
                </div>

                <Divider style={{ margin: '8px 0' }} />

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text strong style={{ fontSize: 15, color: '#0F172A' }}>
                    TỔNG TIỀN HÓA ĐƠN:
                  </Text>
                  <Text
                    strong
                    className="tabular-nums"
                    style={{ fontSize: 18, color: '#1E3A8A' }}
                  >
                    {formatCurrency(livePreview.totalAmount)}
                  </Text>
                </div>
              </Space>
            </div>
          )}
        </Form>
      </Modal>

      {/* Modal Xác nhận thanh toán (FT-05) */}
      <Modal
        title="Xác nhận thu tiền hóa đơn"
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        onOk={handleConfirmPay}
        okText="Xác nhận đã thu tiền"
        cancelText="Hủy"
        confirmLoading={payingSubmit}
        width={520}
      >
        {payingInvoice && (
          <Space
            orientation="vertical"
            size={16}
            style={{ width: '100%', marginTop: 12 }}
          >
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Mã hóa đơn">
                <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
                  {payingInvoice.invoiceCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Căn hộ &amp; Chủ hộ">
                <Text strong>{payingInvoice.apartment.apartmentCode}</Text> —{' '}
                {payingInvoice.headResident?.fullName ??
                  payingInvoice.household?.headName ??
                  'Đang cập nhật'}
              </Descriptions.Item>
              <Descriptions.Item label="Kỳ thanh toán">
                Tháng {String(payingInvoice.month).padStart(2, '0')}/
                {payingInvoice.year}
              </Descriptions.Item>
              <Descriptions.Item label="Tổng tiền cần thu">
                <Text
                  strong
                  className="tabular-nums"
                  style={{ fontSize: 18, color: '#059669' }}
                >
                  {formatCurrency(Number(payingInvoice.totalAmount))}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Text strong style={{ display: 'block', marginBottom: 10 }}>
                Chọn hình thức thanh toán:
              </Text>
              <Radio.Group
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                optionType="button"
                buttonStyle="solid"
                size="large"
                style={{ width: '100%', display: 'flex', gap: 12 }}
              >
                <Radio.Button
                  value="TIEN_MAT"
                  style={{ flex: 1, textAlign: 'center' }}
                >
                  <WalletOutlined /> Tiền mặt
                </Radio.Button>
                <Radio.Button
                  value="CHUYEN_KHOAN"
                  style={{ flex: 1, textAlign: 'center' }}
                >
                  <BankOutlined /> Chuyển khoản
                </Radio.Button>
              </Radio.Group>
            </div>
          </Space>
        )}
      </Modal>

      {/* Modal Xuất biên lai — In PDF & Tải ảnh PNG (FT-05) */}
      <Modal
        title="Biên lai thu phí căn hộ & dịch vụ"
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
            onClick={handlePrintPdf}
          >
            In / Xuất PDF
          </Button>,
          <Button
            key="png"
            type="primary"
            icon={<DownloadOutlined />}
            loading={downloadingPng}
            disabled={!receiptInvoice}
            onClick={handleDownloadPng}
          >
            Tải ảnh biên lai (.PNG)
          </Button>,
        ]}
      >
        {receiptLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : receiptInvoice ? (
          <div
            id="receipt-print-area"
            ref={receiptRef}
            style={{
              backgroundColor: '#ffffff',
              padding: '24px 28px',
              borderRadius: 12,
              border: '1px solid #E2E8F0',
              color: '#0F172A',
            }}
          >
            {/* Header biên lai */}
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
                <Title
                  level={3}
                  style={{ margin: '4px 0 2px', color: '#0F172A' }}
                >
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

            {/* Thông tin khách hàng & thanh toán */}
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
                <Text type="secondary">Chủ hộ / Đại diện: </Text>
                <Text strong>
                  {receiptInvoice.headResident?.fullName ??
                    receiptInvoice.household?.headName ??
                    'Đang cập nhật'}
                </Text>
                {(receiptInvoice.headResident?.phone ||
                  receiptInvoice.household?.phone) && (
                  <Text type="secondary">
                    {' '}
                    (
                    {receiptInvoice.headResident?.phone ??
                      receiptInvoice.household?.phone}
                    )
                  </Text>
                )}
              </Col>
              <Col span={12}>
                <Text type="secondary">Thời gian thanh toán: </Text>
                <Text strong className="tabular-nums">
                  {formatDateTime(receiptInvoice.paidAt)}
                </Text>
              </Col>
              <Col span={24}>
                <Text type="secondary">Mã hộ gia đình: </Text>
                <Text strong className="tabular-nums">
                  {receiptInvoice.household?.householdCode ?? '—'}
                </Text>
                <Text type="secondary"> · Chung cư BlueMoon (30 Tầng)</Text>
              </Col>
            </Row>

            {/* Bảng kê chi tiết các khoản thu */}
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
                    <strong>Phí quản lý &amp; dịch vụ chung cư</strong> tháng{' '}
                    {String(receiptInvoice.month).padStart(2, '0')}/
                    {receiptInvoice.year}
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
                      Chỉ số cũ: {receiptInvoice.electricOld} – Chỉ số mới:{' '}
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
                      Chỉ số cũ: {receiptInvoice.waterOld} – Chỉ số mới:{' '}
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
                            (item) =>
                              `${item.name} (${formatCurrency(Number(item.amount ?? item.unitPrice))})`,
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

            {/* Chữ ký xác nhận */}
            <Row gutter={24} style={{ textAlign: 'center', paddingTop: 8 }}>
              <Col span={12}>
                <Text strong style={{ display: 'block' }}>
                  Người nộp tiền
                </Text>
                <Text
                  type="secondary"
                  style={{ fontSize: 12, display: 'block', marginBottom: 42 }}
                >
                  (Ký, ghi rõ họ tên)
                </Text>
                <Text strong>
                  {receiptInvoice.headResident?.fullName ??
                    receiptInvoice.household?.headName ??
                    ''}
                </Text>
              </Col>
              <Col span={12}>
                <Text strong style={{ display: 'block' }}>
                  Người thu tiền / Ban quản trị
                </Text>
                <Text
                  type="secondary"
                  style={{ fontSize: 12, display: 'block', marginBottom: 42 }}
                >
                  (Xác nhận đã thu đủ)
                </Text>
                <Text strong>{user?.fullName ?? 'Ban quản trị BlueMoon'}</Text>
              </Col>
            </Row>
          </div>
        ) : null}
      </Modal>
    </Space>
  );
}

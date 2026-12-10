import {
  CheckCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  PhoneOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { reportsApi } from '../api/reportsApi';
import type {
  MonthlyChartPoint,
  OverdueInvoiceItem,
  OverdueListResponse,
  ReportApartmentBreakdownItem,
  ReportBreakdownResponse,
  ReportHouseholdBreakdownItem,
  ReportOverviewResponse,
} from '../types/api';
import { formatCurrency, formatDate } from '../utils/format';

const { Title, Text } = Typography;

interface ChartTooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: MonthlyChartPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipPayloadEntry[];
}

function formatCompactMoney(value: number): string {
  const num = Number(value || 0);
  if (num === 0) return '0';
  if (Math.abs(num) >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}tỷ`;
  }
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (Math.abs(num) >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return String(num);
}

function RevenueChartTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 10,
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
        minWidth: 210,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          color: '#0F172A',
          marginBottom: 8,
          fontSize: 13,
        }}
      >
        {label}
      </div>
      <Space orientation="vertical" size={4} style={{ width: '100%' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 16,
            fontSize: 12,
          }}
        >
          <Text style={{ color: '#3B82F6' }}>Dự kiến:</Text>
          <Text strong className="tabular-nums">
            {formatCurrency(Number(point?.expectedRevenue ?? 0))}
          </Text>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 16,
            fontSize: 12,
          }}
        >
          <Text style={{ color: '#059669' }}>Thực thu:</Text>
          <Text strong className="tabular-nums" style={{ color: '#059669' }}>
            {formatCurrency(Number(point?.actualRevenue ?? 0))}
          </Text>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 16,
            fontSize: 12,
            borderTop: '1px dashed #E2E8F0',
            paddingTop: 4,
            marginTop: 2,
          }}
        >
          <Text style={{ color: '#DC2626' }}>Còn nợ:</Text>
          <Text strong className="tabular-nums" style={{ color: '#DC2626' }}>
            {formatCurrency(Number(point?.debtAmount ?? 0))}
          </Text>
        </div>
      </Space>
    </div>
  );
}

export function ReportsPage() {
  const navigate = useNavigate();
  const [selectedPeriod, setSelectedPeriod] = useState<Dayjs>(() => dayjs());
  const [chartYear, setChartYear] = useState<number>(() => dayjs().year());

  const [periodLoading, setPeriodLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(true);
  const [overdueLoading, setOverdueLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [overview, setOverview] = useState<ReportOverviewResponse | null>(null);
  const [breakdown, setBreakdown] = useState<ReportBreakdownResponse | null>(
    null,
  );
  const [chartData, setChartData] = useState<MonthlyChartPoint[]>([]);
  const [overdueData, setOverdueData] = useState<OverdueListResponse | null>(
    null,
  );

  const selectedMonth = selectedPeriod.month() + 1;
  const selectedYear = selectedPeriod.year();

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      reportsApi.getOverview({ month: selectedMonth, year: selectedYear }),
      reportsApi.getBreakdown({ month: selectedMonth, year: selectedYear }),
    ])
      .then(([overviewRes, breakdownRes]) => {
        if (!isMounted) return;
        setOverview(overviewRes);
        setBreakdown(breakdownRes);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) {
          setPeriodLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    let isMounted = true;
    reportsApi
      .getMonthlyChart(chartYear)
      .then((raw) => {
        if (!isMounted) return;
        const normalized = raw.map((item) => ({
          ...item,
          expectedRevenue: Number(item.expectedRevenue ?? 0),
          actualRevenue: Number(item.actualRevenue ?? 0),
          debtAmount: Number(item.debtAmount ?? 0),
        }));
        setChartData(normalized);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua interceptor
      })
      .finally(() => {
        if (isMounted) {
          setChartLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [chartYear]);

  useEffect(() => {
    let isMounted = true;
    reportsApi
      .getOverdueRooms()
      .then((res) => {
        if (isMounted) {
          setOverdueData(res);
        }
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua interceptor
      })
      .finally(() => {
        if (isMounted) {
          setOverdueLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handlePeriodChange = (value: Dayjs | null) => {
    if (!value) return;
    setPeriodLoading(true);
    setSelectedPeriod(value);
  };

  const handleChartYearChange = (year: number) => {
    setChartLoading(true);
    setChartYear(year);
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await reportsApi.exportReportExcel({
        month: selectedMonth,
        year: selectedYear,
      });
      message.success(
        `Đã xuất báo cáo doanh thu tháng ${String(selectedMonth).padStart(2, '0')}/${selectedYear}`,
      );
    } catch {
      message.error('Không thể xuất file báo cáo Excel, vui lòng thử lại');
    } finally {
      setExporting(false);
    }
  };

  const yearOptions = useMemo(() => {
    const baseYear = dayjs().year();
    const years: number[] = [];
    for (let y = baseYear - 3; y <= baseYear + 1; y += 1) {
      years.push(y);
    }
    if (!years.includes(chartYear)) {
      years.push(chartYear);
      years.sort((a, b) => a - b);
    }
    return years.map((y) => ({ value: y, label: `Năm ${y}` }));
  }, [chartYear]);

  const expectedRevenue = Number(overview?.expectedRevenue ?? 0);
  const actualRevenue = Number(overview?.actualRevenue ?? 0);
  const debtAmount = Number(overview?.debtAmount ?? 0);
  const completionPercent =
    expectedRevenue > 0
      ? ((actualRevenue / expectedRevenue) * 100).toFixed(1)
      : '0.0';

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

  const overdueColumns: ColumnsType<OverdueInvoiceItem> = [
    {
      title: 'Mã hóa đơn',
      dataIndex: 'invoiceCode',
      key: 'invoiceCode',
      width: 155,
      render: (code: string) => (
        <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
          {code}
        </Text>
      ),
    },
    {
      title: 'Căn hộ',
      key: 'apartment',
      width: 175,
      render: (_, record) => (
        <div>
          <Text strong className="tabular-nums">
            {record.apartment.apartmentCode}
          </Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Tầng {record.apartment.floor} · {Number(record.apartment.area)} m²
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Chủ hộ / Hộ gia đình',
      key: 'householdHead',
      width: 195,
      render: (_, record) => {
        const displayName =
          record.headName ??
          record.headResident?.fullName ??
          record.household?.headName;
        if (!displayName) {
          return <Text type="secondary">Chưa rõ chủ hộ</Text>;
        }
        return (
          <div>
            <Text strong>{displayName}</Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {record.household?.householdCode ?? '—'}
                {record.residents.length > 1
                  ? ` · +${record.residents.length - 1} thành viên`
                  : ''}
              </Text>
            </div>
          </div>
        );
      },
    },
    {
      title: 'SĐT liên hệ',
      key: 'phone',
      width: 145,
      render: (_, record) => {
        const contactPhone =
          record.phone ??
          record.headResident?.phone ??
          record.household?.phone;
        return contactPhone ? (
          <Space size={4}>
            <PhoneOutlined style={{ color: '#2563EB', fontSize: 12 }} />
            <Text className="tabular-nums">{contactPhone}</Text>
          </Space>
        ) : (
          '—'
        );
      },
    },
    {
      title: 'Kỳ hóa đơn',
      key: 'period',
      width: 115,
      align: 'center',
      render: (_, record) => (
        <Tag color="blue" className="tabular-nums">
          {String(record.month).padStart(2, '0')}/{record.year}
        </Tag>
      ),
    },
    {
      title: 'Hạn thanh toán',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 130,
      align: 'center',
      render: (date: string) => (
        <Text className="tabular-nums">{formatDate(date)}</Text>
      ),
    },
    {
      title: 'Số tiền nợ',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 150,
      align: 'right',
      render: (amount: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#DC2626' }}>
          {formatCurrency(Number(amount))}
        </Text>
      ),
    },
    {
      title: 'Tình trạng quá hạn',
      key: 'overdueStatus',
      width: 155,
      align: 'center',
      render: (_, record) =>
        record.overdueDays > 0 ? (
          <Tag color="red" icon={<WarningOutlined />}>
            Quá hạn {record.overdueDays} ngày
          </Tag>
        ) : (
          <Tag color="gold">Chưa đến hạn</Tag>
        ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 115,
      align: 'right',
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          icon={<DollarOutlined />}
          onClick={() =>
            navigate(
              `/invoices?status=CHUA_THANH_TOAN&keyword=${encodeURIComponent(record.invoiceCode)}`,
            )
          }
        >
          Thu tiền
        </Button>
      ),
    },
  ];

  const byApartmentColumns: ColumnsType<ReportApartmentBreakdownItem> = [
    {
      title: 'Căn hộ',
      dataIndex: 'apartmentCode',
      key: 'apartmentCode',
      width: 105,
      fixed: 'left',
      render: (code: string) => (
        <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
          {code}
        </Text>
      ),
    },
    {
      title: 'Tầng / Diện tích',
      key: 'location',
      width: 165,
      render: (_, r) => (
        <Text className="tabular-nums">
          Tầng {r.floor} — {Number(r.areaSnapshot)} m²
        </Text>
      ),
    },
    {
      title: 'Chủ hộ',
      dataIndex: 'headName',
      key: 'headName',
      width: 175,
      render: (name: string | null) =>
        name ? <Text>{name}</Text> : <Text type="secondary">—</Text>,
    },
    {
      title: 'Phí quản lý',
      dataIndex: 'managementFee',
      key: 'managementFee',
      width: 135,
      align: 'right',
      render: (val: number | string) => (
        <Text className="tabular-nums">{formatCurrency(Number(val))}</Text>
      ),
    },
    {
      title: 'Tiền điện',
      dataIndex: 'electricTotal',
      key: 'electricTotal',
      width: 125,
      align: 'right',
      render: (val: number | string) => (
        <Text className="tabular-nums">{formatCurrency(Number(val))}</Text>
      ),
    },
    {
      title: 'Tiền nước',
      dataIndex: 'waterTotal',
      key: 'waterTotal',
      width: 120,
      align: 'right',
      render: (val: number | string) => (
        <Text className="tabular-nums">{formatCurrency(Number(val))}</Text>
      ),
    },
    {
      title: 'Phí DV & khác',
      dataIndex: 'fixedFeeTotal',
      key: 'fixedFeeTotal',
      width: 130,
      align: 'right',
      render: (val: number | string) => (
        <Text className="tabular-nums">{formatCurrency(Number(val))}</Text>
      ),
    },
    {
      title: 'Tổng phải thu',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 145,
      align: 'right',
      render: (val: number | string) => (
        <Text strong className="tabular-nums">
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Đã thu',
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      width: 140,
      align: 'right',
      render: (val: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#059669' }}>
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Còn nợ',
      dataIndex: 'debtAmount',
      key: 'debtAmount',
      width: 140,
      align: 'right',
      render: (val: number | string) => {
        const num = Number(val);
        return (
          <Text
            strong={num > 0}
            className="tabular-nums"
            style={{ color: num > 0 ? '#DC2626' : '#64748B' }}
          >
            {formatCurrency(num)}
          </Text>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      align: 'center',
      render: (status: ReportApartmentBreakdownItem['status']) =>
        status === 'DA_THANH_TOAN' ? (
          <Tag color="green">Đã thanh toán</Tag>
        ) : (
          <Tag color="volcano">Chưa thanh toán</Tag>
        ),
    },
  ];

  const byHouseholdColumns: ColumnsType<ReportHouseholdBreakdownItem> = [
    {
      title: 'Họ tên chủ hộ',
      dataIndex: 'headName',
      key: 'headName',
      width: 200,
      render: (name: string, r) => (
        <div>
          <Text strong>{name}</Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
              {r.householdCode}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 150,
      render: (cccd: string | null) => (
        <Text className="tabular-nums">{cccd || '—'}</Text>
      ),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 140,
      render: (phone: string) => (
        <Text className="tabular-nums">{phone}</Text>
      ),
    },
    {
      title: 'Căn hộ (Nhân khẩu)',
      key: 'apartmentAndResidents',
      width: 195,
      render: (_, r) => (
        <Space size={6}>
          <Tag color="blue" className="tabular-nums">
            {r.apartmentCode}
          </Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <TeamOutlined /> {r.residentsCount} người
          </Text>
        </Space>
      ),
    },
    {
      title: 'Tổng phải thu',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 150,
      align: 'right',
      render: (val: number | string) => (
        <Text strong className="tabular-nums">
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Đã thu',
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      width: 150,
      align: 'right',
      render: (val: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#059669' }}>
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Còn nợ',
      dataIndex: 'debtAmount',
      key: 'debtAmount',
      width: 150,
      align: 'right',
      render: (val: number | string) => {
        const num = Number(val);
        return (
          <Text
            strong={num > 0}
            className="tabular-nums"
            style={{ color: num > 0 ? '#DC2626' : '#64748B' }}
          >
            {formatCurrency(num)}
          </Text>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 145,
      align: 'center',
      render: (status: ReportHouseholdBreakdownItem['status']) =>
        status === 'DA_THANH_TOAN' ? (
          <Tag color="green">Đã thanh toán</Tag>
        ) : (
          <Tag color="volcano">Chưa thanh toán</Tag>
        ),
    },
  ];

  const byApartmentRows = useMemo(
    () => breakdown?.byApartment ?? [],
    [breakdown],
  );
  const byHouseholdRows = useMemo(
    () => breakdown?.byHousehold ?? [],
    [breakdown],
  );

  const apartmentTotals = useMemo(() => {
    return byApartmentRows.reduce(
      (acc, item) => ({
        managementFee: acc.managementFee + Number(item.managementFee ?? 0),
        electricTotal: acc.electricTotal + Number(item.electricTotal ?? 0),
        waterTotal: acc.waterTotal + Number(item.waterTotal ?? 0),
        fixedFeeTotal: acc.fixedFeeTotal + Number(item.fixedFeeTotal ?? 0),
        totalAmount: acc.totalAmount + Number(item.totalAmount ?? 0),
        paidAmount: acc.paidAmount + Number(item.paidAmount ?? 0),
        debtAmount: acc.debtAmount + Number(item.debtAmount ?? 0),
      }),
      {
        managementFee: 0,
        electricTotal: 0,
        waterTotal: 0,
        fixedFeeTotal: 0,
        totalAmount: 0,
        paidAmount: 0,
        debtAmount: 0,
      },
    );
  }, [byApartmentRows]);

  const householdTotals = useMemo(() => {
    return byHouseholdRows.reduce(
      (acc, item) => ({
        totalAmount: acc.totalAmount + Number(item.totalAmount ?? 0),
        paidAmount: acc.paidAmount + Number(item.paidAmount ?? 0),
        debtAmount: acc.debtAmount + Number(item.debtAmount ?? 0),
      }),
      { totalAmount: 0, paidAmount: 0, debtAmount: 0 },
    );
  }, [byHouseholdRows]);

  const periodDisplay = `${String(selectedMonth).padStart(2, '0')}/${selectedYear}`;

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Thanh điều khiển trên cùng */}
      <Card styles={{ body: { padding: '16px 20px' } }}>
        <Row justify="space-between" align="middle" gutter={[16, 12]}>
          <Col>
            <Space orientation="vertical" size={2}>
              <Title level={5} style={{ margin: 0, color: '#0F172A' }}>
                Báo cáo Doanh thu & Công nợ Định kỳ
              </Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                Theo dõi tình hình thu phí hàng tháng, biểu đồ năm và các căn hộ
                cần đôn đốc thanh toán
              </Text>
            </Space>
          </Col>
          <Col>
            <Space wrap size={12}>
              <Space size={8}>
                <Text type="secondary" strong>
                  Kỳ báo cáo:
                </Text>
                <DatePicker
                  picker="month"
                  value={selectedPeriod}
                  onChange={handlePeriodChange}
                  allowClear={false}
                  format="MM/YYYY"
                  style={{ width: 140 }}
                />
              </Space>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                loading={exporting}
                onClick={handleExportExcel}
              >
                Xuất báo cáo Excel (.xlsx)
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* 3 Thẻ KPI tài chính của kỳ đang chọn */}
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card
            loading={periodLoading}
            styles={{ body: { padding: '20px 22px' } }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <DollarOutlined />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Statistic
                  title={
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Doanh thu dự kiến ({periodDisplay})
                    </Text>
                  }
                  value={expectedRevenue}
                  formatter={(val) => formatCurrency(Number(val))}
                  styles={{
                    content: {
                      color: '#0F172A',
                      fontWeight: 700,
                      fontSize: 22,
                    },
                  }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Tổng {overview?.totalInvoices ?? 0} hóa đơn đã lập trong kỳ
                </Text>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            loading={periodLoading}
            styles={{ body: { padding: '20px 22px' } }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={iconBoxStyle('#ECFDF5', '#059669')}>
                <CheckCircleOutlined />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Statistic
                  title={
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Doanh thu thực thu ({periodDisplay})
                    </Text>
                  }
                  value={actualRevenue}
                  formatter={(val) => formatCurrency(Number(val))}
                  styles={{
                    content: {
                      color: '#059669',
                      fontWeight: 700,
                      fontSize: 22,
                    },
                  }}
                />
                <Space size={6} style={{ marginTop: 2 }}>
                  <Tag color="green" style={{ marginInlineEnd: 0 }}>
                    Hoàn thành {completionPercent}%
                  </Tag>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    ({overview?.paidCount ?? 0}/{overview?.totalInvoices ?? 0}{' '}
                    hóa đơn)
                  </Text>
                </Space>
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            loading={periodLoading}
            styles={{ body: { padding: '20px 22px' } }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={iconBoxStyle('#FEF2F2', '#DC2626')}>
                <ExclamationCircleOutlined />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Statistic
                  title={
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Tổng nợ đọng ({periodDisplay})
                    </Text>
                  }
                  value={debtAmount}
                  formatter={(val) => formatCurrency(Number(val))}
                  styles={{
                    content: {
                      color: debtAmount > 0 ? '#DC2626' : '#EA580C',
                      fontWeight: 700,
                      fontSize: 22,
                    },
                  }}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color: (overview?.unpaidCount ?? 0) > 0 ? '#EA580C' : '#64748B',
                  }}
                >
                  {overview?.unpaidCount ?? 0} hóa đơn chưa thanh toán trong kỳ
                </Text>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Biểu đồ cột đôi Thực thu vs Dự kiến theo 12 tháng */}
      <Card
        title={
          <Space size={8}>
            <Title level={5} style={{ margin: 0 }}>
              Biểu đồ Doanh thu Thực thu vs Dự kiến theo 12 tháng
            </Title>
          </Space>
        }
        extra={
          <Select
            value={chartYear}
            onChange={handleChartYearChange}
            options={yearOptions}
            style={{ width: 125 }}
          />
        }
        loading={chartLoading}
      >
        <div style={{ width: '100%', height: 340 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 8, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#475569', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactMoney}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <RechartsTooltip
                cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                content={<RevenueChartTooltip />}
              />
              <Legend
                wrapperStyle={{ paddingTop: 12, fontSize: 13 }}
                iconType="circle"
              />
              <Bar
                dataKey="expectedRevenue"
                name="Doanh thu dự kiến"
                fill="#93C5FD"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="actualRevenue"
                name="Doanh thu thực thu"
                fill="#10B981"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Bảng Danh sách Phòng nợ đọng */}
      <Card
        title={
          <Space wrap size={10}>
            <Title level={5} style={{ margin: 0 }}>
              Danh sách Căn hộ nợ đọng (Chưa thanh toán)
            </Title>
            <Tag color="volcano" className="tabular-nums">
              {overdueData?.totalUnpaid ?? 0} hóa đơn chưa thu
            </Tag>
            {(overdueData?.overdueCount ?? 0) > 0 && (
              <Tag color="red" icon={<WarningOutlined />} className="tabular-nums">
                {overdueData?.overdueCount} quá hạn
              </Tag>
            )}
          </Space>
        }
        extra={
          <Text strong className="tabular-nums" style={{ color: '#DC2626' }}>
            Tổng dư nợ: {formatCurrency(Number(overdueData?.totalDebtAmount ?? 0))}
          </Text>
        }
      >
        <Table<OverdueInvoiceItem>
          rowKey="id"
          loading={overdueLoading}
          columns={overdueColumns}
          dataSource={overdueData?.items ?? []}
          scroll={{ x: 1250 }}
          pagination={{ pageSize: 8, showSizeChanger: true }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có căn hộ nào đang nợ đọng hóa đơn"
              />
            ),
          }}
        />
      </Card>

      {/* 2 Bảng tổng hợp doanh thu chi tiết dạng Tabs */}
      <Card
        title={
          <Title level={5} style={{ margin: 0 }}>
            Tổng hợp Doanh thu chi tiết — Kỳ {periodDisplay}
          </Title>
        }
      >
        <Tabs
          defaultActiveKey="by-apartment"
          items={[
            {
              key: 'by-apartment',
              label: `Tổng thu từng căn hộ theo tháng (${byApartmentRows.length})`,
              children: (
                <Table<ReportApartmentBreakdownItem>
                  rowKey="invoiceId"
                  loading={periodLoading}
                  columns={byApartmentColumns}
                  dataSource={byApartmentRows}
                  scroll={{ x: 1480 }}
                  pagination={false}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={`Chưa có hóa đơn nào được lập trong tháng ${periodDisplay}`}
                      />
                    ),
                  }}
                  summary={() =>
                    byApartmentRows.length > 0 ? (
                      <Table.Summary fixed>
                        <Table.Summary.Row
                          style={{ backgroundColor: '#F8FAFC', fontWeight: 700 }}
                        >
                          <Table.Summary.Cell index={0} colSpan={3}>
                            <Text strong>
                              Tổng cộng ({byApartmentRows.length} căn hộ)
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(apartmentTotals.managementFee)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(apartmentTotals.electricTotal)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(apartmentTotals.waterTotal)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(apartmentTotals.fixedFeeTotal)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(apartmentTotals.totalAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            <Text
                              strong
                              className="tabular-nums"
                              style={{ color: '#059669' }}
                            >
                              {formatCurrency(apartmentTotals.paidAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={9} align="right">
                            <Text
                              strong
                              className="tabular-nums"
                              style={{
                                color:
                                  apartmentTotals.debtAmount > 0
                                    ? '#DC2626'
                                    : '#64748B',
                              }}
                            >
                              {formatCurrency(apartmentTotals.debtAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={10} />
                        </Table.Summary.Row>
                      </Table.Summary>
                    ) : null
                  }
                />
              ),
            },
            {
              key: 'by-household',
              label: `Tổng thu từng hộ gia đình theo tháng (${byHouseholdRows.length})`,
              children: (
                <Table<ReportHouseholdBreakdownItem>
                  rowKey="invoiceId"
                  loading={periodLoading}
                  columns={byHouseholdColumns}
                  dataSource={byHouseholdRows}
                  scroll={{ x: 1180 }}
                  pagination={false}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={`Chưa có dữ liệu doanh thu theo hộ gia đình trong tháng ${periodDisplay}`}
                      />
                    ),
                  }}
                  summary={() =>
                    byHouseholdRows.length > 0 ? (
                      <Table.Summary fixed>
                        <Table.Summary.Row
                          style={{ backgroundColor: '#F8FAFC', fontWeight: 700 }}
                        >
                          <Table.Summary.Cell index={0} colSpan={4}>
                            <Text strong>
                              Tổng cộng ({byHouseholdRows.length} hộ gia đình)
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <Text strong className="tabular-nums">
                              {formatCurrency(householdTotals.totalAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <Text
                              strong
                              className="tabular-nums"
                              style={{ color: '#059669' }}
                            >
                              {formatCurrency(householdTotals.paidAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <Text
                              strong
                              className="tabular-nums"
                              style={{
                                color:
                                  householdTotals.debtAmount > 0
                                    ? '#DC2626'
                                    : '#64748B',
                              }}
                            >
                              {formatCurrency(householdTotals.debtAmount)}
                            </Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} />
                        </Table.Summary.Row>
                      </Table.Summary>
                    ) : null
                  }
                />
              ),
            },
          ]}
        />
      </Card>
    </Space>
  );
}

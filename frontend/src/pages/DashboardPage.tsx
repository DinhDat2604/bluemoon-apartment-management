import {
  ArrowRightOutlined,
  CarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  ExclamationCircleOutlined,
  HeartOutlined,
  HomeOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { statisticsApi } from '../api/statisticsApi';
import type {
  CampaignItem,
  ExpiringTempResidentItem,
  OverviewRecentCampaignItem,
  OverviewStatistics,
  VoluntarySummaryItem,
} from '../types/api';
import { FEE_TYPE_META, formatCurrency, formatDate } from '../utils/format';

const { Text } = Typography;

type DashboardCampaignRow = CampaignItem | OverviewRecentCampaignItem;

export function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewStatistics | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<
    DashboardCampaignRow[]
  >([]);
  const [voluntarySummary, setVoluntarySummary] = useState<
    VoluntarySummaryItem[]
  >([]);

  useEffect(() => {
    let isMounted = true;

    statisticsApi
      .fetchDashboardData()
      .then((data) => {
        if (isMounted) {
          setOverview(data.overview);
          setRecentCampaigns(data.recentCampaigns);
          setVoluntarySummary(data.voluntarySummary);
        }
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const campaignColumns: ColumnsType<DashboardCampaignRow> = [
    {
      title: 'Tên đợt thu',
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record) => {
        const meta = FEE_TYPE_META[record.feeType];
        return (
          <Space orientation="vertical" size={4}>
            <Text strong>{title}</Text>
            <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
              {meta.label}
            </Tag>
          </Space>
        );
      },
    },
    {
      title: 'Đã thu / Dự kiến',
      key: 'amount',
      render: (_, record) => (
        <Space orientation="vertical" size={0}>
          <Text strong style={{ color: '#16a34a' }}>
            {formatCurrency(Number(record.totalCollectedAmount ?? 0))}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.isMandatory
              ? `/ ${formatCurrency(Number(record.totalExpectedAmount ?? 0))}`
              : 'Đóng góp tự nguyện'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Tiến độ hoàn thành',
      key: 'progress',
      width: 195,
      render: (_, record) => {
        const percent =
          record.totalHouseholds > 0
            ? Math.round((record.paidHouseholds / record.totalHouseholds) * 100)
            : 0;
        const isUtility =
          record.feeType === 'TIEN_DIEN' ||
          record.feeType === 'TIEN_NUOC' ||
          record.feeType === 'TIEN_INTERNET';
        const hasBillCounts =
          'enteredBillsCount' in record && 'totalRecordsCount' in record;

        return (
          <div>
            <Progress percent={percent} size="small" strokeColor="#1e3a8a" />
            <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {record.paidHouseholds}/{record.totalHouseholds} hộ
            </Text>
            {isUtility && hasBillCounts && (
              <Text
                type="secondary"
                style={{ fontSize: 11, display: 'block', color: '#0369a1' }}
              >
                Đã nhập {record.enteredBillsCount}/{record.totalRecordsCount}{' '}
                hóa đơn
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'right',
      width: 100,
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          icon={<DollarOutlined />}
          onClick={() => navigate(`/collections?campaignId=${record.id}`)}
        >
          Thu phí
        </Button>
      ),
    },
  ];

  const voluntaryColumns: ColumnsType<VoluntarySummaryItem> = [
    {
      title: 'Tên quỹ',
      dataIndex: 'title',
      key: 'title',
      render: (title: string) => <Text strong>{title}</Text>,
    },
    {
      title: 'Số hộ tham gia',
      key: 'participated',
      align: 'center',
      width: 130,
      render: (_, record) => (
        <Tag color="blue">
          {record.participatedHouseholds}/{record.totalHouseholds} hộ
        </Tag>
      ),
    },
    {
      title: 'Tổng tiền quyên góp',
      dataIndex: 'totalCollectedAmount',
      key: 'totalCollectedAmount',
      align: 'right',
      width: 160,
      render: (amount: number) => (
        <Text strong style={{ color: '#1e3a8a' }}>
          {formatCurrency(Number(amount ?? 0))}
        </Text>
      ),
    },
  ];

  const expiringColumns: ColumnsType<ExpiringTempResidentItem> = [
    {
      title: 'Căn hộ',
      key: 'apartmentCode',
      width: 90,
      render: (_, record) => (
        <Tag color="blue" style={{ fontWeight: 600 }}>
          {record.household.apartmentCode}
        </Tag>
      ),
    },
    {
      title: 'Nhân khẩu',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Hết hạn tạm trú',
      dataIndex: 'tempResidenceEndDate',
      key: 'tempResidenceEndDate',
      width: 170,
      align: 'right',
      render: (dateStr: string | null) => {
        if (!dateStr) return '—';
        const isOverdue = dayjs(dateStr).isBefore(dayjs(), 'day');
        return (
          <Space size={6}>
            <Text
              strong={isOverdue}
              style={{ color: isOverdue ? '#dc2626' : '#0f172a' }}
            >
              {formatDate(dateStr)}
            </Text>
            {isOverdue ? (
              <Tag color="red" style={{ marginInlineEnd: 0 }}>
                Quá hạn
              </Tag>
            ) : (
              <Tag color="orange" style={{ marginInlineEnd: 0 }}>
                Sắp hết hạn
              </Tag>
            )}
          </Space>
        );
      },
    },
  ];

  const kpiCardStyle = {
    borderRadius: 14,
    height: '100%',
  };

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

  const expiringResidents = overview?.expiringTempResidents ?? [];

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 1 (Quy mô): 4 thẻ KPI */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng số căn hộ"
                value={Number(overview?.totalHouseholds ?? 0)}
                suffix="hộ"
                styles={{ content: { color: '#0F172A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <HomeOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Chung cư BlueMoon
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng số nhân khẩu"
                value={Number(overview?.totalResidents ?? 0)}
                suffix="người"
                styles={{ content: { color: '#0F172A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <TeamOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 12, marginTop: 10, display: 'block' }}
            >
              Thường trú: {overview?.thuongTruCount ?? 0} | Tạm trú:{' '}
              {overview?.tamTruCount ?? 0} | Tạm vắng:{' '}
              {overview?.tamVangCount ?? 0}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Phương tiện đang gửi"
                value={Number(overview?.totalActiveVehicles ?? 0)}
                suffix="xe"
                styles={{ content: { color: '#0F172A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <CarOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              {overview?.motorbikeCount ?? 0} xe máy ·{' '}
              {overview?.carCount ?? 0} ô tô
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Quỹ đóng góp tự nguyện"
                value={formatCurrency(
                  Number(overview?.totalVoluntaryCollected ?? 0),
                )}
                styles={{ content: { color: '#1E3A8A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <HeartOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Tổng vận động các đợt quỹ
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Hàng 2 (Tài chính): 4 thẻ KPI */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Đã thu phí bắt buộc"
                value={formatCurrency(
                  Number(overview?.totalMandatoryCollected ?? 0),
                )}
                styles={{ content: { color: '#059669', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#ECFDF5', '#059669')}>
                <CheckCircleOutlined />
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
              Còn nợ:{' '}
              {formatCurrency(Number(overview?.totalMandatoryPending ?? 0))}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Phí gửi xe đã thu"
                value={formatCurrency(
                  Number(overview?.totalParkingCollected ?? 0),
                )}
                styles={{ content: { color: '#1E3A8A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <CarOutlined />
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
              Còn nợ: {formatCurrency(Number(overview?.parkingDebt ?? 0))}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Thu hộ Điện / Nước / Internet"
                value={formatCurrency(
                  Number(overview?.totalUtilityCollected ?? 0),
                )}
                styles={{ content: { color: '#D97706', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#FFFBEB', '#D97706')}>
                <ThunderboltOutlined />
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
              Còn nợ: {formatCurrency(Number(overview?.utilityDebt ?? 0))}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card loading={loading} className="kpi-card" style={kpiCardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng công nợ quá hạn"
                value={formatCurrency(Number(overview?.overdueDebt ?? 0))}
                styles={{ content: { color: '#DC2626', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#FEF2F2', '#DC2626')}>
                <ExclamationCircleOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Các khoản bắt buộc quá hạn nộp
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Hàng 3: Bảng tiến độ đợt thu & Quỹ tự nguyện + Cảnh báo hết hạn tạm trú */}
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={14}>
          <Card title="Tiến độ các đợt thu phí gần nhất">
            <Table<DashboardCampaignRow>
              rowKey="id"
              columns={campaignColumns}
              dataSource={recentCampaigns}
              loading={loading}
              pagination={false}
              size="middle"
              scroll={{ x: 580 }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Card title="Tổng hợp Quỹ đóng góp tự nguyện">
              <Table<VoluntarySummaryItem>
                rowKey="id"
                columns={voluntaryColumns}
                dataSource={voluntarySummary}
                loading={loading}
                pagination={false}
                size="middle"
                scroll={{ x: 420 }}
              />
            </Card>

            <Card
              title={
                <Space>
                  <ClockCircleOutlined style={{ color: '#d97706' }} />
                  <span>Cảnh báo sắp hết hạn Tạm trú (15 ngày tới)</span>
                  {expiringResidents.length > 0 && (
                    <Tag color="red" icon={<WarningOutlined />}>
                      {expiringResidents.length}
                    </Tag>
                  )}
                </Space>
              }
              extra={
                <Button
                  type="link"
                  size="small"
                  icon={<ArrowRightOutlined />}
                  iconPlacement="end"
                  onClick={() => navigate('/residents')}
                >
                  Quản lý nhân khẩu
                </Button>
              }
            >
              {expiringResidents.length === 0 && !loading ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có nhân khẩu tạm trú sắp hết hạn trong 15 ngày tới"
                />
              ) : (
                <Table<ExpiringTempResidentItem>
                  rowKey="id"
                  columns={expiringColumns}
                  dataSource={expiringResidents}
                  loading={loading}
                  pagination={false}
                  size="small"
                  scroll={{ x: 420 }}
                />
              )}
            </Card>
          </Space>
        </Col>
      </Row>
    </Space>
  );
}

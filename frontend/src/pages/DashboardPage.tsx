import {
  CheckCircleOutlined,
  DollarOutlined,
  HeartOutlined,
  HomeOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { statisticsApi } from '../api/statisticsApi';
import type {
  CampaignItem,
  FeeType,
  OverviewStatistics,
  VoluntarySummaryItem,
} from '../types/api';
import { formatCurrency } from '../utils/format';

const { Text } = Typography;

const FEE_TYPE_META: Record<FeeType, { label: string; color: string }> = {
  PHI_QUAN_LY: { label: 'Phí quản lý', color: 'blue' },
  PHI_DICH_VU: { label: 'Phí dịch vụ', color: 'cyan' },
  QUY_TU_NGUYEN: { label: 'Quỹ tự nguyện', color: 'purple' },
};

export function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewStatistics | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<CampaignItem[]>([]);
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

  const campaignColumns: ColumnsType<CampaignItem> = [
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
            {formatCurrency(record.totalCollectedAmount)}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.isMandatory
              ? `/ ${formatCurrency(record.totalExpectedAmount)}`
              : 'Đóng góp tự nguyện'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Tiến độ hoàn thành',
      key: 'progress',
      width: 180,
      render: (_, record) => {
        const percent =
          record.totalHouseholds > 0
            ? Math.round((record.paidHouseholds / record.totalHouseholds) * 100)
            : 0;
        return (
          <div>
            <Progress percent={percent} size="small" strokeColor="#1e3a8a" />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.paidHouseholds}/{record.totalHouseholds} hộ
            </Text>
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
          {formatCurrency(amount)}
        </Text>
      ),
    },
  ];

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 1: 4 thẻ chỉ số KPI */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <Card
            loading={loading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Tổng số căn hộ"
              value={overview?.totalHouseholds ?? 0}
              suffix="hộ"
              prefix={
                <HomeOutlined style={{ color: '#1e3a8a', marginRight: 6 }} />
              }
              styles={{ content: { color: '#0f294a', fontWeight: 700 } }}
            />
            <Text type="secondary" style={{ fontSize: 13, marginTop: 8, display: 'block' }}>
              Chung cư BlueMoon
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <Card
            loading={loading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Tổng số nhân khẩu"
              value={overview?.totalResidents ?? 0}
              suffix="người"
              prefix={
                <TeamOutlined style={{ color: '#0284c7', marginRight: 6 }} />
              }
              styles={{ content: { color: '#0f294a', fontWeight: 700 } }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 8, display: 'block' }}>
              Thường trú: {overview?.thuongTruCount ?? 0} | Tạm trú:{' '}
              {overview?.tamTruCount ?? 0} | Tạm vắng:{' '}
              {overview?.tamVangCount ?? 0}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <Card
            loading={loading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Đã thu phí bắt buộc"
              value={formatCurrency(overview?.totalMandatoryCollected ?? 0)}
              prefix={
                <CheckCircleOutlined
                  style={{ color: '#16a34a', marginRight: 6 }}
                />
              }
              styles={{ content: { color: '#16a34a', fontWeight: 700 } }}
            />
            <Text
              style={{
                fontSize: 13,
                color: '#dc2626',
                marginTop: 8,
                display: 'block',
                fontWeight: 500,
              }}
            >
              Còn nợ: {formatCurrency(overview?.totalMandatoryPending ?? 0)}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <Card
            loading={loading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Quỹ đóng góp tự nguyện"
              value={formatCurrency(overview?.totalVoluntaryCollected ?? 0)}
              prefix={
                <HeartOutlined style={{ color: '#1e3a8a', marginRight: 6 }} />
              }
              styles={{ content: { color: '#1e3a8a', fontWeight: 700 } }}
            />
            <Text type="secondary" style={{ fontSize: 13, marginTop: 8, display: 'block' }}>
              Tổng vận động các đợt quỹ
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Hàng 2: Bảng tiến độ đợt thu & Tổng hợp quỹ tự nguyện */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title="Tiến độ các đợt thu phí gần nhất"
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Table<CampaignItem>
              rowKey="id"
              columns={campaignColumns}
              dataSource={recentCampaigns}
              loading={loading}
              pagination={false}
              size="middle"
              scroll={{ x: 560 }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title="Tổng hợp Quỹ đóng góp tự nguyện"
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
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
        </Col>
      </Row>
    </Space>
  );
}

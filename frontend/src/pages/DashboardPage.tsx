import {
  ApartmentOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  HomeOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Empty,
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
import type { OverviewStatistics } from '../types/api';

const { Text } = Typography;

type EmptyApartmentRow = OverviewStatistics['emptyApartmentList'][number];

export function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewStatistics | null>(null);

  useEffect(() => {
    let isMounted = true;

    statisticsApi
      .getOverview()
      .then((data) => {
        if (isMounted) {
          setOverview(data);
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

  const emptyColumns: ColumnsType<EmptyApartmentRow> = [
    {
      title: 'Mã căn hộ',
      dataIndex: 'apartmentCode',
      key: 'apartmentCode',
      width: 130,
      render: (code: string) => (
        <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
          {code}
        </Text>
      ),
    },
    {
      title: 'Tầng',
      dataIndex: 'floor',
      key: 'floor',
      width: 110,
      align: 'center',
      render: (floor: number) => `Tầng ${floor}`,
    },
    {
      title: 'Diện tích',
      dataIndex: 'area',
      key: 'area',
      width: 130,
      align: 'right',
      render: (area: number | string) => (
        <Text strong className="tabular-nums">
          {Number(area)} m²
        </Text>
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      render: (note: string | null) => note || 'Căn hộ tiêu chuẩn BlueMoon',
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 120,
      align: 'center',
      render: () => <Tag color="green">Trống</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 165,
      align: 'right',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          onClick={() => navigate(`/households?apartmentId=${record.id}`)}
        >
          Lập hộ gia đình
        </Button>
      ),
    },
  ];

  const emptyApartmentsList = overview?.emptyApartmentList ?? [];
  const occupiedCount =
    Number(overview?.ownerOccupiedApartments ?? 0) +
    Number(overview?.rentedApartments ?? 0);

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 4 thẻ KPI tổng quan Chung cư 30 tầng */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            loading={loading}
            className="kpi-card"
            style={{ borderRadius: 14, height: '100%' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng căn hộ (30 tầng)"
                value={Number(overview?.totalApartments ?? 0)}
                suffix="căn"
                styles={{ content: { color: '#0F172A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <ApartmentOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Tòa chung cư BlueMoon (30 Tầng)
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            loading={loading}
            className="kpi-card"
            style={{ borderRadius: 14, height: '100%' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Căn hộ trống"
                value={Number(overview?.emptyApartments ?? 0)}
                suffix="căn"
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
              Sẵn sàng bàn giao / cho thuê
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            loading={loading}
            className="kpi-card"
            style={{ borderRadius: 14, height: '100%' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Số hộ gia đình"
                value={Number(
                  overview?.totalHouseholds ??
                    overview?.totalActiveHouseholds ??
                    occupiedCount,
                )}
                suffix="hộ"
                styles={{ content: { color: '#2563EB', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <HomeOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Chính chủ: {Number(overview?.ownerOccupiedApartments ?? 0)} · Cho
              thuê: {Number(overview?.rentedApartments ?? 0)}
            </Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card
            loading={loading}
            className="kpi-card"
            style={{ borderRadius: 14, height: '100%' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <Statistic
                title="Tổng cư dân đang ở"
                value={Number(
                  overview?.totalResidents ??
                    overview?.totalActiveResidents ??
                    0,
                )}
                suffix="người"
                styles={{ content: { color: '#1E3A8A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#FFF7ED', '#D97706')}>
                <TeamOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Nhân khẩu thực tế tại chung cư
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Danh sách căn hộ trống */}
      <Card
        title="Danh sách căn hộ trống sẵn sàng bàn giao / cho thuê"
        extra={
          <Button
            type="link"
            icon={<ArrowRightOutlined />}
            iconPlacement="end"
            onClick={() => navigate('/apartments')}
          >
            Xem sơ đồ 30 tầng
          </Button>
        }
      >
        {emptyApartmentsList.length === 0 && !loading ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Hiện tại tất cả căn hộ đều đã có hộ gia đình cư trú"
          />
        ) : (
          <Table<EmptyApartmentRow>
            rowKey="id"
            columns={emptyColumns}
            dataSource={emptyApartmentsList}
            loading={loading}
            pagination={false}
            size="middle"
            scroll={{ x: 760 }}
          />
        )}
      </Card>
    </Space>
  );
}

import {
  ApartmentOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  KeyOutlined,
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
import type { OverviewStatistics, Room } from '../types/api';
import { formatCurrency } from '../utils/format';

const { Text } = Typography;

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

  const availableColumns: ColumnsType<Room> = [
    {
      title: 'Mã phòng',
      dataIndex: 'roomCode',
      key: 'roomCode',
      width: 120,
      render: (code: string) => (
        <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
          {code}
        </Text>
      ),
    },
    {
      title: 'Địa chỉ cơ sở',
      dataIndex: 'address',
      key: 'address',
    },
    {
      title: 'Tầng',
      dataIndex: 'floor',
      key: 'floor',
      width: 90,
      align: 'center',
      render: (floor: number) => `Tầng ${floor}`,
    },
    {
      title: 'Giá thuê cơ bản',
      dataIndex: 'basePrice',
      key: 'basePrice',
      width: 160,
      align: 'right',
      render: (price: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#059669' }}>
          {formatCurrency(Number(price))}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 130,
      align: 'center',
      render: () => <Tag color="green">Còn trống</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 150,
      align: 'right',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          onClick={() => navigate(`/tenants?roomId=${record.id}`)}
        >
          Thêm khách thuê
        </Button>
      ),
    },
  ];

  const availableRoomsList = overview?.availableRoomList ?? [];

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 4 thẻ KPI tổng quan nhà trọ */}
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
                title="Tổng số phòng"
                value={Number(overview?.totalRooms ?? 0)}
                suffix="phòng"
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
              Hệ thống nhà trọ BlueMoon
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
                title="Phòng còn trống"
                value={Number(overview?.availableRooms ?? 0)}
                suffix="phòng"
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
              Sẵn sàng đón khách mới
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
                title="Phòng đã cho thuê"
                value={Number(overview?.rentedRooms ?? 0)}
                suffix="phòng"
                styles={{ content: { color: '#D97706', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#FFFBEB', '#D97706')}>
                <KeyOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Đang có khách cư trú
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
                title="Tổng khách đang thuê"
                value={Number(overview?.totalActiveTenants ?? 0)}
                suffix="người"
                styles={{ content: { color: '#1E3A8A', fontWeight: 700 } }}
              />
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <TeamOutlined />
              </div>
            </div>
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 10, display: 'block' }}
            >
              Khách đang cư trú thực tế
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Danh sách phòng trống sẵn sàng cho thuê */}
      <Card
        title="Danh sách phòng trống sẵn sàng cho thuê"
        extra={
          <Space>
            <Button
              type="link"
              icon={<ArrowRightOutlined />}
              iconPlacement="end"
              onClick={() => navigate('/rooms')}
            >
              Xem sơ đồ &amp; tất cả phòng
            </Button>
          </Space>
        }
      >
        {availableRoomsList.length === 0 && !loading ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Hiện tại tất cả các phòng đều đã được cho thuê"
          />
        ) : (
          <Table<Room>
            rowKey="id"
            columns={availableColumns}
            dataSource={availableRoomsList}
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

import {
  CarOutlined,
  DeleteOutlined,
  DollarOutlined,
  EditOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { householdsApi } from '../api/householdsApi';
import { statisticsApi } from '../api/statisticsApi';
import { vehiclesApi } from '../api/vehiclesApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateVehiclePayload,
  HouseholdItem,
  UpdateVehiclePayload,
  VehicleItem,
  VehicleType,
} from '../types/api';
import { formatCurrency } from '../utils/format';

const { Text } = Typography;

const VEHICLE_TYPE_OPTIONS: Array<{ value: VehicleType; label: string }> = [
  { value: 'XE_MAY', label: 'Xe máy (70.000đ/tháng)' },
  { value: 'O_TO', label: 'Ô tô (1.200.000đ/tháng)' },
];

const VEHICLE_TYPE_META: Record<VehicleType, { label: string; color: string }> =
  {
    XE_MAY: { label: 'Xe máy', color: 'blue' },
    O_TO: { label: 'Ô tô', color: 'purple' },
  };

interface VehicleFormValues {
  householdId: number;
  vehicleType: VehicleType;
  licensePlate: string;
  brand?: string;
  isActive?: boolean;
}

export function VehiclesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [items, setItems] = useState<VehicleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<
    VehicleType | undefined
  >(undefined);
  const [activeFilter, setActiveFilter] = useState<string | undefined>(
    undefined,
  );

  // Thống kê xe toàn chung cư
  const [motorbikeCount, setMotorbikeCount] = useState(0);
  const [carCount, setCarCount] = useState(0);

  // Modal Đăng ký / Cập nhật xe
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleItem | null>(
    null,
  );
  const [households, setHouseholds] = useState<HouseholdItem[]>([]);
  const [householdsLoading, setHouseholdsLoading] = useState(false);
  const [form] = Form.useForm<VehicleFormValues>();

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const overview = await statisticsApi.getOverview();
      setMotorbikeCount(overview.motorbikeCount ?? 0);
      setCarCount(overview.carCount ?? 0);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const isActiveParam =
        activeFilter === 'true'
          ? true
          : activeFilter === 'false'
            ? false
            : undefined;

      const res = await vehiclesApi.getVehicles({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        vehicleType: vehicleTypeFilter,
        isActive: isActiveParam,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, vehicleTypeFilter, activeFilter]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const loadHouseholds = async () => {
    setHouseholdsLoading(true);
    try {
      const res = await householdsApi.getHouseholds({ page: 1, limit: 100 });
      setHouseholds(res.items);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setHouseholdsLoading(false);
    }
  };

  const handleSearch = (value: string) => {
    setKeyword(value);
    setPage(1);
  };

  const handleVehicleTypeChange = (value: VehicleType | undefined) => {
    setVehicleTypeFilter(value);
    setPage(1);
  };

  const handleActiveFilterChange = (value: string | undefined) => {
    setActiveFilter(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingVehicle(null);
    form.resetFields();
    form.setFieldsValue({
      vehicleType: 'XE_MAY',
      isActive: true,
    });
    setModalOpen(true);
    loadHouseholds();
  };

  const openEditModal = (record: VehicleItem) => {
    setEditingVehicle(record);
    form.setFieldsValue({
      householdId: record.householdId,
      vehicleType: record.vehicleType,
      licensePlate: record.licensePlate,
      brand: record.brand ?? undefined,
      isActive: record.isActive,
    });
    setModalOpen(true);
    loadHouseholds();
  };

  const handleModalSubmit = async (values: VehicleFormValues) => {
    setSubmitting(true);
    try {
      if (editingVehicle) {
        const payload: UpdateVehiclePayload = {
          householdId: values.householdId,
          vehicleType: values.vehicleType,
          licensePlate: values.licensePlate.trim().toUpperCase(),
          brand: values.brand?.trim() || undefined,
          isActive: values.isActive,
        };
        await vehiclesApi.updateVehicle(editingVehicle.id, payload);
        message.success('Cập nhật phương tiện thành công!');
      } else {
        const payload: CreateVehiclePayload = {
          householdId: values.householdId,
          vehicleType: values.vehicleType,
          licensePlate: values.licensePlate.trim().toUpperCase(),
          brand: values.brand?.trim() || undefined,
        };
        await vehiclesApi.createVehicle(payload);
        message.success('Đăng ký phương tiện mới thành công!');
      }

      setModalOpen(false);
      form.resetFields();
      await Promise.all([fetchVehicles(), fetchStats()]);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await vehiclesApi.deleteVehicle(id);
      message.success('Xóa phương tiện thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchVehicles();
      }
      await fetchStats();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const expectedMonthlyRevenue = motorbikeCount * 70000 + carCount * 1200000;

  const columns: ColumnsType<VehicleItem> = [
    {
      title: 'Biển số xe',
      dataIndex: 'licensePlate',
      key: 'licensePlate',
      width: 150,
      render: (plate: string) => (
        <Tag
          color="blue"
          style={{
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: 0.4,
            padding: '2px 8px',
          }}
        >
          {plate}
        </Tag>
      ),
    },
    {
      title: 'Loại xe',
      dataIndex: 'vehicleType',
      key: 'vehicleType',
      width: 120,
      render: (type: VehicleType) => {
        const meta = VEHICLE_TYPE_META[type];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Nhãn hiệu / Màu xe',
      dataIndex: 'brand',
      key: 'brand',
      render: (brand: string | null) => brand || '—',
    },
    {
      title: 'Căn hộ - Chủ hộ',
      key: 'household',
      render: (_, record) =>
        record.household ? (
          <span>
            <Text strong style={{ color: '#1e3a8a' }}>
              {record.household.apartmentCode}
            </Text>{' '}
            - {record.household.ownerName}{' '}
            <Text type="secondary">(Tầng {record.household.floor})</Text>
          </span>
        ) : (
          '—'
        ),
    },
    {
      title: 'Phí tháng',
      dataIndex: 'monthlyFee',
      key: 'monthlyFee',
      width: 145,
      align: 'right',
      render: (fee: number, record) => (
        <Text
          strong
          style={{ color: record.isActive ? '#16a34a' : '#94a3b8' }}
        >
          {formatCurrency(Number(fee))}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 120,
      align: 'center',
      render: (isActive: boolean) =>
        isActive ? (
          <Tag color="green">Đang gửi</Tag>
        ) : (
          <Tag color="default">Đã ngừng</Tag>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 165,
      align: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>
          {isAdmin && (
            <Popconfirm
              title="Xóa phương tiện này?"
              description="Thao tác này không thể hoàn tác."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />}>
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const householdOptions = households.map((h) => ({
    value: h.id,
    label: `${h.apartmentCode} - Chủ hộ: ${h.ownerName} (Tầng ${h.floor})`,
  }));

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 3 thẻ thống kê tổng quan */}
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card
            loading={statsLoading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Tổng số xe máy đang gửi"
              value={motorbikeCount}
              suffix="xe"
              prefix={
                <CarOutlined style={{ color: '#0284c7', marginRight: 6 }} />
              }
              styles={{ content: { color: '#0f294a', fontWeight: 700 } }}
            />
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 8, display: 'block' }}
            >
              Đơn giá: 70.000đ/tháng
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            loading={statsLoading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Tổng số ô tô đang gửi"
              value={carCount}
              suffix="xe"
              prefix={
                <CarOutlined style={{ color: '#7c3aed', marginRight: 6 }} />
              }
              styles={{ content: { color: '#0f294a', fontWeight: 700 } }}
            />
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 8, display: 'block' }}
            >
              Đơn giá: 1.200.000đ/tháng
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            loading={statsLoading}
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
              height: '100%',
            }}
          >
            <Statistic
              title="Dự thu phí gửi xe hàng tháng"
              value={formatCurrency(expectedMonthlyRevenue)}
              prefix={
                <DollarOutlined style={{ color: '#16a34a', marginRight: 6 }} />
              }
              styles={{ content: { color: '#16a34a', fontWeight: 700 } }}
            />
            <Text
              type="secondary"
              style={{ fontSize: 13, marginTop: 8, display: 'block' }}
            >
              Tổng dự thu từ {motorbikeCount + carCount} phương tiện đang hoạt
              động
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Bảng & Bộ lọc */}
      <Card
        style={{
          borderRadius: 12,
          boxShadow: '0 2px 10px rgba(15, 41, 74, 0.05)',
        }}
      >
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
            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm biển số, mã căn hộ hoặc chủ hộ..."
              style={{ width: 300 }}
              onSearch={handleSearch}
              onChange={(e) => {
                if (!e.target.value) {
                  handleSearch('');
                }
              }}
            />
            <Select
              allowClear
              placeholder="Loại xe"
              style={{ width: 150 }}
              options={[
                { value: 'XE_MAY', label: 'Xe máy' },
                { value: 'O_TO', label: 'Ô tô' },
              ]}
              value={vehicleTypeFilter}
              onChange={handleVehicleTypeChange}
            />
            <Select
              allowClear
              placeholder="Trạng thái"
              style={{ width: 150 }}
              options={[
                { value: 'true', label: 'Đang gửi' },
                { value: 'false', label: 'Đã ngừng' },
              ]}
              value={activeFilter}
              onChange={handleActiveFilterChange}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Đăng ký xe mới
          </Button>
        </div>

        <Table<VehicleItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 960 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} phương tiện`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Đăng ký / Cập nhật phương tiện */}
      <Modal
        title={
          editingVehicle
            ? `Cập nhật phương tiện ${editingVehicle.licensePlate}`
            : 'Đăng ký phương tiện mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingVehicle ? 'Lưu cập nhật' : 'Đăng ký xe'}
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<VehicleFormValues>
          form={form}
          layout="vertical"
          onFinish={handleModalSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="Căn hộ / Chủ hộ"
            name="householdId"
            rules={[{ required: true, message: 'Vui lòng chọn căn hộ' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              loading={householdsLoading}
              placeholder="Chọn hoặc tìm mã căn hộ..."
              options={householdOptions}
            />
          </Form.Item>

          <Form.Item
            label="Loại xe"
            name="vehicleType"
            rules={[{ required: true, message: 'Vui lòng chọn loại xe' }]}
          >
            <Select options={VEHICLE_TYPE_OPTIONS} />
          </Form.Item>

          <Form.Item
            label="Biển số xe"
            name="licensePlate"
            rules={[
              { required: true, message: 'Vui lòng nhập biển số xe' },
              { whitespace: true, message: 'Biển số xe không được để trống' },
            ]}
          >
            <Input placeholder="Ví dụ: 29E1-123.45" />
          </Form.Item>

          <Form.Item label="Hãng xe / Màu sắc" name="brand">
            <Input placeholder="Ví dụ: Honda Vision, Mazda CX-5..." />
          </Form.Item>

          {editingVehicle && (
            <Form.Item
              label="Trạng thái gửi xe"
              name="isActive"
              valuePropName="checked"
              style={{ marginBottom: 0 }}
            >
              <Switch
                checkedChildren="Đang gửi"
                unCheckedChildren="Đã ngừng"
              />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Space>
  );
}

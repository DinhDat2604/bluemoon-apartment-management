import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Badge,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { householdsApi } from '../api/householdsApi';
import { vehiclesApi } from '../api/vehiclesApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateHouseholdPayload,
  HouseholdDetail,
  HouseholdItem,
  HouseholdVehiclesResponse,
  PaymentHistoryItem,
  ResidentItem,
  ResidentStatus,
  VehicleItem,
} from '../types/api';
import {
  FEE_TYPE_META,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../utils/format';

const { Text } = Typography;

const FLOOR_OPTIONS = Array.from({ length: 30 }, (_, idx) => ({
  value: idx + 1,
  label: `Tầng ${idx + 1}`,
}));

const RESIDENT_STATUS_META: Record<
  ResidentStatus,
  { label: string; color: string }
> = {
  THUONG_TRU: { label: 'Thường trú', color: 'green' },
  TAM_TRU: { label: 'Tạm trú', color: 'blue' },
  TAM_VANG: { label: 'Tạm vắng', color: 'orange' },
  CHUYEN_DI: { label: 'Chuyển đi', color: 'default' },
};

export function HouseholdsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<HouseholdItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [floor, setFloor] = useState<number | undefined>(undefined);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingHousehold, setEditingHousehold] =
    useState<HouseholdItem | null>(null);
  const [form] = Form.useForm<CreateHouseholdPayload>();

  // Drawer detail state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [detail, setDetail] = useState<HouseholdDetail | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>(
    [],
  );
  const [householdVehicles, setHouseholdVehicles] =
    useState<HouseholdVehiclesResponse | null>(null);

  const fetchHouseholds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await householdsApi.getHouseholds({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        floor,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, floor]);

  useEffect(() => {
    fetchHouseholds();
  }, [fetchHouseholds]);

  const handleSearch = (value: string) => {
    setKeyword(value);
    setPage(1);
  };

  const handleFloorChange = (value: number | undefined) => {
    setFloor(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingHousehold(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEditModal = (record: HouseholdItem) => {
    setEditingHousehold(record);
    form.setFieldsValue({
      apartmentCode: record.apartmentCode,
      floor: record.floor,
      areaM2: Number(record.areaM2),
      ownerName: record.ownerName,
      phone: record.phone,
    });
    setModalOpen(true);
  };

  const handleModalSubmit = async (values: CreateHouseholdPayload) => {
    setSubmitting(true);
    try {
      const payload: CreateHouseholdPayload = {
        apartmentCode: values.apartmentCode.trim(),
        floor: Number(values.floor),
        areaM2: Number(values.areaM2),
        ownerName: values.ownerName.trim(),
        phone: values.phone.trim(),
      };

      if (editingHousehold) {
        await householdsApi.updateHousehold(editingHousehold.id, payload);
        message.success('Cập nhật hộ gia đình thành công!');
      } else {
        await householdsApi.createHousehold(payload);
        message.success('Thêm hộ gia đình mới thành công!');
      }

      setModalOpen(false);
      form.resetFields();
      await fetchHouseholds();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await householdsApi.deleteHousehold(id);
      message.success('Xóa hộ gia đình thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchHouseholds();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const openDetailDrawer = async (id: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setDetail(null);
    setPaymentHistory([]);
    setHouseholdVehicles(null);
    try {
      const [detailRes, historyRes, vehiclesRes] = await Promise.all([
        householdsApi.getHouseholdDetail(id),
        householdsApi.getHouseholdPaymentHistory(id),
        vehiclesApi.getHouseholdVehicles(id),
      ]);
      setDetail(detailRes);
      setPaymentHistory(historyRes);
      setHouseholdVehicles(vehiclesRes);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const columns: ColumnsType<HouseholdItem> = [
    {
      title: 'Mã căn hộ',
      dataIndex: 'apartmentCode',
      key: 'apartmentCode',
      width: 130,
      render: (code: string, record) => (
        <Button
          type="link"
          style={{ padding: 0, fontWeight: 700, color: '#1e3a8a' }}
          onClick={() => openDetailDrawer(record.id)}
        >
          {code}
        </Button>
      ),
    },
    {
      title: 'Tầng',
      dataIndex: 'floor',
      key: 'floor',
      width: 100,
      render: (f: number) => `Tầng ${f}`,
    },
    {
      title: 'Diện tích (m²)',
      dataIndex: 'areaM2',
      key: 'areaM2',
      width: 140,
      align: 'right',
      render: (area: number | string) => `${Number(area)} m²`,
    },
    {
      title: 'Chủ hộ',
      dataIndex: 'ownerName',
      key: 'ownerName',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 140,
    },
    {
      title: 'Số nhân khẩu',
      key: 'residentsCount',
      width: 150,
      align: 'center',
      render: (_, record) => (
        <Space size={6}>
          <Badge
            count={record._count?.residents ?? 0}
            showZero
            color="#1e3a8a"
          />
          <Text type="secondary">người</Text>
        </Space>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      align: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => openDetailDrawer(record.id)}
          >
            Chi tiết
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
              title="Xóa hộ gia đình này?"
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

  const residentColumns: ColumnsType<ResidentItem> = [
    {
      title: 'Họ tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 115,
      render: (dob: string) => formatDate(dob),
    },
    {
      title: 'CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (cccd: string | null) => cccd || <Text type="secondary">—</Text>,
    },
    {
      title: 'Quan hệ',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 100,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: ResidentStatus) => {
        const meta = RESIDENT_STATUS_META[status];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
  ];

  const paymentColumns: ColumnsType<PaymentHistoryItem> = [
    {
      title: 'Tên khoản thu',
      key: 'title',
      render: (_, record) => <Text strong>{record.campaign?.title}</Text>,
    },
    {
      title: 'Loại phí',
      key: 'feeType',
      width: 125,
      render: (_, record) => {
        const meta = FEE_TYPE_META[record.campaign.feeType];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Số tiền đã nộp',
      dataIndex: 'amountPaid',
      key: 'amountPaid',
      align: 'right',
      width: 130,
      render: (amount: number | string) => (
        <Text strong style={{ color: '#16a34a' }}>
          {formatCurrency(amount)}
        </Text>
      ),
    },
    {
      title: 'Ngày nộp',
      dataIndex: 'paidAt',
      key: 'paidAt',
      width: 135,
      render: (paidAt: string | null) => formatDateTime(paidAt),
    },
    {
      title: 'Người thu',
      key: 'collector',
      width: 130,
      render: (_, record) => record.collector?.fullName ?? '—',
    },
  ];

  const vehicleColumns: ColumnsType<VehicleItem> = [
    {
      title: 'Biển số xe',
      dataIndex: 'licensePlate',
      key: 'licensePlate',
      width: 140,
      render: (plate: string) => (
        <Tag color="blue" style={{ fontWeight: 700 }}>
          {plate}
        </Tag>
      ),
    },
    {
      title: 'Loại xe',
      dataIndex: 'vehicleType',
      key: 'vehicleType',
      width: 105,
      render: (type: VehicleItem['vehicleType']) =>
        type === 'XE_MAY' ? (
          <Tag color="blue">Xe máy</Tag>
        ) : (
          <Tag color="purple">Ô tô</Tag>
        ),
    },
    {
      title: 'Hãng xe',
      dataIndex: 'brand',
      key: 'brand',
      render: (brand: string | null) => brand || '—',
    },
    {
      title: 'Phí tháng',
      dataIndex: 'monthlyFee',
      key: 'monthlyFee',
      align: 'right',
      width: 130,
      render: (fee: number) => (
        <Text strong style={{ color: '#16a34a' }}>
          {formatCurrency(Number(fee))}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      align: 'center',
      width: 105,
      render: (active: boolean) =>
        active ? <Tag color="green">Đang gửi</Tag> : <Tag>Đã ngừng</Tag>,
    },
  ];

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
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
              placeholder="Tìm theo mã căn hộ hoặc tên chủ hộ..."
              style={{ width: 320 }}
              onSearch={handleSearch}
              onChange={(e) => {
                if (!e.target.value) {
                  handleSearch('');
                }
              }}
            />
            <Select
              allowClear
              placeholder="Lọc theo tầng"
              style={{ width: 160 }}
              options={FLOOR_OPTIONS}
              value={floor}
              onChange={handleFloorChange}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Thêm hộ gia đình
          </Button>
        </div>

        <Table<HouseholdItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 900 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} hộ gia đình`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Thêm mới / Cập nhật */}
      <Modal
        title={
          editingHousehold
            ? `Cập nhật căn hộ ${editingHousehold.apartmentCode}`
            : 'Thêm hộ gia đình mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingHousehold ? 'Lưu cập nhật' : 'Thêm mới'}
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<CreateHouseholdPayload>
          form={form}
          layout="vertical"
          onFinish={handleModalSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="Mã căn hộ"
            name="apartmentCode"
            rules={[
              { required: true, message: 'Vui lòng nhập mã căn hộ' },
              { whitespace: true, message: 'Mã căn hộ không được để trống' },
            ]}
          >
            <Input placeholder="Ví dụ: P1002" />
          </Form.Item>

          <Space size={16} style={{ display: 'flex' }}>
            <Form.Item
              label="Tầng"
              name="floor"
              style={{ flex: 1 }}
              rules={[
                { required: true, message: 'Vui lòng nhập số tầng' },
                {
                  type: 'number',
                  min: 1,
                  message: 'Tầng phải lớn hơn hoặc bằng 1',
                },
              ]}
            >
              <InputNumber
                min={1}
                max={50}
                precision={0}
                style={{ width: '100%' }}
                placeholder="1 - 50"
              />
            </Form.Item>

            <Form.Item
              label="Diện tích (m²)"
              name="areaM2"
              style={{ flex: 1 }}
              rules={[
                { required: true, message: 'Vui lòng nhập diện tích' },
                {
                  type: 'number',
                  min: 0.1,
                  message: 'Diện tích phải lớn hơn 0',
                },
              ]}
            >
              <InputNumber
                min={1}
                step={0.5}
                style={{ width: '100%' }}
                placeholder="Ví dụ: 85.5"
              />
            </Form.Item>
          </Space>

          <Form.Item
            label="Họ tên chủ hộ"
            name="ownerName"
            rules={[
              { required: true, message: 'Vui lòng nhập họ tên chủ hộ' },
              { whitespace: true, message: 'Tên chủ hộ không được để trống' },
            ]}
          >
            <Input placeholder="Ví dụ: Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            label="Số điện thoại"
            name="phone"
            rules={[
              { required: true, message: 'Vui lòng nhập số điện thoại' },
              {
                whitespace: true,
                message: 'Số điện thoại không được để trống',
              },
            ]}
          >
            <Input placeholder="Ví dụ: 0912345678" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Drawer Chi tiết căn hộ */}
      <Drawer
        title={
          detail
            ? `Chi tiết căn hộ ${detail.apartmentCode}`
            : 'Chi tiết hộ gia đình'
        }
        size={680}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        {drawerLoading || !detail ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã căn">
                <Text strong style={{ color: '#1e3a8a' }}>
                  {detail.apartmentCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Tầng">
                Tầng {detail.floor}
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                {Number(detail.areaM2)} m²
              </Descriptions.Item>
              <Descriptions.Item label="Chủ hộ">
                <Text strong>{detail.ownerName}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại" span={2}>
                {detail.phone}
              </Descriptions.Item>
            </Descriptions>

            {detail.unpaidAmount > 0 ? (
              <Alert
                type="error"
                showIcon
                icon={<ExclamationCircleOutlined />}
                title={
                  <Text strong style={{ color: '#dc2626' }}>
                    Công nợ hiện tại: {formatCurrency(detail.unpaidAmount)}
                  </Text>
                }
              />
            ) : (
              <Alert
                type="success"
                showIcon
                icon={<CheckCircleOutlined />}
                title={
                  <Text strong style={{ color: '#16a34a' }}>
                    Không có công nợ
                  </Text>
                }
              />
            )}

            <Tabs
              items={[
                {
                  key: 'residents',
                  label: `Thành viên trong hộ (${detail.residents.length})`,
                  children: (
                    <Table<ResidentItem>
                      rowKey="id"
                      columns={residentColumns}
                      dataSource={detail.residents}
                      pagination={false}
                      size="small"
                      scroll={{ x: 560 }}
                    />
                  ),
                },
                {
                  key: 'payments',
                  label: `Lịch sử nộp phí (${paymentHistory.length})`,
                  children: (
                    <Table<PaymentHistoryItem>
                      rowKey="id"
                      columns={paymentColumns}
                      dataSource={paymentHistory}
                      pagination={false}
                      size="small"
                      scroll={{ x: 560 }}
                    />
                  ),
                },
                {
                  key: 'vehicles',
                  label: `Phương tiện đăng ký (${householdVehicles?.vehicles.length ?? 0})`,
                  children: (
                    <Space
                      orientation="vertical"
                      size={12}
                      style={{ width: '100%' }}
                    >
                      <Table<VehicleItem>
                        rowKey="id"
                        columns={vehicleColumns}
                        dataSource={householdVehicles?.vehicles ?? []}
                        pagination={false}
                        size="small"
                        scroll={{ x: 560 }}
                      />
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 14px',
                          borderRadius: 8,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <Text strong>Tổng phí gửi xe hàng tháng:</Text>
                        <Text
                          strong
                          style={{ fontSize: 16, color: '#1e3a8a' }}
                        >
                          {formatCurrency(
                            Number(householdVehicles?.totalMonthlyFee ?? 0),
                          )}
                        </Text>
                      </div>
                    </Space>
                  ),
                },
              ]}
            />
          </Space>
        )}
      </Drawer>
    </Space>
  );
}

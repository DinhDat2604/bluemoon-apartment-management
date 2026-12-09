import {
  DollarOutlined,
  EditOutlined,
  InfoCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { feeConfigsApi } from '../api/feeConfigsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateFeeConfigPayload,
  FeeConfig,
  UpdateFeeConfigPayload,
} from '../types/api';
import { formatCurrency, formatDateTime } from '../utils/format';

const { Text } = Typography;

interface FeeConfigFormValues {
  code: string;
  name: string;
  unit: string;
  unitPrice: number;
  isFixedMonthly: boolean;
}

export function FeeConfigsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<FeeConfig[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingConfig, setEditingConfig] = useState<FeeConfig | null>(null);
  const [form] = Form.useForm<FeeConfigFormValues>();

  const fetchFeeConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await feeConfigsApi.getFeeConfigs();
      setItems(data);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeeConfigs();
  }, [fetchFeeConfigs]);

  const openCreateModal = () => {
    setEditingConfig(null);
    form.resetFields();
    form.setFieldsValue({
      unitPrice: 0,
      isFixedMonthly: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (record: FeeConfig) => {
    setEditingConfig(record);
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      unit: record.unit,
      unitPrice: Number(record.unitPrice),
      isFixedMonthly: record.isFixedMonthly,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: FeeConfigFormValues) => {
    setSubmitting(true);
    try {
      if (editingConfig) {
        const payload: UpdateFeeConfigPayload = {
          name: values.name.trim(),
          unit: values.unit.trim(),
          unitPrice: Number(values.unitPrice),
          isFixedMonthly: values.isFixedMonthly,
        };
        await feeConfigsApi.updateFeeConfig(editingConfig.id, payload);
        message.success('Cập nhật đơn giá thành công!');
      } else {
        const payload: CreateFeeConfigPayload = {
          code: values.code.trim().toUpperCase(),
          name: values.name.trim(),
          unit: values.unit.trim(),
          unitPrice: Number(values.unitPrice),
          isFixedMonthly: values.isFixedMonthly,
        };
        await feeConfigsApi.createFeeConfig(payload);
        message.success('Thêm danh mục đơn giá mới thành công!');
      }
      setModalOpen(false);
      form.resetFields();
      await fetchFeeConfigs();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<FeeConfig> = [
    {
      title: 'Mã khoản thu',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (code: string) => (
        <Tag color="blue" style={{ fontWeight: 700 }}>
          {code}
        </Tag>
      ),
    },
    {
      title: 'Tên khoản thu',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Đơn giá hiện tại',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 170,
      align: 'right',
      render: (price: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#059669', fontSize: 14 }}>
          {formatCurrency(Number(price))}
        </Text>
      ),
    },
    {
      title: 'Đơn vị tính',
      dataIndex: 'unit',
      key: 'unit',
      width: 140,
      align: 'center',
      render: (unit: string) => <Text type="secondary">{unit}</Text>,
    },
    {
      title: 'Loại thu',
      dataIndex: 'isFixedMonthly',
      key: 'isFixedMonthly',
      width: 210,
      align: 'center',
      render: (isFixed: boolean) =>
        isFixed ? (
          <Tag color="purple">Cố định hàng tháng</Tag>
        ) : (
          <Tag color="cyan">Theo chỉ số đồng hồ</Tag>
        ),
    },
    {
      title: 'Cập nhật lần cuối',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 165,
      render: (val: string) => (
        <Text type="secondary" className="tabular-nums">
          {formatDateTime(val)}
        </Text>
      ),
    },
    ...(isAdmin
      ? [
          {
            title: 'Thao tác',
            key: 'actions',
            width: 140,
            align: 'right' as const,
            render: (_: unknown, record: FeeConfig) => (
              <Button
                size="small"
                type="primary"
                ghost
                icon={<EditOutlined />}
                onClick={() => openEditModal(record)}
              >
                Sửa đơn giá
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        icon={<InfoCircleOutlined />}
        title="Bảng cấu hình đơn giá dịch vụ & tiện ích"
        description="Mọi thay đổi đơn giá chỉ áp dụng cho các hóa đơn lập từ kỳ tính cước tiếp theo. Hóa đơn của các tháng trước đó vẫn bảo toàn đơn giá tại thời điểm xuất."
      />

      <Card
        title={
          <Space>
            <DollarOutlined style={{ color: '#1E3A8A' }} />
            <span>Danh mục đơn giá khoản thu (FT-02)</span>
          </Space>
        }
        extra={
          isAdmin && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateModal}
            >
              Thêm danh mục phí
            </Button>
          )
        }
      >
        <Table<FeeConfig>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          pagination={false}
          scroll={{ x: 860 }}
        />
      </Card>

      <Modal
        title={
          editingConfig
            ? `Cập nhật đơn giá — ${editingConfig.name}`
            : 'Thêm danh mục đơn giá mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingConfig ? 'Lưu đơn giá mới' : 'Thêm danh mục'}
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Space orientation="vertical" size={14} style={{ width: '100%', marginTop: 8 }}>
          <Alert
            type="info"
            showIcon
            title="Lưu ý áp dụng đơn giá mới"
            description="Đơn giá mới sẽ được áp dụng tự động cho các hóa đơn tạo từ kỳ tính cước tiếp theo. Toàn bộ hóa đơn của các tháng cũ vẫn giữ nguyên đơn giá tại thời điểm lập."
          />

          <Form<FeeConfigFormValues>
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            requiredMark={false}
          >
            <Row gutter={12}>
              <Col span={10}>
                <Form.Item
                  label="Mã khoản thu"
                  name="code"
                  rules={[
                    { required: true, message: 'Vui lòng nhập mã khoản thu' },
                  ]}
                >
                  <Input
                    disabled={Boolean(editingConfig)}
                    placeholder="VD: DIEN, NUOC"
                  />
                </Form.Item>
              </Col>
              <Col span={14}>
                <Form.Item
                  label="Tên khoản thu"
                  name="name"
                  rules={[
                    { required: true, message: 'Vui lòng nhập tên khoản thu' },
                  ]}
                >
                  <Input placeholder="VD: Tiền điện sinh hoạt" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={12}>
              <Col span={12}>
                <Form.Item
                  label="Đơn giá (VNĐ)"
                  name="unitPrice"
                  rules={[
                    { required: true, message: 'Vui lòng nhập đơn giá' },
                  ]}
                >
                  <InputNumber<number>
                    min={0}
                    step={500}
                    style={{ width: '100%' }}
                    formatter={(value) =>
                      value !== undefined && value !== null
                        ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                        : ''
                    }
                    parser={(value) => Number((value ?? '').replace(/,/g, ''))}
                    placeholder="VD: 3,800"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="Đơn vị tính"
                  name="unit"
                  rules={[
                    { required: true, message: 'Vui lòng nhập đơn vị tính' },
                  ]}
                >
                  <Input placeholder="VD: kWh, m³, phòng/tháng" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label="Tính phí cố định hàng tháng"
              name="isFixedMonthly"
              valuePropName="checked"
              extra="Bật nếu khoản phí thu cố định mỗi tháng (Internet, Vệ sinh...). Tắt nếu tính theo chỉ số đồng hồ (Điện, Nước)."
            >
              <Switch checkedChildren="Cố định" unCheckedChildren="Theo đồng hồ" />
            </Form.Item>
          </Form>
        </Space>
      </Modal>
    </Space>
  );
}

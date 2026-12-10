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
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import { feeConfigsApi } from '../api/feeConfigsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateFeeConfigPayload,
  FeeCalcType,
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
  calcType: FeeCalcType;
}

const CALC_TYPE_META: Record<
  FeeCalcType,
  { label: string; color: string; hint: string }
> = {
  PER_M2: {
    label: 'Theo diện tích m²',
    color: 'blue',
    hint: 'Nhân với diện tích căn hộ (m²)',
  },
  METER: {
    label: 'Theo chỉ số đồng hồ',
    color: 'cyan',
    hint: 'Nhân với sản lượng tiêu thụ (kWh / m³)',
  },
  FIXED: {
    label: 'Cố định theo hộ/tháng',
    color: 'purple',
    hint: 'Thu cố định hàng tháng theo mỗi hộ',
  },
};

export function FeeConfigsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FeeConfig[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingConfig, setEditingConfig] = useState<FeeConfig | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [form] = Form.useForm<FeeConfigFormValues>();

  useEffect(() => {
    let isMounted = true;
    feeConfigsApi
      .getFeeConfigs()
      .then((data) => {
        if (isMounted) setItems(data);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [refreshTick]);

  const openCreateModal = () => {
    setEditingConfig(null);
    form.resetFields();
    form.setFieldsValue({
      unitPrice: 0,
      calcType: 'FIXED',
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
      calcType:
        record.calcType ?? (record.isFixedMonthly ? 'FIXED' : 'METER'),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: FeeConfigFormValues) => {
    setSubmitting(true);
    try {
      const isFixedMonthly = values.calcType !== 'METER';
      if (editingConfig) {
        const payload: UpdateFeeConfigPayload = {
          name: values.name.trim(),
          unit: values.unit.trim(),
          unitPrice: Number(values.unitPrice),
          calcType: values.calcType,
          isFixedMonthly,
        };
        await feeConfigsApi.updateFeeConfig(editingConfig.id, payload);
        message.success('Cập nhật đơn giá thành công!');
      } else {
        const payload: CreateFeeConfigPayload = {
          code: values.code.trim().toUpperCase(),
          name: values.name.trim(),
          unit: values.unit.trim(),
          unitPrice: Number(values.unitPrice),
          calcType: values.calcType,
          isFixedMonthly,
        };
        await feeConfigsApi.createFeeConfig(payload);
        message.success('Thêm danh mục đơn giá mới thành công!');
      }
      setModalOpen(false);
      form.resetFields();
      setLoading(true);
      setRefreshTick((t) => t + 1);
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
      width: 155,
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
        <Text
          strong
          className="tabular-nums"
          style={{ color: '#059669', fontSize: 14 }}
        >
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
      title: 'Cách tính phí',
      key: 'calcType',
      width: 240,
      align: 'center',
      render: (_, record) => {
        const resolvedType: FeeCalcType =
          record.calcType ?? (record.isFixedMonthly ? 'FIXED' : 'METER');
        const meta = CALC_TYPE_META[resolvedType] ?? CALC_TYPE_META.FIXED;
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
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
        title="Bảng cấu hình đơn giá dịch vụ Chung cư BlueMoon"
        description="Hệ thống hỗ trợ 3 hình thức tính phí: Theo diện tích m² (Phí quản lý, Phí dịch vụ), Theo chỉ số đồng hồ (Điện, Nước), và Cố định theo hộ/tháng (Gửi xe, Internet). Hóa đơn cũ giữ nguyên snapshot đơn giá tại thời điểm lập."
      />

      <Card
        title={
          <Space>
            <DollarOutlined style={{ color: '#1E3A8A' }} />
            <span>Danh mục đơn giá khoản thu Chung cư</span>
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
          scroll={{ x: 920 }}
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
        <Space
          orientation="vertical"
          size={14}
          style={{ width: '100%', marginTop: 8 }}
        >
          <Alert
            type="info"
            showIcon
            title="Lưu ý áp dụng đơn giá mới"
            description="Đơn giá mới sẽ được áp dụng tự động cho các hóa đơn tạo từ kỳ tính cước tiếp theo."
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
                    placeholder="VD: PHI_QUAN_LY, DIEN"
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
                  <Input placeholder="VD: Phí quản lý chung cư" />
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
                    placeholder="VD: 7,000"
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
                  <Input placeholder="VD: m²/tháng, kWh, hộ/tháng" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label="Cách tính phí"
              name="calcType"
              rules={[{ required: true, message: 'Vui lòng chọn cách tính phí' }]}
            >
              <Select
                options={[
                  {
                    value: 'PER_M2',
                    label: 'Theo diện tích m² (Phí quản lý, Phí dịch vụ)',
                  },
                  {
                    value: 'METER',
                    label: 'Theo chỉ số đồng hồ (Điện, Nước)',
                  },
                  {
                    value: 'FIXED',
                    label: 'Cố định theo hộ/tháng (Gửi xe, Internet)',
                  },
                ]}
              />
            </Form.Item>
          </Form>
        </Space>
      </Modal>
    </Space>
  );
}

import {
  DeleteOutlined,
  DollarOutlined,
  FileExcelOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { campaignsApi } from '../api/campaignsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CampaignItem,
  CreateCampaignPayload,
  FeeType,
} from '../types/api';
import {
  FEE_TYPE_META,
  formatCurrency,
  formatDate,
} from '../utils/format';

const { Text } = Typography;
const { RangePicker } = DatePicker;

const FEE_TYPE_OPTIONS: Array<{ value: FeeType; label: string }> = [
  { value: 'PHI_DICH_VU', label: 'Phí dịch vụ' },
  { value: 'PHI_QUAN_LY', label: 'Phí quản lý' },
  { value: 'QUY_TU_NGUYEN', label: 'Quỹ tự nguyện' },
  { value: 'PHI_GUI_XE', label: 'Phí gửi xe tháng' },
  { value: 'TIEN_DIEN', label: 'Thu hộ Tiền điện' },
  { value: 'TIEN_NUOC', label: 'Thu hộ Tiền nước' },
  { value: 'TIEN_INTERNET', label: 'Thu hộ Internet' },
];

interface CreateCampaignFormValues {
  title: string;
  feeType: FeeType;
  unitPrice?: number;
  dateRange: [Dayjs, Dayjs];
}

export function CampaignsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<CampaignItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [feeTypeFilter, setFeeTypeFilter] = useState<FeeType | undefined>(
    undefined,
  );
  const [exportingId, setExportingId] = useState<number | null>(null);

  // Modal Tạo đợt thu mới
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<CreateCampaignFormValues>();
  const watchedFeeType = Form.useWatch('feeType', form);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await campaignsApi.getCampaigns({
        page,
        limit,
        feeType: feeTypeFilter,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, feeTypeFilter]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const handleFeeTypeFilterChange = (value: FeeType | undefined) => {
    setFeeTypeFilter(value);
    setPage(1);
  };

  const openCreateModal = () => {
    form.resetFields();
    form.setFieldsValue({
      feeType: 'PHI_QUAN_LY',
      unitPrice: 7000,
    });
    setModalOpen(true);
  };

  const handleCreateSubmit = async (values: CreateCampaignFormValues) => {
    setSubmitting(true);
    try {
      const isMandatory =
        values.feeType === 'PHI_DICH_VU' || values.feeType === 'PHI_QUAN_LY';

      const payload: CreateCampaignPayload = {
        title: values.title.trim(),
        feeType: values.feeType,
        unitPrice: isMandatory ? Number(values.unitPrice ?? 0) : 0,
        startDate: values.dateRange[0].format('YYYY-MM-DD'),
        dueDate: values.dateRange[1].format('YYYY-MM-DD'),
      };

      await campaignsApi.createCampaign(payload);
      message.success('Tạo đợt thu mới và sinh phiếu thu thành công!');
      setModalOpen(false);
      form.resetFields();
      setPage(1);
      await fetchCampaigns();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportExcel = async (campaignId: number) => {
    setExportingId(campaignId);
    try {
      await campaignsApi.exportCampaignExcel(campaignId);
      message.success('Xuất bảng kê Excel thành công!');
    } catch {
      message.error('Không thể xuất file Excel, vui lòng thử lại');
    } finally {
      setExportingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await campaignsApi.deleteCampaign(id);
      message.success('Xóa đợt thu thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchCampaigns();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const columns: ColumnsType<CampaignItem> = [
    {
      title: 'Tên đợt thu',
      dataIndex: 'title',
      key: 'title',
      render: (title: string) => <Text strong>{title}</Text>,
    },
    {
      title: 'Loại phí',
      dataIndex: 'feeType',
      key: 'feeType',
      width: 140,
      render: (feeType: FeeType) => {
        const meta = FEE_TYPE_META[feeType];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Đơn giá/m²',
      key: 'unitPrice',
      width: 130,
      align: 'right',
      render: (_, record) =>
        record.isMandatory ? (
          formatCurrency(record.unitPrice)
        ) : (
          <Tag color="purple">Tự nguyện</Tag>
        ),
    },
    {
      title: 'Thời hạn nộp',
      key: 'duration',
      width: 195,
      render: (_, record) =>
        `${formatDate(record.startDate)} - ${formatDate(record.dueDate)}`,
    },
    {
      title: 'Tiến độ',
      key: 'progress',
      width: 185,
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
      title: 'Đã thu',
      dataIndex: 'totalCollectedAmount',
      key: 'totalCollectedAmount',
      width: 145,
      align: 'right',
      render: (amount: number) => (
        <Text strong style={{ color: '#16a34a' }}>
          {formatCurrency(amount)}
        </Text>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 265,
      align: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            type="primary"
            size="small"
            icon={<DollarOutlined />}
            onClick={() => navigate(`/collections?campaignId=${record.id}`)}
          >
            Thu phí
          </Button>
          <Button
            size="small"
            icon={<FileExcelOutlined />}
            loading={exportingId === record.id}
            onClick={() => handleExportExcel(record.id)}
          >
            Xuất Excel
          </Button>
          {isAdmin && (
            <Popconfirm
              title="Xóa đợt thu này?"
              description="Toàn bộ phiếu thu chưa nộp của đợt sẽ bị xóa."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              disabled={record.paidHouseholds > 0}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={record.paidHouseholds > 0}
              >
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const isAreaBasedSelected =
    watchedFeeType === 'PHI_DICH_VU' || watchedFeeType === 'PHI_QUAN_LY';
  const isParkingSelected = watchedFeeType === 'PHI_GUI_XE';
  const isUtilitySelected =
    watchedFeeType === 'TIEN_DIEN' ||
    watchedFeeType === 'TIEN_NUOC' ||
    watchedFeeType === 'TIEN_INTERNET';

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
          <Select
            allowClear
            placeholder="Tất cả loại phí"
            style={{ width: 220 }}
            options={FEE_TYPE_OPTIONS}
            value={feeTypeFilter}
            onChange={handleFeeTypeFilterChange}
          />

          {isAdmin && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateModal}
            >
              Tạo đợt thu mới
            </Button>
          )}
        </div>

        <Table<CampaignItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1050 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} đợt thu`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Tạo đợt thu mới */}
      <Modal
        title="Tạo đợt thu mới"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText="Tạo đợt thu"
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<CreateCampaignFormValues>
          form={form}
          layout="vertical"
          onFinish={handleCreateSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="Tên đợt thu"
            name="title"
            rules={[
              { required: true, message: 'Vui lòng nhập tên đợt thu' },
              { whitespace: true, message: 'Tên đợt thu không được để trống' },
            ]}
          >
            <Input placeholder="Ví dụ: Phí quản lý chung cư Tháng 12/2026" />
          </Form.Item>

          <Form.Item
            label="Loại khoản thu"
            name="feeType"
            rules={[{ required: true, message: 'Vui lòng chọn loại phí' }]}
          >
            <Select options={FEE_TYPE_OPTIONS} />
          </Form.Item>

          {isAreaBasedSelected && (
            <Form.Item
              label="Đơn giá (đ/m²)"
              name="unitPrice"
              extra="Gợi ý: 7.000 đ/m² với phí quản lý; 2.500 – 16.500 đ/m² với phí dịch vụ"
              rules={[
                { required: true, message: 'Vui lòng nhập đơn giá' },
                {
                  type: 'number',
                  min: 100,
                  message: 'Đơn giá phải lớn hơn hoặc bằng 100 đ/m²',
                },
              ]}
            >
              <InputNumber
                min={100}
                step={500}
                style={{ width: '100%' }}
                formatter={(val) =>
                  val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''
                }
                placeholder="Nhập đơn giá theo m²"
              />
            </Form.Item>
          )}

          {isParkingSelected && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              title="Tính phí gửi xe tự động theo phương tiện đăng ký"
              description="Hệ thống sẽ tự động tính 70.000đ/xe máy và 1.200.000đ/ô tô dựa trên danh sách xe đang hoạt động của từng hộ gia đình."
            />
          )}

          {isUtilitySelected && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              title="Đợt thu hộ theo hóa đơn nhà cung cấp"
              description="Sau khi tạo đợt thu, Ban quản trị chuyển sang màn hình Thu phí để nhập số tiền từng hộ hoặc import file Excel từ nhà cung cấp."
            />
          )}

          <Form.Item
            label="Thời gian thực hiện (Từ ngày - Hạn nộp)"
            name="dateRange"
            rules={[
              {
                required: true,
                message: 'Vui lòng chọn khoảng thời gian thu phí',
              },
            ]}
            style={{ marginBottom: 0 }}
          >
            <RangePicker
              format="DD/MM/YYYY"
              style={{ width: '100%' }}
              placeholder={['Ngày bắt đầu', 'Hạn nộp']}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

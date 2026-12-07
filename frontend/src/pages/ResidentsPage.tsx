import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  AutoComplete,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { householdsApi } from '../api/householdsApi';
import { residentsApi } from '../api/residentsApi';
import type {
  CreateResidentPayload,
  HouseholdItem,
  ResidentItem,
  ResidentStatus,
  UpdateResidentPayload,
  UpdateResidentStatusPayload,
} from '../types/api';
import { formatDate } from '../utils/format';

const { Text } = Typography;

const FLOOR_OPTIONS = Array.from({ length: 30 }, (_, idx) => ({
  value: idx + 1,
  label: `Tầng ${idx + 1}`,
}));

const RESIDENT_STATUS_OPTIONS: Array<{
  value: ResidentStatus;
  label: string;
}> = [
  { value: 'THUONG_TRU', label: 'Thường trú' },
  { value: 'TAM_TRU', label: 'Tạm trú' },
  { value: 'TAM_VANG', label: 'Tạm vắng' },
  { value: 'CHUYEN_DI', label: 'Chuyển đi' },
];

const RESIDENT_STATUS_META: Record<
  ResidentStatus,
  { label: string; color: string }
> = {
  THUONG_TRU: { label: 'Thường trú', color: 'green' },
  TAM_TRU: { label: 'Tạm trú', color: 'blue' },
  TAM_VANG: { label: 'Tạm vắng', color: 'orange' },
  CHUYEN_DI: { label: 'Chuyển đi', color: 'default' },
};

const RELATIONSHIP_SUGGESTIONS = [
  { value: 'Chủ hộ' },
  { value: 'Vợ/Chồng' },
  { value: 'Con' },
  { value: 'Bố/Mẹ' },
  { value: 'Người thuê' },
];

interface ResidentFormValues {
  householdId: number;
  fullName: string;
  dob: Dayjs;
  cccd?: string;
  gender: 'Nam' | 'Nữ';
  relationship: string;
  status: ResidentStatus;
  note?: string;
}

export function ResidentsPage() {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ResidentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<ResidentStatus | undefined>(
    undefined,
  );
  const [floorFilter, setFloorFilter] = useState<number | undefined>(undefined);

  // Modal Thêm mới / Sửa
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [submittingForm, setSubmittingForm] = useState(false);
  const [editingResident, setEditingResident] = useState<ResidentItem | null>(
    null,
  );
  const [households, setHouseholds] = useState<HouseholdItem[]>([]);
  const [householdsLoading, setHouseholdsLoading] = useState(false);
  const [residentForm] = Form.useForm<ResidentFormValues>();

  // Modal Khai báo biến động
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [targetResident, setTargetResident] = useState<ResidentItem | null>(
    null,
  );
  const [statusForm] = Form.useForm<UpdateResidentStatusPayload>();

  const fetchResidents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await residentsApi.getResidents({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        status: statusFilter,
        floor: floorFilter,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, statusFilter, floorFilter]);

  useEffect(() => {
    fetchResidents();
  }, [fetchResidents]);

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

  const handleStatusFilterChange = (value: ResidentStatus | undefined) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleFloorFilterChange = (value: number | undefined) => {
    setFloorFilter(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingResident(null);
    residentForm.resetFields();
    residentForm.setFieldsValue({
      gender: 'Nam',
      status: 'THUONG_TRU',
    });
    setFormModalOpen(true);
    loadHouseholds();
  };

  const openEditModal = (record: ResidentItem) => {
    setEditingResident(record);
    residentForm.setFieldsValue({
      householdId: record.householdId,
      fullName: record.fullName,
      dob: dayjs(record.dob),
      cccd: record.cccd ?? undefined,
      gender: record.gender === 'Nữ' ? 'Nữ' : 'Nam',
      relationship: record.relationship,
      status: record.status,
      note: record.note ?? undefined,
    });
    setFormModalOpen(true);
    loadHouseholds();
  };

  const handleFormSubmit = async (values: ResidentFormValues) => {
    setSubmittingForm(true);
    try {
      const formattedDob = values.dob.format('YYYY-MM-DD');
      const trimmedCccd = values.cccd?.trim();

      if (editingResident) {
        const updatePayload: UpdateResidentPayload = {
          householdId: values.householdId,
          fullName: values.fullName.trim(),
          dob: formattedDob,
          gender: values.gender,
          relationship: values.relationship.trim(),
          status: values.status,
          note: values.note?.trim() || undefined,
          ...(trimmedCccd ? { cccd: trimmedCccd } : {}),
        };
        await residentsApi.updateResident(editingResident.id, updatePayload);
        message.success('Cập nhật hồ sơ nhân khẩu thành công!');
      } else {
        const createPayload: CreateResidentPayload = {
          householdId: values.householdId,
          fullName: values.fullName.trim(),
          dob: formattedDob,
          cccd: trimmedCccd ?? '',
          gender: values.gender,
          relationship: values.relationship.trim(),
          status: values.status,
          ...(values.note?.trim() ? { note: values.note.trim() } : {}),
        };
        await residentsApi.createResident(createPayload);
        message.success('Thêm nhân khẩu mới thành công!');
      }

      setFormModalOpen(false);
      residentForm.resetFields();
      await fetchResidents();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingForm(false);
    }
  };

  const openStatusModal = (record: ResidentItem) => {
    setTargetResident(record);
    statusForm.setFieldsValue({
      status: record.status,
      note: record.note ?? '',
    });
    setStatusModalOpen(true);
  };

  const handleStatusSubmit = async (values: UpdateResidentStatusPayload) => {
    if (!targetResident) return;
    setSubmittingStatus(true);
    try {
      await residentsApi.updateResidentStatus(targetResident.id, {
        status: values.status,
        note: values.note?.trim() ?? '',
      });
      message.success('Cập nhật biến động cư trú thành công!');
      setStatusModalOpen(false);
      statusForm.resetFields();
      await fetchResidents();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await residentsApi.deleteResident(id);
      message.success('Xóa hồ sơ nhân khẩu thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchResidents();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const columns: ColumnsType<ResidentItem> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 170,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 110,
      render: (dob: string) => formatDate(dob),
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 135,
      render: (cccd: string | null) =>
        cccd || <Text type="secondary">Chưa có</Text>,
    },
    {
      title: 'Giới tính',
      dataIndex: 'gender',
      key: 'gender',
      width: 90,
      align: 'center',
    },
    {
      title: 'Căn hộ',
      key: 'household',
      width: 145,
      render: (_, record) =>
        record.household ? (
          <span>
            <Text strong style={{ color: '#1e3a8a' }}>
              {record.household.apartmentCode}
            </Text>{' '}
            <Text type="secondary">(Tầng {record.household.floor})</Text>
          </span>
        ) : (
          '—'
        ),
    },
    {
      title: 'Quan hệ',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 110,
    },
    {
      title: 'Trạng thái cư trú',
      dataIndex: 'status',
      key: 'status',
      width: 135,
      render: (status: ResidentStatus) => {
        const meta = RESIDENT_STATUS_META[status];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Ghi chú biến động',
      dataIndex: 'note',
      key: 'note',
      ellipsis: true,
      render: (note: string | null) => note || '-',
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 245,
      align: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<SwapOutlined />}
            onClick={() => openStatusModal(record)}
          >
            Biến động
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa hồ sơ nhân khẩu này?"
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
        </Space>
      ),
    },
  ];

  const householdOptions = households.map((h) => ({
    value: h.id,
    label: `${h.apartmentCode} - Chủ hộ: ${h.ownerName} (Tầng ${h.floor})`,
  }));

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
              placeholder="Tìm theo họ tên, CCCD hoặc mã căn hộ..."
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
              placeholder="Trạng thái cư trú"
              style={{ width: 170 }}
              options={RESIDENT_STATUS_OPTIONS}
              value={statusFilter}
              onChange={handleStatusFilterChange}
            />
            <Select
              allowClear
              placeholder="Lọc theo tầng"
              style={{ width: 150 }}
              options={FLOOR_OPTIONS}
              value={floorFilter}
              onChange={handleFloorFilterChange}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Thêm nhân khẩu
          </Button>
        </div>

        <Table<ResidentItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1150 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} nhân khẩu`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Thêm mới / Cập nhật nhân khẩu */}
      <Modal
        title={
          editingResident
            ? `Cập nhật nhân khẩu: ${editingResident.fullName}`
            : 'Thêm nhân khẩu mới'
        }
        open={formModalOpen}
        onCancel={() => setFormModalOpen(false)}
        onOk={() => residentForm.submit()}
        okText={editingResident ? 'Lưu cập nhật' : 'Thêm mới'}
        cancelText="Hủy"
        confirmLoading={submittingForm}
        width={600}
        destroyOnHidden
      >
        <Form<ResidentFormValues>
          form={residentForm}
          layout="vertical"
          onFinish={handleFormSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="Hộ gia đình / Căn hộ"
            name="householdId"
            rules={[{ required: true, message: 'Vui lòng chọn căn hộ' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              loading={householdsLoading}
              placeholder="Chọn hoặc gõ mã căn hộ..."
              options={householdOptions}
            />
          </Form.Item>

          <Space size={16} style={{ display: 'flex' }}>
            <Form.Item
              label="Họ và tên"
              name="fullName"
              style={{ flex: 2 }}
              rules={[
                { required: true, message: 'Vui lòng nhập họ và tên' },
                { whitespace: true, message: 'Họ và tên không được để trống' },
              ]}
            >
              <Input placeholder="Ví dụ: Nguyễn Văn A" />
            </Form.Item>

            <Form.Item
              label="Ngày sinh"
              name="dob"
              style={{ flex: 1 }}
              rules={[{ required: true, message: 'Vui lòng chọn ngày sinh' }]}
            >
              <DatePicker
                format="DD/MM/YYYY"
                style={{ width: '100%' }}
                placeholder="DD/MM/YYYY"
              />
            </Form.Item>
          </Space>

          <Space size={16} style={{ display: 'flex' }}>
            <Form.Item
              label="Số CCCD (12 chữ số)"
              name="cccd"
              style={{ flex: 1 }}
              rules={[
                {
                  required: !editingResident || Boolean(editingResident.cccd),
                  message: 'Vui lòng nhập số CCCD',
                },
                {
                  pattern: /^\d{12}$/,
                  message: 'Số CCCD phải gồm đúng 12 chữ số',
                },
              ]}
            >
              <Input maxLength={12} placeholder="Ví dụ: 001090012345" />
            </Form.Item>

            <Form.Item
              label="Giới tính"
              name="gender"
              style={{ flex: 1 }}
              rules={[{ required: true, message: 'Vui lòng chọn giới tính' }]}
            >
              <Select
                options={[
                  { value: 'Nam', label: 'Nam' },
                  { value: 'Nữ', label: 'Nữ' },
                ]}
              />
            </Form.Item>
          </Space>

          <Space size={16} style={{ display: 'flex' }}>
            <Form.Item
              label="Quan hệ với chủ hộ"
              name="relationship"
              style={{ flex: 1 }}
              rules={[
                { required: true, message: 'Vui lòng nhập quan hệ với chủ hộ' },
              ]}
            >
              <AutoComplete
                options={RELATIONSHIP_SUGGESTIONS}
                placeholder="Chủ hộ, Vợ/Chồng, Con, Người thuê..."
              />
            </Form.Item>

            <Form.Item
              label="Trạng thái cư trú"
              name="status"
              style={{ flex: 1 }}
            >
              <Select options={RESIDENT_STATUS_OPTIONS} />
            </Form.Item>
          </Space>

          <Form.Item label="Ghi chú" name="note" style={{ marginBottom: 0 }}>
            <Input.TextArea
              rows={2}
              placeholder="Ghi chú thêm (không bắt buộc)"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Khai báo biến động */}
      <Modal
        title="Khai báo biến động cư trú"
        open={statusModalOpen}
        onCancel={() => setStatusModalOpen(false)}
        onOk={() => statusForm.submit()}
        okText="Xác nhận biến động"
        cancelText="Hủy"
        confirmLoading={submittingStatus}
        destroyOnHidden
      >
        {targetResident && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '10px 14px',
              marginBottom: 16,
              marginTop: 8,
            }}
          >
            <div>
              <Text type="secondary">Nhân khẩu: </Text>
              <Text strong>{targetResident.fullName}</Text>
            </div>
            <div>
              <Text type="secondary">Căn hộ đang ở: </Text>
              <Text strong style={{ color: '#1e3a8a' }}>
                {targetResident.household
                  ? `${targetResident.household.apartmentCode} (Tầng ${targetResident.household.floor})`
                  : '—'}
              </Text>
            </div>
          </div>
        )}

        <Form<UpdateResidentStatusPayload>
          form={statusForm}
          layout="vertical"
          onFinish={handleStatusSubmit}
          requiredMark={false}
        >
          <Form.Item
            label="Trạng thái cư trú mới"
            name="status"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái mới' }]}
          >
            <Select options={RESIDENT_STATUS_OPTIONS} />
          </Form.Item>

          <Form.Item
            label="Ghi chú lý do biến động"
            name="note"
            style={{ marginBottom: 0 }}
          >
            <Input.TextArea
              rows={3}
              placeholder="Nhập lý do tạm trú, tạm vắng hoặc địa chỉ nơi chuyển đến..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

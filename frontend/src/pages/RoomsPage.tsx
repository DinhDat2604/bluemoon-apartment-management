import {
  ApartmentOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useRef, useState } from 'react';
import { roomsApi } from '../api/roomsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateRoomPayload,
  Room,
  RoomStatus,
  UpdateRoomPayload,
} from '../types/api';
import { formatCurrency } from '../utils/format';

const { Text } = Typography;

type StatusFilterValue = 'ALL' | RoomStatus;

const ROOM_STATUS_OPTIONS: Array<{ value: RoomStatus; label: string }> = [
  { value: 'CON_TRONG', label: 'Còn trống' },
  { value: 'DA_CHO_THUE', label: 'Đã cho thuê' },
];

interface RoomFormValues {
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number;
  status: RoomStatus;
}

export function RoomsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Room[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('ALL');
  const debounceRef = useRef<number | null>(null);

  // Thống kê nhanh
  const [totalRooms, setTotalRooms] = useState(0);
  const [availableCount, setAvailableCount] = useState(0);
  const [rentedCount, setRentedCount] = useState(0);

  // Modal Thêm / Sửa phòng
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [form] = Form.useForm<RoomFormValues>();

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await roomsApi.getRooms({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setItems(res.items);
      setTotal(res.total ?? res.meta.total);
      setTotalRooms(res.totalRooms ?? 0);
      setAvailableCount(res.availableCount ?? 0);
      setRentedCount(res.rentedCount ?? 0);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, statusFilter]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setKeyword(value);
      setPage(1);
    }, 350);
  };

  const handleSearchImmediate = (value: string) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    setSearchInput(value);
    setKeyword(value);
    setPage(1);
  };

  const handleStatusFilterChange = (value: StatusFilterValue) => {
    setStatusFilter(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingRoom(null);
    form.resetFields();
    form.setFieldsValue({
      floor: 1,
      basePrice: 3000000,
      status: 'CON_TRONG',
    });
    setModalOpen(true);
  };

  const openEditModal = (record: Room) => {
    setEditingRoom(record);
    form.setFieldsValue({
      roomCode: record.roomCode,
      address: record.address,
      floor: record.floor,
      basePrice: Number(record.basePrice),
      status: record.status,
    });
    setModalOpen(true);
  };

  const handleModalSubmit = async (values: RoomFormValues) => {
    setSubmitting(true);
    try {
      if (editingRoom) {
        const payload: UpdateRoomPayload = {
          roomCode: values.roomCode.trim().toUpperCase(),
          address: values.address.trim(),
          floor: Number(values.floor),
          basePrice: Number(values.basePrice),
          status: values.status,
        };
        await roomsApi.updateRoom(editingRoom.id, payload);
        message.success('Cập nhật thông tin phòng thành công!');
      } else {
        const payload: CreateRoomPayload = {
          roomCode: values.roomCode.trim().toUpperCase(),
          address: values.address.trim(),
          floor: Number(values.floor),
          basePrice: Number(values.basePrice),
          status: values.status,
        };
        await roomsApi.createRoom(payload);
        message.success('Thêm phòng mới thành công!');
      }

      setModalOpen(false);
      form.resetFields();
      await fetchRooms();
    } catch {
      // Lỗi từ Backend (VD: 409 trùng mã phòng) đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await roomsApi.deleteRoom(id);
      message.success('Xóa phòng thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchRooms();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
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

  const columns: ColumnsType<Room> = [
    {
      title: 'Mã phòng',
      dataIndex: 'roomCode',
      key: 'roomCode',
      width: 130,
      render: (code: string) => (
        <Text
          strong
          className="tabular-nums"
          style={{ color: '#1E3A8A', fontSize: 14 }}
        >
          {code}
        </Text>
      ),
    },
    {
      title: 'Địa chỉ',
      dataIndex: 'address',
      key: 'address',
      render: (address: string) => <Text>{address}</Text>,
    },
    {
      title: 'Tầng',
      dataIndex: 'floor',
      key: 'floor',
      width: 105,
      align: 'center',
      render: (floor: number) => (
        <Text className="tabular-nums">Tầng {floor}</Text>
      ),
    },
    {
      title: 'Giá cơ bản',
      dataIndex: 'basePrice',
      key: 'basePrice',
      width: 165,
      align: 'right',
      render: (price: number | string) => (
        <Text strong className="tabular-nums" style={{ color: '#0F172A' }}>
          {formatCurrency(Number(price))}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 145,
      align: 'center',
      render: (status: RoomStatus) =>
        status === 'CON_TRONG' ? (
          <Tag
            variant="filled"
            style={{
              backgroundColor: '#ECFDF5',
              color: '#047857',
              fontWeight: 600,
            }}
          >
            Còn trống
          </Tag>
        ) : (
          <Tag
            variant="filled"
            style={{
              backgroundColor: '#FFF7ED',
              color: '#C2410C',
              fontWeight: 600,
            }}
          >
            Đã cho thuê
          </Tag>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: isAdmin ? 170 : 95,
      align: 'right',
      render: (_, record) => (
        <Space size={6}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>

          {isAdmin &&
            (record.status === 'DA_CHO_THUE' ? (
              <Tooltip title="Chuyển trạng thái về Còn trống trước khi xóa">
                <Button size="small" danger icon={<DeleteOutlined />} disabled>
                  Xóa
                </Button>
              </Tooltip>
            ) : (
              <Popconfirm
                title="Bạn có chắc chắn muốn xóa phòng này không?"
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
            ))}
        </Space>
      ),
    },
  ];

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* Hàng 3 thẻ thống kê nhanh */}
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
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
                value={totalRooms}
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
              Tổng quỹ phòng đang quản lý
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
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
                value={availableCount}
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
              Sẵn sàng bàn giao &amp; cho thuê
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card className="kpi-card" style={{ borderRadius: 14, height: '100%' }}>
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
                value={rentedCount}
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
              Đang có khách thuê sử dụng
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Bảng danh sách & Thanh công cụ */}
      <Card>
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
              placeholder="Tìm theo mã phòng hoặc địa chỉ..."
              style={{ width: 290 }}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />
            <Segmented<StatusFilterValue>
              options={[
                { label: 'Tất cả', value: 'ALL' },
                { label: 'Còn trống', value: 'CON_TRONG' },
                { label: 'Đã cho thuê', value: 'DA_CHO_THUE' },
              ]}
              value={statusFilter}
              onChange={handleStatusFilterChange}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Thêm phòng mới
          </Button>
        </div>

        <Table<Room>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 820 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} phòng`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Thêm mới / Chỉnh sửa thông tin phòng */}
      <Modal
        title={editingRoom ? 'Cập nhật thông tin phòng' : 'Thêm phòng mới'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingRoom ? 'Lưu thay đổi' : 'Thêm phòng'}
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<RoomFormValues>
          form={form}
          layout="vertical"
          onFinish={handleModalSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            label="Mã phòng"
            name="roomCode"
            rules={[
              { required: true, message: 'Vui lòng nhập mã phòng' },
              {
                whitespace: true,
                message: 'Mã phòng không được chỉ chứa khoảng trắng',
              },
            ]}
          >
            <Input placeholder="VD: P101, B205..." />
          </Form.Item>

          <Form.Item
            label="Địa chỉ"
            name="address"
            rules={[
              { required: true, message: 'Vui lòng nhập địa chỉ cơ sở' },
              {
                whitespace: true,
                message: 'Địa chỉ không được chỉ chứa khoảng trắng',
              },
            ]}
          >
            <Input placeholder="VD: Cơ sở 1 - Tòa A BlueMoon" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Tầng"
                name="floor"
                rules={[{ required: true, message: 'Vui lòng nhập tầng' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  precision={0}
                  placeholder="VD: 1"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Trạng thái"
                name="status"
                rules={[
                  { required: true, message: 'Vui lòng chọn trạng thái' },
                ]}
              >
                <Select options={ROOM_STATUS_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Giá cơ bản (VNĐ/tháng)"
            name="basePrice"
            rules={[
              { required: true, message: 'Vui lòng nhập giá thuê cơ bản' },
            ]}
          >
            <InputNumber<number>
              min={0}
              step={100000}
              style={{ width: '100%' }}
              formatter={(value) =>
                value !== undefined && value !== null
                  ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                  : ''
              }
              parser={(value) => Number((value ?? '').replace(/,/g, ''))}
              placeholder="VD: 3,500,000"
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

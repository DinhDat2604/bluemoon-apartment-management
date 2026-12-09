import {
  ApartmentOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  PhoneOutlined,
  PlusOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  Badge,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomsApi } from '../api/roomsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateRoomPayload,
  Room,
  RoomActiveTenantItem,
  RoomStatus,
  UpdateRoomPayload,
  VisualMapAddressBlock,
  VisualMapRoomItem,
} from '../types/api';
import { formatCurrency, formatDate } from '../utils/format';

const { Text, Title } = Typography;

type StatusFilterValue = 'ALL' | RoomStatus;
type ViewMode = 'VISUAL_MAP' | 'TABLE';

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
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  // Chế độ xem: Sơ đồ trực quan / Danh sách bảng
  const [viewMode, setViewMode] = useState<ViewMode>('VISUAL_MAP');

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Room[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Dữ liệu sơ đồ trực quan (FT-12)
  const [mapLoading, setMapLoading] = useState(false);
  const [visualBlocks, setVisualBlocks] = useState<VisualMapAddressBlock[]>([]);
  const [addressFilter, setAddressFilter] = useState<string | undefined>(
    undefined,
  );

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

  // Drawer Chi tiết phòng khi bấm vào thẻ phòng / mã phòng
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selectedRoomDetail, setSelectedRoomDetail] = useState<Room | null>(
    null,
  );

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

  const fetchVisualMap = useCallback(async () => {
    setMapLoading(true);
    try {
      const data = await roomsApi.getVisualMap({
        address: addressFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setVisualBlocks(data);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setMapLoading(false);
    }
  }, [addressFilter, statusFilter]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    if (viewMode === 'VISUAL_MAP') {
      fetchVisualMap();
    }
  }, [viewMode, fetchVisualMap]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const refreshAll = async () => {
    await Promise.all([
      fetchRooms(),
      viewMode === 'VISUAL_MAP' ? fetchVisualMap() : Promise.resolve(),
    ]);
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setKeyword(value);
      setPage(1);
    }, 300);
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

  const openRoomDetailDrawer = async (roomId: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setSelectedRoomDetail(null);
    try {
      const detail = await roomsApi.getRoomDetail(roomId);
      setSelectedRoomDetail(detail);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setDrawerLoading(false);
    }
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
        if (selectedRoomDetail?.id === editingRoom.id && drawerOpen) {
          openRoomDetailDrawer(editingRoom.id);
        }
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
      await refreshAll();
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
        await refreshAll();
      }
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const addressOptions = useMemo(() => {
    const set = new Set<string>();
    visualBlocks.forEach((b) => set.add(b.address));
    items.forEach((r) => set.add(r.address));
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, 'vi'))
      .map((addr) => ({ value: addr, label: addr }));
  }, [visualBlocks, items]);

  // Lọc thêm theo keyword (mã phòng / địa chỉ / tên người thuê chính) trên Sơ đồ trực quan
  const filteredVisualBlocks = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return visualBlocks;

    return visualBlocks
      .map((block) => {
        const addressMatched = block.address.toLowerCase().includes(q);
        const filteredFloors = block.floors
          .map((floorGroup) => {
            const matchedRooms = floorGroup.rooms.filter(
              (r) =>
                addressMatched ||
                r.roomCode.toLowerCase().includes(q) ||
                (r.primaryTenant?.fullName.toLowerCase().includes(q) ?? false),
            );
            return { ...floorGroup, rooms: matchedRooms };
          })
          .filter((fg) => fg.rooms.length > 0);

        const flatRooms = filteredFloors.flatMap((fg) => fg.rooms);
        return {
          ...block,
          totalRooms: flatRooms.length,
          availableCount: flatRooms.filter((r) => r.status === 'CON_TRONG')
            .length,
          rentedCount: flatRooms.filter((r) => r.status === 'DA_CHO_THUE')
            .length,
          floors: filteredFloors,
        };
      })
      .filter((b) => b.floors.length > 0);
  }, [visualBlocks, keyword]);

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
      width: 115,
      render: (code: string, record) => (
        <Button
          type="link"
          style={{ padding: 0, fontWeight: 700, color: '#1E3A8A' }}
          className="tabular-nums"
          onClick={() => openRoomDetailDrawer(record.id)}
        >
          {code}
        </Button>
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
      width: 90,
      align: 'center',
      render: (floor: number) => (
        <Text className="tabular-nums">Tầng {floor}</Text>
      ),
    },
    {
      title: 'Người thuê chính',
      key: 'primaryTenant',
      width: 195,
      render: (_, record) =>
        record.primaryTenant ? (
          <Space orientation="vertical" size={0}>
            <Text strong>{record.primaryTenant.fullName}</Text>
            <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
              {record.primaryTenant.phone}
            </Text>
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Số người ở',
      key: 'activeTenantsCount',
      width: 115,
      align: 'center',
      render: (_, record) => (
        <Badge
          count={record.activeTenantsCount ?? 0}
          showZero
          color={(record.activeTenantsCount ?? 0) > 0 ? '#1E3A8A' : '#94A3B8'}
        />
      ),
    },
    {
      title: 'Giá cơ bản',
      dataIndex: 'basePrice',
      key: 'basePrice',
      width: 145,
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
      width: 135,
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
      width: isAdmin ? 165 : 90,
      align: 'right',
      render: (_, record) => {
        const cannotDelete =
          record.status === 'DA_CHO_THUE' ||
          (record.activeTenantsCount ?? 0) > 0;

        return (
          <Space size={6}>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            >
              Sửa
            </Button>

            {isAdmin &&
              (cannotDelete ? (
                <Tooltip title="Chuyển trạng thái về Còn trống trước khi xóa">
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled
                  >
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
        );
      },
    },
  ];

  const drawerTenantColumns: ColumnsType<RoomActiveTenantItem> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, record) => (
        <Space size={6}>
          <Text strong>{name}</Text>
          {record.isPrimary ? (
            <Tag color="green">Người thuê chính</Tag>
          ) : (
            <Tag color="default">Ở cùng</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (cccd: string) => <Text className="tabular-nums">{cccd}</Text>,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone: string) => <Text className="tabular-nums">{phone}</Text>,
    },
    {
      title: 'Bắt đầu ở',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 105,
      render: (val: string) => formatDate(val),
    },
  ];

  const renderRoomTile = (room: VisualMapRoomItem) => {
    const isAvailable = room.status === 'CON_TRONG';
    return (
      <div
        key={room.id}
        className="kpi-card"
        onClick={() => openRoomDetailDrawer(room.id)}
        style={{
          cursor: 'pointer',
          borderRadius: 12,
          padding: 14,
          backgroundColor: isAvailable ? '#ECFDF5' : '#EFF6FF',
          border: `1px solid ${isAvailable ? '#A7F3D0' : '#BFDBFE'}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 10,
          minHeight: 132,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Text
            strong
            className="tabular-nums"
            style={{
              fontSize: 16,
              color: isAvailable ? '#065F46' : '#1E3A8A',
            }}
          >
            {room.roomCode}
          </Text>
          {isAvailable ? (
            <Tag
              variant="filled"
              style={{
                backgroundColor: '#D1FAE5',
                color: '#047857',
                fontWeight: 600,
                marginInlineEnd: 0,
              }}
            >
              Còn trống
            </Tag>
          ) : (
            <Tag
              variant="filled"
              style={{
                backgroundColor: '#DBEAFE',
                color: '#1D4ED8',
                fontWeight: 600,
                marginInlineEnd: 0,
              }}
            >
              Đã cho thuê
            </Tag>
          )}
        </div>

        <div style={{ flex: 1 }}>
          {isAvailable ? (
            <Text style={{ fontSize: 13, color: '#047857' }}>
              Phòng trống sẵn sàng bàn giao
            </Text>
          ) : (
            <Space orientation="vertical" size={2} style={{ width: '100%' }}>
              <Space size={6}>
                <UserOutlined style={{ color: '#1E3A8A', fontSize: 12 }} />
                <Text strong style={{ fontSize: 13, color: '#0F172A' }}>
                  {room.primaryTenant?.fullName ?? 'Đang cập nhật'}
                </Text>
              </Space>
              <Space size={6}>
                <TeamOutlined style={{ color: '#64748B', fontSize: 12 }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {room.activeTenantsCount} người ở
                </Text>
              </Space>
            </Space>
          )}
        </div>

        <div
          style={{
            borderTop: `1px dashed ${isAvailable ? '#A7F3D0' : '#BFDBFE'}`,
            paddingTop: 8,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text
            strong
            className="tabular-nums"
            style={{
              fontSize: 13,
              color: isAvailable ? '#047857' : '#1E3A8A',
            }}
          >
            {formatCurrency(Number(room.basePrice))}
          </Text>
          {room.primaryTenant?.phone && (
            <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
              <PhoneOutlined /> {room.primaryTenant.phone}
            </Text>
          )}
        </div>
      </div>
    );
  };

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

      {/* Thanh công cụ chung */}
      <Card>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Space wrap size={12}>
            <Segmented<ViewMode>
              options={[
                {
                  label: 'Sơ đồ trực quan',
                  value: 'VISUAL_MAP',
                  icon: <AppstoreOutlined />,
                },
                {
                  label: 'Danh sách bảng',
                  value: 'TABLE',
                  icon: <UnorderedListOutlined />,
                },
              ]}
              value={viewMode}
              onChange={(val) => setViewMode(val)}
            />

            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm mã phòng, địa chỉ..."
              style={{ width: 250 }}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            {viewMode === 'VISUAL_MAP' && (
              <Select
                allowClear
                placeholder="Lọc theo cơ sở"
                style={{ width: 240 }}
                options={addressOptions}
                value={addressFilter}
                onChange={(val) => setAddressFilter(val)}
              />
            )}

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

        {/* Chế độ Danh sách bảng */}
        {viewMode === 'TABLE' && (
          <div style={{ marginTop: 16 }}>
            <Table<Room>
              rowKey="id"
              columns={columns}
              dataSource={items}
              loading={loading}
              scroll={{ x: 980 }}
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
          </div>
        )}
      </Card>

      {/* Chế độ Sơ đồ trực quan theo Cơ sở / Tầng (FT-12) */}
      {viewMode === 'VISUAL_MAP' &&
        (mapLoading ? (
          <Card>
            <div style={{ textAlign: 'center', padding: 48 }}>
              <Spin size="large" />
            </div>
          </Card>
        ) : filteredVisualBlocks.length === 0 ? (
          <Card>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Không tìm thấy phòng phù hợp bộ lọc"
            />
          </Card>
        ) : (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            {filteredVisualBlocks.map((block) => (
              <Card
                key={block.address}
                title={
                  <Space wrap size={10}>
                    <ApartmentOutlined style={{ color: '#1E3A8A' }} />
                    <span>{block.address}</span>
                  </Space>
                }
                extra={
                  <Space size={8} wrap>
                    <Tag color="blue">Tổng: {block.totalRooms} phòng</Tag>
                    <Tag color="green">Còn trống: {block.availableCount}</Tag>
                    <Tag color="orange">Đã thuê: {block.rentedCount}</Tag>
                  </Space>
                }
              >
                <Space orientation="vertical" size={18} style={{ width: '100%' }}>
                  {block.floors.map((floorGroup) => (
                    <div key={`${block.address}-floor-${floorGroup.floor}`}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 10,
                        }}
                      >
                        <Tag
                          color="geekblue"
                          style={{ fontWeight: 700, marginInlineEnd: 0 }}
                        >
                          Tầng {floorGroup.floor}
                        </Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          ({floorGroup.rooms.length} phòng)
                        </Text>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            'repeat(auto-fill, minmax(220px, 1fr))',
                          gap: 14,
                        }}
                      >
                        {floorGroup.rooms.map((room) => renderRoomTile(room))}
                      </div>
                    </div>
                  ))}
                </Space>
              </Card>
            ))}
          </Space>
        ))}

      {/* Drawer Chi tiết phòng khi bấm vào sơ đồ / bảng */}
      <Drawer
        title={
          selectedRoomDetail
            ? `Chi tiết Phòng ${selectedRoomDetail.roomCode}`
            : 'Chi tiết phòng'
        }
        width={680}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          selectedRoomDetail && (
            <Space>
              <Button
                icon={<EditOutlined />}
                onClick={() => openEditModal(selectedRoomDetail)}
              >
                Sửa phòng
              </Button>
              <Button
                type="primary"
                icon={<UserAddOutlined />}
                onClick={() => {
                  setDrawerOpen(false);
                  navigate(`/tenants?roomId=${selectedRoomDetail.id}&action=create`);
                }}
              >
                Thêm khách thuê
              </Button>
            </Space>
          )
        }
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : selectedRoomDetail ? (
          <Space orientation="vertical" size={18} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã phòng">
                <Text strong style={{ color: '#1E3A8A' }}>
                  {selectedRoomDetail.roomCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                {selectedRoomDetail.status === 'CON_TRONG' ? (
                  <Tag color="green">Còn trống</Tag>
                ) : (
                  <Tag color="orange">Đã cho thuê</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ cơ sở" span={2}>
                {selectedRoomDetail.address}
              </Descriptions.Item>
              <Descriptions.Item label="Tầng">
                Tầng {selectedRoomDetail.floor}
              </Descriptions.Item>
              <Descriptions.Item label="Giá thuê cơ bản">
                <Text strong style={{ color: '#059669' }}>
                  {formatCurrency(Number(selectedRoomDetail.basePrice))}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Title level={5} style={{ marginBottom: 12, color: '#0F172A' }}>
                Danh sách khách đang cư trú (
                {selectedRoomDetail.activeTenants?.length ?? 0})
              </Title>
              <Table<RoomActiveTenantItem>
                rowKey="id"
                columns={drawerTenantColumns}
                dataSource={selectedRoomDetail.activeTenants ?? []}
                pagination={false}
                size="small"
                locale={{
                  emptyText: 'Phòng hiện còn trống, chưa có khách thuê.',
                }}
              />
            </div>
          </Space>
        ) : null}
      </Drawer>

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
            <Input placeholder="VD: Cơ sở 1 - 12 Nguyễn Trãi, Thanh Xuân" />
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

import {
  ApartmentOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  HomeOutlined,
  KeyOutlined,
  PlusOutlined,
  TeamOutlined,
  UnorderedListOutlined,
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
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apartmentsApi } from '../api/apartmentsApi';
import { useAuth } from '../context/AuthContext';
import type {
  Apartment,
  ApartmentDetail,
  ApartmentResidentSummary,
  ApartmentStatus,
  CreateApartmentPayload,
  UpdateApartmentPayload,
  VisualMapResponse,
} from '../types/api';
import { formatCurrency, formatDate } from '../utils/format';

const { Title, Text } = Typography;

type ViewMode = 'visual' | 'table';
type FloorCluster = 'ALL' | '1-10' | '11-20' | '21-30';

interface ApartmentFormValues {
  apartmentCode: string;
  floor: number;
  area: number;
  status: ApartmentStatus;
  note?: string;
}

const STATUS_META: Record<
  ApartmentStatus,
  { label: string; color: string; bg: string; border: string; text: string }
> = {
  TRONG: {
    label: 'Trống',
    color: 'green',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    text: '#047857',
  },
  CHINH_CHU: {
    label: 'Chính chủ',
    color: 'blue',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1E3A8A',
  },
  CHO_THUE: {
    label: 'Cho thuê',
    color: 'orange',
    bg: '#FFF7ED',
    border: '#FED7AA',
    text: '#C2410C',
  },
};

const FLOOR_CLUSTER_RANGE: Record<
  FloorCluster,
  { floorFrom?: number; floorTo?: number }
> = {
  ALL: { floorFrom: 1, floorTo: 30 },
  '1-10': { floorFrom: 1, floorTo: 10 },
  '11-20': { floorFrom: 11, floorTo: 20 },
  '21-30': { floorFrom: 21, floorTo: 30 },
};

export function ApartmentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<ViewMode>('visual');

  // State cho bảng phân trang
  const [tableLoading, setTableLoading] = useState(true);
  const [items, setItems] = useState<Apartment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [tableFloorFilter, setTableFloorFilter] = useState<number | undefined>(
    undefined,
  );

  // Thống kê nhanh
  const [totalApartments, setTotalApartments] = useState(0);
  const [emptyCount, setEmptyCount] = useState(0);
  const [ownerOccupiedCount, setOwnerOccupiedCount] = useState(0);
  const [rentedCount, setRentedCount] = useState(0);

  // Bộ lọc chung & Sơ đồ 30 tầng
  const [floorCluster, setFloorCluster] = useState<FloorCluster>('ALL');
  const [statusFilter, setStatusFilter] = useState<ApartmentStatus | undefined>(
    undefined,
  );
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const debounceRef = useRef<number | null>(null);

  const [visualLoading, setVisualLoading] = useState(true);
  const [visualData, setVisualData] = useState<VisualMapResponse | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Modal Thêm / Sửa căn hộ
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingApartment, setEditingApartment] = useState<Apartment | null>(
    null,
  );
  const [form] = Form.useForm<ApartmentFormValues>();

  // Drawer Chi tiết căn hộ
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<ApartmentDetail | null>(
    null,
  );

  useEffect(() => {
    let isMounted = true;
    apartmentsApi
      .getApartments({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        floor: tableFloorFilter,
        status: statusFilter,
      })
      .then((res) => {
        if (!isMounted) return;
        setItems(res.items);
        setTotal(res.meta.total);
        setTotalApartments(res.totalApartments);
        setEmptyCount(res.emptyCount);
        setOwnerOccupiedCount(res.ownerOccupiedCount);
        setRentedCount(res.rentedCount);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) setTableLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, limit, keyword, tableFloorFilter, statusFilter, refreshTick]);

  useEffect(() => {
    let isMounted = true;
    const range = FLOOR_CLUSTER_RANGE[floorCluster];
    apartmentsApi
      .getVisualMap({
        floorFrom: range.floorFrom,
        floorTo: range.floorTo,
        status: statusFilter,
        keyword: keyword.trim() || undefined,
      })
      .then((res) => {
        if (isMounted) setVisualData(res);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua interceptor
      })
      .finally(() => {
        if (isMounted) setVisualLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [floorCluster, statusFilter, keyword, refreshTick]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const triggerReload = () => {
    setTableLoading(true);
    setVisualLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setVisualLoading(true);
      setTableLoading(true);
      setKeyword(val);
      setPage(1);
    }, 300);
  };

  const handleSearchImmediate = (val: string) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    setSearchInput(val);
    setVisualLoading(true);
    setTableLoading(true);
    setKeyword(val);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingApartment(null);
    form.resetFields();
    form.setFieldsValue({
      floor: 1,
      area: 72,
      status: 'TRONG',
    });
    setModalOpen(true);
  };

  const openEditModal = (record: Apartment) => {
    setEditingApartment(record);
    form.setFieldsValue({
      apartmentCode: record.apartmentCode,
      floor: record.floor,
      area: Number(record.area),
      status: record.status,
      note: record.note ?? undefined,
    });
    setModalOpen(true);
  };

  const openApartmentDrawer = async (apartmentId: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setSelectedDetail(null);
    try {
      const detail = await apartmentsApi.getApartmentDetail(apartmentId);
      setSelectedDetail(detail);
    } catch {
      // Lỗi đã xử lý qua interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleSubmit = async (values: ApartmentFormValues) => {
    setSubmitting(true);
    try {
      if (editingApartment) {
        const payload: UpdateApartmentPayload = {
          apartmentCode: values.apartmentCode.trim().toUpperCase(),
          floor: values.floor,
          area: Number(values.area),
          status: values.status,
          note: values.note?.trim() || undefined,
        };
        await apartmentsApi.updateApartment(editingApartment.id, payload);
        message.success('Cập nhật căn hộ thành công!');
      } else {
        const payload: CreateApartmentPayload = {
          apartmentCode: values.apartmentCode.trim().toUpperCase(),
          floor: values.floor,
          area: Number(values.area),
          status: values.status,
          note: values.note?.trim() || undefined,
        };
        await apartmentsApi.createApartment(payload);
        message.success('Thêm căn hộ mới thành công!');
      }
      setModalOpen(false);
      form.resetFields();
      triggerReload();
    } catch {
      // Lỗi đã được hiển thị qua interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apartmentsApi.deleteApartment(id);
      message.success('Xóa căn hộ thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      }
      triggerReload();
    } catch {
      // Lỗi đã được hiển thị qua interceptor
    }
  };

  const floorFilterOptions = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        value: i + 1,
        label: `Tầng ${i + 1}`,
      })),
    [],
  );

  const tableColumns: ColumnsType<Apartment> = [
    {
      title: 'Mã căn hộ',
      dataIndex: 'apartmentCode',
      key: 'apartmentCode',
      width: 120,
      render: (code: string, record) => (
        <Button
          type="link"
          style={{ padding: 0, fontWeight: 700, color: '#1E3A8A' }}
          className="tabular-nums"
          onClick={() => openApartmentDrawer(record.id)}
        >
          {code}
        </Button>
      ),
    },
    {
      title: 'Tầng',
      dataIndex: 'floor',
      key: 'floor',
      width: 95,
      align: 'center',
      render: (floor: number) => (
        <Tag color="default" className="tabular-nums">
          Tầng {floor}
        </Tag>
      ),
    },
    {
      title: 'Diện tích',
      dataIndex: 'area',
      key: 'area',
      width: 115,
      align: 'right',
      render: (area: number | string) => (
        <Text strong className="tabular-nums">
          {Number(area)} m²
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      align: 'center',
      render: (status: ApartmentStatus) => (
        <Tag color={STATUS_META[status].color}>{STATUS_META[status].label}</Tag>
      ),
    },
    {
      title: 'Hộ gia đình / Chủ hộ',
      key: 'household',
      width: 240,
      render: (_, record) =>
        record.household ? (
          <div>
            <Text strong>{record.household.headName}</Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
                {record.household.householdCode} · {record.household.phone}
              </Text>
            </div>
          </div>
        ) : (
          <Text type="secondary">Chưa có hộ gia đình</Text>
        ),
    },
    {
      title: 'Nhân khẩu',
      dataIndex: 'activeResidentsCount',
      key: 'activeResidentsCount',
      width: 110,
      align: 'center',
      render: (count: number) => (
        <Badge
          count={count}
          showZero
          color={count > 0 ? '#1E3A8A' : '#94A3B8'}
        />
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      ellipsis: true,
      render: (note: string | null) =>
        note ? <Text type="secondary">{note}</Text> : '—',
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 175,
      align: 'right',
      fixed: 'right',
      render: (_, record) => (
        <Space size={6}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          >
            Sửa
          </Button>
          {isAdmin && (
            <Popconfirm
              title={`Xóa căn hộ ${record.apartmentCode}?`}
              description="Chỉ xóa được căn hộ chưa gắn hộ gia đình và chưa có hóa đơn."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              disabled={Boolean(record.household)}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={Boolean(record.household)}
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const drawerResidentColumns: ColumnsType<ApartmentResidentSummary> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, r) => (
        <Space size={6}>
          <Text strong>{name}</Text>
          {r.isHead && <Tag color="blue">Chủ hộ</Tag>}
        </Space>
      ),
    },
    {
      title: 'Quan hệ',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 110,
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (cccd: string) => <Text className="tabular-nums">{cccd}</Text>,
    },
    {
      title: 'Cư trú',
      dataIndex: 'residenceType',
      key: 'residenceType',
      width: 110,
      render: (type: ApartmentResidentSummary['residenceType']) =>
        type === 'THUONG_TRU' ? (
          <Tag color="blue">Thường trú</Tag>
        ) : (
          <Tag color="orange">Tạm trú</Tag>
        ),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 115,
      render: (p: string | null) => (
        <Text className="tabular-nums">{p || '—'}</Text>
      ),
    },
  ];

  const iconBoxStyle = (bg: string, color: string) => ({
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: bg,
    color,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 19,
    flexShrink: 0,
  });

  const visualFloors = visualData?.floors ?? [];

  return (
    <Space orientation="vertical" size={18} style={{ width: '100%' }}>
      {/* 4 Thẻ thống kê nhanh */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <ApartmentOutlined />
              </div>
              <Statistic
                title="Tổng căn hộ"
                value={totalApartments}
                suffix="căn"
                styles={{ content: { fontWeight: 700, color: '#0F172A' } }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#ECFDF5', '#059669')}>
                <CheckCircleOutlined />
              </div>
              <Statistic
                title="Căn hộ trống"
                value={emptyCount}
                suffix="căn"
                styles={{ content: { fontWeight: 700, color: '#059669' } }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <HomeOutlined />
              </div>
              <Statistic
                title="Đang ở (Chính chủ)"
                value={ownerOccupiedCount}
                suffix="căn"
                styles={{ content: { fontWeight: 700, color: '#2563EB' } }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#FFF7ED', '#D97706')}>
                <KeyOutlined />
              </div>
              <Statistic
                title="Đang cho thuê"
                value={rentedCount}
                suffix="căn"
                styles={{ content: { fontWeight: 700, color: '#D97706' } }}
              />
            </div>
          </Card>
        </Col>
      </Row>

      {/* Thanh công cụ & Bộ chuyển đổi chế độ */}
      <Card styles={{ body: { padding: '16px 20px' } }}>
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
              value={viewMode}
              onChange={(val) => setViewMode(val)}
              options={[
                {
                  label: 'Sơ đồ 30 Tầng',
                  value: 'visual',
                  icon: <AppstoreOutlined />,
                },
                {
                  label: 'Danh sách bảng',
                  value: 'table',
                  icon: <UnorderedListOutlined />,
                },
              ]}
            />

            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm mã căn hộ (VD: P1501), chủ hộ..."
              style={{ width: 280 }}
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            {viewMode === 'visual' ? (
              <Select<FloorCluster>
                value={floorCluster}
                style={{ width: 170 }}
                options={[
                  { value: 'ALL', label: 'Tất cả 30 tầng' },
                  { value: '1-10', label: 'Tầng 1 – 10' },
                  { value: '11-20', label: 'Tầng 11 – 20' },
                  { value: '21-30', label: 'Tầng 21 – 30' },
                ]}
                onChange={(val) => {
                  setVisualLoading(true);
                  setFloorCluster(val);
                }}
              />
            ) : (
              <Select<number | undefined>
                allowClear
                placeholder="Lọc theo tầng"
                style={{ width: 145 }}
                value={tableFloorFilter}
                options={floorFilterOptions}
                onChange={(val) => {
                  setTableLoading(true);
                  setTableFloorFilter(val);
                  setPage(1);
                }}
              />
            )}

            <Select<ApartmentStatus | undefined>
              allowClear
              placeholder="Trạng thái căn hộ"
              style={{ width: 170 }}
              value={statusFilter}
              options={[
                { value: 'TRONG', label: 'Trống' },
                { value: 'CHINH_CHU', label: 'Chính chủ' },
                { value: 'CHO_THUE', label: 'Cho thuê' },
              ]}
              onChange={(val) => {
                setVisualLoading(true);
                setTableLoading(true);
                setStatusFilter(val);
                setPage(1);
              }}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Thêm căn hộ mới
          </Button>
        </div>
      </Card>

      {/* Chế độ Sơ đồ 30 tầng */}
      {viewMode === 'visual' ? (
        <Card
          title={
            <Space wrap size={12}>
              <Title level={5} style={{ margin: 0 }}>
                Sơ đồ Mặt bằng Tòa chung cư BlueMoon (30 Tầng)
              </Title>
              <Tag color="green">Trống: {visualData?.emptyCount ?? 0}</Tag>
              <Tag color="blue">
                Chính chủ: {visualData?.ownerOccupiedCount ?? 0}
              </Tag>
              <Tag color="orange">Cho thuê: {visualData?.rentedCount ?? 0}</Tag>
            </Space>
          }
        >
          {visualLoading ? (
            <div style={{ textAlign: 'center', padding: 60 }}>
              <Spin size="large" tip="Đang tải sơ đồ 30 tầng..." />
            </div>
          ) : visualFloors.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Không có căn hộ nào phù hợp bộ lọc hiện tại"
            />
          ) : (
            <Space orientation="vertical" size={14} style={{ width: '100%' }}>
              {visualFloors.map((floorGroup) => (
                <div
                  key={floorGroup.floor}
                  style={{
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    padding: '12px 16px',
                    backgroundColor: '#FAFAFA',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <Space size={8}>
                      <Tag
                        color="navy"
                        style={{
                          backgroundColor: '#1E3A8A',
                          color: '#FFFFFF',
                          fontWeight: 700,
                          marginInlineEnd: 0,
                        }}
                      >
                        Tầng {floorGroup.floor}
                      </Tag>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        ({floorGroup.totalApartments} căn hộ)
                      </Text>
                    </Space>
                    <Space size={6}>
                      {floorGroup.emptyCount > 0 && (
                        <Tag color="green">Trống: {floorGroup.emptyCount}</Tag>
                      )}
                      {floorGroup.ownerOccupiedCount > 0 && (
                        <Tag color="blue">
                          Chính chủ: {floorGroup.ownerOccupiedCount}
                        </Tag>
                      )}
                      {floorGroup.rentedCount > 0 && (
                        <Tag color="orange">
                          Cho thuê: {floorGroup.rentedCount}
                        </Tag>
                      )}
                    </Space>
                  </div>

                  {floorGroup.apartments.length === 0 ? (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Chưa khai báo căn hộ tại tầng {floorGroup.floor}
                    </Text>
                  ) : (
                    <Row gutter={[12, 12]}>
                      {floorGroup.apartments.map((apt) => {
                        const meta = STATUS_META[apt.status];
                        return (
                          <Col key={apt.id} xs={24} sm={12} md={8} lg={6}>
                            <div
                              onClick={() => openApartmentDrawer(apt.id)}
                              style={{
                                backgroundColor: meta.bg,
                                border: `1px solid ${meta.border}`,
                                borderRadius: 10,
                                padding: '12px 14px',
                                cursor: 'pointer',
                                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                                height: '100%',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform =
                                  'translateY(-2px)';
                                e.currentTarget.style.boxShadow =
                                  '0 6px 14px rgba(15, 23, 42, 0.08)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  marginBottom: 8,
                                }}
                              >
                                <Text
                                  strong
                                  className="tabular-nums"
                                  style={{ fontSize: 15, color: meta.text }}
                                >
                                  {apt.apartmentCode}
                                </Text>
                                <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                                  {meta.label}
                                </Tag>
                              </div>

                              <Space
                                orientation="vertical"
                                size={3}
                                style={{ width: '100%', fontSize: 12 }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <Text type="secondary">Diện tích:</Text>
                                  <Text strong className="tabular-nums">
                                    {Number(apt.area)} m²
                                  </Text>
                                </div>
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                  }}
                                >
                                  <Text type="secondary">Chủ hộ:</Text>
                                  <Text
                                    strong={Boolean(apt.household)}
                                    type={apt.household ? undefined : 'secondary'}
                                    ellipsis
                                  >
                                    {apt.household?.headName ?? 'Chưa có hộ'}
                                  </Text>
                                </div>
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <Text type="secondary">Nhân khẩu:</Text>
                                  <Text className="tabular-nums">
                                    <TeamOutlined /> {apt.activeResidentsCount}{' '}
                                    người
                                  </Text>
                                </div>
                              </Space>
                            </div>
                          </Col>
                        );
                      })}
                    </Row>
                  )}
                </div>
              ))}
            </Space>
          )}
        </Card>
      ) : (
        <Card title="Danh sách Căn hộ Chung cư BlueMoon">
          <Table<Apartment>
            rowKey="id"
            loading={tableLoading}
            columns={tableColumns}
            dataSource={items}
            scroll={{ x: 1120 }}
            pagination={{
              current: page,
              pageSize: limit,
              total,
              showSizeChanger: true,
              showTotal: (t) => `Tổng ${t} căn hộ`,
              onChange: (nextPage, nextSize) => {
                setTableLoading(true);
                setPage(nextPage);
                setLimit(nextSize);
              },
            }}
          />
        </Card>
      )}

      {/* Modal Thêm / Sửa căn hộ */}
      <Modal
        title={
          editingApartment
            ? `Cập nhật Căn hộ ${editingApartment.apartmentCode}`
            : 'Thêm Căn hộ mới (Chung cư 30 Tầng)'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingApartment ? 'Lưu thay đổi' : 'Thêm căn hộ'}
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<ApartmentFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Mã căn hộ"
                name="apartmentCode"
                rules={[
                  { required: true, message: 'Vui lòng nhập mã căn hộ' },
                ]}
              >
                <Input placeholder="VD: P1506, P3008" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Tầng (1 – 30)"
                name="floor"
                rules={[
                  { required: true, message: 'Vui lòng nhập tầng' },
                  {
                    type: 'number',
                    min: 1,
                    max: 30,
                    message: 'Tầng phải từ 1 đến 30',
                  },
                ]}
              >
                <InputNumber<number>
                  min={1}
                  max={30}
                  style={{ width: '100%' }}
                  placeholder="1 - 30"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Diện tích (m²)"
                name="area"
                rules={[
                  { required: true, message: 'Vui lòng nhập diện tích' },
                  {
                    type: 'number',
                    min: 1,
                    message: 'Diện tích phải lớn hơn 0',
                  },
                ]}
              >
                <InputNumber<number>
                  min={1}
                  step={0.5}
                  style={{ width: '100%' }}
                  placeholder="VD: 72.5"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Trạng thái căn hộ" name="status">
                <Select
                  options={[
                    { value: 'TRONG', label: 'Trống' },
                    { value: 'CHINH_CHU', label: 'Chính chủ' },
                    { value: 'CHO_THUE', label: 'Cho thuê' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Ghi chú căn hộ" name="note">
            <Input.TextArea
              rows={2}
              placeholder="VD: Căn hộ góc ban công Đông Nam"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Drawer Chi tiết căn hộ */}
      <Drawer
        title={
          selectedDetail
            ? `Chi tiết Căn hộ ${selectedDetail.apartmentCode}`
            : 'Chi tiết Căn hộ'
        }
        width={720}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          selectedDetail && (
            <Space>
              <Button
                icon={<EditOutlined />}
                onClick={() => {
                  setDrawerOpen(false);
                  openEditModal(selectedDetail);
                }}
              >
                Sửa căn hộ
              </Button>
              {!selectedDetail.household && (
                <Button
                  type="primary"
                  icon={<HomeOutlined />}
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(`/households?apartmentId=${selectedDetail.id}`);
                  }}
                >
                  Lập hộ gia đình
                </Button>
              )}
            </Space>
          )
        }
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : selectedDetail ? (
          <Space orientation="vertical" size={20} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã căn hộ">
                <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
                  {selectedDetail.apartmentCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={STATUS_META[selectedDetail.status].color}>
                  {STATUS_META[selectedDetail.status].label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Tầng">
                Tầng {selectedDetail.floor} / 30
              </Descriptions.Item>
              <Descriptions.Item label="Diện tích">
                <Text strong className="tabular-nums">
                  {Number(selectedDetail.area)} m²
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Ghi chú" span={2}>
                {selectedDetail.note || '—'}
              </Descriptions.Item>
            </Descriptions>

            {selectedDetail.household ? (
              <>
                <Card
                  size="small"
                  title={
                    <Space>
                      <HomeOutlined style={{ color: '#1E3A8A' }} />
                      <span>
                        Hộ gia đình {selectedDetail.household.householdCode}
                      </span>
                    </Space>
                  }
                  extra={
                    <Button
                      type="link"
                      onClick={() => {
                        setDrawerOpen(false);
                        navigate(
                          `/residents?householdId=${selectedDetail.household?.id}`,
                        );
                      }}
                    >
                      Quản lý cư dân
                    </Button>
                  }
                >
                  <Descriptions column={2} size="small">
                    <Descriptions.Item label="Chủ hộ">
                      <Text strong>{selectedDetail.household.headName}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Số điện thoại">
                      <Text className="tabular-nums">
                        {selectedDetail.household.phone}
                      </Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Loại hộ">
                      {selectedDetail.household.type === 'CHINH_CHU' ? (
                        <Tag color="blue">Chính chủ</Tag>
                      ) : (
                        <Tag color="orange">Thuê nhà</Tag>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="Ngày chuyển đến">
                      {formatDate(selectedDetail.household.moveInDate)}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>

                <div>
                  <Title level={5} style={{ marginBottom: 10 }}>
                    Danh sách thành viên ({selectedDetail.household.residents.length})
                  </Title>
                  <Table<ApartmentResidentSummary>
                    rowKey="id"
                    size="small"
                    columns={drawerResidentColumns}
                    dataSource={selectedDetail.household.residents}
                    pagination={false}
                    locale={{ emptyText: 'Chưa có thành viên nào trong hộ' }}
                  />
                </div>
              </>
            ) : (
              <Card size="small">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Căn hộ này hiện đang trống, chưa có hộ gia đình cư trú"
                >
                  <Button
                    type="primary"
                    icon={<HomeOutlined />}
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate(`/households?apartmentId=${selectedDetail.id}`);
                    }}
                  >
                    Lập hộ gia đình vào căn hộ {selectedDetail.apartmentCode}
                  </Button>
                </Empty>
              </Card>
            )}

            {selectedDetail.recentInvoices.length > 0 && (
              <div>
                <Title level={5} style={{ marginBottom: 10 }}>
                  Hóa đơn gần nhất
                </Title>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={selectedDetail.recentInvoices}
                  columns={[
                    {
                      title: 'Mã hóa đơn',
                      dataIndex: 'invoiceCode',
                      key: 'invoiceCode',
                      render: (v: string) => (
                        <Text strong className="tabular-nums">
                          {v}
                        </Text>
                      ),
                    },
                    {
                      title: 'Kỳ',
                      key: 'period',
                      render: (_, r) =>
                        `${String(r.month).padStart(2, '0')}/${r.year}`,
                    },
                    {
                      title: 'Tổng tiền',
                      dataIndex: 'totalAmount',
                      key: 'totalAmount',
                      align: 'right',
                      render: (val: number | string) => (
                        <Text strong className="tabular-nums">
                          {formatCurrency(Number(val))}
                        </Text>
                      ),
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'status',
                      key: 'status',
                      align: 'center',
                      render: (st: string) =>
                        st === 'DA_THANH_TOAN' ? (
                          <Tag color="green">Đã thanh toán</Tag>
                        ) : (
                          <Tag color="volcano">Chưa thanh toán</Tag>
                        ),
                    },
                  ]}
                />
              </div>
            )}
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}

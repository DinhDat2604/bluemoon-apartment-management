import {
  DeleteOutlined,
  EditOutlined,
  HomeOutlined,
  KeyOutlined,
  PlusOutlined,
  TeamOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import {
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apartmentsApi } from '../api/apartmentsApi';
import { householdsApi } from '../api/householdsApi';
import { residentsApi } from '../api/residentsApi';
import { useAuth } from '../context/AuthContext';
import type {
  Apartment,
  CreateHouseholdPayload,
  CreateResidentPayload,
  Household,
  HouseholdDetail,
  HouseholdResidentItem,
  HouseholdType,
  ResidenceType,
  UpdateHouseholdPayload,
} from '../types/api';
import { formatDate } from '../utils/format';

const { Title, Text } = Typography;

interface HouseholdFormValues {
  apartmentId: number;
  householdCode: string;
  headName: string;
  headCccd?: string;
  phone: string;
  headPermanentAddress?: string;
  headDob?: Dayjs | null;
  headGender?: string;
  type: HouseholdType;
  moveInDate: Dayjs;
  isActive?: boolean;
}

interface MemberFormValues {
  fullName: string;
  dob?: Dayjs | null;
  gender?: string;
  cccd: string;
  phone?: string;
  backupPhone?: string;
  permanentAddress: string;
  relationship: string;
  residenceType: ResidenceType;
  startDate: Dayjs;
  isHead: boolean;
}

export function HouseholdsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Household[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Thống kê nhanh
  const [totalHouseholds, setTotalHouseholds] = useState(0);
  const [ownerCount, setOwnerCount] = useState(0);
  const [renterCount, setRenterCount] = useState(0);

  // Bộ lọc
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<HouseholdType | undefined>(
    undefined,
  );
  const [floorFilter, setFloorFilter] = useState<number | undefined>(undefined);
  const debounceRef = useRef<number | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Danh sách căn hộ (để chọn căn hộ trống khi lập hộ hoặc đổi căn hộ)
  const [apartments, setApartments] = useState<Apartment[]>([]);

  // Modal Lập / Sửa hộ gia đình
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingHousehold, setEditingHousehold] = useState<Household | null>(
    null,
  );
  const [form] = Form.useForm<HouseholdFormValues>();

  // Drawer Xem thành viên trong hộ
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selectedHousehold, setSelectedHousehold] =
    useState<HouseholdDetail | null>(null);

  // Modal Thêm nhanh thành viên vào hộ (mở từ Drawer)
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberSubmitting, setMemberSubmitting] = useState(false);
  const [memberForm] = Form.useForm<MemberFormValues>();

  const queryAptIdParam = searchParams.get('apartmentId');
  const queryInitHandledRef = useRef(false);

  useEffect(() => {
    let isMounted = true;
    householdsApi
      .getHouseholds({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        type: typeFilter,
        floor: floorFilter,
      })
      .then((res) => {
        if (!isMounted) return;
        setItems(res.items);
        setTotal(res.meta.total);
        setTotalHouseholds(res.totalHouseholds);
        setOwnerCount(res.ownerCount);
        setRenterCount(res.renterCount);
      })
      .catch(() => {
        // Lỗi đã hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, limit, keyword, typeFilter, floorFilter, refreshTick]);

  useEffect(() => {
    let isMounted = true;
    apartmentsApi
      .getApartments({ page: 1, limit: 100 })
      .then((res) => {
        if (!isMounted) return;
        setApartments(res.items);

        // Nếu điều hướng từ nút "Lập hộ gia đình" kèm ?apartmentId=
        if (queryAptIdParam && !queryInitHandledRef.current) {
          queryInitHandledRef.current = true;
          const aptId = Number(queryAptIdParam);
          const apt = res.items.find((a) => a.id === aptId);
          if (apt && apt.status === 'TRONG') {
            setEditingHousehold(null);
            form.resetFields();
            form.setFieldsValue({
              apartmentId: apt.id,
              householdCode: `HH-${apt.apartmentCode.replace(/^P/i, '')}`,
              type: 'CHINH_CHU',
              moveInDate: dayjs(),
            });
            setModalOpen(true);
          }
        }
      })
      .catch(() => {
        // Bỏ qua
      });

    return () => {
      isMounted = false;
    };
  }, [queryAptIdParam, form, refreshTick]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const triggerReload = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      setLoading(true);
      setKeyword(val);
      setPage(1);
    }, 300);
  };

  const handleSearchImmediate = (val: string) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    setSearchInput(val);
    setLoading(true);
    setKeyword(val);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingHousehold(null);
    form.resetFields();
    form.setFieldsValue({
      type: 'CHINH_CHU',
      moveInDate: dayjs(),
    });
    setModalOpen(true);
  };

  const openEditModal = (record: Household) => {
    setEditingHousehold(record);
    form.resetFields();
    form.setFieldsValue({
      apartmentId: record.apartmentId,
      householdCode: record.householdCode,
      headName: record.headName,
      phone: record.phone,
      type: record.type,
      moveInDate: dayjs(record.moveInDate),
      isActive: record.isActive,
    });
    setModalOpen(true);
  };

  const handleApartmentSelect = (apartmentId: number) => {
    if (editingHousehold) return;
    const apt = apartments.find((a) => a.id === apartmentId);
    if (apt) {
      const currentCode = form.getFieldValue('householdCode');
      if (!currentCode || /^HH-/i.test(currentCode)) {
        form.setFieldValue(
          'householdCode',
          `HH-${apt.apartmentCode.replace(/^P/i, '')}`,
        );
      }
    }
  };

  const handleSubmitHousehold = async (values: HouseholdFormValues) => {
    setSubmitting(true);
    try {
      if (editingHousehold) {
        const payload: UpdateHouseholdPayload = {
          householdCode: values.householdCode.trim().toUpperCase(),
          apartmentId: values.apartmentId,
          headName: values.headName.trim(),
          phone: values.phone.trim(),
          type: values.type,
          moveInDate: values.moveInDate.format('YYYY-MM-DD'),
          isActive: values.isActive,
        };
        await householdsApi.updateHousehold(editingHousehold.id, payload);
        message.success('Cập nhật thông tin hộ gia đình thành công!');
      } else {
        const payload: CreateHouseholdPayload = {
          householdCode: values.householdCode.trim().toUpperCase(),
          apartmentId: values.apartmentId,
          headName: values.headName.trim(),
          phone: values.phone.trim(),
          type: values.type,
          moveInDate: values.moveInDate.format('YYYY-MM-DD'),
          headCccd: values.headCccd?.trim(),
          headPermanentAddress: values.headPermanentAddress?.trim(),
          headDob: values.headDob
            ? values.headDob.format('YYYY-MM-DD')
            : undefined,
          headGender: values.headGender,
          headResidenceType:
            values.type === 'THUE_NHA' ? 'TAM_TRU' : 'THUONG_TRU',
        };
        await householdsApi.createHousehold(payload);
        message.success(
          'Lập hộ gia đình mới thành công và đã đồng bộ trạng thái căn hộ!',
        );
      }

      setModalOpen(false);
      form.resetFields();
      triggerReload();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHousehold = async (id: number) => {
    try {
      await householdsApi.deleteHousehold(id);
      message.success('Đã xóa hộ gia đình và trả căn hộ về trạng thái Trống!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      }
      triggerReload();
    } catch {
      // Lỗi đã hiển thị qua interceptor
    }
  };

  const openMembersDrawer = async (householdId: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setSelectedHousehold(null);
    try {
      const detail = await householdsApi.getHouseholdDetail(householdId);
      setSelectedHousehold(detail);
    } catch {
      // Lỗi đã hiển thị qua interceptor
    } finally {
      setDrawerLoading(false);
    }
  };

  const openAddMemberModal = () => {
    if (!selectedHousehold) return;
    memberForm.resetFields();
    memberForm.setFieldsValue({
      relationship:
        selectedHousehold.type === 'THUE_NHA' ? 'Người thuê' : 'Thành viên',
      residenceType:
        selectedHousehold.type === 'THUE_NHA' ? 'TAM_TRU' : 'THUONG_TRU',
      startDate: dayjs(),
      isHead: false,
      permanentAddress: `${selectedHousehold.apartment.apartmentCode} Chung cư BlueMoon`,
    });
    setMemberModalOpen(true);
  };

  const handleAddMemberSubmit = async (values: MemberFormValues) => {
    if (!selectedHousehold) return;
    setMemberSubmitting(true);
    try {
      const payload: CreateResidentPayload = {
        householdId: selectedHousehold.id,
        fullName: values.fullName.trim(),
        dob: values.dob ? values.dob.format('YYYY-MM-DD') : null,
        gender: values.gender || null,
        cccd: values.cccd.trim(),
        phone: values.phone?.trim() || null,
        backupPhone: values.backupPhone?.trim() || null,
        permanentAddress: values.permanentAddress.trim(),
        relationship: values.relationship.trim() || 'Thành viên',
        residenceType: values.residenceType,
        startDate: values.startDate.format('YYYY-MM-DD'),
        isHead: values.isHead,
        isActive: true,
      };
      await residentsApi.createResident(payload);
      message.success('Thêm thành viên mới vào hộ thành công!');
      setMemberModalOpen(false);
      memberForm.resetFields();
      await openMembersDrawer(selectedHousehold.id);
      triggerReload();
    } catch {
      // Lỗi đã hiển thị qua interceptor
    } finally {
      setMemberSubmitting(false);
    }
  };

  const selectableApartments = useMemo(() => {
    return apartments
      .filter(
        (apt) =>
          apt.status === 'TRONG' ||
          (editingHousehold && apt.id === editingHousehold.apartmentId),
      )
      .map((apt) => ({
        value: apt.id,
        label: `${apt.apartmentCode} — Tầng ${apt.floor} (${Number(apt.area)} m²)`,
        searchText: `${apt.apartmentCode} tang ${apt.floor}`.toLowerCase(),
      }));
  }, [apartments, editingHousehold]);

  const floorOptions = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        value: i + 1,
        label: `Tầng ${i + 1}`,
      })),
    [],
  );

  const columns: ColumnsType<Household> = [
    {
      title: 'Mã hộ',
      dataIndex: 'householdCode',
      key: 'householdCode',
      width: 120,
      render: (code: string, record) => (
        <Space orientation="vertical" size={0}>
          <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
            {code}
          </Text>
          {!record.isActive && <Tag color="default">Đã kết thúc</Tag>}
        </Space>
      ),
    },
    {
      title: 'Căn hộ (Tầng & Diện tích)',
      key: 'apartment',
      width: 210,
      render: (_, record) => (
        <div>
          <Text strong className="tabular-nums" style={{ color: '#0F172A' }}>
            {record.apartment.apartmentCode}
          </Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
              Tầng {record.apartment.floor} · {Number(record.apartment.area)} m²
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Chủ hộ',
      dataIndex: 'headName',
      key: 'headName',
      width: 190,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 135,
      render: (phone: string) => (
        <Text className="tabular-nums">{phone}</Text>
      ),
    },
    {
      title: 'Hình thức ở',
      dataIndex: 'type',
      key: 'type',
      width: 130,
      align: 'center',
      render: (type: HouseholdType) =>
        type === 'CHINH_CHU' ? (
          <Tag color="blue">Chính chủ</Tag>
        ) : (
          <Tag color="orange">Thuê nhà</Tag>
        ),
    },
    {
      title: 'Số nhân khẩu',
      dataIndex: 'activeResidentsCount',
      key: 'activeResidentsCount',
      width: 120,
      align: 'center',
      render: (count: number) => (
        <Badge
          count={`${count} người`}
          style={{
            backgroundColor: count > 0 ? '#EFF6FF' : '#F1F5F9',
            color: count > 0 ? '#1E3A8A' : '#64748B',
            fontWeight: 600,
          }}
        />
      ),
    },
    {
      title: 'Ngày chuyển đến',
      dataIndex: 'moveInDate',
      key: 'moveInDate',
      width: 135,
      align: 'center',
      render: (date: string) => (
        <Text className="tabular-nums">{formatDate(date)}</Text>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 245,
      align: 'right',
      fixed: 'right',
      render: (_, record) => (
        <Space size={6}>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<TeamOutlined />}
            onClick={() => openMembersDrawer(record.id)}
          >
            Xem thành viên
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          />
          {isAdmin && (
            <Popconfirm
              title={`Xóa hộ gia đình ${record.householdCode}?`}
              description="Sẽ xóa thành viên thuộc hộ (nếu không còn hóa đơn nợ) và trả căn hộ về Trống."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDeleteHousehold(record.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const memberColumns: ColumnsType<HouseholdResidentItem> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, r) => (
        <Space size={6}>
          <Text strong>{name}</Text>
          {r.isHead && <Tag color="blue">Chủ hộ</Tag>}
          {!r.isActive && <Tag color="default">Đã chuyển đi</Tag>}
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
      title: 'CCCD',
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
      render: (t: ResidenceType) =>
        t === 'THUONG_TRU' ? (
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
    {
      title: 'Ngày vào ở',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 105,
      render: (d: string) => formatDate(d),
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

  return (
    <Space orientation="vertical" size={18} style={{ width: '100%' }}>
      {/* 3 Thẻ thống kê nhanh Hộ gia đình */}
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#EFF6FF', '#1E3A8A')}>
                <HomeOutlined />
              </div>
              <Statistic
                title="Hộ gia đình đang cư trú"
                value={totalHouseholds}
                suffix="hộ"
                styles={{ content: { fontWeight: 700, color: '#0F172A' } }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#EFF6FF', '#2563EB')}>
                <TeamOutlined />
              </div>
              <Statistic
                title="Hộ chính chủ"
                value={ownerCount}
                suffix="hộ"
                styles={{ content: { fontWeight: 700, color: '#2563EB' } }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={iconBoxStyle('#FFF7ED', '#D97706')}>
                <KeyOutlined />
              </div>
              <Statistic
                title="Hộ thuê nhà"
                value={renterCount}
                suffix="hộ"
                styles={{ content: { fontWeight: 700, color: '#D97706' } }}
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Card title="Danh sách Hộ gia đình Chung cư BlueMoon">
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
              placeholder="Tìm mã hộ, mã căn hộ, tên chủ hộ, SĐT..."
              style={{ width: 310 }}
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            <Select<HouseholdType | undefined>
              allowClear
              placeholder="Loại hộ"
              style={{ width: 150 }}
              value={typeFilter}
              options={[
                { value: 'CHINH_CHU', label: 'Chính chủ' },
                { value: 'THUE_NHA', label: 'Thuê nhà' },
              ]}
              onChange={(val) => {
                setLoading(true);
                setTypeFilter(val);
                setPage(1);
              }}
            />

            <Select<number | undefined>
              allowClear
              placeholder="Lọc theo tầng"
              style={{ width: 140 }}
              value={floorFilter}
              options={floorOptions}
              onChange={(val) => {
                setLoading(true);
                setFloorFilter(val);
                setPage(1);
              }}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            + Lập hộ gia đình mới
          </Button>
        </div>

        <Table<Household>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={items}
          scroll={{ x: 1200 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} hộ gia đình`,
            onChange: (nextPage, nextSize) => {
              setLoading(true);
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      </Card>

      {/* Modal Lập / Chỉnh sửa Hộ gia đình */}
      <Modal
        title={
          editingHousehold
            ? `Cập nhật Hộ gia đình ${editingHousehold.householdCode}`
            : 'Lập Hộ gia đình mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingHousehold ? 'Lưu thay đổi' : 'Lập hộ gia đình'}
        cancelText="Hủy"
        confirmLoading={submitting}
        width={640}
        destroyOnHidden
      >
        <Form<HouseholdFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSubmitHousehold}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col span={14}>
              <Form.Item
                label="Chọn căn hộ trống (TRONG)"
                name="apartmentId"
                rules={[{ required: true, message: 'Vui lòng chọn căn hộ' }]}
              >
                <Select
                  showSearch
                  placeholder="Chọn căn hộ còn trống..."
                  options={selectableApartments}
                  filterOption={(input, option) =>
                    (option?.searchText ?? '').includes(
                      input.trim().toLowerCase(),
                    )
                  }
                  onChange={handleApartmentSelect}
                />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                label="Mã hộ gia đình"
                name="householdCode"
                rules={[
                  { required: true, message: 'Vui lòng nhập mã hộ' },
                ]}
              >
                <Input placeholder="VD: HH-0501" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Tên chủ hộ"
                name="headName"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên chủ hộ' },
                ]}
              >
                <Input placeholder="VD: Nguyễn Văn Hùng" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Số điện thoại liên hệ"
                name="phone"
                rules={[
                  { required: true, message: 'Vui lòng nhập SĐT' },
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT gồm 10–11 chữ số bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="VD: 0912001101" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Loại hộ"
                name="type"
                rules={[{ required: true, message: 'Vui lòng chọn loại hộ' }]}
              >
                <Select
                  options={[
                    { value: 'CHINH_CHU', label: 'Chính chủ' },
                    { value: 'THUE_NHA', label: 'Thuê nhà' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Ngày chuyển đến"
                name="moveInDate"
                rules={[
                  { required: true, message: 'Vui lòng chọn ngày chuyển đến' },
                ]}
              >
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {!editingHousehold && (
            <>
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    label="Số CCCD chủ hộ (tạo sẵn nhân khẩu Chủ hộ)"
                    name="headCccd"
                    rules={[
                      { required: true, message: 'Vui lòng nhập số CCCD chủ hộ' },
                      {
                        pattern: /^(\d{9}|\d{12})$/,
                        message: 'CCCD phải gồm đúng 9 hoặc 12 chữ số',
                      },
                    ]}
                  >
                    <Input placeholder="VD: 001085001101" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item label="Ngày sinh" name="headDob">
                    <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item label="Giới tính" name="headGender">
                    <Select
                      allowClear
                      placeholder="Chọn"
                      options={[
                        { value: 'Nam', label: 'Nam' },
                        { value: 'Nữ', label: 'Nữ' },
                        { value: 'Khác', label: 'Khác' },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                label="Địa chỉ thường trú của chủ hộ"
                name="headPermanentAddress"
                rules={[
                  {
                    required: true,
                    message: 'Vui lòng nhập địa chỉ thường trú',
                  },
                ]}
              >
                <Input placeholder="VD: P0501 Chung cư BlueMoon, Hà Đông, Hà Nội" />
              </Form.Item>
            </>
          )}

          {editingHousehold && (
            <Form.Item
              label="Trạng thái cư trú của hộ"
              name="isActive"
              valuePropName="checked"
              extra="Tắt nếu hộ đã chuyển đi (tự động trả căn hộ về trạng thái Trống)."
            >
              <Switch
                checkedChildren="Đang cư trú"
                unCheckedChildren="Kết thúc"
              />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* Drawer Xem & Thêm nhanh thành viên trong hộ */}
      <Drawer
        title={
          selectedHousehold
            ? `Thành viên Hộ ${selectedHousehold.householdCode} — Căn hộ ${selectedHousehold.apartment.apartmentCode}`
            : 'Thành viên Hộ gia đình'
        }
        width={760}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          selectedHousehold && (
            <Button
              type="primary"
              icon={<UserAddOutlined />}
              onClick={openAddMemberModal}
            >
              + Thêm thành viên mới
            </Button>
          )
        }
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : selectedHousehold ? (
          <Space orientation="vertical" size={18} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Mã hộ">
                <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
                  {selectedHousehold.householdCode}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Căn hộ">
                <Text strong className="tabular-nums">
                  {selectedHousehold.apartment.apartmentCode} (Tầng{' '}
                  {selectedHousehold.apartment.floor} ·{' '}
                  {Number(selectedHousehold.apartment.area)} m²)
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Chủ hộ">
                <Text strong>{selectedHousehold.headName}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                <Text className="tabular-nums">{selectedHousehold.phone}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Hình thức ở">
                {selectedHousehold.type === 'CHINH_CHU' ? (
                  <Tag color="blue">Chính chủ</Tag>
                ) : (
                  <Tag color="orange">Thuê nhà</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày chuyển đến">
                {formatDate(selectedHousehold.moveInDate)}
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Title level={5} style={{ marginBottom: 10 }}>
                Danh sách nhân khẩu ({selectedHousehold.residents.length})
              </Title>
              <Table<HouseholdResidentItem>
                rowKey="id"
                size="small"
                columns={memberColumns}
                dataSource={selectedHousehold.residents}
                pagination={false}
                locale={{ emptyText: 'Chưa có thành viên nào trong hộ' }}
              />
            </div>
          </Space>
        ) : null}
      </Drawer>

      {/* Modal Thêm nhanh thành viên vào hộ */}
      <Modal
        title={
          selectedHousehold
            ? `Thêm thành viên vào hộ ${selectedHousehold.householdCode}`
            : 'Thêm thành viên'
        }
        open={memberModalOpen}
        onCancel={() => setMemberModalOpen(false)}
        onOk={() => memberForm.submit()}
        okText="Thêm thành viên"
        cancelText="Hủy"
        confirmLoading={memberSubmitting}
        width={600}
        destroyOnHidden
      >
        <Form<MemberFormValues>
          form={memberForm}
          layout="vertical"
          onFinish={handleAddMemberSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Họ và tên"
                name="fullName"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
              >
                <Input placeholder="VD: Nguyễn Minh Quân" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Số CCCD/CMND"
                name="cccd"
                rules={[
                  { required: true, message: 'Vui lòng nhập số CCCD' },
                  {
                    pattern: /^(\d{9}|\d{12})$/,
                    message: 'CCCD phải gồm 9 hoặc 12 chữ số',
                  },
                ]}
              >
                <Input placeholder="VD: 001212001103" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="Ngày sinh" name="dob">
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Giới tính" name="gender">
                <Select
                  allowClear
                  placeholder="Chọn"
                  options={[
                    { value: 'Nam', label: 'Nam' },
                    { value: 'Nữ', label: 'Nữ' },
                    { value: 'Khác', label: 'Khác' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="Quan hệ với chủ hộ"
                name="relationship"
                rules={[{ required: true, message: 'Vui lòng nhập quan hệ' }]}
              >
                <Select
                  options={[
                    { value: 'Chủ hộ', label: 'Chủ hộ' },
                    { value: 'Vợ/Chồng', label: 'Vợ/Chồng' },
                    { value: 'Con', label: 'Con' },
                    { value: 'Bố/Mẹ', label: 'Bố/Mẹ' },
                    { value: 'Người thuê', label: 'Người thuê' },
                    { value: 'Thành viên', label: 'Thành viên' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                label="Hình thức cư trú"
                name="residenceType"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'THUONG_TRU', label: 'Thường trú' },
                    { value: 'TAM_TRU', label: 'Tạm trú' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="Số điện thoại"
                name="phone"
                rules={[
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT 10–11 số bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="Bỏ trống nếu là trẻ nhỏ" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="Ngày bắt đầu cư trú"
                name="startDate"
                rules={[{ required: true, message: 'Chọn ngày' }]}
              >
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Địa chỉ thường trú trên CCCD"
            name="permanentAddress"
            rules={[
              { required: true, message: 'Vui lòng nhập địa chỉ thường trú' },
            ]}
          >
            <Input placeholder="VD: P0101 Chung cư BlueMoon, Hà Đông, Hà Nội" />
          </Form.Item>

          <Form.Item
            label="Đặt làm Chủ hộ mới"
            name="isHead"
            valuePropName="checked"
          >
            <Switch checkedChildren="Chủ hộ" unCheckedChildren="Thành viên" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

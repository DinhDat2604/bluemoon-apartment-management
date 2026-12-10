import {
  LockOutlined,
  PlusOutlined,
  UserOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { residentsApi } from '../api/residentsApi';
import { usersApi } from '../api/usersApi';
import { useAuth } from '../context/AuthContext';
import type {
  AssignUserPayload,
  Resident,
  Role,
  UserAccountItem,
} from '../types/api';
import { formatDateTime } from '../utils/format';

const { Text } = Typography;

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

type AssignMode = 'CREATE' | 'LINK';

const ROLE_META: Record<Role, { label: string; color: string }> = {
  ADMIN_BQT: { label: 'Ban Quản Trị', color: 'blue' },
  STAFF_BQT: { label: 'Nhân viên BQT', color: 'cyan' },
  RESIDENT: { label: 'Cư dân', color: 'green' },
};

interface AssignFormValues {
  residentId: number;
  userId?: number;
  username?: string;
  password?: string;
}

export function UsersPage() {
  const { user: currentUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<UserAccountItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | undefined>(undefined);
  const [activeFilter, setActiveFilter] = useState<string | undefined>(
    undefined,
  );
  const debounceRef = useRef<number | null>(null);

  // Dữ liệu phục vụ Modal Cấp / Liên kết tài khoản
  const [modalOpen, setModalOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<AssignMode>('CREATE');
  const [submitting, setSubmitting] = useState(false);
  const [allResidents, setAllResidents] = useState<Resident[]>([]);
  const [allUsers, setAllUsers] = useState<UserAccountItem[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [form] = Form.useForm<AssignFormValues>();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const isActiveParam =
        activeFilter === 'true'
          ? true
          : activeFilter === 'false'
            ? false
            : undefined;

      const res = await usersApi.getUsers({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        role: roleFilter,
        isActive: isActiveParam,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, roleFilter, activeFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const loadAssignOptions = async () => {
    setOptionsLoading(true);
    try {
      const [residentsRes, usersRes] = await Promise.all([
        residentsApi.getResidents({ page: 1, limit: 100, isActive: true }),
        usersApi.getUsers({ page: 1, limit: 100 }),
      ]);
      setAllResidents(residentsRes.items);
      setAllUsers(usersRes.items);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setOptionsLoading(false);
    }
  };

  const openAssignModal = () => {
    setAssignMode('CREATE');
    form.resetFields();
    setModalOpen(true);
    loadAssignOptions();
  };

  const handleModeChange = (mode: AssignMode) => {
    setAssignMode(mode);
    form.resetFields();
  };

  const handleAssignSubmit = async (values: AssignFormValues) => {
    setSubmitting(true);
    try {
      const payload: AssignUserPayload =
        assignMode === 'CREATE'
          ? {
              residentId: values.residentId,
              username: values.username?.trim(),
              password: values.password,
            }
          : {
              residentId: values.residentId,
              userId: values.userId,
            };

      await usersApi.assignUser(payload);
      message.success(
        assignMode === 'CREATE'
          ? 'Cấp tài khoản mới cho cư dân thành công!'
          : 'Liên kết tài khoản với căn hộ cư dân thành công!',
      );
      setModalOpen(false);
      form.resetFields();
      await fetchUsers();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (record: UserAccountItem) => {
    try {
      const updated = await usersApi.toggleActive(record.id);
      message.success(
        updated.isActive
          ? `Đã mở khóa tài khoản ${record.username}`
          : `Đã khóa tài khoản ${record.username}`,
      );
      await fetchUsers();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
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

  const { unlinkedResidentOptions, unassignedUserOptions } = useMemo(() => {
    const linkedResidentIds = new Set(
      allUsers
        .map((u) => u.residentId)
        .filter((id): id is number => id !== null && id !== undefined),
    );

    const residentOpts = allResidents
      .filter((r) => !linkedResidentIds.has(r.id))
      .map((r) => ({
        value: r.id,
        label: `${r.fullName} — Căn hộ ${r.household?.apartment?.apartmentCode ?? '?'} (${r.household?.householdCode ?? ''}) · CCCD: ${r.cccd}`,
        searchText:
          `${r.fullName} ${r.household?.apartment?.apartmentCode ?? ''} ${r.household?.householdCode ?? ''} ${r.cccd} ${r.phone ?? ''}`.toLowerCase(),
      }));

    const userOpts = allUsers
      .filter((u) => u.role === 'RESIDENT' && u.residentId === null)
      .map((u) => ({
        value: u.id,
        label: `@${u.username} — ${u.fullName}${u.phone ? ` (${u.phone})` : ''}`,
        searchText:
          `${u.username} ${u.fullName} ${u.phone ?? ''}`.toLowerCase(),
      }));

    return {
      unlinkedResidentOptions: residentOpts,
      unassignedUserOptions: userOpts,
    };
  }, [allResidents, allUsers]);

  const columns: ColumnsType<UserAccountItem> = [
    {
      title: 'Tên đăng nhập',
      dataIndex: 'username',
      key: 'username',
      width: 155,
      render: (username: string) => (
        <Text strong style={{ color: '#1E3A8A' }}>
          {username}
        </Text>
      ),
    },
    {
      title: 'Họ tên & Liên hệ',
      key: 'fullName',
      width: 210,
      render: (_, record) => (
        <Space orientation="vertical" size={0}>
          <Text strong>{record.fullName}</Text>
          <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
            {record.phone || 'Chưa cập nhật SĐT'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 130,
      align: 'center',
      render: (role: Role) => {
        const meta = ROLE_META[role];
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Căn hộ & Hồ sơ cư dân liên kết',
      key: 'resident',
      render: (_, record) =>
        record.resident ? (
          <Space orientation="vertical" size={0}>
            <Text strong>
              {record.resident.household?.apartment ? (
                <span style={{ color: '#1E3A8A' }}>
                  Căn hộ {record.resident.household.apartment.apartmentCode}
                </span>
              ) : (
                'Chưa rõ căn hộ'
              )}{' '}
              — {record.resident.fullName}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
              CCCD: {record.resident.cccd} · Hộ{' '}
              {record.resident.household?.householdCode ?? '—'} (Tầng{' '}
              {record.resident.household?.apartment?.floor ?? '?'})
            </Text>
          </Space>
        ) : (
          <Text type="secondary">
            {record.role === 'RESIDENT'
              ? 'Chưa gắn căn hộ'
              : 'Tài khoản quản trị'}
          </Text>
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 125,
      align: 'center',
      render: (isActive: boolean) =>
        isActive ? (
          <Tag color="green">Hoạt động</Tag>
        ) : (
          <Tag color="red">Đã khóa</Tag>
        ),
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 145,
      render: (val: string) => (
        <Text type="secondary" className="tabular-nums">
          {formatDateTime(val)}
        </Text>
      ),
    },
    {
      title: 'Khóa / Mở',
      key: 'actions',
      width: 110,
      align: 'center',
      render: (_, record) => {
        const isSelf = record.id === currentUser?.id;
        return (
          <Popconfirm
            title={
              record.isActive
                ? `Khóa tài khoản "${record.username}"?`
                : `Mở khóa tài khoản "${record.username}"?`
            }
            description={
              record.isActive
                ? 'Người dùng sẽ không thể đăng nhập sau khi bị khóa.'
                : 'Người dùng sẽ có thể đăng nhập lại bình thường.'
            }
            okText={record.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
            cancelText="Hủy"
            okButtonProps={{ danger: record.isActive }}
            disabled={isSelf}
            onConfirm={() => handleToggleActive(record)}
          >
            <Switch
              checked={record.isActive}
              disabled={isSelf}
              checkedChildren="Mở"
              unCheckedChildren="Khóa"
            />
          </Popconfirm>
        );
      },
    },
  ];

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={
          <Space>
            <UserSwitchOutlined style={{ color: '#1E3A8A' }} />
            <span>Quản lý Tài khoản &amp; Phân quyền Cư dân</span>
          </Space>
        }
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
              placeholder="Tìm username, họ tên, mã căn hộ..."
              style={{ width: 280 }}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            <Select<Role | undefined>
              allowClear
              placeholder="Lọc theo vai trò"
              style={{ width: 165 }}
              value={roleFilter}
              options={[
                { value: 'ADMIN_BQT', label: 'Ban Quản Trị (ADMIN)' },
                { value: 'STAFF_BQT', label: 'Nhân viên BQT (STAFF)' },
                { value: 'RESIDENT', label: 'Cư dân (RESIDENT)' },
              ]}
              onChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
            />

            <Select<string | undefined>
              allowClear
              placeholder="Trạng thái"
              style={{ width: 150 }}
              value={activeFilter}
              options={[
                { value: 'true', label: 'Hoạt động' },
                { value: 'false', label: 'Đã khóa' },
              ]}
              onChange={(val) => {
                setActiveFilter(val);
                setPage(1);
              }}
            />
          </Space>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openAssignModal}
          >
            Cấp / Liên kết tài khoản
          </Button>
        </div>

        <Table<UserAccountItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1020 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} tài khoản`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Cấp / Liên kết tài khoản khách thuê */}
      <Modal
        title="Cấp / Liên kết tài khoản Cư dân"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={
          assignMode === 'CREATE'
            ? 'Cấp tài khoản mới'
            : 'Liên kết căn hộ cho tài khoản'
        }
        cancelText="Hủy"
        confirmLoading={submitting}
        width={580}
        destroyOnHidden
      >
        <Space
          orientation="vertical"
          size={16}
          style={{ width: '100%', marginTop: 10 }}
        >
          <Segmented<AssignMode>
            block
            value={assignMode}
            onChange={handleModeChange}
            options={[
              {
                label: 'Tạo tài khoản mới cho cư dân',
                value: 'CREATE',
              },
              {
                label: 'Gắn căn hộ cho tài khoản tự đăng ký',
                value: 'LINK',
              },
            ]}
          />

          <Form<AssignFormValues>
            form={form}
            layout="vertical"
            onFinish={handleAssignSubmit}
            requiredMark={false}
          >
            {assignMode === 'LINK' && (
              <Form.Item
                label="Chọn tài khoản Cư dân đã tự đăng ký (chưa gắn căn hộ)"
                name="userId"
                rules={[
                  { required: true, message: 'Vui lòng chọn tài khoản' },
                ]}
              >
                <Select
                  showSearch
                  loading={optionsLoading}
                  placeholder="Chọn tài khoản chưa gắn căn hộ..."
                  options={unassignedUserOptions}
                  filterOption={(input, option) =>
                    (option?.searchText ?? '').includes(
                      input.trim().toLowerCase(),
                    )
                  }
                />
              </Form.Item>
            )}

            <Form.Item
              label="Chọn hồ sơ Cư dân / Căn hộ tương ứng"
              name="residentId"
              rules={[
                { required: true, message: 'Vui lòng chọn hồ sơ cư dân' },
              ]}
            >
              <Select
                showSearch
                loading={optionsLoading}
                placeholder="Chọn cư dân chưa có tài khoản..."
                options={unlinkedResidentOptions}
                filterOption={(input, option) =>
                  (option?.searchText ?? '').includes(
                    input.trim().toLowerCase(),
                  )
                }
              />
            </Form.Item>

            {assignMode === 'CREATE' && (
              <>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 14 }}
                  title="Mật khẩu khởi tạo phải đạt chuẩn bảo mật"
                  description="Tối thiểu 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số (VD: Resident@123)."
                />

                <Form.Item
                  label="Tên đăng nhập cấp mới"
                  name="username"
                  rules={[
                    { required: true, message: 'Vui lòng nhập tên đăng nhập' },
                    { min: 3, message: 'Tối thiểu 3 ký tự' },
                  ]}
                >
                  <Input
                    prefix={<UserOutlined style={{ color: '#64748B' }} />}
                    placeholder="VD: resident_p0101"
                  />
                </Form.Item>

                <Form.Item
                  label="Mật khẩu khởi tạo"
                  name="password"
                  rules={[
                    { required: true, message: 'Vui lòng nhập mật khẩu' },
                    {
                      pattern: STRONG_PASSWORD_REGEX,
                      message:
                        'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số',
                    },
                  ]}
                >
                  <Input.Password
                    prefix={<LockOutlined style={{ color: '#64748B' }} />}
                    placeholder="VD: Resident@123"
                  />
                </Form.Item>
              </>
            )}
          </Form>
        </Space>
      </Modal>
    </Space>
  );
}

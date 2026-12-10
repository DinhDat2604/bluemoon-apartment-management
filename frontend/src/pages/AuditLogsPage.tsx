import { HistoryOutlined } from '@ant-design/icons';
import {
  Card,
  Input,
  Result,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auditLogsApi } from '../api/auditLogsApi';
import { useAuth } from '../context/AuthContext';
import type { AuditLogItem } from '../types/api';
import { formatDateTime } from '../utils/format';

const { Text } = Typography;

const ACTION_META: Record<string, { label: string; color: string }> = {
  CREATE_APARTMENT: { label: 'Thêm căn hộ', color: 'blue' },
  UPDATE_APARTMENT: { label: 'Cập nhật căn hộ', color: 'cyan' },
  DELETE_APARTMENT: { label: 'Xóa căn hộ', color: 'red' },
  CREATE_HOUSEHOLD: { label: 'Lập hộ gia đình', color: 'green' },
  UPDATE_HOUSEHOLD: { label: 'Cập nhật hộ gia đình', color: 'geekblue' },
  DELETE_HOUSEHOLD: { label: 'Xóa hộ gia đình', color: 'magenta' },
  CREATE_RESIDENT: { label: 'Thêm cư dân', color: 'green' },
  UPDATE_RESIDENT: { label: 'Cập nhật cư dân', color: 'geekblue' },
  DELETE_RESIDENT: { label: 'Xóa cư dân', color: 'magenta' },
  CREATE_FEE_CONFIG: { label: 'Thêm đơn giá', color: 'purple' },
  UPDATE_FEE_CONFIG: { label: 'Sửa đơn giá', color: 'orange' },
  CREATE_INVOICE: { label: 'Lập hóa đơn', color: 'blue' },
  UPDATE_INVOICE: { label: 'Sửa hóa đơn', color: 'orange' },
  PAY_INVOICE: { label: 'Thu tiền hóa đơn', color: 'green' },
  DELETE_INVOICE: { label: 'Xóa hóa đơn', color: 'red' },
  ASSIGN_USER_RESIDENT: { label: 'Gắn cư dân tài khoản', color: 'cyan' },
  CREATE_RESIDENT_ACCOUNT: { label: 'Cấp tài khoản cư dân', color: 'blue' },
  TOGGLE_USER_ACTIVE: { label: 'Khóa/Mở tài khoản', color: 'volcano' },
};

const ACTION_OPTIONS = Object.entries(ACTION_META).map(([value, meta]) => ({
  value,
  label: `${meta.label} (${value})`,
}));

export function AuditLogsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [keyword, setKeyword] = useState('');
  const [actionFilter, setActionFilter] = useState<string | undefined>(
    undefined,
  );

  const fetchLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await auditLogsApi.getAuditLogs({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        action: actionFilter,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page, limit, keyword, actionFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  if (!isAdmin) {
    return (
      <Card style={{ borderRadius: 12 }}>
        <Result
          status="403"
          title="Không có quyền truy cập"
          subTitle="Nhật ký thao tác hệ thống chỉ dành cho Trưởng Ban quản trị (ADMIN_BQT)."
          extra={
            <a onClick={() => navigate('/dashboard')}>
              Quay về trang Tổng quan
            </a>
          }
        />
      </Card>
    );
  }

  const columns: ColumnsType<AuditLogItem> = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 165,
      render: (val: string) => (
        <Text type="secondary">{formatDateTime(val)}</Text>
      ),
    },
    {
      title: 'Người thực hiện',
      key: 'user',
      width: 210,
      render: (_, record) => (
        <Space orientation="vertical" size={2}>
          <Text strong>{record.user?.fullName ?? '—'}</Text>
          <Space size={4}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              @{record.user?.username}
            </Text>
            <Tag
              color={record.user?.role === 'ADMIN_BQT' ? 'blue' : 'cyan'}
              style={{ marginInlineEnd: 0, fontSize: 11 }}
            >
              {record.user?.role}
            </Tag>
          </Space>
        </Space>
      ),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 175,
      render: (action: string) => {
        const meta = ACTION_META[action];
        return (
          <Tag color={meta?.color ?? 'default'}>
            {meta ? meta.label : action}
          </Tag>
        );
      },
    },
    {
      title: 'Đối tượng',
      key: 'entity',
      width: 150,
      render: (_, record) => (
        <Text code>
          {record.entityType}
          {record.entityId !== null ? `#${record.entityId}` : ''}
        </Text>
      ),
    },
    {
      title: 'Chi tiết thao tác',
      dataIndex: 'details',
      key: 'details',
      render: (details: string) => <Text>{details}</Text>,
    },
  ];

  return (
    <Card
      title={
        <Space>
          <HistoryOutlined style={{ color: '#1E3A8A' }} />
          <span>Nhật ký thao tác hệ thống (Audit Log)</span>
        </Space>
      }
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <Input.Search
          allowClear
          enterButton
          placeholder="Tìm theo nội dung chi tiết hoặc đối tượng..."
          style={{ width: 320 }}
          onSearch={(val) => {
            setKeyword(val);
            setPage(1);
          }}
          onChange={(e) => {
            if (!e.target.value) {
              setKeyword('');
              setPage(1);
            }
          }}
        />
        <Select
          allowClear
          placeholder="Lọc theo loại hành động"
          style={{ width: 250 }}
          options={ACTION_OPTIONS}
          value={actionFilter}
          onChange={(val) => {
            setActionFilter(val);
            setPage(1);
          }}
        />
      </div>

      <Table<AuditLogItem>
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
          showTotal: (t) => `Tổng ${t} bản ghi nhật ký`,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setLimit(nextPageSize);
          },
        }}
      />
    </Card>
  );
}

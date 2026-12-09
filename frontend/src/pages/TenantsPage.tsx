import {
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  PlusOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { roomsApi } from '../api/roomsApi';
import { tenantsApi } from '../api/tenantsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateTenantPayload,
  Room,
  TempResidenceItem,
  TempResidencePreviewResponse,
  Tenant,
  UpdateTenantPayload,
} from '../types/api';
import { formatDate } from '../utils/format';

const { Text } = Typography;

type ActiveFilterValue = 'ALL' | 'ACTIVE' | 'INACTIVE';

interface TenantFormValues {
  roomId: number;
  fullName: string;
  cccd: string;
  phone: string;
  backupPhone?: string;
  permanentAddress: string;
  startDate: Dayjs;
  isPrimary: boolean;
  isActive: boolean;
}

function escapeHtml(text: string | null | undefined): string {
  const str = String(text ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function TenantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const initialRoomParam = searchParams.get('roomId');
  const initialActionParam = searchParams.get('action');

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Tenant[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [roomIdFilter, setRoomIdFilter] = useState<number | undefined>(() =>
    initialRoomParam && !Number.isNaN(Number(initialRoomParam))
      ? Number(initialRoomParam)
      : undefined,
  );
  const [activeFilter, setActiveFilter] = useState<ActiveFilterValue>('ALL');
  const debounceRef = useRef<number | null>(null);

  // Danh sách phòng cho Select
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);

  // Modal Thêm / Sửa khách thuê
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [form] = Form.useForm<TenantFormValues>();

  // Modal Xuất khai báo tạm trú (FT-13)
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportRoomId, setExportRoomId] = useState<number | undefined>(
    undefined,
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] =
    useState<TempResidencePreviewResponse | null>(null);
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  const fetchRooms = useCallback(async () => {
    setRoomsLoading(true);
    try {
      const res = await roomsApi.getRooms({ page: 1, limit: 100 });
      setRooms(res.items);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    try {
      const isActiveParam =
        activeFilter === 'ACTIVE'
          ? true
          : activeFilter === 'INACTIVE'
            ? false
            : undefined;

      const res = await tenantsApi.getTenants({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        roomId: roomIdFilter,
        isActive: isActiveParam,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, roomIdFilter, activeFilter]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    fetchTenants();
  }, [fetchTenants]);

  useEffect(() => {
    if (
      initialActionParam === 'create' &&
      initialRoomParam &&
      !Number.isNaN(Number(initialRoomParam))
    ) {
      const preselectedRoomId = Number(initialRoomParam);
      setEditingTenant(null);
      form.resetFields();
      form.setFieldsValue({
        roomId: preselectedRoomId,
        startDate: dayjs(),
        isPrimary: true,
        isActive: true,
      });
      setModalOpen(true);
      setSearchParams({ roomId: String(preselectedRoomId) }, { replace: true });
    }
  }, [initialActionParam, initialRoomParam, form, setSearchParams]);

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

  const openCreateModal = () => {
    setEditingTenant(null);
    form.resetFields();
    form.setFieldsValue({
      roomId: roomIdFilter,
      startDate: dayjs(),
      isPrimary: true,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (record: Tenant) => {
    setEditingTenant(record);
    form.setFieldsValue({
      roomId: record.roomId,
      fullName: record.fullName,
      cccd: record.cccd,
      phone: record.phone,
      backupPhone: record.backupPhone ?? undefined,
      permanentAddress: record.permanentAddress,
      startDate: dayjs(record.startDate),
      isPrimary: record.isPrimary,
      isActive: record.isActive,
    });
    setModalOpen(true);
  };

  const handleModalSubmit = async (values: TenantFormValues) => {
    setSubmitting(true);
    try {
      if (editingTenant) {
        const payload: UpdateTenantPayload = {
          roomId: values.roomId,
          fullName: values.fullName.trim(),
          cccd: values.cccd.trim(),
          phone: values.phone.trim(),
          backupPhone: values.backupPhone?.trim() || null,
          permanentAddress: values.permanentAddress.trim(),
          startDate: values.startDate.format('YYYY-MM-DD'),
          isPrimary: values.isPrimary,
          isActive: values.isActive,
        };
        await tenantsApi.updateTenant(editingTenant.id, payload);
        message.success('Cập nhật hồ sơ khách thuê thành công!');
      } else {
        const payload: CreateTenantPayload = {
          roomId: values.roomId,
          fullName: values.fullName.trim(),
          cccd: values.cccd.trim(),
          phone: values.phone.trim(),
          backupPhone: values.backupPhone?.trim() || undefined,
          permanentAddress: values.permanentAddress.trim(),
          startDate: values.startDate.format('YYYY-MM-DD'),
          isPrimary: values.isPrimary,
          isActive: values.isActive,
        };
        await tenantsApi.createTenant(payload);
        message.success('Thêm khách thuê mới thành công!');
      }

      setModalOpen(false);
      form.resetFields();
      await Promise.all([fetchTenants(), fetchRooms()]);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await tenantsApi.deleteTenant(id);
      message.success('Xóa hồ sơ khách thuê thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchTenants();
      }
      await fetchRooms();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  // FT-13: Mở Modal & Tải dữ liệu xem trước khai báo tạm trú
  const loadPreview = useCallback(async (selectedRoomId?: number) => {
    setPreviewLoading(true);
    try {
      const data = await tenantsApi.previewTempResidence(selectedRoomId);
      setPreviewData(data);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const openExportModal = () => {
    setExportRoomId(roomIdFilter);
    setExportModalOpen(true);
    loadPreview(roomIdFilter);
  };

  const handleExportRoomChange = (nextRoomId?: number) => {
    setExportRoomId(nextRoomId);
    loadPreview(nextRoomId);
  };

  const handleDownloadExcel = async () => {
    setDownloadingExcel(true);
    try {
      await tenantsApi.downloadTempResidenceExcel(exportRoomId);
      message.success('Tải file khai báo tạm trú Excel thành công!');
    } catch {
      message.error('Không thể tải file Excel, vui lòng thử lại');
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handlePrintPdf = () => {
    if (!previewData) return;
    const printWin = window.open('', '_blank', 'width=1100,height=800');
    if (!printWin) {
      message.warning(
        'Trình duyệt đã chặn cửa sổ in. Vui lòng cho phép popup để in / lưu PDF.',
      );
      return;
    }

    const selectedRoomObj = rooms.find((r) => r.id === exportRoomId);
    const scopeLabel = selectedRoomObj
      ? `Phòng ${selectedRoomObj.roomCode} (${selectedRoomObj.address})`
      : 'Toàn bộ các phòng đang cho thuê';

    const today = dayjs().format('DD/MM/YYYY');
    const rowsHtml = previewData.items
      .map(
        (item, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td><strong>${escapeHtml(item.fullName)}</strong></td>
            <td class="center tabular">${escapeHtml(item.cccd || '—')}</td>
            <td class="center tabular">${escapeHtml(item.phone)}</td>
            <td>${escapeHtml(item.permanentAddress || '—')}</td>
            <td>${escapeHtml(`${item.address} - Phòng ${item.roomCode}`)}</td>
            <td class="center">${item.isPrimary ? 'Người thuê chính' : 'Ở cùng'}</td>
            <td class="center tabular">${escapeHtml(formatDate(item.startDate))}</td>
          </tr>
        `,
      )
      .join('');

    const html = `
      <!doctype html>
      <html lang="vi">
        <head>
          <meta charset="UTF-8" />
          <title>Danh sách khai báo tạm trú</title>
          <style>
            @page {
              size: A4 landscape;
              margin: 12mm;
            }
            * {
              box-sizing: border-box;
            }
            body {
              font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
              color: #0f172a;
              margin: 0;
              padding: 8px;
              font-size: 12px;
              line-height: 1.4;
            }
            .nation-header {
              text-align: center;
              margin-bottom: 14px;
            }
            .nation-title {
              font-size: 13px;
              font-weight: 700;
              text-transform: uppercase;
            }
            .nation-motto {
              font-size: 12px;
              font-weight: 700;
              text-decoration: underline;
              margin-top: 2px;
            }
            .doc-title {
              text-align: center;
              font-size: 16px;
              font-weight: 700;
              margin: 12px 0 4px;
              text-transform: uppercase;
            }
            .doc-sub {
              text-align: center;
              font-size: 12px;
              color: #334155;
              margin-bottom: 12px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 18px;
            }
            th, td {
              border: 1px solid #334155;
              padding: 6px 8px;
              vertical-align: middle;
            }
            th {
              background-color: #f1f5f9;
              font-weight: 700;
              text-align: center;
            }
            .center {
              text-align: center;
            }
            .tabular {
              font-variant-numeric: tabular-nums;
            }
            .signatures {
              display: flex;
              justify-content: space-between;
              padding: 8px 40px 0;
              page-break-inside: avoid;
            }
            .sig-box {
              text-align: center;
              width: 240px;
            }
            .sig-date {
              font-style: italic;
              margin-bottom: 4px;
            }
            .sig-role {
              font-weight: 700;
              text-transform: uppercase;
            }
            .sig-note {
              font-style: italic;
              font-size: 11px;
              color: #475569;
              margin-bottom: 52px;
            }
          </style>
        </head>
        <body>
          <div class="nation-header">
            <div class="nation-title">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div class="nation-motto">Độc lập - Tự do - Hạnh phúc</div>
          </div>

          <div class="doc-title">DANH SÁCH NHÂN KHẨU KHAI BÁO TẠM TRÚ</div>
          <div class="doc-sub">
            Phạm vi: ${escapeHtml(scopeLabel)} &nbsp;|&nbsp; Tổng số nhân khẩu: ${previewData.totalChecked} &nbsp;|&nbsp; Ngày lập: ${today}
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 38px;">STT</th>
                <th style="width: 150px;">Họ và tên</th>
                <th style="width: 105px;">Số CCCD/CMND</th>
                <th style="width: 95px;">Số điện thoại</th>
                <th>Địa chỉ thường trú</th>
                <th>Chỗ ở hiện nay (Địa chỉ - Phòng)</th>
                <th style="width: 115px;">Vai trò</th>
                <th style="width: 90px;">Ngày bắt đầu ở</th>
              </tr>
            </thead>
            <tbody>
              ${
                rowsHtml ||
                '<tr><td colspan="8" class="center">Không có dữ liệu nhân khẩu đang cư trú</td></tr>'
              }
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-box">
              <div class="sig-date">&nbsp;</div>
              <div class="sig-role">Người lập biểu</div>
              <div class="sig-note">(Ký, ghi rõ họ tên)</div>
            </div>
            <div class="sig-box">
              <div class="sig-date">Ngày ${dayjs().format('DD')} tháng ${dayjs().format('MM')} năm ${dayjs().format('YYYY')}</div>
              <div class="sig-role">Chủ cơ sở / Đại diện BQT</div>
              <div class="sig-note">(Ký, ghi rõ họ tên &amp; đóng dấu)</div>
            </div>
          </div>
        </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    window.setTimeout(() => {
      printWin.print();
    }, 250);
  };

  const roomOptions = rooms.map((r) => ({
    value: r.id,
    label: `${r.roomCode} — ${r.address} (Tầng ${r.floor})`,
    searchText: `${r.roomCode} ${r.address}`.toLowerCase(),
  }));

  const columns: ColumnsType<Tenant> = [
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 200,
      render: (name: string, record) => (
        <Space orientation="vertical" size={4}>
          <Text strong>{name}</Text>
          {record.isPrimary ? (
            <Tag color="green" style={{ marginInlineEnd: 0 }}>
              Người thuê chính
            </Tag>
          ) : (
            <Tag color="default" style={{ marginInlineEnd: 0 }}>
              Người ở cùng
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Phòng',
      key: 'room',
      width: 180,
      render: (_, record) =>
        record.room ? (
          <Space orientation="vertical" size={0}>
            <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
              {record.room.roomCode}{' '}
              <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                (Tầng {record.room.floor})
              </Text>
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.room.address}
            </Text>
          </Space>
        ) : (
          '—'
        ),
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 135,
      render: (cccd: string) => (
        <Text className="tabular-nums" strong>
          {cccd}
        </Text>
      ),
    },
    {
      title: 'SĐT liên hệ',
      key: 'phone',
      width: 145,
      render: (_, record) => (
        <Space orientation="vertical" size={0}>
          <Text className="tabular-nums">{record.phone}</Text>
          {record.backupPhone && (
            <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
              DP: {record.backupPhone}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Địa chỉ thường trú',
      dataIndex: 'permanentAddress',
      key: 'permanentAddress',
      ellipsis: true,
    },
    {
      title: 'Ngày bắt đầu ở',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 125,
      align: 'center',
      render: (d: string) => (
        <Text className="tabular-nums">{formatDate(d)}</Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 130,
      align: 'center',
      render: (isActive: boolean) =>
        isActive ? (
          <Tag color="green">Đang ở</Tag>
        ) : (
          <Tag color="default">Đã trả phòng</Tag>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: isAdmin ? 155 : 85,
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
          {isAdmin && (
            <Popconfirm
              title="Xóa hồ sơ khách thuê này?"
              description="Trạng thái phòng sẽ được tự động cập nhật lại."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />}>
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const previewColumns: ColumnsType<TempResidenceItem> = [
    {
      title: 'STT',
      key: 'stt',
      width: 55,
      align: 'center',
      render: (_, __, idx) => idx + 1,
    },
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 155,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 125,
      render: (cccd: string) =>
        cccd ? (
          <Text className="tabular-nums">{cccd}</Text>
        ) : (
          <Tag color="red">Thiếu</Tag>
        ),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 110,
      render: (phone: string) => <Text className="tabular-nums">{phone}</Text>,
    },
    {
      title: 'Địa chỉ thường trú',
      dataIndex: 'permanentAddress',
      key: 'permanentAddress',
      ellipsis: true,
      render: (addr: string) => addr || <Tag color="red">Thiếu</Tag>,
    },
    {
      title: 'Phòng / Cơ sở',
      key: 'roomAddress',
      width: 185,
      render: (_, record) => (
        <Text style={{ fontSize: 12 }}>
          <strong style={{ color: '#1E3A8A' }}>{record.roomCode}</strong> —{' '}
          {record.address}
        </Text>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'isPrimary',
      key: 'isPrimary',
      width: 125,
      align: 'center',
      render: (isPrimary: boolean) =>
        isPrimary ? (
          <Tag color="green">Người thuê chính</Tag>
        ) : (
          <Tag color="default">Ở cùng</Tag>
        ),
    },
    {
      title: 'Bắt đầu ở',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 105,
      align: 'center',
      render: (d: string) => (
        <Text className="tabular-nums">{formatDate(d)}</Text>
      ),
    },
  ];

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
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
              placeholder="Tìm số CCCD, SĐT hoặc họ tên..."
              style={{ width: 270 }}
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            <Select
              showSearch
              allowClear
              loading={roomsLoading}
              placeholder="Lọc theo phòng"
              style={{ width: 250 }}
              value={roomIdFilter}
              options={roomOptions}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
              onChange={(val) => {
                setRoomIdFilter(val);
                setPage(1);
                if (val) {
                  setSearchParams({ roomId: String(val) }, { replace: true });
                } else {
                  setSearchParams({}, { replace: true });
                }
              }}
            />

            <Segmented<ActiveFilterValue>
              options={[
                { label: 'Tất cả', value: 'ALL' },
                { label: 'Đang ở', value: 'ACTIVE' },
                { label: 'Đã trả phòng', value: 'INACTIVE' },
              ]}
              value={activeFilter}
              onChange={(val) => {
                setActiveFilter(val);
                setPage(1);
              }}
            />
          </Space>

          <Space wrap size={10}>
            <Button
              icon={<FileExcelOutlined style={{ color: '#059669' }} />}
              onClick={openExportModal}
            >
              Xuất khai báo tạm trú
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateModal}
            >
              Thêm khách thuê
            </Button>
          </Space>
        </div>

        <Table<Tenant>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          scroll={{ x: 1120 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} khách thuê`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Thêm / Cập nhật hồ sơ khách thuê */}
      <Modal
        title={
          editingTenant
            ? 'Cập nhật hồ sơ khách thuê'
            : 'Thêm hồ sơ khách thuê mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingTenant ? 'Lưu thay đổi' : 'Thêm khách thuê'}
        cancelText="Hủy"
        confirmLoading={submitting}
        width={640}
        destroyOnHidden
      >
        <Form<TenantFormValues>
          form={form}
          layout="vertical"
          onFinish={handleModalSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Phòng thuê"
                name="roomId"
                rules={[{ required: true, message: 'Vui lòng chọn phòng thuê' }]}
              >
                <Select
                  showSearch
                  loading={roomsLoading}
                  placeholder="Chọn phòng..."
                  options={roomOptions}
                  filterOption={(input, option) =>
                    (option?.searchText ?? '').includes(
                      input.trim().toLowerCase(),
                    )
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                label="Họ và tên"
                name="fullName"
                rules={[
                  { required: true, message: 'Vui lòng nhập họ và tên' },
                  {
                    whitespace: true,
                    message: 'Họ và tên không được chỉ chứa khoảng trắng',
                  },
                ]}
              >
                <Input placeholder="VD: Nguyễn Minh Anh" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Số CCCD/CMND"
                name="cccd"
                rules={[
                  { required: true, message: 'Vui lòng nhập số CCCD/CMND' },
                  {
                    pattern: /^(\d{9}|\d{12})$/,
                    message: 'Số CCCD/CMND phải gồm đúng 9 hoặc 12 chữ số',
                  },
                ]}
              >
                <Input placeholder="9 hoặc 12 chữ số" maxLength={12} />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                label="Ngày bắt đầu ở"
                name="startDate"
                rules={[
                  { required: true, message: 'Vui lòng chọn ngày bắt đầu ở' },
                ]}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  placeholder="Chọn ngày..."
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Số điện thoại chính"
                name="phone"
                rules={[
                  { required: true, message: 'Vui lòng nhập số điện thoại' },
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT phải gồm 10–11 chữ số, bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="VD: 0912345678" maxLength={11} />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                label="Số điện thoại dự phòng (tùy chọn)"
                name="backupPhone"
                rules={[
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT dự phòng phải gồm 10–11 chữ số, bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="VD: 0988123456" maxLength={11} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Địa chỉ thường trú (trên CCCD)"
            name="permanentAddress"
            rules={[
              { required: true, message: 'Vui lòng nhập địa chỉ thường trú' },
              {
                whitespace: true,
                message: 'Địa chỉ thường trú không được để trống',
              },
            ]}
          >
            <Input placeholder="VD: Xã Hải Bối, Đông Anh, Hà Nội" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Đặt làm người thuê chính của phòng"
                name="isPrimary"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Người thuê chính"
                  unCheckedChildren="Ở cùng"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Trạng thái cư trú"
                name="isActive"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Đang cư trú"
                  unCheckedChildren="Đã trả phòng"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Modal Xuất khai báo tạm trú (FT-13) */}
      <Modal
        title={
          <Space>
            <FileExcelOutlined style={{ color: '#059669' }} />
            <span>Xuất danh sách khai báo tạm trú (FT-13)</span>
          </Space>
        }
        open={exportModalOpen}
        onCancel={() => setExportModalOpen(false)}
        width={900}
        footer={[
          <Button key="close" onClick={() => setExportModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            icon={<PrinterOutlined />}
            disabled={!previewData || previewData.items.length === 0}
            onClick={handlePrintPdf}
          >
            In / Lưu PDF
          </Button>,
          <Button
            key="excel"
            type="primary"
            icon={<FileExcelOutlined />}
            loading={downloadingExcel}
            disabled={!previewData || previewData.items.length === 0}
            onClick={handleDownloadExcel}
          >
            Tải file Excel (.xlsx)
          </Button>,
        ]}
      >
        <Space
          orientation="vertical"
          size={16}
          style={{ width: '100%', marginTop: 12 }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <Space>
              <Text strong>Phạm vi xuất:</Text>
              <Select
                showSearch
                allowClear
                placeholder="Tất cả các phòng đang cho thuê"
                style={{ width: 320 }}
                value={exportRoomId}
                options={roomOptions}
                filterOption={(input, option) =>
                  (option?.searchText ?? '').includes(
                    input.trim().toLowerCase(),
                  )
                }
                onChange={(val) => handleExportRoomChange(val)}
              />
            </Space>

            {previewData && (
              <Space size={8}>
                <Tag color="blue">Tổng kiểm tra: {previewData.totalChecked}</Tag>
                <Tag color="green">Hợp lệ: {previewData.validCount}</Tag>
                {previewData.warningCount > 0 && (
                  <Tag color="orange">Thiếu tin: {previewData.warningCount}</Tag>
                )}
              </Space>
            )}
          </div>

          {previewLoading ? (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <Spin size="large" />
            </div>
          ) : (
            <>
              {previewData && previewData.warnings.length > 0 && (
                <Alert
                  type="warning"
                  showIcon
                  icon={<ExclamationCircleOutlined />}
                  title={`Phát hiện ${previewData.warnings.length} hồ sơ thiếu thông tin khai báo tạm trú`}
                  description={
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {previewData.warnings.map((w) => (
                        <li key={w.tenantId}>
                          <strong>
                            Phòng {w.roomCode} - {w.fullName}:
                          </strong>{' '}
                          thiếu {w.missingFields.join(', ')}
                        </li>
                      ))}
                    </ul>
                  }
                />
              )}

              <Table<TempResidenceItem>
                rowKey="id"
                columns={previewColumns}
                dataSource={previewData?.items ?? []}
                size="small"
                scroll={{ x: 820, y: 340 }}
                pagination={{ pageSize: 10, showSizeChanger: false }}
                locale={{
                  emptyText: 'Không có khách thuê đang cư trú trong phạm vi đã chọn',
                }}
              />
            </>
          )}
        </Space>
      </Modal>
    </Space>
  );
}

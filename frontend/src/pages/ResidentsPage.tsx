import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  PlusOutlined,
  PrinterOutlined,
  TeamOutlined,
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
  Select,
  Space,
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
import { householdsApi } from '../api/householdsApi';
import { residentsApi } from '../api/residentsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CreateResidentPayload,
  Household,
  ResidenceType,
  Resident,
  TempResidenceItem,
  TempResidencePreviewResponse,
  UpdateResidentPayload,
} from '../types/api';
import { formatDate } from '../utils/format';

const { Text } = Typography;

interface ResidentFormValues {
  householdId: number;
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
  isActive: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function ResidentsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Resident[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Bộ lọc kết hợp
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [householdIdFilter, setHouseholdIdFilter] = useState<
    number | undefined
  >(() => {
    const raw = searchParams.get('householdId');
    const parsed = raw ? Number(raw) : NaN;
    return !Number.isNaN(parsed) && parsed > 0 ? parsed : undefined;
  });
  const [floorFilter, setFloorFilter] = useState<number | undefined>(undefined);
  const [residenceFilter, setResidenceFilter] = useState<
    ResidenceType | undefined
  >(undefined);
  const [activeFilter, setActiveFilter] = useState<string | undefined>(
    undefined,
  );
  const debounceRef = useRef<number | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Danh sách hộ gia đình để gán cư dân
  const [households, setHouseholds] = useState<Household[]>([]);

  // Modal Thêm / Sửa cư dân
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [form] = Form.useForm<ResidentFormValues>();

  // Modal Xuất khai báo tạm trú
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportHouseholdId, setExportHouseholdId] = useState<
    number | undefined
  >(undefined);
  const [exportFloor, setExportFloor] = useState<number | undefined>(undefined);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] =
    useState<TempResidencePreviewResponse | null>(null);
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  useEffect(() => {
    let isMounted = true;
    residentsApi
      .getResidents({
        page,
        limit,
        keyword: keyword.trim() || undefined,
        householdId: householdIdFilter,
        floor: floorFilter,
        residenceType: residenceFilter,
        isActive:
          activeFilter === 'true'
            ? true
            : activeFilter === 'false'
              ? false
              : undefined,
      })
      .then((res) => {
        if (!isMounted) return;
        setItems(res.items);
        setTotal(res.meta.total);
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
  }, [
    page,
    limit,
    keyword,
    householdIdFilter,
    floorFilter,
    residenceFilter,
    activeFilter,
    refreshTick,
  ]);

  useEffect(() => {
    let isMounted = true;
    householdsApi
      .getHouseholds({ page: 1, limit: 100, isActive: true })
      .then((res) => {
        if (isMounted) setHouseholds(res.items);
      })
      .catch(() => {
        // Bỏ qua
      });

    return () => {
      isMounted = false;
    };
  }, [refreshTick]);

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
    setEditingResident(null);
    form.resetFields();
    form.setFieldsValue({
      householdId: householdIdFilter,
      relationship: 'Thành viên',
      residenceType: 'THUONG_TRU',
      startDate: dayjs(),
      isHead: false,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (record: Resident) => {
    setEditingResident(record);
    form.setFieldsValue({
      householdId: record.householdId,
      fullName: record.fullName,
      dob: record.dob ? dayjs(record.dob) : null,
      gender: record.gender ?? undefined,
      cccd: record.cccd,
      phone: record.phone ?? undefined,
      backupPhone: record.backupPhone ?? undefined,
      permanentAddress: record.permanentAddress,
      relationship: record.relationship,
      residenceType: record.residenceType,
      startDate: dayjs(record.startDate),
      isHead: record.isHead,
      isActive: record.isActive,
    });
    setModalOpen(true);
  };

  const handleModalSubmit = async (values: ResidentFormValues) => {
    setSubmitting(true);
    try {
      if (editingResident) {
        const payload: UpdateResidentPayload = {
          householdId: values.householdId,
          fullName: values.fullName.trim(),
          dob: values.dob ? values.dob.format('YYYY-MM-DD') : null,
          gender: values.gender ?? null,
          cccd: values.cccd.trim(),
          phone: values.phone?.trim() || null,
          backupPhone: values.backupPhone?.trim() || null,
          permanentAddress: values.permanentAddress.trim(),
          relationship: values.relationship.trim() || 'Thành viên',
          residenceType: values.residenceType,
          startDate: values.startDate.format('YYYY-MM-DD'),
          isHead: values.isHead,
          isActive: values.isActive,
        };
        await residentsApi.updateResident(editingResident.id, payload);
        message.success('Cập nhật hồ sơ cư dân thành công!');
      } else {
        const payload: CreateResidentPayload = {
          householdId: values.householdId,
          fullName: values.fullName.trim(),
          dob: values.dob ? values.dob.format('YYYY-MM-DD') : null,
          gender: values.gender ?? null,
          cccd: values.cccd.trim(),
          phone: values.phone?.trim() || null,
          backupPhone: values.backupPhone?.trim() || null,
          permanentAddress: values.permanentAddress.trim(),
          relationship: values.relationship.trim() || 'Thành viên',
          residenceType: values.residenceType,
          startDate: values.startDate.format('YYYY-MM-DD'),
          isHead: values.isHead,
          isActive: values.isActive,
        };
        await residentsApi.createResident(payload);
        message.success('Thêm cư dân mới thành công!');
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
      await residentsApi.deleteResident(id);
      message.success('Xóa hồ sơ cư dân thành công!');
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      }
      triggerReload();
    } catch {
      // Lỗi đã hiển thị qua interceptor
    }
  };

  const loadPreview = async (hhId?: number, fl?: number) => {
    setPreviewLoading(true);
    try {
      const data = await residentsApi.previewTempResidence({
        householdId: hhId,
        floor: fl,
      });
      setPreviewData(data);
    } catch {
      // Lỗi đã hiển thị qua interceptor
    } finally {
      setPreviewLoading(false);
    }
  };

  const openExportModal = () => {
    setExportHouseholdId(householdIdFilter);
    setExportFloor(floorFilter);
    setExportModalOpen(true);
    loadPreview(householdIdFilter, floorFilter);
  };

  const handleDownloadExcel = async () => {
    setDownloadingExcel(true);
    try {
      await residentsApi.downloadTempResidenceExcel({
        householdId: exportHouseholdId,
        floor: exportFloor,
      });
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

    const selectedHhObj = households.find((h) => h.id === exportHouseholdId);
    const scopeLabel = selectedHhObj
      ? `Hộ ${selectedHhObj.householdCode} — Căn hộ ${selectedHhObj.apartment.apartmentCode}`
      : exportFloor
        ? `Tầng ${exportFloor} — Chung cư BlueMoon`
        : 'Toàn bộ Chung cư BlueMoon (30 Tầng)';

    const today = dayjs().format('DD/MM/YYYY');
    const rowsHtml = previewData.items
      .map(
        (item, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td><strong>${escapeHtml(item.fullName)}</strong></td>
            <td class="center tabular">${escapeHtml(formatDate(item.dob))}</td>
            <td class="center">${escapeHtml(item.gender ?? '—')}</td>
            <td class="center tabular">${escapeHtml(item.cccd || '—')}</td>
            <td class="center tabular">${escapeHtml(item.phone || '—')}</td>
            <td>${escapeHtml(item.permanentAddress || '—')}</td>
            <td>${escapeHtml(`Căn hộ ${item.apartmentCode} - Tầng ${item.floor} (${item.householdCode})`)}</td>
            <td class="center">${escapeHtml(item.relationship)}</td>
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
          <title>Danh sách khai báo tạm trú Chung cư BlueMoon</title>
          <style>
            @page { size: A4 landscape; margin: 12mm; }
            * { box-sizing: border-box; }
            body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; padding: 8px; font-size: 11px; line-height: 1.4; }
            .nation-header { text-align: center; margin-bottom: 14px; }
            .nation-title { font-size: 13px; font-weight: 700; text-transform: uppercase; }
            .nation-motto { font-size: 12px; font-weight: 700; text-decoration: underline; margin-top: 2px; }
            .doc-title { text-align: center; font-size: 15px; font-weight: 700; margin: 12px 0 4px; text-transform: uppercase; }
            .doc-sub { text-align: center; font-size: 12px; color: #334155; margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
            th, td { border: 1px solid #334155; padding: 5px 6px; vertical-align: middle; }
            th { background-color: #f1f5f9; font-weight: 700; text-align: center; }
            .center { text-align: center; }
            .tabular { font-variant-numeric: tabular-nums; }
            .footer-sign { display: flex; justify-content: space-between; margin-top: 20px; padding: 0 36px; }
            .sign-box { text-align: center; width: 260px; }
            .sign-role { font-weight: 700; text-transform: uppercase; margin-bottom: 52px; }
          </style>
        </head>
        <body>
          <div class="nation-header">
            <div class="nation-title">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div class="nation-motto">Độc lập - Tự do - Hạnh phúc</div>
          </div>
          <div class="doc-title">DANH SÁCH CƯ DÂN KHAI BÁO TẠM TRÚ — CHUNG CƯ BLUEMOON</div>
          <div class="doc-sub">Phạm vi: ${escapeHtml(scopeLabel)} · Tổng số cư dân tạm trú: ${previewData.totalChecked} · Ngày lập: ${today}</div>
          <table>
            <thead>
              <tr>
                <th>STT</th>
                <th>Họ và tên</th>
                <th>Ngày sinh</th>
                <th>Giới tính</th>
                <th>Số CCCD</th>
                <th>Số điện thoại</th>
                <th>Địa chỉ thường trú</th>
                <th>Chỗ ở hiện nay</th>
                <th>Quan hệ</th>
                <th>Ngày cư trú</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="footer-sign">
            <div class="sign-box">
              <div><em>Ngày ${dayjs().date()} tháng ${dayjs().month() + 1} năm ${dayjs().year()}</em></div>
              <div class="sign-role">XÁC NHẬN CỦA CÔNG AN PHƯỜNG</div>
              <div>(Ký, ghi rõ họ tên và đóng dấu)</div>
            </div>
            <div class="sign-box">
              <div><em>Ngày ${dayjs().date()} tháng ${dayjs().month() + 1} năm ${dayjs().year()}</em></div>
              <div class="sign-role">BAN QUẢN TRỊ CHUNG CƯ</div>
              <div>(Ký, ghi rõ họ tên)</div>
            </div>
          </div>
          <script>window.onload = function () { window.print(); };</script>
        </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  const householdOptions = useMemo(
    () =>
      households.map((hh) => ({
        value: hh.id,
        label: `${hh.householdCode} — Căn hộ ${hh.apartment.apartmentCode} (${hh.headName})`,
        searchText:
          `${hh.householdCode} ${hh.apartment.apartmentCode} ${hh.headName}`.toLowerCase(),
      })),
    [households],
  );

  const floorOptions = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        value: i + 1,
        label: `Tầng ${i + 1}`,
      })),
    [],
  );

  const columns: ColumnsType<Resident> = [
    {
      title: 'Hộ gia đình / Căn hộ',
      key: 'householdApartment',
      width: 195,
      render: (_, record) => (
        <div>
          <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
            {record.household.apartment.apartmentCode}
          </Text>{' '}
          <Text type="secondary" style={{ fontSize: 12 }}>
            (Tầng {record.household.apartment.floor})
          </Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
              {record.household.householdCode} · {record.household.headName}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Họ tên',
      dataIndex: 'fullName',
      key: 'fullName',
      width: 190,
      render: (name: string, record) => (
        <Space orientation="vertical" size={2}>
          <Space size={6}>
            <Text strong>{name}</Text>
            {record.isHead && <Tag color="blue">Chủ hộ</Tag>}
          </Space>
          {!record.isActive && <Tag color="default">Đã chuyển đi</Tag>}
        </Space>
      ),
    },
    {
      title: 'Ngày sinh / Giới tính',
      key: 'dobGender',
      width: 145,
      render: (_, record) => (
        <div>
          <Text className="tabular-nums">
            {record.dob ? formatDate(record.dob) : '—'}
          </Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.gender || 'Chưa rõ'}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 135,
      render: (cccd: string) => (
        <Text strong className="tabular-nums">
          {cccd}
        </Text>
      ),
    },
    {
      title: 'Quan hệ với chủ hộ',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 140,
      align: 'center',
      render: (rel: string) => <Tag color="default">{rel}</Tag>,
    },
    {
      title: 'Hình thức cư trú',
      dataIndex: 'residenceType',
      key: 'residenceType',
      width: 140,
      align: 'center',
      render: (type: ResidenceType) =>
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
      width: 125,
      render: (phone: string | null) => (
        <Text className="tabular-nums">{phone || '—'}</Text>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 125,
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
              title={`Xóa hồ sơ cư dân "${record.fullName}"?`}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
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
      render: (_, __, index) => index + 1,
    },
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
      width: 105,
      render: (d: string | null) => (
        <Text className="tabular-nums">{d ? formatDate(d) : '—'}</Text>
      ),
    },
    {
      title: 'Số CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (cccd: string) => <Text className="tabular-nums">{cccd}</Text>,
    },
    {
      title: 'Địa chỉ thường trú',
      dataIndex: 'permanentAddress',
      key: 'permanentAddress',
      width: 220,
      ellipsis: true,
    },
    {
      title: 'Căn hộ / Hộ',
      key: 'apt',
      width: 165,
      render: (_, r) => (
        <Text className="tabular-nums">
          <strong style={{ color: '#1E3A8A' }}>{r.apartmentCode}</strong> (Tầng{' '}
          {r.floor}) · {r.householdCode}
        </Text>
      ),
    },
    {
      title: 'Ngày cư trú',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 110,
      render: (d: string) => formatDate(d),
    },
    {
      title: 'Kiểm tra',
      key: 'isValid',
      width: 110,
      align: 'center',
      render: (_, r) =>
        r.isValid ? (
          <Tag color="green" icon={<CheckCircleOutlined />}>
            Đủ hồ sơ
          </Tag>
        ) : (
          <Tag color="red" icon={<ExclamationCircleOutlined />}>
            Thiếu TT
          </Tag>
        ),
    },
  ];

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Card
        title={
          <Space>
            <TeamOutlined style={{ color: '#1E3A8A' }} />
            <span>Quản lý Hồ sơ Cư dân Chung cư BlueMoon</span>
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
          <Space wrap size={10}>
            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm họ tên, CCCD, SĐT, mã hộ, mã căn..."
              style={{ width: 290 }}
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearchImmediate}
            />

            <Select<number | undefined>
              allowClear
              showSearch
              placeholder="Lọc theo hộ gia đình"
              style={{ width: 240 }}
              value={householdIdFilter}
              options={householdOptions}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
              onChange={(val) => {
                setLoading(true);
                setHouseholdIdFilter(val);
                setPage(1);
              }}
            />

            <Select<number | undefined>
              allowClear
              placeholder="Lọc tầng"
              style={{ width: 120 }}
              value={floorFilter}
              options={floorOptions}
              onChange={(val) => {
                setLoading(true);
                setFloorFilter(val);
                setPage(1);
              }}
            />

            <Select<ResidenceType | undefined>
              allowClear
              placeholder="Hình thức cư trú"
              style={{ width: 155 }}
              value={residenceFilter}
              options={[
                { value: 'THUONG_TRU', label: 'Thường trú' },
                { value: 'TAM_TRU', label: 'Tạm trú' },
              ]}
              onChange={(val) => {
                setLoading(true);
                setResidenceFilter(val);
                setPage(1);
              }}
            />

            <Select<string | undefined>
              allowClear
              placeholder="Trạng thái"
              style={{ width: 135 }}
              value={activeFilter}
              options={[
                { value: 'true', label: 'Đang cư trú' },
                { value: 'false', label: 'Đã chuyển đi' },
              ]}
              onChange={(val) => {
                setLoading(true);
                setActiveFilter(val);
                setPage(1);
              }}
            />
          </Space>

          <Space wrap>
            <Button
              icon={<FileExcelOutlined />}
              style={{
                borderColor: '#059669',
                color: '#059669',
                fontWeight: 500,
              }}
              onClick={openExportModal}
            >
              Xuất file tạm trú (.xlsx / PDF)
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateModal}
            >
              Thêm cư dân mới
            </Button>
          </Space>
        </div>

        <Table<Resident>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={items}
          scroll={{ x: 1260 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} cư dân`,
            onChange: (nextPage, nextSize) => {
              setLoading(true);
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      </Card>

      {/* Modal Thêm / Sửa cư dân */}
      <Modal
        title={
          editingResident
            ? `Cập nhật hồ sơ — ${editingResident.fullName}`
            : 'Thêm hồ sơ cư dân mới'
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        okText={editingResident ? 'Lưu thay đổi' : 'Thêm cư dân'}
        cancelText="Hủy"
        confirmLoading={submitting}
        width={680}
        destroyOnHidden
      >
        <Form<ResidentFormValues>
          form={form}
          layout="vertical"
          onFinish={handleModalSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col span={14}>
              <Form.Item
                label="Thuộc hộ gia đình"
                name="householdId"
                rules={[
                  { required: true, message: 'Vui lòng chọn hộ gia đình' },
                ]}
              >
                <Select
                  showSearch
                  placeholder="Chọn hộ gia đình..."
                  options={householdOptions}
                  filterOption={(input, option) =>
                    (option?.searchText ?? '').includes(
                      input.trim().toLowerCase(),
                    )
                  }
                />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                label="Họ và tên"
                name="fullName"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
              >
                <Input placeholder="VD: Nguyễn Minh Quân" />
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
                  placeholder="Chọn giới tính"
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
                label="Số CCCD/CMND"
                name="cccd"
                rules={[
                  { required: true, message: 'Vui lòng nhập số CCCD' },
                  {
                    pattern: /^(\d{9}|\d{12})$/,
                    message: 'CCCD gồm đúng 9 hoặc 12 chữ số',
                  },
                ]}
              >
                <Input placeholder="VD: 001092001234" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                label="Số điện thoại"
                name="phone"
                rules={[
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT 10–11 chữ số bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="Bỏ trống nếu là trẻ nhỏ" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="SĐT dự phòng"
                name="backupPhone"
                rules={[
                  {
                    pattern: /^0\d{9,10}$/,
                    message: 'SĐT 10–11 chữ số bắt đầu bằng 0',
                  },
                ]}
              >
                <Input placeholder="Không bắt buộc" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="Quan hệ với chủ hộ"
                name="relationship"
                rules={[{ required: true, message: 'Vui lòng chọn quan hệ' }]}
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
            <Col span={12}>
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
            <Col span={12}>
              <Form.Item
                label="Ngày bắt đầu cư trú"
                name="startDate"
                rules={[{ required: true, message: 'Chọn ngày bắt đầu' }]}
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

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Đặt làm Chủ hộ của hộ gia đình"
                name="isHead"
                valuePropName="checked"
              >
                <Switch checkedChildren="Chủ hộ" unCheckedChildren="Thành viên" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Trạng thái cư trú"
                name="isActive"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Đang cư trú"
                  unCheckedChildren="Đã chuyển đi"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Modal Xuất file khai báo tạm trú (Excel / PDF) */}
      <Modal
        title="Kiểm tra & Xuất Danh sách Khai báo Tạm trú (Chung cư BlueMoon)"
        open={exportModalOpen}
        onCancel={() => setExportModalOpen(false)}
        width={1060}
        footer={[
          <Button key="close" onClick={() => setExportModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            icon={<PrinterOutlined />}
            disabled={!previewData || previewData.totalChecked === 0}
            onClick={handlePrintPdf}
          >
            In / Lưu PDF (A4)
          </Button>,
          <Button
            key="excel"
            type="primary"
            icon={<FileExcelOutlined />}
            loading={downloadingExcel}
            disabled={!previewData || previewData.totalChecked === 0}
            onClick={handleDownloadExcel}
          >
            Tải file Excel (.xlsx)
          </Button>,
        ]}
      >
        <Space
          orientation="vertical"
          size={14}
          style={{ width: '100%', marginTop: 8 }}
        >
          <Space wrap size={12}>
            <Select<number | undefined>
              allowClear
              showSearch
              placeholder="Tất cả hộ tạm trú"
              style={{ width: 280 }}
              value={exportHouseholdId}
              options={householdOptions}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
              onChange={(val) => {
                setExportHouseholdId(val);
                loadPreview(val, exportFloor);
              }}
            />

            <Select<number | undefined>
              allowClear
              placeholder="Tất cả tầng"
              style={{ width: 140 }}
              value={exportFloor}
              options={floorOptions}
              onChange={(val) => {
                setExportFloor(val);
                loadPreview(exportHouseholdId, val);
              }}
            />

            {previewData && (
              <Space>
                <Tag color="blue">
                  Tổng tạm trú: {previewData.totalChecked}
                </Tag>
                <Tag color="green">Hợp lệ: {previewData.validCount}</Tag>
                {previewData.warningCount > 0 && (
                  <Tag color="red">
                    Thiếu thông tin: {previewData.warningCount}
                  </Tag>
                )}
              </Space>
            )}
          </Space>

          {previewData && previewData.warningCount > 0 && (
            <Alert
              type="warning"
              showIcon
              title={`Có ${previewData.warningCount} cư dân tạm trú còn thiếu thông tin bắt buộc`}
              description={
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {previewData.warnings.map((w) => (
                    <li key={w.residentId}>
                      Căn hộ {w.apartmentCode} ({w.householdCode}) —{' '}
                      {w.fullName}: thiếu {w.missingFields.join(', ')}
                    </li>
                  ))}
                </ul>
              }
            />
          )}

          <Table<TempResidenceItem>
            rowKey="id"
            loading={previewLoading}
            columns={previewColumns}
            dataSource={previewData?.items ?? []}
            pagination={{ pageSize: 8 }}
            scroll={{ x: 960 }}
            size="small"
          />
        </Space>
      </Modal>
    </Space>
  );
}

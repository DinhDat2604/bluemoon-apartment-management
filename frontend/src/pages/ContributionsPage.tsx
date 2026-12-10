import {
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FileDoneOutlined,
  HeartOutlined,
  LockOutlined,
  PlusOutlined,
  PrinterOutlined,
  TeamOutlined,
  UnlockOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Radio,
  Row,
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
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import html2canvas from 'html2canvas';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { contributionsApi } from '../api/contributionsApi';
import { householdsApi } from '../api/householdsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CampaignStatus,
  ContributionCampaignDetailResponse,
  ContributionCampaignListResponse,
  ContributionCampaignSummary,
  ContributionRecordItem,
  CreateContributionCampaignPayload,
  CreateContributionRecordPayload,
  Household,
  PaymentMethod,
  UpdateContributionCampaignPayload,
  UpdateContributionRecordPayload,
} from '../types/api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;

const QUICK_AMOUNTS = [
  { label: '100k', value: 100_000 },
  { label: '200k', value: 200_000 },
  { label: '500k', value: 500_000 },
  { label: '1 triệu', value: 1_000_000 },
  { label: '2 triệu', value: 2_000_000 },
];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản',
};

const CUSTOM_RESIDENT_KEY = '__CUSTOM__';

interface CampaignFormValues {
  code?: string;
  title: string;
  organizer?: string;
  description?: string;
  suggestedAmount?: number | null;
  startDate: Dayjs;
  endDate?: Dayjs | null;
}

interface RecordFormValues {
  householdId?: number;
  residentSelection?: number | typeof CUSTOM_RESIDENT_KEY;
  contributorName?: string;
  relationship?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  note?: string;
}

interface BatchHouseholdRow {
  householdId: number;
  apartmentCode: string;
  floor: number;
  householdCode: string;
  headName: string;
  residents: Household['residents'];
  residentId: number | null;
  amount: number | null;
  paymentMethod: PaymentMethod;
  note: string;
}

export function ContributionsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  // Danh sách đợt quỹ (phần trên)
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [campaigns, setCampaigns] = useState<ContributionCampaignSummary[]>([]);
  const [campaignSummary, setCampaignSummary] = useState<
    ContributionCampaignListResponse['summary'] | null
  >(null);
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<
    CampaignStatus | undefined
  >(undefined);
  const [campaignSearchInput, setCampaignSearchInput] = useState('');
  const [campaignKeyword, setCampaignKeyword] = useState('');
  const campaignSearchDebounceRef = useRef<number | null>(null);

  // Đợt đang chọn & Chi tiết (phần dưới)
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [campaignDetail, setCampaignDetail] =
    useState<ContributionCampaignDetailResponse | null>(null);
  const [recordSearchInput, setRecordSearchInput] = useState('');
  const [recordKeyword, setRecordKeyword] = useState('');
  const [recordPaymentMethod, setRecordPaymentMethod] = useState<
    PaymentMethod | undefined
  >(undefined);
  const recordSearchDebounceRef = useRef<number | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);

  // Danh sách hộ gia đình & cư dân (cho Modal 2 cấp)
  const [householdsLoading, setHouseholdsLoading] = useState(false);
  const [households, setHouseholds] = useState<Household[]>([]);

  // Modal Tạo / Sửa Đợt vận động quỹ
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<ContributionCampaignSummary | null>(null);
  const [submittingCampaign, setSubmittingCampaign] = useState(false);
  const [campaignForm] = Form.useForm<CampaignFormValues>();

  // Modal Thêm / Sửa Lượt đóng góp
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] =
    useState<ContributionRecordItem | null>(null);
  const [submittingRecord, setSubmittingRecord] = useState(false);
  const [recordForm] = Form.useForm<RecordFormValues>();

  const watchedHouseholdId = Form.useWatch('householdId', recordForm);
  const watchedResidentSelection = Form.useWatch(
    'residentSelection',
    recordForm,
  );

  // Modal Ghi nhận nhanh nhiều hộ (Batch Entry)
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchRows, setBatchRows] = useState<BatchHouseholdRow[]>([]);
  const [batchFloorFilter, setBatchFloorFilter] = useState<number | undefined>(
    undefined,
  );
  const [batchSearchText, setBatchSearchText] = useState('');

  // Modal In / Xuất PDF công khai khổ A4
  const [printReportOpen, setPrintReportOpen] = useState(false);

  // Modal Phiếu xác nhận đóng góp tự nguyện (PNG + Print)
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certRecord, setCertRecord] = useState<ContributionRecordItem | null>(
    null,
  );
  const [downloadingCertPng, setDownloadingCertPng] = useState(false);
  const certRef = useRef<HTMLDivElement | null>(null);

  // Nạp toàn bộ hộ gia đình đang hoạt động (kèm cư dân)
  const fetchHouseholds = useCallback(async () => {
    setHouseholdsLoading(true);
    try {
      const firstPage = await householdsApi.getHouseholds({
        page: 1,
        limit: 100,
        isActive: true,
      });
      const collected = [...firstPage.items];
      const totalPages = firstPage.meta?.totalPages ?? 1;
      for (let p = 2; p <= totalPages; p += 1) {
        const nextPage = await householdsApi.getHouseholds({
          page: p,
          limit: 100,
          isActive: true,
        });
        collected.push(...nextPage.items);
      }
      setHouseholds(collected);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setHouseholdsLoading(false);
    }
  }, []);

  const fetchCampaigns = useCallback(async () => {
    setCampaignsLoading(true);
    try {
      const res = await contributionsApi.getCampaigns({
        page: 1,
        limit: 50,
        status: campaignStatusFilter,
        keyword: campaignKeyword.trim() || undefined,
      });
      setCampaigns(res.items);
      setCampaignSummary(res.summary);
      setSelectedCampaignId((prev) => {
        if (prev !== null && res.items.some((c) => c.id === prev)) {
          return prev;
        }
        const preferred =
          res.items.find((c) => c.status === 'DANG_MO') ?? res.items[0];
        return preferred ? preferred.id : null;
      });
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setCampaignsLoading(false);
    }
  }, [campaignStatusFilter, campaignKeyword]);

  const fetchCampaignDetail = useCallback(async () => {
    if (selectedCampaignId === null) {
      setCampaignDetail(null);
      return;
    }
    setDetailLoading(true);
    try {
      const detail = await contributionsApi.getCampaignDetail(
        selectedCampaignId,
        {
          keyword: recordKeyword.trim() || undefined,
          paymentMethod: recordPaymentMethod,
        },
      );
      setCampaignDetail(detail);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setDetailLoading(false);
    }
  }, [selectedCampaignId, recordKeyword, recordPaymentMethod]);

  useEffect(() => {
    fetchHouseholds();
  }, [fetchHouseholds]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  useEffect(() => {
    fetchCampaignDetail();
  }, [fetchCampaignDetail]);

  useEffect(() => {
    return () => {
      if (campaignSearchDebounceRef.current !== null) {
        window.clearTimeout(campaignSearchDebounceRef.current);
      }
      if (recordSearchDebounceRef.current !== null) {
        window.clearTimeout(recordSearchDebounceRef.current);
      }
    };
  }, []);

  const refreshAll = async () => {
    await Promise.all([fetchCampaigns(), fetchCampaignDetail()]);
  };

  // Search debounce cho Đợt quỹ
  const handleCampaignSearchChange = (val: string) => {
    setCampaignSearchInput(val);
    if (campaignSearchDebounceRef.current !== null) {
      window.clearTimeout(campaignSearchDebounceRef.current);
    }
    campaignSearchDebounceRef.current = window.setTimeout(() => {
      setCampaignKeyword(val);
    }, 300);
  };

  // Search debounce cho Danh sách người đóng góp
  const handleRecordSearchChange = (val: string) => {
    setRecordSearchInput(val);
    if (recordSearchDebounceRef.current !== null) {
      window.clearTimeout(recordSearchDebounceRef.current);
    }
    recordSearchDebounceRef.current = window.setTimeout(() => {
      setRecordKeyword(val);
    }, 300);
  };

  // Options cho Select Hộ gia đình (Bước 1)
  const householdOptions = useMemo(() => {
    return households.map((hh) => ({
      value: hh.id,
      label: `${hh.apartment.apartmentCode} — ${hh.householdCode} · ${hh.headName} (${hh.activeResidentsCount} nhân khẩu)`,
      searchText:
        `${hh.apartment.apartmentCode} ${hh.householdCode} ${hh.headName} ${hh.phone}`.toLowerCase(),
    }));
  }, [households]);

  const selectedHouseholdObj = useMemo(
    () => households.find((h) => h.id === watchedHouseholdId) ?? null,
    [households, watchedHouseholdId],
  );

  // Options cho Select Thành viên trong hộ (Bước 2)
  const residentStep2Options = useMemo(() => {
    const memberOpts = (selectedHouseholdObj?.residents ?? []).map((r) => ({
      value: r.id as number | typeof CUSTOM_RESIDENT_KEY,
      label: `${r.fullName} — ${r.relationship}${r.isHead ? ' (Chủ hộ)' : ''}`,
    }));
    memberOpts.push({
      value: CUSTOM_RESIDENT_KEY,
      label: 'Khác — Nhập tên người đóng góp tự do...',
    });
    return memberOpts;
  }, [selectedHouseholdObj]);

  const selectedResidentObj = useMemo(() => {
    if (
      !selectedHouseholdObj ||
      typeof watchedResidentSelection !== 'number'
    ) {
      return null;
    }
    return (
      selectedHouseholdObj.residents.find(
        (r) => r.id === watchedResidentSelection,
      ) ?? null
    );
  }, [selectedHouseholdObj, watchedResidentSelection]);

  const isCustomContributorMode =
    !watchedHouseholdId || watchedResidentSelection === CUSTOM_RESIDENT_KEY;

  // Khi chọn Hộ gia đình ở Bước 1 -> tự động nạp thành viên & chọn mặc định Chủ hộ
  const handleHouseholdSelectChange = (nextHouseholdId: number | undefined) => {
    if (!nextHouseholdId) {
      recordForm.setFieldsValue({
        householdId: undefined,
        residentSelection: CUSTOM_RESIDENT_KEY,
        contributorName: '',
        relationship: '',
      });
      return;
    }

    const hh = households.find((h) => h.id === nextHouseholdId);
    if (!hh) return;

    const defaultResident =
      hh.residents.find((r) => r.isHead) ?? hh.residents[0] ?? null;

    if (defaultResident) {
      recordForm.setFieldsValue({
        householdId: hh.id,
        residentSelection: defaultResident.id,
        contributorName: defaultResident.fullName,
        relationship: defaultResident.relationship,
      });
    } else {
      recordForm.setFieldsValue({
        householdId: hh.id,
        residentSelection: CUSTOM_RESIDENT_KEY,
        contributorName: hh.headName,
        relationship: 'Chủ hộ',
      });
    }
  };

  const handleResidentSelectionChange = (
    nextSelection: number | typeof CUSTOM_RESIDENT_KEY,
  ) => {
    if (nextSelection === CUSTOM_RESIDENT_KEY) {
      recordForm.setFieldsValue({
        residentSelection: CUSTOM_RESIDENT_KEY,
        contributorName: '',
        relationship: '',
      });
      return;
    }

    const res = selectedHouseholdObj?.residents.find(
      (r) => r.id === nextSelection,
    );
    if (res) {
      recordForm.setFieldsValue({
        residentSelection: res.id,
        contributorName: res.fullName,
        relationship: res.relationship,
      });
    }
  };

  // Mở Modal Tạo Đợt quỹ mới
  const openCreateCampaignModal = () => {
    setEditingCampaign(null);
    campaignForm.resetFields();
    campaignForm.setFieldsValue({
      organizer: 'BQT phối hợp Tổ dân phố & UBND Phường',
      startDate: dayjs(),
      endDate: null,
      suggestedAmount: null,
    });
    setCampaignModalOpen(true);
  };

  const openEditCampaignModal = (camp: ContributionCampaignSummary) => {
    setEditingCampaign(camp);
    campaignForm.resetFields();
    campaignForm.setFieldsValue({
      code: camp.code,
      title: camp.title,
      organizer: camp.organizer,
      description: camp.description ?? undefined,
      suggestedAmount:
        camp.suggestedAmount !== null ? Number(camp.suggestedAmount) : null,
      startDate: dayjs(camp.startDate),
      endDate: camp.endDate ? dayjs(camp.endDate) : null,
    });
    setCampaignModalOpen(true);
  };

  const handleCampaignFormSubmit = async (values: CampaignFormValues) => {
    setSubmittingCampaign(true);
    try {
      if (editingCampaign) {
        const payload: UpdateContributionCampaignPayload = {
          code: values.code?.trim() || undefined,
          title: values.title.trim(),
          organizer: values.organizer?.trim() || undefined,
          description: values.description?.trim() ?? null,
          suggestedAmount:
            values.suggestedAmount !== undefined &&
            values.suggestedAmount !== null
              ? Number(values.suggestedAmount)
              : null,
          startDate: values.startDate.format('YYYY-MM-DD'),
          endDate: values.endDate ? values.endDate.format('YYYY-MM-DD') : null,
        };
        await contributionsApi.updateCampaign(editingCampaign.id, payload);
        message.success('Cập nhật đợt vận động quỹ thành công!');
      } else {
        const payload: CreateContributionCampaignPayload = {
          code: values.code?.trim() || undefined,
          title: values.title.trim(),
          organizer: values.organizer?.trim() || undefined,
          description: values.description?.trim() ?? null,
          suggestedAmount:
            values.suggestedAmount !== undefined &&
            values.suggestedAmount !== null
              ? Number(values.suggestedAmount)
              : null,
          startDate: values.startDate.format('YYYY-MM-DD'),
          endDate: values.endDate ? values.endDate.format('YYYY-MM-DD') : null,
        };
        const created = await contributionsApi.createCampaign(payload);
        setSelectedCampaignId(created.id);
        message.success('Tạo đợt đóng góp mới thành công!');
      }
      setCampaignModalOpen(false);
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingCampaign(false);
    }
  };

  const handleToggleCampaignStatus = async (camp: ContributionCampaignSummary) => {
    const nextStatus: CampaignStatus =
      camp.status === 'DANG_MO' ? 'DA_DONG' : 'DANG_MO';
    try {
      await contributionsApi.updateCampaign(camp.id, { status: nextStatus });
      message.success(
        nextStatus === 'DA_DONG'
          ? `Đã đóng đợt "${camp.title}"`
          : `Đã mở lại đợt "${camp.title}"`,
      );
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const handleDeleteCampaign = async (camp: ContributionCampaignSummary) => {
    try {
      await contributionsApi.deleteCampaign(camp.id);
      message.success(`Đã xóa đợt "${camp.title}"`);
      if (selectedCampaignId === camp.id) {
        setSelectedCampaignId(null);
      }
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  // Mở Modal Thêm / Sửa lượt đóng góp
  const openAddRecordModal = () => {
    if (!campaignDetail) return;
    setEditingRecord(null);
    recordForm.resetFields();
    const suggested =
      campaignDetail.suggestedAmount !== null
        ? Number(campaignDetail.suggestedAmount)
        : 200_000;
    recordForm.setFieldsValue({
      householdId: undefined,
      residentSelection: CUSTOM_RESIDENT_KEY,
      contributorName: '',
      relationship: '',
      amount: suggested > 0 ? suggested : 200_000,
      paymentMethod: 'TIEN_MAT',
      note: '',
    });
    setRecordModalOpen(true);
  };

  const openEditRecordModal = (rec: ContributionRecordItem) => {
    setEditingRecord(rec);
    recordForm.resetFields();
    recordForm.setFieldsValue({
      householdId: rec.householdId ?? undefined,
      residentSelection: rec.residentId ?? CUSTOM_RESIDENT_KEY,
      contributorName: rec.contributorName,
      relationship: rec.relationship ?? '',
      amount: Number(rec.amount),
      paymentMethod: rec.paymentMethod,
      note: rec.note ?? '',
    });
    setRecordModalOpen(true);
  };

  const handleRecordFormSubmit = async (values: RecordFormValues) => {
    if (!campaignDetail) return;
    setSubmittingRecord(true);
    try {
      const hasHousehold = typeof values.householdId === 'number';
      const chosenResidentId =
        hasHousehold && typeof values.residentSelection === 'number'
          ? values.residentSelection
          : null;

      if (editingRecord) {
        const payload: UpdateContributionRecordPayload = {
          householdId: hasHousehold ? values.householdId : null,
          residentId: chosenResidentId,
          contributorName:
            chosenResidentId === null
              ? values.contributorName?.trim()
              : undefined,
          relationship:
            chosenResidentId === null
              ? values.relationship?.trim() || undefined
              : undefined,
          amount: Number(values.amount),
          paymentMethod: values.paymentMethod,
          note: values.note?.trim() ?? null,
        };
        await contributionsApi.updateRecord(editingRecord.id, payload);
        message.success('Cập nhật lượt đóng góp thành công!');
      } else {
        const payload: CreateContributionRecordPayload = {
          ...(hasHousehold && { householdId: values.householdId }),
          ...(chosenResidentId !== null && { residentId: chosenResidentId }),
          ...(chosenResidentId === null && {
            contributorName: values.contributorName?.trim(),
            relationship: values.relationship?.trim() || undefined,
          }),
          amount: Number(values.amount),
          paymentMethod: values.paymentMethod,
          note: values.note?.trim() || null,
        };
        await contributionsApi.addRecord(campaignDetail.id, payload);
        message.success('Ghi nhận đóng góp thành công!');
      }

      setRecordModalOpen(false);
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingRecord(false);
    }
  };

  const handleDeleteRecord = async (recordId: number) => {
    try {
      await contributionsApi.deleteRecord(recordId);
      message.success('Đã xóa lượt đóng góp!');
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    }
  };

  const handleExportExcel = async () => {
    if (!campaignDetail) return;
    setExportingExcel(true);
    try {
      await contributionsApi.exportCampaignExcel(campaignDetail.id, {
        keyword: recordKeyword.trim() || undefined,
        paymentMethod: recordPaymentMethod,
      });
      message.success('Đã xuất file Excel tổng hợp công khai!');
    } catch {
      message.error('Không thể xuất file Excel, vui lòng thử lại');
    } finally {
      setExportingExcel(false);
    }
  };

  // Mở Modal Ghi nhận nhanh nhiều hộ (Batch Entry)
  const openBatchModal = () => {
    if (!campaignDetail) return;
    const initialRows: BatchHouseholdRow[] = households
      .slice()
      .sort((a, b) => {
        if (a.apartment.floor !== b.apartment.floor) {
          return a.apartment.floor - b.apartment.floor;
        }
        return a.apartment.apartmentCode.localeCompare(
          b.apartment.apartmentCode,
        );
      })
      .map((hh) => {
        const defaultHead =
          hh.residents.find((r) => r.isHead) ?? hh.residents[0] ?? null;
        return {
          householdId: hh.id,
          apartmentCode: hh.apartment.apartmentCode,
          floor: hh.apartment.floor,
          householdCode: hh.householdCode,
          headName: hh.headName,
          residents: hh.residents,
          residentId: defaultHead ? defaultHead.id : null,
          amount: null,
          paymentMethod: 'TIEN_MAT',
          note: '',
        };
      });
    setBatchRows(initialRows);
    setBatchFloorFilter(undefined);
    setBatchSearchText('');
    setBatchModalOpen(true);
  };

  const updateBatchRow = (
    householdId: number,
    patch: Partial<BatchHouseholdRow>,
  ) => {
    setBatchRows((prev) =>
      prev.map((row) =>
        row.householdId === householdId ? { ...row, ...patch } : row,
      ),
    );
  };

  const filteredBatchRows = useMemo(() => {
    const q = batchSearchText.trim().toLowerCase();
    return batchRows.filter((row) => {
      if (batchFloorFilter !== undefined && row.floor !== batchFloorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.apartmentCode.toLowerCase().includes(q) ||
        row.householdCode.toLowerCase().includes(q) ||
        row.headName.toLowerCase().includes(q)
      );
    });
  }, [batchRows, batchFloorFilter, batchSearchText]);

  const validBatchRows = useMemo(
    () => batchRows.filter((r) => Number(r.amount ?? 0) > 0),
    [batchRows],
  );

  const batchTotalAmount = useMemo(
    () =>
      validBatchRows.reduce((sum, r) => sum + Number(r.amount ?? 0), 0),
    [validBatchRows],
  );

  const handleBatchFillSuggested = () => {
    const suggested = Number(campaignDetail?.suggestedAmount ?? 0);
    if (suggested <= 0) return;
    const visibleIds = new Set(filteredBatchRows.map((r) => r.householdId));
    setBatchRows((prev) =>
      prev.map((row) =>
        visibleIds.has(row.householdId) && !Number(row.amount ?? 0)
          ? { ...row, amount: suggested }
          : row,
      ),
    );
  };

  const handleSaveBatch = async () => {
    if (!campaignDetail) return;
    if (validBatchRows.length === 0) {
      message.warning('Vui lòng nhập số tiền (> 0) cho ít nhất 1 hộ gia đình');
      return;
    }

    setBatchSubmitting(true);
    try {
      const items: CreateContributionRecordPayload[] = validBatchRows.map(
        (row) => ({
          householdId: row.householdId,
          ...(row.residentId !== null
            ? { residentId: row.residentId }
            : { contributorName: row.headName, relationship: 'Chủ hộ' }),
          amount: Number(row.amount),
          paymentMethod: row.paymentMethod,
          note: row.note.trim() || null,
        }),
      );
      const res = await contributionsApi.addRecordsBatch(campaignDetail.id, {
        items,
      });
      message.success(
        `Đã ghi nhận nhanh ${res.createdCount} lượt ủng hộ (Tổng ${formatCurrency(Number(res.totalAmount))})!`,
      );
      setBatchModalOpen(false);
      await refreshAll();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setBatchSubmitting(false);
    }
  };

  const openCertModal = (record: ContributionRecordItem) => {
    setCertRecord(record);
    setCertModalOpen(true);
  };

  const handleDownloadCertPng = async () => {
    if (!certRef.current || !certRecord || !campaignDetail) return;
    setDownloadingCertPng(true);
    try {
      const canvas = await html2canvas(certRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `phieu-xac-nhan-${campaignDetail.code}-${certRecord.id}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      message.success('Đã tải ảnh Phiếu xác nhận đóng góp!');
    } catch {
      message.error('Không thể tạo ảnh phiếu xác nhận, vui lòng thử lại');
    } finally {
      setDownloadingCertPng(false);
    }
  };

  const batchColumns: ColumnsType<BatchHouseholdRow> = [
    {
      title: 'Căn hộ / Hộ gia đình',
      key: 'household',
      width: 215,
      render: (_, row) => (
        <div>
          <Space size={6}>
            <Tag color="blue" className="tabular-nums" style={{ marginInlineEnd: 0 }}>
              {row.apartmentCode}
            </Tag>
            <Text strong className="tabular-nums">
              {row.householdCode}
            </Text>
          </Space>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Tầng {row.floor} · Chủ hộ: {row.headName}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Thành viên đóng góp',
      key: 'residentId',
      width: 240,
      render: (_, row) =>
        row.residents.length > 0 ? (
          <Select<number>
            style={{ width: '100%' }}
            value={row.residentId ?? undefined}
            onChange={(val) =>
              updateBatchRow(row.householdId, { residentId: val })
            }
            options={row.residents.map((r) => ({
              value: r.id,
              label: `${r.fullName} (${r.relationship}${r.isHead ? ' - Chủ hộ' : ''})`,
            }))}
          />
        ) : (
          <Text type="secondary">{row.headName} (Chủ hộ)</Text>
        ),
    },
    {
      title: 'Số tiền ủng hộ (VNĐ)',
      key: 'amount',
      width: 190,
      render: (_, row) => (
        <InputNumber<number>
          min={0}
          step={50000}
          precision={0}
          style={{ width: '100%' }}
          placeholder="Nhập số tiền..."
          value={row.amount}
          formatter={(val) =>
            val !== undefined && val !== null
              ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
              : ''
          }
          parser={(val) => {
            const cleaned = (val ?? '').replace(/,/g, '').trim();
            return cleaned ? Number(cleaned) : 0;
          }}
          onChange={(val) =>
            updateBatchRow(row.householdId, {
              amount: val && val > 0 ? val : null,
            })
          }
        />
      ),
    },
    {
      title: 'Hình thức',
      key: 'paymentMethod',
      width: 145,
      render: (_, row) => (
        <Select<PaymentMethod>
          style={{ width: '100%' }}
          value={row.paymentMethod}
          onChange={(val) =>
            updateBatchRow(row.householdId, { paymentMethod: val })
          }
          options={[
            { value: 'TIEN_MAT', label: 'Tiền mặt' },
            { value: 'CHUYEN_KHOAN', label: 'Chuyển khoản' },
          ]}
        />
      ),
    },
    {
      title: 'Ghi chú',
      key: 'note',
      width: 170,
      render: (_, row) => (
        <Input
          placeholder="Ghi chú..."
          value={row.note}
          onChange={(e) =>
            updateBatchRow(row.householdId, { note: e.target.value })
          }
        />
      ),
    },
  ];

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

  const isSelectedCampaignOpen = campaignDetail?.status === 'DANG_MO';

  const recordColumns: ColumnsType<ContributionRecordItem> = [
    {
      title: 'STT',
      key: 'stt',
      width: 64,
      align: 'center',
      render: (_, __, index) => (
        <Text type="secondary" className="tabular-nums">
          {index + 1}
        </Text>
      ),
    },
    {
      title: 'Căn hộ',
      key: 'apartmentCode',
      width: 100,
      render: (_, record) => {
        const code =
          record.apartmentCode ?? record.household?.apartment?.apartmentCode;
        return code ? (
          <Tag color="blue" className="tabular-nums" style={{ marginInlineEnd: 0 }}>
            {code}
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        );
      },
    },
    {
      title: 'Mã hộ',
      key: 'householdCode',
      width: 115,
      render: (_, record) => (
        <Text className="tabular-nums">
          {record.householdCode ?? record.household?.householdCode ?? '—'}
        </Text>
      ),
    },
    {
      title: 'Người đóng góp',
      dataIndex: 'contributorName',
      key: 'contributorName',
      width: 190,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Vai trò',
      dataIndex: 'relationship',
      key: 'relationship',
      width: 120,
      render: (rel: string | null) =>
        rel ? (
          <Tag variant="filled" style={{ backgroundColor: '#F1F5F9', color: '#334155' }}>
            {rel}
          </Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Số tiền ủng hộ',
      dataIndex: 'amount',
      key: 'amount',
      width: 155,
      align: 'right',
      render: (val: number | string) => (
        <Text
          strong
          className="tabular-nums"
          style={{ color: '#059669', fontSize: 14 }}
        >
          {formatCurrency(Number(val))}
        </Text>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      width: 135,
      align: 'center',
      render: (method: PaymentMethod) =>
        method === 'CHUYEN_KHOAN' ? (
          <Tag color="geekblue" icon={<BankOutlined />}>
            Chuyển khoản
          </Tag>
        ) : (
          <Tag color="green" icon={<WalletOutlined />}>
            Tiền mặt
          </Tag>
        ),
    },
    {
      title: 'Thời gian',
      dataIndex: 'contributedAt',
      key: 'contributedAt',
      width: 145,
      render: (dt: string) => (
        <Text type="secondary" className="tabular-nums" style={{ fontSize: 12 }}>
          {formatDateTime(dt)}
        </Text>
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      width: 210,
      render: (note: string | null) =>
        note ? (
          <Text style={{ fontSize: 13 }}>{note}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 245,
      align: 'right',
      fixed: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<FileDoneOutlined />}
            onClick={() => openCertModal(record)}
          >
            Phiếu xác nhận
          </Button>
          {isSelectedCampaignOpen && (
            <>
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => openEditRecordModal(record)}
              >
                Sửa
              </Button>
              <Popconfirm
                title="Xóa lượt đóng góp này?"
                description="Thao tác này sẽ cập nhật lại tổng quỹ của đợt."
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleDeleteRecord(record.id)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const stats = campaignDetail?.statistics;

  return (
    <Space orientation="vertical" size={20} style={{ width: '100%' }}>
      {/* PHẦN TRÊN: DANH SÁCH ĐỢT VẬN ĐỘNG QUỸ */}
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
          <div>
            <Space size={10} align="center" wrap>
              <Title level={5} style={{ margin: 0, color: '#0F172A' }}>
                Các đợt vận động &amp; Quỹ tự nguyện
              </Title>
              {campaignSummary && (
                <Tag color="blue" className="tabular-nums">
                  {campaignSummary.openCount} đang mở · {campaignSummary.totalCampaigns}{' '}
                  tổng đợt
                </Tag>
              )}
            </Space>
            <Text type="secondary" style={{ fontSize: 13, display: 'block', marginTop: 2 }}>
              Theo dõi tách biệt hoàn toàn với Hóa đơn thu phí hàng tháng — hỗ
              trợ một hộ ủng hộ nhiều lần
            </Text>
          </div>

          <Space wrap size={10}>
            <Select<CampaignStatus | undefined>
              allowClear
              placeholder="Tất cả trạng thái"
              style={{ width: 165 }}
              value={campaignStatusFilter}
              onChange={(val) => setCampaignStatusFilter(val)}
              options={[
                { value: 'DANG_MO', label: 'Đang mở' },
                { value: 'DA_DONG', label: 'Đã đóng' },
              ]}
            />
            <Input.Search
              allowClear
              placeholder="Tìm tên / mã đợt quỹ..."
              style={{ width: 220 }}
              value={campaignSearchInput}
              onChange={(e) => handleCampaignSearchChange(e.target.value)}
              onSearch={(val) => setCampaignKeyword(val)}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateCampaignModal}
            >
              Tạo đợt đóng góp mới
            </Button>
          </Space>
        </div>

        {campaignsLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin />
          </div>
        ) : campaigns.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có đợt vận động quỹ tự nguyện nào"
          />
        ) : (
          <Row gutter={[16, 16]}>
            {campaigns.map((camp) => {
              const isSelected = camp.id === selectedCampaignId;
              const isOpen = camp.status === 'DANG_MO';
              return (
                <Col key={camp.id} xs={24} md={12} xl={8}>
                  <Card
                    hoverable
                    onClick={() => setSelectedCampaignId(camp.id)}
                    style={{
                      borderRadius: 14,
                      height: '100%',
                      border: isSelected
                        ? '2px solid #1E3A8A'
                        : '1px solid #E2E8F0',
                      backgroundColor: isSelected ? '#F8FAFF' : '#FFFFFF',
                    }}
                    styles={{
                      body: {
                        padding: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        height: '100%',
                        gap: 12,
                      },
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <Text
                          type="secondary"
                          className="tabular-nums"
                          style={{ fontSize: 12, fontWeight: 600 }}
                        >
                          {camp.code}
                        </Text>
                        {isOpen ? (
                          <Tag
                            color="green"
                            icon={<CheckCircleOutlined />}
                            style={{ marginInlineEnd: 0 }}
                          >
                            Đang mở
                          </Tag>
                        ) : (
                          <Tag
                            color="default"
                            icon={<LockOutlined />}
                            style={{ marginInlineEnd: 0 }}
                          >
                            Đã đóng
                          </Tag>
                        )}
                      </div>

                      <Title
                        level={5}
                        style={{
                          margin: '0 0 4px',
                          color: isSelected ? '#1E3A8A' : '#0F172A',
                        }}
                      >
                        {camp.title}
                      </Title>
                      <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                        {camp.organizer}
                      </Text>
                      <Text
                        type="secondary"
                        className="tabular-nums"
                        style={{ fontSize: 12, display: 'block', marginTop: 4 }}
                      >
                        <CalendarOutlined /> {formatDate(camp.startDate)}
                        {camp.endDate ? ` – ${formatDate(camp.endDate)}` : ''}
                      </Text>
                    </div>

                    <div
                      style={{
                        borderTop: '1px dashed #E2E8F0',
                        paddingTop: 12,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                          marginBottom: 8,
                        }}
                      >
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Tổng đã thu:
                        </Text>
                        <Text
                          strong
                          className="tabular-nums"
                          style={{ fontSize: 18, color: '#059669' }}
                        >
                          {formatCurrency(Number(camp.totalAmount))}
                        </Text>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <Text
                          type="secondary"
                          className="tabular-nums"
                          style={{ fontSize: 12 }}
                        >
                          <TeamOutlined /> {camp.participatingHouseholdsCount} hộ ·{' '}
                          {camp.totalRecords} lượt ủng hộ
                        </Text>

                        <Space
                          size={4}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Tooltip title="Sửa thông tin đợt quỹ">
                            <Button
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => openEditCampaignModal(camp)}
                            />
                          </Tooltip>

                          {isOpen ? (
                            <Popconfirm
                              title="Đóng đợt vận động này?"
                              description="Sau khi đóng sẽ tạm khóa thêm/sửa lượt ủng hộ."
                              okText="Đóng đợt"
                              cancelText="Hủy"
                              onConfirm={() => handleToggleCampaignStatus(camp)}
                            >
                              <Button size="small" icon={<LockOutlined />}>
                                Đóng đợt
                              </Button>
                            </Popconfirm>
                          ) : (
                            <Button
                              size="small"
                              type="dashed"
                              icon={<UnlockOutlined />}
                              onClick={() => handleToggleCampaignStatus(camp)}
                            >
                              Mở lại
                            </Button>
                          )}

                          {isAdmin && (
                            <Tooltip
                              title={
                                camp.totalRecords > 0
                                  ? 'Không thể xóa đợt đã có lượt đóng góp'
                                  : 'Xóa đợt quỹ rỗng'
                              }
                            >
                              <span>
                                <Popconfirm
                                  title="Xóa đợt vận động quỹ?"
                                  description="Thao tác này không thể hoàn tác."
                                  okText="Xóa"
                                  cancelText="Hủy"
                                  okButtonProps={{ danger: true }}
                                  disabled={camp.totalRecords > 0}
                                  onConfirm={() => handleDeleteCampaign(camp)}
                                >
                                  <Button
                                    size="small"
                                    danger
                                    disabled={camp.totalRecords > 0}
                                    icon={<DeleteOutlined />}
                                  />
                                </Popconfirm>
                              </span>
                            </Tooltip>
                          )}
                        </Space>
                      </div>
                    </div>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Card>

      {/* PHẦN DƯỚI: CHI TIẾT ĐỢT ĐANG CHỌN */}
      {selectedCampaignId !== null && (
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          {/* Header Đợt đang chọn & nút Thêm / Xuất Excel */}
          <Card loading={detailLoading && !campaignDetail}>
            {campaignDetail && (
              <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <Space size={8} align="center" wrap>
                      <Title level={4} style={{ margin: 0, color: '#0F172A' }}>
                        {campaignDetail.title}
                      </Title>
                      {campaignDetail.status === 'DANG_MO' ? (
                        <Tag color="green">Đang mở nhận ủng hộ</Tag>
                      ) : (
                        <Tag color="default" icon={<LockOutlined />}>
                          Đã đóng đợt
                        </Tag>
                      )}
                    </Space>
                    <Text
                      type="secondary"
                      style={{ fontSize: 13, display: 'block', marginTop: 4 }}
                    >
                      Đơn vị phối hợp: <strong>{campaignDetail.organizer}</strong>
                      {campaignDetail.description
                        ? ` — ${campaignDetail.description}`
                        : ''}
                    </Text>
                  </div>

                  <Space wrap size={10}>
                    <Button
                      icon={<DownloadOutlined />}
                      loading={exportingExcel}
                      onClick={handleExportExcel}
                    >
                      Xuất Excel công khai (.xlsx)
                    </Button>
                    <Button
                      icon={<PrinterOutlined />}
                      onClick={() => setPrintReportOpen(true)}
                    >
                      In / Xuất PDF công khai
                    </Button>
                    <Tooltip
                      title={
                        !isSelectedCampaignOpen
                          ? 'Đợt vận động đã đóng, vui lòng mở lại để ghi nhận thêm'
                          : undefined
                      }
                    >
                      <Button
                        icon={<TeamOutlined />}
                        disabled={!isSelectedCampaignOpen}
                        onClick={openBatchModal}
                      >
                        + Ghi nhận nhanh nhiều hộ
                      </Button>
                    </Tooltip>
                    <Tooltip
                      title={
                        !isSelectedCampaignOpen
                          ? 'Đợt vận động đã đóng, vui lòng mở lại để ghi nhận thêm'
                          : undefined
                      }
                    >
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        disabled={!isSelectedCampaignOpen}
                        onClick={openAddRecordModal}
                      >
                        Thêm người đóng góp
                      </Button>
                    </Tooltip>
                  </Space>
                </div>

                {/* 3 Thẻ thống kê nhanh */}
                {stats && (
                  <Row gutter={[16, 16]}>
                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        className="kpi-card"
                        style={{
                          borderRadius: 12,
                          backgroundColor: '#ECFDF5',
                          border: '1px solid #A7F3D0',
                          height: '100%',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 12,
                          }}
                        >
                          <Statistic
                            title="Tổng quỹ quyên góp được"
                            value={Number(stats.totalAmount)}
                            formatter={(val) => formatCurrency(Number(val))}
                            styles={{
                              content: { color: '#059669', fontWeight: 700 },
                            }}
                          />
                          <div style={iconBoxStyle('#D1FAE5', '#059669')}>
                            <HeartOutlined />
                          </div>
                        </div>
                        <Text
                          type="secondary"
                          className="tabular-nums"
                          style={{ fontSize: 12, display: 'block', marginTop: 8 }}
                        >
                          {campaignDetail.suggestedAmount !== null
                            ? `Mức gợi ý tham khảo: ${formatCurrency(Number(campaignDetail.suggestedAmount))}/lượt`
                            : 'Đóng góp tùy tâm, không giới hạn mức ủng hộ'}
                        </Text>
                      </Card>
                    </Col>

                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        className="kpi-card"
                        style={{
                          borderRadius: 12,
                          backgroundColor: '#EFF6FF',
                          border: '1px solid #BFDBFE',
                          height: '100%',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 12,
                          }}
                        >
                          <div>
                            <Text type="secondary" style={{ fontSize: 14 }}>
                              Số hộ tham gia / Tổng lượt ủng hộ
                            </Text>
                            <div
                              className="tabular-nums"
                              style={{
                                fontSize: 24,
                                fontWeight: 700,
                                color: '#1E3A8A',
                                marginTop: 4,
                              }}
                            >
                              {stats.participatingHouseholdsCount} hộ /{' '}
                              {stats.totalRecords} lượt
                            </div>
                          </div>
                          <div style={iconBoxStyle('#DBEAFE', '#1E3A8A')}>
                            <TeamOutlined />
                          </div>
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 12,
                            }}
                          >
                            <Text type="secondary">Tỷ lệ hộ tham gia tòa nhà:</Text>
                            <Text strong className="tabular-nums" style={{ color: '#1E3A8A' }}>
                              {Number(stats.participationRate)}% (
                              {stats.participatingHouseholdsCount}/
                              {stats.totalActiveHouseholds} hộ)
                            </Text>
                          </div>
                          <Progress
                            percent={Math.min(100, Number(stats.participationRate))}
                            showInfo={false}
                            size="small"
                            strokeColor="#1E3A8A"
                            style={{ marginBottom: 0, marginTop: 2 }}
                          />
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        className="kpi-card"
                        style={{
                          borderRadius: 12,
                          backgroundColor: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          height: '100%',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 12,
                            marginBottom: 8,
                          }}
                        >
                          <Text type="secondary" style={{ fontSize: 14 }}>
                            Tiền mặt vs Chuyển khoản
                          </Text>
                          <div style={iconBoxStyle('#E2E8F0', '#334155')}>
                            <WalletOutlined />
                          </div>
                        </div>
                        <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <Tag color="green" icon={<WalletOutlined />}>
                              Tiền mặt ({stats.cashCount} lượt)
                            </Tag>
                            <Text strong className="tabular-nums">
                              {formatCurrency(Number(stats.cashAmount))}
                            </Text>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <Tag color="geekblue" icon={<BankOutlined />}>
                              Chuyển khoản ({stats.transferCount} lượt)
                            </Tag>
                            <Text strong className="tabular-nums">
                              {formatCurrency(Number(stats.transferAmount))}
                            </Text>
                          </div>
                        </Space>
                      </Card>
                    </Col>
                  </Row>
                )}

                {/* Thanh tìm kiếm & Bảng danh sách đóng góp */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    marginTop: 4,
                  }}
                >
                  <Space wrap size={10}>
                    <Input.Search
                      allowClear
                      enterButton
                      placeholder="Tìm căn hộ, mã hộ hoặc tên người đóng..."
                      style={{ width: 290 }}
                      value={recordSearchInput}
                      onChange={(e) => handleRecordSearchChange(e.target.value)}
                      onSearch={(val) => setRecordKeyword(val)}
                    />
                    <Select<PaymentMethod | undefined>
                      allowClear
                      placeholder="Tất cả hình thức"
                      style={{ width: 170 }}
                      value={recordPaymentMethod}
                      onChange={(val) => setRecordPaymentMethod(val)}
                      options={[
                        { value: 'TIEN_MAT', label: 'Tiền mặt' },
                        { value: 'CHUYEN_KHOAN', label: 'Chuyển khoản' },
                      ]}
                    />
                  </Space>

                  {stats && (
                    <Text type="secondary" className="tabular-nums" style={{ fontSize: 13 }}>
                      Hiển thị <strong>{stats.filteredCount}</strong> lượt · Tổng lọc:{' '}
                      <strong style={{ color: '#059669' }}>
                        {formatCurrency(Number(stats.filteredTotalAmount))}
                      </strong>
                    </Text>
                  )}
                </div>

                <Table<ContributionRecordItem>
                  rowKey="id"
                  columns={recordColumns}
                  dataSource={campaignDetail.records}
                  loading={detailLoading}
                  scroll={{ x: 1280 }}
                  pagination={{
                    pageSize: 10,
                    showSizeChanger: true,
                    showTotal: (t) => `Tổng ${t} lượt đóng góp`,
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Chưa có lượt đóng góp nào phù hợp"
                      />
                    ),
                  }}
                />
              </Space>
            )}
          </Card>
        </Space>
      )}

      {/* Modal Tạo / Sửa Đợt vận động quỹ */}
      <Modal
        title={
          editingCampaign
            ? `Cập nhật đợt quỹ — ${editingCampaign.code}`
            : 'Tạo đợt đóng góp / Quỹ tự nguyện mới'
        }
        open={campaignModalOpen}
        onCancel={() => setCampaignModalOpen(false)}
        onOk={() => campaignForm.submit()}
        okText={editingCampaign ? 'Lưu thay đổi' : 'Tạo đợt quỹ'}
        cancelText="Hủy"
        confirmLoading={submittingCampaign}
        width={620}
        destroyOnHidden
      >
        <Form<CampaignFormValues>
          form={campaignForm}
          layout="vertical"
          onFinish={handleCampaignFormSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={16}>
              <Form.Item
                label="Tên đợt vận động quỹ"
                name="title"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên đợt vận động' },
                ]}
              >
                <Input placeholder="VD: Ủng hộ Quỹ Vì người nghèo năm 2026" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Mã đợt quỹ"
                name="code"
                tooltip="Bỏ trống hệ thống sẽ tự sinh mã"
              >
                <Input placeholder="VD: QUY-2026-01" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={14}>
              <Form.Item label="Đơn vị tổ chức / phối hợp" name="organizer">
                <Input placeholder="BQT phối hợp Tổ dân phố & UBND Phường" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item
                label="Mức gợi ý tham khảo (đ)"
                name="suggestedAmount"
                tooltip="Không bắt buộc — chỉ dùng để tham khảo cho cư dân"
              >
                <InputNumber<number>
                  min={0}
                  step={50000}
                  style={{ width: '100%' }}
                  placeholder="Tùy tâm nếu bỏ trống"
                  formatter={(val) =>
                    val !== undefined && val !== null
                      ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                      : ''
                  }
                  parser={(val) => Number((val ?? '').replace(/,/g, ''))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={12}>
              <Form.Item
                label="Ngày bắt đầu"
                name="startDate"
                rules={[{ required: true, message: 'Chọn ngày bắt đầu' }]}
              >
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item label="Ngày kết thúc (dự kiến)" name="endDate">
                <DatePicker
                  allowClear
                  format="DD/MM/YYYY"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Nội dung / Ghi chú vận động" name="description">
            <Input.TextArea
              rows={3}
              placeholder="Mô tả mục đích và phạm vi sử dụng quỹ..."
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Thêm / Sửa Người đóng góp (chọn 2 cấp Hộ -> Thành viên + Mệnh giá nhanh) */}
      <Modal
        title={
          editingRecord
            ? `Sửa lượt đóng góp — ${editingRecord.contributorName}`
            : `Ghi nhận đóng góp — ${campaignDetail?.title ?? ''}`
        }
        open={recordModalOpen}
        onCancel={() => setRecordModalOpen(false)}
        onOk={() => recordForm.submit()}
        okText={editingRecord ? 'Lưu thay đổi' : 'Xác nhận ghi nhận'}
        cancelText="Hủy"
        confirmLoading={submittingRecord}
        width={620}
        destroyOnHidden
      >
        <Form<RecordFormValues>
          form={recordForm}
          layout="vertical"
          onFinish={handleRecordFormSubmit}
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          {/* Bước 1: Chọn Căn hộ / Hộ gia đình */}
          <Form.Item
            label="Bước 1: Chọn Căn hộ / Hộ gia đình"
            name="householdId"
            extra="Tìm theo mã căn hộ, mã hộ hoặc tên chủ hộ (có thể bỏ trống nếu người ngoài ủng hộ)"
          >
            <Select
              showSearch
              allowClear
              loading={householdsLoading}
              placeholder="Chọn căn hộ / hộ gia đình..."
              options={householdOptions}
              onChange={handleHouseholdSelectChange}
              filterOption={(input, option) =>
                (option?.searchText ?? '').includes(input.trim().toLowerCase())
              }
            />
          </Form.Item>

          {/* Bước 2: Chọn Thành viên trong hộ hoặc Nhập tên tự do */}
          {watchedHouseholdId && (
            <Form.Item
              label="Bước 2: Chọn Thành viên đóng góp (mặc định Chủ hộ)"
              name="residentSelection"
            >
              <Select
                options={residentStep2Options}
                onChange={handleResidentSelectionChange}
                placeholder="Chọn thành viên trong hộ..."
              />
            </Form.Item>
          )}

          {selectedResidentObj && !isCustomContributorMode && (
            <Alert
              type="info"
              showIcon
              icon={<UserOutlined />}
              style={{ marginBottom: 16 }}
              title={`Người đóng góp: ${selectedResidentObj.fullName} (${selectedResidentObj.relationship})`}
              description={`Căn hộ ${selectedHouseholdObj?.apartment.apartmentCode ?? ''} · Mã hộ ${selectedHouseholdObj?.householdCode ?? ''}`}
            />
          )}

          {isCustomContributorMode && (
            <Row gutter={12}>
              <Col xs={24} sm={14}>
                <Form.Item
                  label="Họ tên người đóng góp"
                  name="contributorName"
                  rules={[
                    {
                      required: true,
                      message: 'Vui lòng nhập họ tên người đóng góp',
                    },
                  ]}
                >
                  <Input placeholder="Nhập họ tên người trực tiếp ủng hộ..." />
                </Form.Item>
              </Col>
              <Col xs={24} sm={10}>
                <Form.Item label="Vai trò / Quan hệ" name="relationship">
                  <Input placeholder="VD: Chủ hộ, Vợ/Chồng, Khách..." />
                </Form.Item>
              </Col>
            </Row>
          )}

          {/* Bước 3: Số tiền (không giới hạn mức trần) + Mệnh giá nhanh + Hình thức */}
          <Form.Item
            label="Bước 3: Số tiền đóng góp (VNĐ)"
            name="amount"
            rules={[
              { required: true, message: 'Vui lòng nhập số tiền đóng góp' },
              {
                validator: (_, value) =>
                  Number(value) > 0
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error('Số tiền đóng góp phải lớn hơn 0'),
                      ),
              },
            ]}
            style={{ marginBottom: 10 }}
          >
            <InputNumber<number>
              min={1}
              precision={0}
              style={{ width: '100%' }}
              size="large"
              placeholder="Nhập số tiền ủng hộ (tùy tâm, không giới hạn)"
              formatter={(val) =>
                val !== undefined && val !== null
                  ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                  : ''
              }
              parser={(val) => Number((val ?? '').replace(/,/g, ''))}
            />
          </Form.Item>

          <div style={{ marginBottom: 16 }}>
            <Text
              type="secondary"
              style={{ fontSize: 12, display: 'block', marginBottom: 6 }}
            >
              Chọn nhanh mệnh giá:
            </Text>
            <Space wrap size={8}>
              {QUICK_AMOUNTS.map((item) => (
                <Button
                  key={item.value}
                  size="small"
                  onClick={() => recordForm.setFieldValue('amount', item.value)}
                >
                  {item.label}
                </Button>
              ))}
            </Space>
          </div>

          <Form.Item
            label="Hình thức đóng góp"
            name="paymentMethod"
            rules={[{ required: true }]}
          >
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              style={{ width: '100%', display: 'flex', gap: 10 }}
            >
              <Radio.Button
                value="TIEN_MAT"
                style={{ flex: 1, textAlign: 'center' }}
              >
                <WalletOutlined /> {PAYMENT_METHOD_LABELS.TIEN_MAT}
              </Radio.Button>
              <Radio.Button
                value="CHUYEN_KHOAN"
                style={{ flex: 1, textAlign: 'center' }}
              >
                <BankOutlined /> {PAYMENT_METHOD_LABELS.CHUYEN_KHOAN}
              </Radio.Button>
            </Radio.Group>
          </Form.Item>

          <Form.Item label="Ghi chú (không bắt buộc)" name="note">
            <Input.TextArea
              rows={2}
              placeholder="VD: Ủng hộ trực tiếp tại bàn lễ tân sảnh A..."
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Ghi nhận nhanh nhiều hộ (Batch Entry) */}
      <Modal
        title={`Ghi nhận nhanh nhiều hộ — ${campaignDetail?.title ?? ''}`}
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        width={1020}
        footer={[
          <div
            key="batch-summary"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              width: '100%',
            }}
          >
            <Text className="tabular-nums" style={{ fontSize: 13 }}>
              Đã nhập <strong>{validBatchRows.length}</strong> hộ · Tổng số
              tiền sẽ lưu:{' '}
              <strong style={{ color: '#059669', fontSize: 15 }}>
                {formatCurrency(batchTotalAmount)}
              </strong>
            </Text>
            <Space>
              <Button onClick={() => setBatchModalOpen(false)}>Hủy</Button>
              <Button
                type="primary"
                loading={batchSubmitting}
                disabled={validBatchRows.length === 0}
                onClick={handleSaveBatch}
              >
                Lưu toàn bộ ({validBatchRows.length} hộ)
              </Button>
            </Space>
          </div>,
        ]}
      >
        <Space orientation="vertical" size={12} style={{ width: '100%', marginTop: 8 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <Space wrap size={10}>
              <Select
                allowClear
                placeholder="Lọc theo tầng (1–30)"
                style={{ width: 170 }}
                value={batchFloorFilter}
                onChange={(val) => setBatchFloorFilter(val)}
                options={Array.from({ length: 30 }, (_, i) => ({
                  value: i + 1,
                  label: `Tầng ${i + 1}`,
                }))}
              />
              <Input.Search
                allowClear
                placeholder="Tìm mã căn hộ, mã hộ, chủ hộ..."
                style={{ width: 250 }}
                value={batchSearchText}
                onChange={(e) => setBatchSearchText(e.target.value)}
              />
            </Space>

            {Number(campaignDetail?.suggestedAmount ?? 0) > 0 && (
              <Button size="small" onClick={handleBatchFillSuggested}>
                Điền nhanh mức gợi ý (
                {formatCurrency(Number(campaignDetail?.suggestedAmount ?? 0))})
              </Button>
            )}
          </div>

          <Table<BatchHouseholdRow>
            rowKey="householdId"
            columns={batchColumns}
            dataSource={filteredBatchRows}
            loading={householdsLoading}
            pagination={false}
            scroll={{ x: 960, y: 420 }}
            size="small"
          />
        </Space>
      </Modal>

      {/* Modal In / Xuất PDF Bảng tổng hợp công khai khổ A4 */}
      <Modal
        title="Xem trước Bảng tổng hợp công khai (Khổ A4)"
        open={printReportOpen}
        onCancel={() => setPrintReportOpen(false)}
        width={900}
        footer={[
          <Button key="close" onClick={() => setPrintReportOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
          >
            In / Lưu PDF
          </Button>,
        ]}
      >
        {campaignDetail && (
          <div
            id="contribution-report-print-area"
            style={{
              backgroundColor: '#ffffff',
              padding: '24px 28px',
              borderRadius: 10,
              border: '1px solid #E2E8F0',
              color: '#0F172A',
            }}
          >
            <div
              style={{
                textAlign: 'center',
                borderBottom: '2px solid #1E3A8A',
                paddingBottom: 14,
                marginBottom: 16,
              }}
            >
              <Text
                strong
                style={{
                  color: '#1E3A8A',
                  fontSize: 12,
                  letterSpacing: 0.4,
                  display: 'block',
                }}
              >
                BAN QUẢN TRỊ CHUNG CƯ BLUEMOON (30 TẦNG) · TỔ DÂN PHỐ &amp; UBND
                PHƯỜNG
              </Text>
              <Title
                level={4}
                style={{ margin: '6px 0 4px', color: '#0F172A' }}
              >
                BẢNG TỔNG HỢP CÔNG KHAI ĐÓNG GÓP QUỸ TỰ NGUYỆN
              </Title>
              <Text strong style={{ fontSize: 14, color: '#1E3A8A' }}>
                {campaignDetail.title} ({campaignDetail.code})
              </Text>
              <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                Đơn vị phối hợp: {campaignDetail.organizer} · Thời gian:{' '}
                {formatDate(campaignDetail.startDate)}
                {campaignDetail.endDate
                  ? ` – ${formatDate(campaignDetail.endDate)}`
                  : ''}
              </div>
              <div style={{ fontSize: 12, color: '#0F172A', marginTop: 4 }}>
                Số hộ tham gia toàn đợt:{' '}
                <strong>
                  {campaignDetail.statistics.participatingHouseholdsCount}/
                  {campaignDetail.statistics.totalActiveHouseholds} hộ (
                  {Number(campaignDetail.statistics.participationRate)}%)
                </strong>{' '}
                · Tổng số lượt trong bảng:{' '}
                <strong>{campaignDetail.records.length}</strong> · Tổng cộng:{' '}
                <strong style={{ color: '#059669' }}>
                  {formatCurrency(
                    Number(campaignDetail.statistics.filteredTotalAmount),
                  )}
                </strong>
              </div>
            </div>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 12,
                marginBottom: 20,
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC' }}>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 40,
                    }}
                  >
                    STT
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 72,
                    }}
                  >
                    Căn hộ
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 82,
                    }}
                  >
                    Mã hộ
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 8px',
                      textAlign: 'left',
                    }}
                  >
                    Họ tên người đóng góp
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 82,
                    }}
                  >
                    Quan hệ
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 8px',
                      textAlign: 'right',
                      width: 118,
                    }}
                  >
                    Số tiền ủng hộ
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 96,
                    }}
                  >
                    Hình thức
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 6px',
                      textAlign: 'center',
                      width: 115,
                    }}
                  >
                    Ngày đóng góp
                  </th>
                  <th
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '7px 8px',
                      textAlign: 'left',
                    }}
                  >
                    Ghi chú
                  </th>
                </tr>
              </thead>
              <tbody>
                {campaignDetail.records.map((rec, idx) => (
                  <tr key={rec.id}>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                      }}
                    >
                      {idx + 1}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                        fontWeight: 600,
                      }}
                    >
                      {rec.apartmentCode ??
                        rec.household?.apartment?.apartmentCode ??
                        '-'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                      }}
                    >
                      {rec.householdCode ?? rec.household?.householdCode ?? '-'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px 8px',
                        fontWeight: 600,
                      }}
                    >
                      {rec.contributorName}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                      }}
                    >
                      {rec.relationship ?? '-'}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px 8px',
                        textAlign: 'right',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {formatCurrency(Number(rec.amount))}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                      }}
                    >
                      {PAYMENT_METHOD_LABELS[rec.paymentMethod]}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px',
                        textAlign: 'center',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {formatDateTime(rec.contributedAt)}
                    </td>
                    <td
                      style={{
                        border: '1px solid #CBD5E1',
                        padding: '6px 8px',
                      }}
                    >
                      {rec.note ?? ''}
                    </td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: '#EFF6FF' }}>
                  <td
                    colSpan={5}
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px 10px',
                      textAlign: 'right',
                      fontWeight: 700,
                    }}
                  >
                    TỔNG CỘNG ({campaignDetail.records.length} lượt ủng hộ)
                  </td>
                  <td
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: '#059669',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatCurrency(
                      Number(campaignDetail.statistics.filteredTotalAmount),
                    )}
                  </td>
                  <td
                    colSpan={3}
                    style={{
                      border: '1px solid #CBD5E1',
                      padding: '8px',
                    }}
                  />
                </tr>
              </tbody>
            </table>

            <Row gutter={16} style={{ textAlign: 'center', paddingTop: 6 }}>
              <Col span={8}>
                <Text strong style={{ display: 'block', fontSize: 12 }}>
                  Đại diện Tổ dân phố / UBND Phường
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  (Ký, đóng dấu xác nhận)
                </Text>
                <div style={{ height: 52 }} />
              </Col>
              <Col span={8}>
                <Text strong style={{ display: 'block', fontSize: 12 }}>
                  Ban Quản Trị Chung cư BlueMoon
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  (Ký, ghi rõ họ tên)
                </Text>
                <div style={{ height: 52 }} />
              </Col>
              <Col span={8}>
                <Text strong style={{ display: 'block', fontSize: 12 }}>
                  Thủ quỹ / Người lập bảng
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  (Ký, ghi rõ họ tên)
                </Text>
                <div style={{ height: 40 }} />
                <Text strong style={{ fontSize: 12 }}>
                  {user?.fullName ?? 'Ban quản trị BlueMoon'}
                </Text>
              </Col>
            </Row>
          </div>
        )}
      </Modal>

      {/* Modal Phiếu xác nhận đóng góp tự nguyện (Tải PNG & In phiếu) */}
      <Modal
        title="Phiếu xác nhận đóng góp tự nguyện"
        open={certModalOpen}
        onCancel={() => setCertModalOpen(false)}
        width={640}
        footer={[
          <Button key="close" onClick={() => setCertModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            icon={<PrinterOutlined />}
            disabled={!certRecord}
            onClick={() => window.print()}
          >
            In phiếu
          </Button>,
          <Button
            key="png"
            type="primary"
            icon={<DownloadOutlined />}
            loading={downloadingCertPng}
            disabled={!certRecord}
            onClick={handleDownloadCertPng}
          >
            Tải ảnh (.PNG)
          </Button>,
        ]}
      >
        {certRecord && campaignDetail && (
          <div
            id="contribution-cert-print-area"
            ref={certRef}
            style={{
              backgroundColor: '#ffffff',
              padding: '24px 28px',
              borderRadius: 12,
              border: '2px solid #059669',
              color: '#0F172A',
            }}
          >
            <div
              style={{
                textAlign: 'center',
                borderBottom: '1px dashed #CBD5E1',
                paddingBottom: 14,
                marginBottom: 16,
              }}
            >
              <Text
                strong
                style={{
                  color: '#1E3A8A',
                  fontSize: 12,
                  letterSpacing: 0.4,
                  display: 'block',
                }}
              >
                BAN QUẢN TRỊ CHUNG CƯ BLUEMOON (30 TẦNG)
              </Text>
              <Title
                level={3}
                style={{ margin: '6px 0 4px', color: '#059669' }}
              >
                PHIẾU XÁC NHẬN ĐÓNG GÓP TỰ NGUYỆN
              </Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                Đợt vận động: <strong>{campaignDetail.title}</strong> (
                {campaignDetail.code})
              </Text>
            </div>

            <div
              style={{
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: 12,
                padding: '14px 16px',
                textAlign: 'center',
                marginBottom: 16,
              }}
            >
              <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                Số tiền ủng hộ đã tiếp nhận
              </Text>
              <div
                className="tabular-nums"
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#059669',
                  marginTop: 2,
                }}
              >
                {formatCurrency(Number(certRecord.amount))}
              </div>
              <Tag
                variant="filled"
                color="green"
                style={{ marginTop: 6, marginInlineEnd: 0 }}
              >
                {PAYMENT_METHOD_LABELS[certRecord.paymentMethod]}
              </Tag>
            </div>

            <Row gutter={[16, 10]} style={{ fontSize: 13, marginBottom: 16 }}>
              <Col span={12}>
                <Text type="secondary">Họ tên người ủng hộ: </Text>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {certRecord.contributorName}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Vai trò trong hộ: </Text>
                <div style={{ fontWeight: 600 }}>
                  {certRecord.relationship ?? 'Cá nhân / Cư dân'}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Căn hộ / Mã hộ: </Text>
                <div style={{ fontWeight: 600 }} className="tabular-nums">
                  {certRecord.apartmentCode ??
                    certRecord.household?.apartment?.apartmentCode ??
                    'Ngoài tòa nhà'}{' '}
                  ·{' '}
                  {certRecord.householdCode ??
                    certRecord.household?.householdCode ??
                    '—'}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Thời gian ghi nhận: </Text>
                <div style={{ fontWeight: 600 }} className="tabular-nums">
                  {formatDateTime(certRecord.contributedAt)}
                </div>
              </Col>
              <Col span={24}>
                <Text type="secondary">Đơn vị tiếp nhận: </Text>
                <Text>{campaignDetail.organizer}</Text>
              </Col>
              {certRecord.note && (
                <Col span={24}>
                  <Text type="secondary">Ghi chú: </Text>
                  <Text>{certRecord.note}</Text>
                </Col>
              )}
            </Row>

            <div
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 10,
                padding: '12px 14px',
                fontSize: 13,
                color: '#334155',
                textAlign: 'center',
                fontStyle: 'italic',
                marginBottom: 18,
              }}
            >
              Ban Quản Trị Chung cư BlueMoon cùng Tổ dân phố xin trân trọng cảm
              ơn tấm lòng nhân ái và sự chung tay đóng góp quý báu của Quý Cư
              dân!
            </div>

            <Row gutter={16} style={{ textAlign: 'center' }}>
              <Col span={12}>
                <Text strong style={{ display: 'block', fontSize: 12 }}>
                  Người ủng hộ
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  (Ký, ghi rõ họ tên)
                </Text>
                <div style={{ height: 36 }} />
                <Text strong style={{ fontSize: 13 }}>
                  {certRecord.contributorName}
                </Text>
              </Col>
              <Col span={12}>
                <Text strong style={{ display: 'block', fontSize: 12 }}>
                  Đại diện Ban Quản Trị tiếp nhận
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  (Xác nhận đã tiếp nhận)
                </Text>
                <div style={{ height: 36 }} />
                <Text strong style={{ fontSize: 13 }}>
                  {user?.fullName ?? 'Ban quản trị BlueMoon'}
                </Text>
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </Space>
  );
}

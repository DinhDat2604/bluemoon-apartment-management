import {
  CheckCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  EditOutlined,
  HeartOutlined,
  PrinterOutlined,
  UploadOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import type { UploadProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { campaignsApi } from '../api/campaignsApi';
import { collectionsApi } from '../api/collectionsApi';
import { householdsApi } from '../api/householdsApi';
import { useAuth } from '../context/AuthContext';
import type {
  CampaignItem,
  FeeRecordItem,
  HouseholdItem,
  PayBatchItemPayload,
  PaymentStatus,
  ReceiptDetail,
  UpdateAmountDuePayload,
} from '../types/api';
import { formatCurrency, formatDateTime } from '../utils/format';

const { Title, Text } = Typography;

const PAYMENT_STATUS_OPTIONS: Array<{ value: PaymentStatus; label: string }> = [
  { value: 'CHUA_DONG', label: 'Chưa đóng' },
  { value: 'DA_DONG', label: 'Đã đóng' },
];

interface VoluntaryBatchRow {
  campaignId: number;
  campaignTitle: string;
  recordId: number;
  alreadyPaid: number;
}

export function CollectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_BQT';

  // Danh sách đợt thu
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<
    number | undefined
  >(undefined);

  // Danh sách công nợ trong đợt
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [records, setRecords] = useState<FeeRecordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | undefined>(
    undefined,
  );
  const [keyword, setKeyword] = useState('');

  // Modal thu tiền 1 khoản
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payingSingle, setPayingSingle] = useState(false);
  const [targetRecord, setTargetRecord] = useState<FeeRecordItem | null>(null);
  const [payForm] = Form.useForm<{ amountPaid: number }>();

  // Modal thu gộp quỹ tự nguyện
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchHouseholds, setBatchHouseholds] = useState<HouseholdItem[]>([]);
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<
    number | undefined
  >(undefined);
  const [voluntaryRows, setVoluntaryRows] = useState<VoluntaryBatchRow[]>([]);
  const [batchAmounts, setBatchAmounts] = useState<Record<number, number>>({});
  const [batchLoading, setBatchLoading] = useState(false);
  const [submittingBatch, setSubmittingBatch] = useState(false);

  // Modal Biên lai thu tiền
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);

  // Modal Chỉnh sửa mức thu hộ / Diễn giải
  const [editAmountModalOpen, setEditAmountModalOpen] = useState(false);
  const [updatingAmountDue, setUpdatingAmountDue] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FeeRecordItem | null>(
    null,
  );
  const [editAmountForm] = Form.useForm<UpdateAmountDuePayload>();

  // Trạng thái tải mẫu / import Excel thu hộ
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importingBills, setImportingBills] = useState(false);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) ?? null,
    [campaigns, selectedCampaignId],
  );

  const isUtilityCampaign = useMemo(
    () =>
      selectedCampaign?.feeType === 'TIEN_DIEN' ||
      selectedCampaign?.feeType === 'TIEN_NUOC' ||
      selectedCampaign?.feeType === 'TIEN_INTERNET',
    [selectedCampaign],
  );

  // Tải danh sách đợt thu một lần khi mount
  useEffect(() => {
    let isMounted = true;
    setCampaignsLoading(true);

    campaignsApi
      .getCampaigns({ page: 1, limit: 100 })
      .then((res) => {
        if (!isMounted) return;
        setCampaigns(res.items);
      })
      .catch(() => {
        // Lỗi đã được hiển thị qua axiosClient interceptor
      })
      .finally(() => {
        if (isMounted) setCampaignsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Đồng bộ campaignId từ URL hoặc chọn đợt thu đầu tiên
  useEffect(() => {
    if (campaigns.length === 0) return;
    const urlCampaignId = Number(searchParams.get('campaignId'));
    if (
      urlCampaignId &&
      campaigns.some((item) => item.id === urlCampaignId)
    ) {
      setSelectedCampaignId(urlCampaignId);
    } else if (selectedCampaignId === undefined) {
      setSelectedCampaignId(campaigns[0].id);
    }
  }, [campaigns, searchParams, selectedCampaignId]);

  const fetchRecords = useCallback(async () => {
    if (!selectedCampaignId) {
      setRecords([]);
      setTotal(0);
      return;
    }

    setRecordsLoading(true);
    try {
      const res = await collectionsApi.getCampaignRecords(selectedCampaignId, {
        page,
        limit,
        status: statusFilter,
        keyword: keyword.trim() || undefined,
      });
      setRecords(res.items);
      setTotal(res.meta.total);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setRecordsLoading(false);
    }
  }, [selectedCampaignId, page, limit, statusFilter, keyword]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleCampaignChange = (campaignId: number) => {
    setSelectedCampaignId(campaignId);
    setPage(1);
    setSearchParams({ campaignId: String(campaignId) });
  };

  const handleStatusChange = (value: PaymentStatus | undefined) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setKeyword(value);
    setPage(1);
  };

  // Mở Modal thu tiền 1 khoản
  const openPaySingleModal = (record: FeeRecordItem) => {
    setTargetRecord(record);
    const isMandatory = selectedCampaign?.isMandatory ?? true;
    payForm.setFieldsValue({
      amountPaid: isMandatory ? Number(record.amountDue) : 100000,
    });
    setPayModalOpen(true);
  };

  const handlePaySingleSubmit = async (values: { amountPaid: number }) => {
    if (!targetRecord) return;
    setPayingSingle(true);
    try {
      await collectionsApi.paySingleRecord(
        targetRecord.id,
        Number(values.amountPaid),
      );
      message.success('Xác nhận thu tiền thành công!');
      setPayModalOpen(false);
      payForm.resetFields();
      await fetchRecords();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setPayingSingle(false);
    }
  };

  // Mở Modal thu gộp nhiều quỹ tự nguyện
  const openBatchModal = async () => {
    setBatchModalOpen(true);
    setSelectedHouseholdId(undefined);
    setVoluntaryRows([]);
    setBatchAmounts({});
    setBatchLoading(true);
    try {
      const householdsRes = await householdsApi.getHouseholds({
        page: 1,
        limit: 100,
      });
      setBatchHouseholds(householdsRes.items);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setBatchLoading(false);
    }
  };

  const handleBatchHouseholdChange = async (householdId: number) => {
    setSelectedHouseholdId(householdId);
    setVoluntaryRows([]);
    setBatchAmounts({});
    setBatchLoading(true);

    try {
      const voluntaryCampaignsRes = await campaignsApi.getCampaigns({
        feeType: 'QUY_TU_NGUYEN',
        page: 1,
        limit: 100,
      });

      const voluntaryCampaigns = voluntaryCampaignsRes.items;
      if (voluntaryCampaigns.length === 0) {
        setVoluntaryRows([]);
        return;
      }

      const recordResponses = await Promise.all(
        voluntaryCampaigns.map((c) =>
          collectionsApi.getCampaignRecords(c.id, { page: 1, limit: 100 }),
        ),
      );

      const rows: VoluntaryBatchRow[] = [];
      voluntaryCampaigns.forEach((c, idx) => {
        const matchedRecord = recordResponses[idx].items.find(
          (r) => r.householdId === householdId,
        );
        if (matchedRecord) {
          rows.push({
            campaignId: c.id,
            campaignTitle: c.title,
            recordId: matchedRecord.id,
            alreadyPaid: Number(matchedRecord.amountPaid),
          });
        }
      });

      setVoluntaryRows(rows);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setBatchLoading(false);
    }
  };

  const handleBatchSubmit = async () => {
    const items: PayBatchItemPayload[] = voluntaryRows
      .map((row) => ({
        recordId: row.recordId,
        amountPaid: Number(batchAmounts[row.recordId] ?? 0),
      }))
      .filter((item) => item.amountPaid > 0);

    if (items.length === 0) {
      message.warning('Vui lòng nhập số tiền ủng hộ (> 0) cho ít nhất 1 quỹ');
      return;
    }

    setSubmittingBatch(true);
    try {
      await collectionsApi.payBatchRecords({ items });
      message.success(
        `Đã thu gộp thành công ${items.length} khoản quỹ tự nguyện!`,
      );
      setBatchModalOpen(false);
      await fetchRecords();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setSubmittingBatch(false);
    }
  };

  // Mở Modal Biên lai thu tiền
  const openReceiptModal = async (recordId: number) => {
    setReceiptModalOpen(true);
    setReceiptLoading(true);
    setReceipt(null);
    try {
      const data = await collectionsApi.getRecordReceipt(recordId);
      setReceipt(data);
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setReceiptLoading(false);
    }
  };

  // Mở Modal chỉnh sửa số tiền phải đóng
  const openEditAmountModal = (record: FeeRecordItem) => {
    setEditingRecord(record);
    editAmountForm.setFieldsValue({
      amountDue: Number(record.amountDue),
      note: record.note ?? '',
    });
    setEditAmountModalOpen(true);
  };

  const handleEditAmountSubmit = async (values: UpdateAmountDuePayload) => {
    if (!editingRecord) return;
    setUpdatingAmountDue(true);
    try {
      await collectionsApi.updateRecordAmountDue(editingRecord.id, {
        amountDue: Number(values.amountDue),
        note: values.note?.trim() ?? '',
      });
      message.success('Cập nhật số tiền phải đóng thành công!');
      setEditAmountModalOpen(false);
      editAmountForm.resetFields();
      await fetchRecords();
    } catch {
      // Lỗi đã được hiển thị qua axiosClient interceptor
    } finally {
      setUpdatingAmountDue(false);
    }
  };

  const handleDownloadTemplate = async () => {
    if (!selectedCampaignId) return;
    setDownloadingTemplate(true);
    try {
      await collectionsApi.downloadBillTemplate(selectedCampaignId);
      message.success('Tải file Excel mẫu thành công!');
    } catch {
      message.error('Không thể tải file Excel mẫu, vui lòng thử lại');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleImportUpload: UploadProps['customRequest'] = async ({
    file,
    onSuccess,
    onError,
  }) => {
    if (!selectedCampaignId) return;
    setImportingBills(true);
    try {
      const result = await collectionsApi.importCampaignBills(
        selectedCampaignId,
        file as File,
      );
      message.success(
        `Import hoàn tất: cập nhật ${result.updatedCount} căn hộ${result.skippedCount > 0 ? `, bỏ qua ${result.skippedCount} dòng` : ''}.`,
      );
      if (result.errors.length > 0) {
        Modal.warning({
          title: `Có ${result.errors.length} dòng bị bỏ qua hoặc lỗi`,
          width: 560,
          content: (
            <ul style={{ paddingLeft: 18, maxHeight: 240, overflowY: 'auto' }}>
              {result.errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          ),
        });
      }
      onSuccess?.(result);
      await fetchRecords();
    } catch (err) {
      onError?.(err as Error);
    } finally {
      setImportingBills(false);
    }
  };

  const columns: ColumnsType<FeeRecordItem> = [
    {
      title: 'Mã căn hộ',
      key: 'apartmentCode',
      width: 115,
      render: (_, record) => (
        <Text strong style={{ color: '#1e3a8a' }}>
          {record.household.apartmentCode}
        </Text>
      ),
    },
    {
      title: 'Chủ hộ',
      key: 'ownerName',
      render: (_, record) => <Text strong>{record.household.ownerName}</Text>,
    },
    {
      title: 'Diện tích (m²)',
      key: 'areaM2',
      width: 120,
      align: 'right',
      render: (_, record) => `${Number(record.household.areaM2)} m²`,
    },
    {
      title: 'Phải đóng',
      dataIndex: 'amountDue',
      key: 'amountDue',
      width: 155,
      align: 'right',
      render: (amountDue: number | string, record) =>
        selectedCampaign?.isMandatory ? (
          <Space size={4}>
            <Text>{formatCurrency(amountDue)}</Text>
            {isAdmin && record.status !== 'DA_DONG' && (
              <Button
                type="text"
                size="small"
                icon={<EditOutlined style={{ color: '#1e3a8a' }} />}
                title="Chỉnh sửa số tiền phải đóng"
                onClick={() => openEditAmountModal(record)}
              />
            )}
          </Space>
        ) : (
          <Tag color="purple">Tùy tâm</Tag>
        ),
    },
    {
      title: 'Diễn giải',
      dataIndex: 'note',
      key: 'note',
      width: 210,
      ellipsis: true,
      render: (note?: string | null) => note || '-',
    },
    {
      title: 'Đã đóng',
      dataIndex: 'amountPaid',
      key: 'amountPaid',
      width: 135,
      align: 'right',
      render: (amountPaid: number | string) => {
        const val = Number(amountPaid);
        return (
          <Text
            strong={val > 0}
            style={{ color: val > 0 ? '#16a34a' : '#64748b' }}
          >
            {formatCurrency(val)}
          </Text>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      align: 'center',
      render: (status: PaymentStatus) =>
        status === 'DA_DONG' ? (
          <Tag color="green">Đã đóng</Tag>
        ) : (
          <Tag color="red">Chưa đóng</Tag>
        ),
    },
    {
      title: 'Ngày nộp',
      dataIndex: 'paidAt',
      key: 'paidAt',
      width: 140,
      render: (paidAt: string | null) =>
        paidAt ? formatDateTime(paidAt) : '-',
    },
    {
      title: 'Người thu',
      key: 'collector',
      width: 140,
      render: (_, record) => record.collector?.fullName || '-',
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 205,
      align: 'right',
      render: (_, record) => {
        const isMandatory = selectedCampaign?.isMandatory ?? true;
        const isPaid = record.status === 'DA_DONG';

        if (isMandatory) {
          return isPaid ? (
            <Button
              size="small"
              icon={<PrinterOutlined />}
              onClick={() => openReceiptModal(record.id)}
            >
              Phiếu thu
            </Button>
          ) : (
            <Button
              type="primary"
              size="small"
              icon={<DollarOutlined />}
              onClick={() => openPaySingleModal(record)}
            >
              Thu tiền
            </Button>
          );
        }

        return (
          <Space size={4}>
            <Button
              type="primary"
              size="small"
              icon={<HeartOutlined />}
              onClick={() => openPaySingleModal(record)}
            >
              {isPaid ? 'Đóng thêm' : 'Đóng góp'}
            </Button>
            {isPaid && (
              <Button
                size="small"
                icon={<PrinterOutlined />}
                onClick={() => openReceiptModal(record.id)}
              >
                Phiếu thu
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  const batchTotalAmount = voluntaryRows.reduce(
    (sum, row) => sum + Number(batchAmounts[row.recordId] ?? 0),
    0,
  );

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
            <Select
              placeholder="Chọn đợt thu"
              loading={campaignsLoading}
              style={{ width: 300 }}
              value={selectedCampaignId}
              onChange={handleCampaignChange}
              options={campaigns.map((c) => ({
                value: c.id,
                label: c.title,
              }))}
            />
            <Select
              allowClear
              placeholder="Trạng thái đóng"
              style={{ width: 150 }}
              options={PAYMENT_STATUS_OPTIONS}
              value={statusFilter}
              onChange={handleStatusChange}
            />
            <Input.Search
              allowClear
              enterButton
              placeholder="Tìm mã căn hộ hoặc chủ hộ..."
              style={{ width: 260 }}
              onSearch={handleSearch}
              onChange={(e) => {
                if (!e.target.value) {
                  handleSearch('');
                }
              }}
            />
          </Space>

          <Space wrap size={8}>
            {isUtilityCampaign && selectedCampaignId && (
              <>
                <Button
                  icon={<DownloadOutlined />}
                  loading={downloadingTemplate}
                  onClick={handleDownloadTemplate}
                >
                  Tải file Excel mẫu
                </Button>
                <Upload
                  accept=".xlsx"
                  showUploadList={false}
                  customRequest={handleImportUpload}
                >
                  <Button
                    icon={<UploadOutlined />}
                    loading={importingBills}
                    style={{
                      borderColor: '#1e3a8a',
                      color: '#1e3a8a',
                    }}
                  >
                    Import hóa đơn Excel
                  </Button>
                </Upload>
              </>
            )}
            <Button
              type="primary"
              icon={<WalletOutlined />}
              onClick={openBatchModal}
            >
              Thu gộp nhiều quỹ tự nguyện
            </Button>
          </Space>
        </div>

        <Table<FeeRecordItem>
          rowKey="id"
          columns={columns}
          dataSource={records}
          loading={recordsLoading}
          scroll={{ x: 1320 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            showTotal: (t) => `Tổng ${t} hộ trong đợt thu`,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage);
              setLimit(nextPageSize);
            },
          }}
        />
      </Card>

      {/* Modal Xác nhận thu tiền 1 khoản */}
      <Modal
        title={
          selectedCampaign?.isMandatory
            ? 'Xác nhận thu tiền khoản phí'
            : 'Ghi nhận đóng góp quỹ tự nguyện'
        }
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        onOk={() => payForm.submit()}
        okText="Xác nhận thu tiền"
        cancelText="Hủy"
        confirmLoading={payingSingle}
        destroyOnHidden
      >
        {targetRecord && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '12px 14px',
              marginBottom: 16,
              marginTop: 8,
            }}
          >
            <div>
              <Text type="secondary">Căn hộ: </Text>
              <Text strong style={{ color: '#1e3a8a' }}>
                {targetRecord.household.apartmentCode}
              </Text>{' '}
              — Chủ hộ: <Text strong>{targetRecord.household.ownerName}</Text>
            </div>
            <div>
              <Text type="secondary">Đợt thu: </Text>
              <Text strong>{selectedCampaign?.title}</Text>
            </div>
          </div>
        )}

        <Form<{ amountPaid: number }>
          form={payForm}
          layout="vertical"
          onFinish={handlePaySingleSubmit}
          requiredMark={false}
        >
          <Form.Item
            label="Số tiền thu (VNĐ)"
            name="amountPaid"
            rules={[
              { required: true, message: 'Vui lòng nhập số tiền thu' },
              {
                type: 'number',
                min: selectedCampaign?.isMandatory ? 1 : 1000,
                message: selectedCampaign?.isMandatory
                  ? 'Số tiền phải lớn hơn 0'
                  : 'Số tiền đóng góp tối thiểu 1.000đ',
              },
            ]}
            style={{ marginBottom: 0 }}
          >
            <InputNumber
              min={selectedCampaign?.isMandatory ? 1 : 1000}
              step={10000}
              disabled={Boolean(selectedCampaign?.isMandatory)}
              style={{ width: '100%' }}
              formatter={(val) =>
                val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''
              }
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Thu gộp nhiều quỹ tự nguyện */}
      <Modal
        title="Thu gộp nhiều quỹ tự nguyện"
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        onOk={handleBatchSubmit}
        okText="Xác nhận thu gộp"
        cancelText="Hủy"
        confirmLoading={submittingBatch}
        width={640}
        destroyOnHidden
      >
        <Space
          orientation="vertical"
          size={16}
          style={{ width: '100%', marginTop: 8 }}
        >
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Bước 1: Chọn hộ gia đình
            </Text>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Tìm và chọn căn hộ..."
              style={{ width: '100%' }}
              value={selectedHouseholdId}
              onChange={handleBatchHouseholdChange}
              options={batchHouseholds.map((h) => ({
                value: h.id,
                label: `${h.apartmentCode} - Chủ hộ: ${h.ownerName} (Tầng ${h.floor})`,
              }))}
            />
          </div>

          {selectedHouseholdId && (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Bước 2: Nhập số tiền ủng hộ cho từng quỹ tự nguyện
              </Text>
              {batchLoading ? (
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <Spin />
                </div>
              ) : voluntaryRows.length === 0 ? (
                <Text type="secondary">
                  Hiện chưa có đợt quỹ tự nguyện nào cho hộ này.
                </Text>
              ) : (
                <Space
                  orientation="vertical"
                  size={10}
                  style={{ width: '100%' }}
                >
                  {voluntaryRows.map((row) => (
                    <div
                      key={row.recordId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                        background: '#f8fafc',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <Text strong style={{ display: 'block' }}>
                          {row.campaignTitle}
                        </Text>
                        {row.alreadyPaid > 0 && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Đã đóng trước đó: {formatCurrency(row.alreadyPaid)}
                          </Text>
                        )}
                      </div>
                      <InputNumber
                        min={0}
                        step={10000}
                        placeholder="Nhập số tiền ủng hộ"
                        style={{ width: 190 }}
                        value={batchAmounts[row.recordId]}
                        formatter={(val) =>
                          val
                            ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                            : ''
                        }
                        onChange={(val) =>
                          setBatchAmounts((prev) => ({
                            ...prev,
                            [row.recordId]: Number(val ?? 0),
                          }))
                        }
                      />
                    </div>
                  ))}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      paddingTop: 4,
                    }}
                  >
                    <Text strong style={{ fontSize: 15, color: '#1e3a8a' }}>
                      Tổng thu gộp: {formatCurrency(batchTotalAmount)}
                    </Text>
                  </div>
                </Space>
              )}
            </div>
          )}
        </Space>
      </Modal>

      {/* Modal Biên lai thu tiền & In ấn */}
      <Modal
        title="Biên lai thu tiền"
        open={receiptModalOpen}
        onCancel={() => setReceiptModalOpen(false)}
        width={620}
        footer={[
          <Button key="close" onClick={() => setReceiptModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            disabled={!receipt}
            onClick={() => window.print()}
          >
            In phiếu thu
          </Button>,
        ]}
      >
        {receiptLoading || !receipt ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : (
          <div
            id="receipt-print-area"
            style={{
              padding: '24px 28px',
              border: '1px solid #cbd5e1',
              borderRadius: 10,
              background: '#ffffff',
              color: '#0f172a',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <Text
                strong
                style={{ fontSize: 13, letterSpacing: 0.5, color: '#0f294a' }}
              >
                BAN QUẢN TRỊ CHUNG CƯ BLUEMOON
              </Text>
              <Title
                level={4}
                style={{ margin: '6px 0 4px', color: '#1e3a8a' }}
              >
                BIÊN LAI THU TIỀN
              </Title>
              <Text type="secondary">
                Mã phiếu: <Text strong>{receipt.receiptCode}</Text>
              </Text>
            </div>

            <Divider style={{ margin: '14px 0' }} />

            <Space
              orientation="vertical"
              size={10}
              style={{ width: '100%', fontSize: 14 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Đơn vị thu:</Text>
                <Text strong>{receipt.apartmentName}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Mã căn hộ:</Text>
                <Text strong style={{ color: '#1e3a8a' }}>
                  {receipt.apartmentCode}
                </Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Họ tên chủ hộ:</Text>
                <Text strong>{receipt.ownerName}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Nội dung khoản thu:</Text>
                <Text strong>{receipt.campaignTitle}</Text>
              </div>
              {receipt.note && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <Text type="secondary">Diễn giải:</Text>
                  <Text style={{ textAlign: 'right' }}>{receipt.note}</Text>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Ngày giờ thu:</Text>
                <Text>{formatDateTime(receipt.paidAt)}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text type="secondary">Cán bộ thu tiền:</Text>
                <Text strong>{receipt.collectorName ?? '—'}</Text>
              </div>
            </Space>

            <Divider style={{ margin: '16px 0' }} />

            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: 8,
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 24,
              }}
            >
              <Space>
                <CheckCircleOutlined
                  style={{ color: '#16a34a', fontSize: 18 }}
                />
                <Text strong>Số tiền đã nộp:</Text>
              </Space>
              <Text strong style={{ fontSize: 20, color: '#16a34a' }}>
                {formatCurrency(receipt.amountPaid)}
              </Text>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                textAlign: 'center',
                padding: '0 24px',
              }}
            >
              <div>
                <Text strong style={{ display: 'block' }}>
                  Người nộp tiền
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  (Ký, ghi rõ họ tên)
                </Text>
                <div style={{ height: 56 }} />
                <Text>{receipt.ownerName}</Text>
              </div>
              <div>
                <Text strong style={{ display: 'block' }}>
                  Người thu tiền
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  (Ký, ghi rõ họ tên)
                </Text>
                <div style={{ height: 56 }} />
                <Text>{receipt.collectorName ?? '—'}</Text>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Chỉnh sửa mức thu hộ / Diễn giải */}
      <Modal
        title="Chỉnh sửa số tiền phải đóng"
        open={editAmountModalOpen}
        onCancel={() => setEditAmountModalOpen(false)}
        onOk={() => editAmountForm.submit()}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        confirmLoading={updatingAmountDue}
        destroyOnHidden
      >
        {editingRecord && (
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
              <Text type="secondary">Căn hộ: </Text>
              <Text strong style={{ color: '#1e3a8a' }}>
                {editingRecord.household.apartmentCode}
              </Text>{' '}
              — Chủ hộ: <Text strong>{editingRecord.household.ownerName}</Text>
            </div>
            <div>
              <Text type="secondary">Đợt thu: </Text>
              <Text strong>{selectedCampaign?.title}</Text>
            </div>
          </div>
        )}

        <Form<UpdateAmountDuePayload>
          form={editAmountForm}
          layout="vertical"
          onFinish={handleEditAmountSubmit}
          requiredMark={false}
        >
          <Form.Item
            label="Số tiền phải đóng (VNĐ)"
            name="amountDue"
            rules={[
              { required: true, message: 'Vui lòng nhập số tiền phải đóng' },
              {
                type: 'number',
                min: 0,
                message: 'Số tiền phải lớn hơn hoặc bằng 0',
              },
            ]}
          >
            <InputNumber
              min={0}
              step={10000}
              style={{ width: '100%' }}
              formatter={(val) =>
                val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''
              }
            />
          </Form.Item>

          <Form.Item
            label="Diễn giải / Ghi chú chỉ số"
            name="note"
            style={{ marginBottom: 0 }}
          >
            <Input placeholder="Ví dụ: Chỉ số điện T12: 180 kWh" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

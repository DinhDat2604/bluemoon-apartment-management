import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  FeeRecordItem,
  ImportBillsResult,
  PaginatedData,
  PayBatchPayload,
  PayBatchResult,
  QueryCampaignRecordsParams,
  ReceiptDetail,
  UpdateAmountDuePayload,
} from '../types/api';

export const collectionsApi = {
  getCampaignRecords(campaignId: number, params: QueryCampaignRecordsParams) {
    return axiosClient.get<PaginatedData<FeeRecordItem>>(
      `/campaigns/${campaignId}/records`,
      { params },
    );
  },

  paySingleRecord(recordId: number, amountPaid: number) {
    return axiosClient.post<FeeRecordItem>(`/records/${recordId}/pay`, {
      amountPaid,
    });
  },

  payBatchRecords(payload: PayBatchPayload) {
    return axiosClient.post<PayBatchResult>('/records/pay-batch', payload);
  },

  getRecordReceipt(recordId: number) {
    return axiosClient.get<ReceiptDetail>(`/records/${recordId}/receipt`);
  },

  updateRecordAmountDue(recordId: number, data: UpdateAmountDuePayload) {
    return axiosClient.patch<FeeRecordItem>(
      `/records/${recordId}/amount-due`,
      data,
    );
  },

  async downloadBillTemplate(campaignId: number) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await axios.get<Blob>(
      `http://localhost:3000/api/campaigns/${campaignId}/bill-template`,
      {
        responseType: 'blob',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      },
    );

    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', 'mau-thu-ho.xlsx');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  importCampaignBills(campaignId: number, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return axiosClient.post<ImportBillsResult>(
      `/campaigns/${campaignId}/import-bills`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
  },
};

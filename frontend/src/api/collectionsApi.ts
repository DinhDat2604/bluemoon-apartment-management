import axiosClient from './axiosClient';
import type {
  FeeRecordItem,
  PaginatedData,
  PayBatchPayload,
  PayBatchResult,
  QueryCampaignRecordsParams,
  ReceiptDetail,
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
};

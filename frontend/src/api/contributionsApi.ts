import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  ContributionCampaignDetailResponse,
  ContributionCampaignListResponse,
  ContributionCampaignSummary,
  ContributionRecordItem,
  CreateContributionBatchPayload,
  CreateContributionBatchResponse,
  CreateContributionCampaignPayload,
  CreateContributionRecordPayload,
  QueryContributionCampaignsParams,
  QueryContributionDetailParams,
  UpdateContributionCampaignPayload,
  UpdateContributionRecordPayload,
} from '../types/api';

export const contributionsApi = {
  getCampaigns(params?: QueryContributionCampaignsParams) {
    return axiosClient.get<ContributionCampaignListResponse>(
      '/contributions/campaigns',
      { params },
    );
  },

  getCampaignDetail(id: number, params?: QueryContributionDetailParams) {
    return axiosClient.get<ContributionCampaignDetailResponse>(
      `/contributions/campaigns/${id}`,
      { params },
    );
  },

  createCampaign(data: CreateContributionCampaignPayload) {
    return axiosClient.post<ContributionCampaignSummary>(
      '/contributions/campaigns',
      data,
    );
  },

  updateCampaign(id: number, data: UpdateContributionCampaignPayload) {
    return axiosClient.patch<ContributionCampaignSummary>(
      `/contributions/campaigns/${id}`,
      data,
    );
  },

  deleteCampaign(id: number) {
    return axiosClient.delete<ContributionCampaignSummary>(
      `/contributions/campaigns/${id}`,
    );
  },

  addRecord(campaignId: number, data: CreateContributionRecordPayload) {
    return axiosClient.post<ContributionRecordItem>(
      `/contributions/campaigns/${campaignId}/records`,
      data,
    );
  },

  addRecordsBatch(campaignId: number, data: CreateContributionBatchPayload) {
    return axiosClient.post<CreateContributionBatchResponse>(
      `/contributions/campaigns/${campaignId}/records/batch`,
      data,
    );
  },

  updateRecord(id: number, data: UpdateContributionRecordPayload) {
    return axiosClient.patch<ContributionRecordItem>(
      `/contributions/records/${id}`,
      data,
    );
  },

  deleteRecord(id: number) {
    return axiosClient.delete<ContributionRecordItem>(
      `/contributions/records/${id}`,
    );
  },

  async exportCampaignExcel(
    id: number,
    params?: QueryContributionDetailParams,
  ) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await axios.get<Blob>(
      `http://localhost:3000/api/contributions/campaigns/${id}/export`,
      {
        params,
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    );

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'dong-gop-cong-khai.xlsx');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

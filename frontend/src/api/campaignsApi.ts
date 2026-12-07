import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  CampaignItem,
  CreateCampaignPayload,
  PaginatedData,
  QueryCampaignParams,
} from '../types/api';

export const campaignsApi = {
  getCampaigns(params: QueryCampaignParams) {
    return axiosClient.get<PaginatedData<CampaignItem>>('/campaigns', {
      params,
    });
  },

  createCampaign(data: CreateCampaignPayload) {
    return axiosClient.post<CampaignItem>('/campaigns', data);
  },

  deleteCampaign(id: number) {
    return axiosClient.delete<CampaignItem>(`/campaigns/${id}`);
  },

  async exportCampaignExcel(campaignId: number) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await axios.get<Blob>(
      `http://localhost:3000/api/statistics/campaigns/${campaignId}/export`,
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
    link.setAttribute('download', `bang-ke-thu-phi-${campaignId}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },
};

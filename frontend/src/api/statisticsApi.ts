import axiosClient from './axiosClient';
import type {
  CampaignItem,
  OverviewRecentCampaignItem,
  OverviewStatistics,
  PaginatedData,
  VoluntarySummaryItem,
} from '../types/api';

export const statisticsApi = {
  getOverview() {
    return axiosClient.get<OverviewStatistics>('/statistics/overview');
  },

  getRecentCampaigns(limit = 5) {
    return axiosClient.get<PaginatedData<CampaignItem>>('/campaigns', {
      params: { page: 1, limit },
    });
  },

  getVoluntarySummary() {
    return axiosClient.get<VoluntarySummaryItem[]>(
      '/statistics/voluntary-summary',
    );
  },

  async fetchDashboardData() {
    const [overview, campaignsRes, voluntarySummary] = await Promise.all([
      this.getOverview(),
      this.getRecentCampaigns(5),
      this.getVoluntarySummary(),
    ]);

    const recentCampaigns: Array<CampaignItem | OverviewRecentCampaignItem> =
      overview.recentCampaigns && overview.recentCampaigns.length > 0
        ? overview.recentCampaigns
        : campaignsRes.items;

    return {
      overview,
      recentCampaigns,
      voluntarySummary,
    };
  },
};

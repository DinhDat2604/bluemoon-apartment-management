import axiosClient from './axiosClient';
import type { OverviewStatistics } from '../types/api';

export const statisticsApi = {
  getOverview() {
    return axiosClient.get<OverviewStatistics>('/statistics/overview');
  },
};

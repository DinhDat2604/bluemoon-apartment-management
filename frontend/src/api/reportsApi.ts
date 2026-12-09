import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  MonthlyChartPoint,
  OverdueListResponse,
  ReportBreakdownResponse,
  ReportOverviewResponse,
  ReportPeriodParams,
} from '../types/api';

export const reportsApi = {
  getOverview(params?: ReportPeriodParams) {
    return axiosClient.get<ReportOverviewResponse>('/reports/overview', {
      params,
    });
  },

  getMonthlyChart(year?: number) {
    return axiosClient.get<MonthlyChartPoint[]>('/reports/monthly-chart', {
      params: year !== undefined ? { year } : undefined,
    });
  },

  getOverdueRooms() {
    return axiosClient.get<OverdueListResponse>('/reports/overdue');
  },

  getBreakdown(params?: ReportPeriodParams) {
    return axiosClient.get<ReportBreakdownResponse>('/reports/breakdown', {
      params,
    });
  },

  async exportReportExcel(params?: ReportPeriodParams) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const now = new Date();
    const month = params?.month ?? now.getMonth() + 1;
    const year = params?.year ?? now.getFullYear();

    const response = await axios.get<Blob>(
      'http://localhost:3000/api/reports/export',
      {
        params: { month, year },
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    );

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `bao-cao-doanh-thu-${month}-${year}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

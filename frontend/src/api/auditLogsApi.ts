import axiosClient from './axiosClient';
import type {
  AuditLogItem,
  PaginatedData,
  QueryAuditLogsParams,
} from '../types/api';

export const auditLogsApi = {
  getAuditLogs(params: QueryAuditLogsParams) {
    return axiosClient.get<PaginatedData<AuditLogItem>>('/audit-logs', {
      params,
    });
  },
};

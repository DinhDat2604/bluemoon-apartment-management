import axiosClient from './axiosClient';
import type {
  QueryTenantPortalInvoicesParams,
  TenantPortalInvoicesResponse,
  TenantPortalRoomResponse,
} from '../types/api';

export const tenantPortalApi = {
  getMyRoom() {
    return axiosClient.get<TenantPortalRoomResponse>('/tenant-portal/my-room');
  },

  getMyInvoices(params?: QueryTenantPortalInvoicesParams) {
    return axiosClient.get<TenantPortalInvoicesResponse>(
      '/tenant-portal/my-invoices',
      { params },
    );
  },
};

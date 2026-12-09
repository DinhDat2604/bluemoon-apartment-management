import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  CreateTenantPayload,
  PaginatedData,
  QueryTenantParams,
  TempResidencePreviewResponse,
  Tenant,
  UpdateTenantPayload,
} from '../types/api';

export const tenantsApi = {
  getTenants(params: QueryTenantParams) {
    return axiosClient.get<PaginatedData<Tenant>>('/tenants', { params });
  },

  getTenantDetail(id: number) {
    return axiosClient.get<Tenant>(`/tenants/${id}`);
  },

  createTenant(data: CreateTenantPayload) {
    return axiosClient.post<Tenant>('/tenants', data);
  },

  updateTenant(id: number, data: UpdateTenantPayload) {
    return axiosClient.patch<Tenant>(`/tenants/${id}`, data);
  },

  deleteTenant(id: number) {
    return axiosClient.delete<Tenant>(`/tenants/${id}`);
  },

  previewTempResidence(roomId?: number) {
    return axiosClient.get<TempResidencePreviewResponse>(
      '/tenants/export-temp-residence',
      {
        params: {
          ...(roomId !== undefined && { roomId }),
          format: 'json',
        },
      },
    );
  },

  async downloadTempResidenceExcel(roomId?: number) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await axios.get<Blob>(
      'http://localhost:3000/api/tenants/export-temp-residence',
      {
        params: {
          ...(roomId !== undefined && { roomId }),
          format: 'xlsx',
        },
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    );

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'khai-bao-tam-tru.xlsx');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

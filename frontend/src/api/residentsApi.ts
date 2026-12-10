import axios from 'axios';
import axiosClient, { TOKEN_STORAGE_KEY } from './axiosClient';
import type {
  CreateResidentPayload,
  PaginatedData,
  QueryResidentParams,
  Resident,
  TempResidencePreviewResponse,
  UpdateResidentPayload,
} from '../types/api';

export const residentsApi = {
  getResidents(params: QueryResidentParams) {
    return axiosClient.get<PaginatedData<Resident>>('/residents', { params });
  },

  getResidentDetail(id: number) {
    return axiosClient.get<Resident>(`/residents/${id}`);
  },

  createResident(data: CreateResidentPayload) {
    return axiosClient.post<Resident>('/residents', data);
  },

  updateResident(id: number, data: UpdateResidentPayload) {
    return axiosClient.patch<Resident>(`/residents/${id}`, data);
  },

  deleteResident(id: number) {
    return axiosClient.delete<Resident>(`/residents/${id}`);
  },

  previewTempResidence(params?: { householdId?: number; floor?: number }) {
    return axiosClient.get<TempResidencePreviewResponse>(
      '/residents/export-temp-residence',
      {
        params: {
          ...(params?.householdId !== undefined && {
            householdId: params.householdId,
          }),
          ...(params?.floor !== undefined && { floor: params.floor }),
          format: 'json',
        },
      },
    );
  },

  async downloadTempResidenceExcel(params?: {
    householdId?: number;
    floor?: number;
  }) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const response = await axios.get<Blob>(
      'http://localhost:3000/api/residents/export-temp-residence',
      {
        params: {
          ...(params?.householdId !== undefined && {
            householdId: params.householdId,
          }),
          ...(params?.floor !== undefined && { floor: params.floor }),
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

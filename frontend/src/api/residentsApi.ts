import axiosClient from './axiosClient';
import type {
  CreateResidentPayload,
  PaginatedData,
  QueryResidentParams,
  ResidentItem,
  UpdateResidentPayload,
  UpdateResidentStatusPayload,
} from '../types/api';

export const residentsApi = {
  getResidents(params: QueryResidentParams) {
    return axiosClient.get<PaginatedData<ResidentItem>>('/residents', {
      params,
    });
  },

  createResident(data: CreateResidentPayload) {
    return axiosClient.post<ResidentItem>('/residents', data);
  },

  updateResident(id: number, data: UpdateResidentPayload) {
    return axiosClient.put<ResidentItem>(`/residents/${id}`, data);
  },

  updateResidentStatus(id: number, data: UpdateResidentStatusPayload) {
    return axiosClient.patch<ResidentItem>(`/residents/${id}/status`, data);
  },

  deleteResident(id: number) {
    return axiosClient.delete<ResidentItem>(`/residents/${id}`);
  },
};

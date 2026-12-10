import axiosClient from './axiosClient';
import type {
  CreateHouseholdPayload,
  Household,
  HouseholdDetail,
  HouseholdListResponse,
  QueryHouseholdParams,
  UpdateHouseholdPayload,
} from '../types/api';

export const householdsApi = {
  getHouseholds(params: QueryHouseholdParams) {
    return axiosClient.get<HouseholdListResponse>('/households', { params });
  },

  getHouseholdDetail(id: number) {
    return axiosClient.get<HouseholdDetail>(`/households/${id}`);
  },

  createHousehold(data: CreateHouseholdPayload) {
    return axiosClient.post<Household>('/households', data);
  },

  updateHousehold(id: number, data: UpdateHouseholdPayload) {
    return axiosClient.patch<Household>(`/households/${id}`, data);
  },

  deleteHousehold(id: number) {
    return axiosClient.delete<Household>(`/households/${id}`);
  },
};

import axiosClient from './axiosClient';
import type {
  CreateHouseholdPayload,
  HouseholdDetail,
  HouseholdItem,
  PaginatedData,
  PaymentHistoryItem,
  QueryHouseholdParams,
  UpdateHouseholdPayload,
} from '../types/api';

export const householdsApi = {
  getHouseholds(params: QueryHouseholdParams) {
    return axiosClient.get<PaginatedData<HouseholdItem>>('/households', {
      params,
    });
  },

  getHouseholdDetail(id: number) {
    return axiosClient.get<HouseholdDetail>(`/households/${id}`);
  },

  getHouseholdPaymentHistory(id: number) {
    return axiosClient.get<PaymentHistoryItem[]>(
      `/households/${id}/payment-history`,
    );
  },

  createHousehold(data: CreateHouseholdPayload) {
    return axiosClient.post<HouseholdItem>('/households', data);
  },

  updateHousehold(id: number, data: UpdateHouseholdPayload) {
    return axiosClient.put<HouseholdItem>(`/households/${id}`, data);
  },

  deleteHousehold(id: number) {
    return axiosClient.delete<HouseholdItem>(`/households/${id}`);
  },
};

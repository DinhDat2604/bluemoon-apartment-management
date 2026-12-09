import axiosClient from './axiosClient';
import type {
  CreateFeeConfigPayload,
  FeeConfig,
  UpdateFeeConfigPayload,
} from '../types/api';

export const feeConfigsApi = {
  getFeeConfigs() {
    return axiosClient.get<FeeConfig[]>('/fee-configs');
  },

  createFeeConfig(data: CreateFeeConfigPayload) {
    return axiosClient.post<FeeConfig>('/fee-configs', data);
  },

  updateFeeConfig(id: number, data: UpdateFeeConfigPayload) {
    return axiosClient.patch<FeeConfig>(`/fee-configs/${id}`, data);
  },
};

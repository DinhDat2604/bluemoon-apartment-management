import axiosClient from './axiosClient';
import type {
  CreateVehiclePayload,
  HouseholdVehiclesResponse,
  PaginatedData,
  QueryVehicleParams,
  UpdateVehiclePayload,
  VehicleItem,
} from '../types/api';

export const vehiclesApi = {
  getVehicles(params: QueryVehicleParams) {
    return axiosClient.get<PaginatedData<VehicleItem>>('/vehicles', { params });
  },

  getHouseholdVehicles(householdId: number) {
    return axiosClient.get<HouseholdVehiclesResponse>(
      `/households/${householdId}/vehicles`,
    );
  },

  createVehicle(data: CreateVehiclePayload) {
    return axiosClient.post<VehicleItem>('/vehicles', data);
  },

  updateVehicle(id: number, data: UpdateVehiclePayload) {
    return axiosClient.put<VehicleItem>(`/vehicles/${id}`, data);
  },

  deleteVehicle(id: number) {
    return axiosClient.delete<VehicleItem>(`/vehicles/${id}`);
  },
};

import axiosClient from './axiosClient';
import type {
  Apartment,
  ApartmentDetail,
  ApartmentListResponse,
  CreateApartmentPayload,
  QueryApartmentParams,
  QueryApartmentVisualMapParams,
  UpdateApartmentPayload,
  VisualMapResponse,
} from '../types/api';

export const apartmentsApi = {
  getApartments(params: QueryApartmentParams) {
    return axiosClient.get<ApartmentListResponse>('/apartments', { params });
  },

  getVisualMap(params?: QueryApartmentVisualMapParams) {
    return axiosClient.get<VisualMapResponse>('/apartments/visual-map', {
      params,
    });
  },

  getApartmentDetail(id: number) {
    return axiosClient.get<ApartmentDetail>(`/apartments/${id}`);
  },

  createApartment(data: CreateApartmentPayload) {
    return axiosClient.post<Apartment>('/apartments', data);
  },

  updateApartment(id: number, data: UpdateApartmentPayload) {
    return axiosClient.patch<Apartment>(`/apartments/${id}`, data);
  },

  deleteApartment(id: number) {
    return axiosClient.delete<Apartment>(`/apartments/${id}`);
  },
};

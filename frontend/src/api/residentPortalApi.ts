import axiosClient from './axiosClient';
import type {
  QueryResidentPortalInvoicesParams,
  ResidentPortalApartmentResponse,
  ResidentPortalInvoicesResponse,
} from '../types/api';

export const residentPortalApi = {
  getMyApartment() {
    return axiosClient.get<ResidentPortalApartmentResponse>(
      '/resident-portal/my-apartment',
    );
  },

  getMyInvoices(params?: QueryResidentPortalInvoicesParams) {
    return axiosClient.get<ResidentPortalInvoicesResponse>(
      '/resident-portal/my-invoices',
      { params },
    );
  },
};

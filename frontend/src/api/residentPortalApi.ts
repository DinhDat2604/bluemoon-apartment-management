import axiosClient from './axiosClient';
import type {
  QueryResidentPortalInvoicesParams,
  ResidentPortalApartmentResponse,
  ResidentPortalContributionsResponse,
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

  getMyContributions() {
    return axiosClient.get<ResidentPortalContributionsResponse>(
      '/resident-portal/contributions',
    );
  },
};

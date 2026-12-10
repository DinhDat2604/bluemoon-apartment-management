import axiosClient from './axiosClient';
import type {
  CreateInvoicePayload,
  Invoice,
  InvoiceListResponse,
  PayInvoicePayload,
  PrepareInvoiceParams,
  PrepareInvoiceResponse,
  QueryInvoicesParams,
  UpdateInvoicePayload,
} from '../types/api';

export const invoicesApi = {
  getInvoices(params: QueryInvoicesParams) {
    return axiosClient.get<InvoiceListResponse>('/invoices', { params });
  },

  prepareInvoice(params: PrepareInvoiceParams) {
    return axiosClient.get<PrepareInvoiceResponse>('/invoices/prepare', {
      params,
    });
  },

  getInvoiceDetail(id: number) {
    return axiosClient.get<Invoice>(`/invoices/${id}`);
  },

  createInvoice(data: CreateInvoicePayload) {
    return axiosClient.post<Invoice>('/invoices', data);
  },

  updateInvoice(id: number, data: UpdateInvoicePayload) {
    return axiosClient.put<Invoice>(`/invoices/${id}`, data);
  },

  payInvoice(id: number, data: PayInvoicePayload) {
    return axiosClient.patch<Invoice>(`/invoices/${id}/pay`, data);
  },

  deleteInvoice(id: number) {
    return axiosClient.delete<Invoice>(`/invoices/${id}`);
  },
};

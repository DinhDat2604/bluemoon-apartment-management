import axiosClient from './axiosClient';
import type {
  AssignUserPayload,
  PaginatedData,
  QueryUsersParams,
  UserAccountItem,
} from '../types/api';

export const usersApi = {
  getUsers(params: QueryUsersParams) {
    return axiosClient.get<PaginatedData<UserAccountItem>>('/users', {
      params,
    });
  },

  assignUser(data: AssignUserPayload) {
    return axiosClient.post<UserAccountItem>('/users/assign', data);
  },

  toggleActive(id: number) {
    return axiosClient.patch<UserAccountItem>(`/users/${id}/toggle-active`);
  },
};

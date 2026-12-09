import axiosClient from './axiosClient';
import type {
  CreateRoomPayload,
  QueryRoomParams,
  Room,
  RoomListResponse,
  UpdateRoomPayload,
} from '../types/api';

export const roomsApi = {
  getRooms(params: QueryRoomParams) {
    return axiosClient.get<RoomListResponse>('/rooms', { params });
  },

  getRoomDetail(id: number) {
    return axiosClient.get<Room>(`/rooms/${id}`);
  },

  createRoom(data: CreateRoomPayload) {
    return axiosClient.post<Room>('/rooms', data);
  },

  updateRoom(id: number, data: UpdateRoomPayload) {
    return axiosClient.patch<Room>(`/rooms/${id}`, data);
  },

  deleteRoom(id: number) {
    return axiosClient.delete<Room>(`/rooms/${id}`);
  },
};

import { message } from 'antd';
import axios from 'axios';
import type { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import type { ApiResponse } from '../types/api';

const TOKEN_STORAGE_KEY = 'accessToken';

const rawAxiosInstance: AxiosInstance = axios.create({
  baseURL: 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

rawAxiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

rawAxiosInstance.interceptors.response.use(
  (response) => {
    const payload = response.data as ApiResponse<unknown> | unknown;
    if (
      payload &&
      typeof payload === 'object' &&
      'data' in payload &&
      'statusCode' in payload
    ) {
      return (payload as ApiResponse<unknown>).data as never;
    }
    return payload as never;
  },
  (error: AxiosError<{ message?: string | string[] }>) => {
    const status = error.response?.status;
    const rawMessage = error.response?.data?.message;
    const errorText = Array.isArray(rawMessage)
      ? rawMessage[0]
      : rawMessage || 'Có lỗi xảy ra, vui lòng thử lại';

    message.error(errorText);

    const requestUrl = error.config?.url ?? '';
    if (status === 401 && !requestUrl.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  },
);

const axiosClient = {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return rawAxiosInstance.get<T>(url, config) as unknown as Promise<T>;
  },
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return rawAxiosInstance.post<T>(
      url,
      data,
      config,
    ) as unknown as Promise<T>;
  },
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return rawAxiosInstance.put<T>(url, data, config) as unknown as Promise<T>;
  },
  patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    return rawAxiosInstance.patch<T>(
      url,
      data,
      config,
    ) as unknown as Promise<T>;
  },
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return rawAxiosInstance.delete<T>(url, config) as unknown as Promise<T>;
  },
  instance: rawAxiosInstance,
};

export { TOKEN_STORAGE_KEY };
export default axiosClient;

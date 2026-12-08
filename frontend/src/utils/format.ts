import dayjs from 'dayjs';
import type { FeeType } from '../types/api';

export const FEE_TYPE_META: Record<FeeType, { label: string; color: string }> = {
  PHI_QUAN_LY: { label: 'Phí quản lý', color: 'blue' },
  PHI_DICH_VU: { label: 'Phí dịch vụ', color: 'cyan' },
  QUY_TU_NGUYEN: { label: 'Quỹ tự nguyện', color: 'purple' },
  PHI_GUI_XE: { label: 'Phí gửi xe', color: 'geekblue' },
  TIEN_DIEN: { label: 'Tiền điện', color: 'gold' },
  TIEN_NUOC: { label: 'Tiền nước', color: 'processing' },
  TIEN_INTERNET: { label: 'Tiền Internet', color: 'magenta' },
};

export function formatCurrency(
  amount: number | string | null | undefined,
): string {
  const numericValue = Number(amount ?? 0);
  if (Number.isNaN(numericValue)) {
    return '0 đ';
  }
  return `${new Intl.NumberFormat('vi-VN').format(numericValue)} đ`;
}

export function formatDate(dateValue: string | Date | null | undefined): string {
  if (!dateValue) return '—';
  return dayjs(dateValue).format('DD/MM/YYYY');
}

export function formatDateTime(
  dateValue: string | Date | null | undefined,
): string {
  if (!dateValue) return '—';
  return dayjs(dateValue).format('DD/MM/YYYY HH:mm');
}

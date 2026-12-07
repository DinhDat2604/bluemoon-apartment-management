import dayjs from 'dayjs';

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

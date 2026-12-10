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
  const str = String(dateValue);
  // Tránh lệch múi giờ đối với chuỗi ngày ISO UTC dạng YYYY-MM-DDT00:00:00.000Z
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m, d] = str.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return dayjs(dateValue).format('DD/MM/YYYY');
}

export function formatDateTime(
  dateValue: string | Date | null | undefined,
): string {
  if (!dateValue) return '—';
  return dayjs(dateValue).format('DD/MM/YYYY HH:mm');
}

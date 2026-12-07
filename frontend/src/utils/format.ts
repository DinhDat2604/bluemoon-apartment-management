export function formatCurrency(
  amount: number | string | null | undefined,
): string {
  const numericValue = Number(amount ?? 0);
  if (Number.isNaN(numericValue)) {
    return '0 đ';
  }
  return `${new Intl.NumberFormat('vi-VN').format(numericValue)} đ`;
}

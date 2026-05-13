export function formatKRW(amount: number): string {
  return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW', maximumFractionDigits: 0 }).format(amount);
}

export function formatNumber(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: decimals }).format(amount);
}

export function formatRate(rate: number): string {
  const sign = rate >= 0 ? '+' : '';
  return `${sign}${rate.toFixed(2)}%`;
}

export function rateColor(rate: number): string {
  if (rate > 0) return 'text-red-500';
  if (rate < 0) return 'text-blue-500';
  return 'text-gray-500';
}

export function pnlColor(amount: number): string {
  if (amount > 0) return 'text-red-500';
  if (amount < 0) return 'text-blue-500';
  return 'text-gray-500';
}

export const ACCOUNT_TYPE_COLORS: Record<string, string> = {
  '연금저축': 'bg-purple-100 text-purple-700',
  'IRP': 'bg-blue-100 text-blue-700',
  'ISA': 'bg-green-100 text-green-700',
  '일반': 'bg-orange-100 text-orange-700',
  '커스텀': 'bg-gray-100 text-gray-700',
};

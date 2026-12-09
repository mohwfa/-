import type { DashboardWidgetKey } from '../types';

/** عناصر مخفية افتراضياً لإبقاء الشاشة الرئيسية بسيطة؛ يمكن إظهارها من الإعدادات */
const HIDDEN_BY_DEFAULT: DashboardWidgetKey[] = ['recentInvoices', 'recentVouchers'];

export function isWidgetOn(
  widgets: Partial<Record<DashboardWidgetKey, boolean>> | undefined,
  key: DashboardWidgetKey
): boolean {
  const v = widgets?.[key];
  return v === undefined ? !HIDDEN_BY_DEFAULT.includes(key) : v;
}

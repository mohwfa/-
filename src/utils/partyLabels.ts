/** أسماء عرض مختصرة للحساب النقدي حسب نوع الفاتورة */
import type { InvoiceType } from '../types';

export const CASH_PARTY_ID = 'party_cash';

export function cashPartyLabel(type?: InvoiceType | 'receipt' | 'payment'): string {
  return type === 'sale' || type === 'receipt' ? 'زبون نقدي' : 'نقدي (بدون مورد)';
}

/** الاسم الظاهر للطرف: الحساب النقدي يظهر باسم مختصر، وغيره باسمه كما هو */
export function partyDisplayName(
  partyId: string | undefined,
  name: string | undefined,
  type?: InvoiceType | 'receipt' | 'payment'
): string {
  if (partyId === CASH_PARTY_ID) return cashPartyLabel(type);
  return name || '';
}

/** تاريخ اليوم بصيغة الدفتر الورقي: 9/12/2026 */
export function todayBookLabel(d = new Date()): string {
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

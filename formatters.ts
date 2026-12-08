import { InvoiceStatus, PaymentMethod, SyncStatus, UserRole } from '../types/water';

export function formatCurrency(amount: number, currencyLabel = 'ريال'): string {
  return `${amount.toLocaleString('en-US')} ${currencyLabel}`;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return 'المشرف';
    case 'ACCOUNTANT':
      return 'المحاسب';
    case 'COLLECTOR':
      return 'محصّل العدادات';
    case 'SUBSCRIBER':
      return 'المشترك';
  }
}

export function getSyncStatusMeta(status: SyncStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'SYNCED':
      return { label: 'تمت المزامنة', textClass: 'text-emerald-700' };
    case 'PENDING':
      return { label: 'بانتظار المزامنة', textClass: 'text-amber-700' };
    case 'FAILED':
      return { label: 'تعذرت المزامنة', textClass: 'text-red-700' };
  }
}

export function getInvoiceStatusMeta(status: InvoiceStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'PAID':
      return { label: 'مسددة بالكامل', textClass: 'text-emerald-700' };
    case 'PARTIAL':
      return { label: 'سداد جزئي', textClass: 'text-amber-700' };
    case 'UNPAID':
      return { label: 'غير مسددة', textClass: 'text-red-700' };
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'CASH':
      return 'نقدي';
    case 'BANK_TRANSFER':
      return 'تحويل بنكي';
    case 'POS_CARD':
      return 'شبكة / بطاقة';
  }
}

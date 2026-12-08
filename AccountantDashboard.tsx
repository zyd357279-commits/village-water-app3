import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Download,
  FileText,
  Filter,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  AccountingSyncResult,
  Invoice,
  InvoiceStatus,
  PaymentMethod,
  PaymentReceipt,
  PricingSettings,
  StaffUser,
  SyncStatus,
} from '../types/water';
import { waterRepository } from '../repositories/WaterRepository';
import {
  formatCurrency,
  getInvoiceStatusMeta,
  getPaymentMethodLabel,
  getSyncStatusMeta,
} from '../utils/formatters';
import { AppShell, NavTabItem } from './AppShell';

interface AccountantDashboardProps {
  staff: StaffUser;
  pricing: PricingSettings;
  invoices: Invoice[];
  receipts: PaymentReceipt[];
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

const ACCOUNTANT_TABS: NavTabItem[] = [
  { id: 'statement', label: 'السجل والمزامنة', icon: <FileText className="w-5 h-5" /> },
  { id: 'collect', label: 'إصدار سند قبض', icon: <Wallet className="w-5 h-5" /> },
];

const ARABIC_MONTHS: Record<string, string> = {
  '01': 'يناير',
  '02': 'فبراير',
  '03': 'مارس',
  '04': 'أبريل',
  '05': 'مايو',
  '06': 'يونيو',
  '07': 'يوليو',
  '08': 'أغسطس',
  '09': 'سبتمبر',
  '10': 'أكتوبر',
  '11': 'نوفمبر',
  '12': 'ديسمبر',
};

function isoDateToArabicMonth(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length < 2) return isoDate;
  const monthName = ARABIC_MONTHS[parts[1]] ?? parts[1];
  return `${monthName} ${parts[0]}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const AccountantDashboard: React.FC<AccountantDashboardProps> = ({
  staff,
  pricing,
  invoices,
  receipts,
  onRefresh,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<string>('statement');

  // فلاتر السجل الكامل
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [syncFilter, setSyncFilter] = useState<'ALL' | SyncStatus>('ALL');
  const [recordScope, setRecordScope] = useState<'ALL' | 'INVOICES' | 'RECEIPTS'>('ALL');

  // حالة الترحيل المحاسبي عبر JSON API
  const [syncResult, setSyncResult] = useState<AccountingSyncResult | null>(null);
  const [showPayloadJson, setShowPayloadJson] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // حالة إصدار سند قبض
  const openInvoices = invoices.filter((inv) => inv.status !== 'PAID');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    openInvoices[0]?.id ?? ''
  );
  const selectedInvoice =
    openInvoices.find((inv) => inv.id === selectedInvoiceId) ?? openInvoices[0];

  const [paymentAmount, setPaymentAmount] = useState<string>(
    selectedInvoice ? String(selectedInvoice.totalAmount - selectedInvoice.paidAmount) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // الملخص المالي العام
  const totalBilled = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalReceiptsCollected = receipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPaidOnInvoices = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalRemaining = totalBilled - totalPaidOnInvoices;
  const unsyncedCount =
    invoices.filter((i) => i.syncStatus !== 'SYNCED').length +
    receipts.filter((r) => r.syncStatus !== 'SYNCED').length;

  // قائمة الفترات الشهرية المتاحة
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    invoices.forEach((inv) => set.add(inv.billingMonth));
    receipts.forEach((rcp) => set.add(isoDateToArabicMonth(rcp.collectedAt)));
    return Array.from(set);
  }, [invoices, receipts]);

  // خريطة لربط السند بحالة سداد الفاتورة عند الفلترة
  const invoiceById = useMemo(() => {
    const map = new Map<string, Invoice>();
    invoices.forEach((inv) => map.set(inv.id, inv));
    return map;
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (monthFilter !== 'ALL' && inv.billingMonth !== monthFilter) return false;
      if (paymentFilter !== 'ALL' && inv.status !== paymentFilter) return false;
      if (syncFilter !== 'ALL' && inv.syncStatus !== syncFilter) return false;
      return true;
    });
  }, [invoices, monthFilter, paymentFilter, syncFilter]);

  const filteredReceipts = useMemo(() => {
    return receipts.filter((rcp) => {
      const rcpMonth = isoDateToArabicMonth(rcp.collectedAt);
      if (monthFilter !== 'ALL' && rcpMonth !== monthFilter) return false;
      if (paymentFilter !== 'ALL') {
        const parentInv = invoiceById.get(rcp.invoiceId);
        if (!parentInv || parentInv.status !== paymentFilter) return false;
      }
      if (syncFilter !== 'ALL' && rcp.syncStatus !== syncFilter) return false;
      return true;
    });
  }, [receipts, monthFilter, paymentFilter, syncFilter, invoiceById]);

  const handleSelectInvoice = (invId: string) => {
    setSelectedInvoiceId(invId);
    setFeedback(null);
    const target = openInvoices.find((i) => i.id === invId);
    if (target) {
      setPaymentAmount(String(target.totalAmount - target.paidAmount));
    }
  };

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      const created = await waterRepository.recordPaymentReceipt({
        invoiceId: selectedInvoice.id,
        amount: Number(paymentAmount),
        paymentMethod,
        collectedByName: staff.fullName,
        notes: paymentNotes,
      });
      await onRefresh();
      setPaymentNotes('');
      setFeedback({
        type: 'ok',
        text: `تم إصدار سند القبض ${created.receiptNumber} (المرجع المحاسبي: ${created.referenceId}) بمبلغ ${formatCurrency(created.amount, pricing.currencyLabel)}.`,
      });
      const remainingOpen = invoices.filter(
        (i) => i.id !== selectedInvoice.id && i.status !== 'PAID'
      );
      if (remainingOpen[0]) {
        setSelectedInvoiceId(remainingOpen[0].id);
        setPaymentAmount(String(remainingOpen[0].totalAmount - remainingOpen[0].paidAmount));
      } else {
        setPaymentAmount('');
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تسجيل سند القبض.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAccountingSync = async () => {
    setSyncError(null);
    setIsBusy(true);
    try {
      const result = await waterRepository.syncPendingWithAccountingApi(pricing.accountingApiUrl);
      setSyncResult(result);
      await onRefresh();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'تعذر تنفيذ الترحيل المحاسبي.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSyncSingleInvoice = async (invoiceId: string) => {
    setIsBusy(true);
    try {
      await waterRepository.syncInvoiceWithExternalApi(invoiceId);
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  const handleSyncSingleReceipt = async (receiptId: string) => {
    setIsBusy(true);
    try {
      await waterRepository.syncReceiptWithExternalApi(receiptId);
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'نوع السجل',
      'الرقم',
      'المشترك',
      'رقم العداد / المرجع المرتبط',
      'الفترة / التاريخ',
      'الوحدات المستهلكة',
      'إجمالي الفاتورة',
      'المبلغ المدفوع / المقبوض',
      'المتبقي',
      'حالة السداد / طريقة الدفع',
      'referenceId',
      'syncStatus',
    ];

    const rows: string[][] = [];

    if (recordScope === 'ALL' || recordScope === 'INVOICES') {
      filteredInvoices.forEach((inv) => {
        const remaining = inv.totalAmount - inv.paidAmount;
        rows.push([
          'فاتورة',
          inv.invoiceNumber,
          inv.subscriberName,
          inv.meterNumber,
          `${inv.billingMonth} (${inv.issuedAt})`,
          String(inv.consumedUnits),
          String(inv.totalAmount),
          String(inv.paidAmount),
          String(remaining),
          getInvoiceStatusMeta(inv.status).label,
          inv.referenceId,
          inv.syncStatus,
        ]);
      });
    }

    if (recordScope === 'ALL' || recordScope === 'RECEIPTS') {
      filteredReceipts.forEach((rcp) => {
        rows.push([
          'سند قبض',
          rcp.receiptNumber,
          rcp.subscriberName,
          rcp.invoiceNumber,
          rcp.collectedAt,
          '-',
          '-',
          String(rcp.amount),
          '-',
          getPaymentMethodLabel(rcp.paymentMethod),
          rcp.referenceId,
          rcp.syncStatus,
        ]);
      });
    }

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `كشف_حساب_مياه_القرية_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setMonthFilter('ALL');
    setPaymentFilter('ALL');
    setSyncFilter('ALL');
    setRecordScope('ALL');
  };

  return (
    <AppShell
      session={{ role: 'ACCOUNTANT', staff }}
      appName={pricing.appName}
      tabs={ACCOUNTANT_TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {/* الملخص المالي */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">إجمالي الفواتير الصادرة</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatCurrency(totalBilled, pricing.currencyLabel)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            عدد الفواتير: {invoices.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">إجمالي المبالغ المحصّلة بالسندات</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatCurrency(totalReceiptsCollected, pricing.currencyLabel)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            عدد سندات القبض: {receipts.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">إجمالي المتبقي عند المشتركين</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {formatCurrency(totalRemaining, pricing.currencyLabel)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            فواتير مفتوحة: {openInvoices.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">سجلات بانتظار الترحيل المحاسبي</p>
          <p
            className={`text-2xl font-bold mt-1 tabular-nums ${
              unsyncedCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {unsyncedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            PENDING / FAILED
          </p>
        </div>
      </section>

      {/* التبويب الرئيسي: السجل الكامل والمزامنة المحاسبية وتصدير CSV */}
      {activeTab === 'statement' && (
        <section className="space-y-5">
          {/* شريط الترحيل المحاسبي وتصدير CSV */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  الترحيل المحاسبي وتصدير كشف الحساب
                </h2>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  رابط API المحدد في الإعدادات:{' '}
                  <span className="font-mono-num text-slate-700" dir="ltr">
                    {pricing.accountingApiUrl}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير كشف الحساب (CSV)</span>
                </button>

                <button
                  type="button"
                  onClick={handleAccountingSync}
                  disabled={isBusy}
                  className="min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>ترحيل / مزامنة مع النظام المحاسبي ({unsyncedCount})</span>
                </button>
              </div>
            </div>

            {syncError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
                {syncError}
              </div>
            )}

            {syncResult && (
              <div
                className={`p-4 rounded-xl border space-y-2.5 text-sm ${
                  syncResult.failedCount > 0
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{syncResult.message}</p>
                  <button
                    type="button"
                    onClick={() => setShowPayloadJson((prev) => !prev)}
                    className="min-h-[36px] px-3 py-1 bg-white/80 hover:bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{showPayloadJson ? 'إخفاء JSON المرسل' : 'عرض JSON المرسل'}</span>
                  </button>
                </div>

                {showPayloadJson && (
                  <pre
                    dir="ltr"
                    className="p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono-num overflow-x-auto max-h-64 text-left"
                  >
                    {syncResult.payloadJson}
                  </pre>
                )}
              </div>
            )}
          </div>

          {/* شريط الفلترة المتعدد */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Filter className="w-4 h-4 text-slate-500" />
                <span>تصفية السجل المالي</span>
              </div>
              {(monthFilter !== 'ALL' ||
                paymentFilter !== 'ALL' ||
                syncFilter !== 'ALL' ||
                recordScope !== 'ALL') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
                >
                  إعادة تعيين الفلاتر
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">نوع السجل</label>
                <select
                  value={recordScope}
                  onChange={(e) =>
                    setRecordScope(e.target.value as 'ALL' | 'INVOICES' | 'RECEIPTS')
                  }
                  className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="ALL">الفواتير وسندات القبض</option>
                  <option value="INVOICES">الفواتير فقط</option>
                  <option value="RECEIPTS">سندات القبض فقط</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">الفترة الشهرية</label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="ALL">جميع الفترات</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">حالة السداد</label>
                <select
                  value={paymentFilter}
                  onChange={(e) =>
                    setPaymentFilter(e.target.value as 'ALL' | InvoiceStatus)
                  }
                  className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="ALL">جميع حالات السداد</option>
                  <option value="PAID">مسددة بالكامل</option>
                  <option value="PARTIAL">سداد جزئي</option>
                  <option value="UNPAID">غير مسددة</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">حالة المزامنة</label>
                <select
                  value={syncFilter}
                  onChange={(e) => setSyncFilter(e.target.value as 'ALL' | SyncStatus)}
                  className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="ALL">جميع الحالات</option>
                  <option value="SYNCED">SYNCED — تمت المزامنة</option>
                  <option value="PENDING">PENDING — بانتظار المزامنة</option>
                  <option value="FAILED">FAILED — تعذرت المزامنة</option>
                </select>
              </div>
            </div>
          </div>

          {/* جدول الفواتير المفلتر */}
          {(recordScope === 'ALL' || recordScope === 'INVOICES') && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  سجل الفواتير ({filteredInvoices.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-600 bg-slate-50/50">
                    <tr>
                      <th className="py-3 px-4 font-semibold">الفاتورة</th>
                      <th className="py-3 px-4 font-semibold">المشترك</th>
                      <th className="py-3 px-4 font-semibold">الفترة</th>
                      <th className="py-3 px-4 font-semibold">الإجمالي</th>
                      <th className="py-3 px-4 font-semibold">المدفوع / المتبقي</th>
                      <th className="py-3 px-4 font-semibold">حالة السداد</th>
                      <th className="py-3 px-4 font-semibold">referenceId · syncStatus</th>
                      <th className="py-3 px-4 font-semibold">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv) => {
                      const st = getInvoiceStatusMeta(inv.status);
                      const sy = getSyncStatusMeta(inv.syncStatus);
                      const remaining = inv.totalAmount - inv.paidAmount;
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-mono-num font-medium text-slate-900">
                            {inv.invoiceNumber}
                          </td>
                          <td className="py-3.5 px-4 text-slate-800">
                            <div>{inv.subscriberName}</div>
                            <div className="text-xs text-slate-500 font-mono-num">
                              {inv.meterNumber}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            <div>{inv.billingMonth}</div>
                            <div className="font-mono-num text-slate-400">{inv.issuedAt}</div>
                          </td>
                          <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">
                            {formatCurrency(inv.totalAmount, pricing.currencyLabel)}
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-xs">
                            <div className="text-emerald-700 font-semibold">
                              مدفوع: {formatCurrency(inv.paidAmount, pricing.currencyLabel)}
                            </div>
                            <div className="text-amber-700">
                              متبقي: {formatCurrency(remaining, pricing.currencyLabel)}
                            </div>
                          </td>
                          <td className={`py-3.5 px-4 text-xs font-semibold ${st.textClass}`}>
                            {st.label}
                          </td>
                          <td className="py-3.5 px-4 text-xs tabular-nums">
                            <div className="font-mono-num text-slate-600">{inv.referenceId}</div>
                            <div className={`font-semibold ${sy.textClass}`}>
                              {inv.syncStatus} · {sy.label}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {inv.syncStatus !== 'SYNCED' ? (
                              <button
                                type="button"
                                onClick={() => handleSyncSingleInvoice(inv.id)}
                                disabled={isBusy}
                                className="min-h-[36px] px-3 py-1 text-xs font-medium text-sky-700 border border-sky-200 rounded-lg hover:bg-sky-50 cursor-pointer"
                              >
                                مزامنة
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">مرحّلة</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredInvoices.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                          لا توجد فواتير مطابقة لمعايير التصفية الحالية.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* جدول سندات القبض المفلتر */}
          {(recordScope === 'ALL' || recordScope === 'RECEIPTS') && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-slate-500" />
                  <span>سجل سندات القبض ({filteredReceipts.length})</span>
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-600 bg-slate-50/50">
                    <tr>
                      <th className="py-3 px-4 font-semibold">رقم السند</th>
                      <th className="py-3 px-4 font-semibold">الفاتورة</th>
                      <th className="py-3 px-4 font-semibold">المشترك</th>
                      <th className="py-3 px-4 font-semibold">المبلغ المقبوض</th>
                      <th className="py-3 px-4 font-semibold">الطريقة</th>
                      <th className="py-3 px-4 font-semibold">التاريخ</th>
                      <th className="py-3 px-4 font-semibold">referenceId · syncStatus</th>
                      <th className="py-3 px-4 font-semibold">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReceipts.map((rcp) => {
                      const sy = getSyncStatusMeta(rcp.syncStatus);
                      return (
                        <tr key={rcp.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-mono-num font-medium text-slate-900">
                            {rcp.receiptNumber}
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-slate-600">
                            {rcp.invoiceNumber}
                          </td>
                          <td className="py-3.5 px-4 text-slate-800">{rcp.subscriberName}</td>
                          <td className="py-3.5 px-4 font-mono-num font-semibold text-emerald-700">
                            {formatCurrency(rcp.amount, pricing.currencyLabel)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            {getPaymentMethodLabel(rcp.paymentMethod)}
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-xs text-slate-500">
                            {rcp.collectedAt}
                          </td>
                          <td className="py-3.5 px-4 text-xs tabular-nums">
                            <div className="font-mono-num text-slate-600">{rcp.referenceId}</div>
                            <div className={`font-semibold ${sy.textClass}`}>
                              {rcp.syncStatus} · {sy.label}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {rcp.syncStatus !== 'SYNCED' ? (
                              <button
                                type="button"
                                onClick={() => handleSyncSingleReceipt(rcp.id)}
                                disabled={isBusy}
                                className="min-h-[36px] px-3 py-1 text-xs font-medium text-sky-700 border border-sky-200 rounded-lg hover:bg-sky-50 cursor-pointer"
                              >
                                مزامنة
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">مرحل</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredReceipts.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                          لا توجد سندات قبض مطابقة لمعايير التصفية الحالية.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* تبويب تحصيل وإصدار سند قبض */}
      {activeTab === 'collect' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-bold text-slate-900">
                فواتير مستحقة للتحصيل ({openInvoices.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {openInvoices.map((inv) => {
                const remaining = inv.totalAmount - inv.paidAmount;
                const isSelected = selectedInvoice?.id === inv.id;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => handleSelectInvoice(inv.id)}
                    className={`w-full text-right p-4 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {inv.subscriberName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {inv.invoiceNumber} · {inv.billingMonth}
                      </p>
                    </div>
                    <div className="text-left shrink-0">
                      <p className="text-sm font-bold text-amber-700 font-mono-num">
                        {formatCurrency(remaining, pricing.currencyLabel)}
                      </p>
                      <p className="text-[11px] text-slate-500">المتبقي</p>
                    </div>
                  </button>
                );
              })}
              {openInvoices.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500">
                  جميع الفواتير مسددة بالكامل.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              تحصيل وإصدار سند قبض
            </h2>

            {selectedInvoice ? (
              <form onSubmit={handleCreateReceipt} className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">المشترك</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">
                      {selectedInvoice.subscriberName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">إجمالي الفاتورة</span>
                    <span className="font-semibold text-slate-900 font-mono-num mt-0.5 block">
                      {formatCurrency(selectedInvoice.totalAmount, pricing.currencyLabel)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">المتبقي للسداد</span>
                    <span className="font-bold text-amber-700 font-mono-num mt-0.5 block">
                      {formatCurrency(
                        selectedInvoice.totalAmount - selectedInvoice.paidAmount,
                        pricing.currencyLabel
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="receipt-amount"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      المبلغ المحصّل ({pricing.currencyLabel})
                    </label>
                    <input
                      id="receipt-amount"
                      type="number"
                      min="1"
                      max={selectedInvoice.totalAmount - selectedInvoice.paidAmount}
                      required
                      dir="ltr"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-right font-mono-num text-base font-semibold focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="payment-method"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      طريقة الدفع
                    </label>
                    <select
                      id="payment-method"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full min-h-[48px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      <option value="CASH">نقدي</option>
                      <option value="BANK_TRANSFER">تحويل بنكي</option>
                      <option value="POS_CARD">شبكة / بطاقة</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="receipt-notes"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    ملاحظات (اختياري)
                  </label>
                  <input
                    id="receipt-notes"
                    type="text"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="مثال: سداد فاتورة شهر نوفمبر"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>

                {feedback && (
                  <div
                    className={`p-3 rounded-xl border text-sm ${
                      feedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[48px] px-6 py-3 bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد وإصدار سند قبض</span>
                </button>
              </form>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                لا توجد فواتير مفتوحة حاليًا لإصدار سندات قبض لها.
              </div>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
};

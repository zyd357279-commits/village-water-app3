import React, { useState } from 'react';
import { Check, Copy, Download, Printer, Share2, X } from 'lucide-react';
import { Invoice, PaymentReceipt, Subscriber } from '../types/water';
import {
  formatCurrency,
  getInvoiceStatusMeta,
  getPaymentMethodLabel,
  getSyncStatusMeta,
} from '../utils/formatters';

interface InvoiceReceiptPrintModalProps {
  invoice: Invoice;
  receipt?: PaymentReceipt | null;
  subscriber?: Subscriber;
  currencyLabel?: string;
  onClose: () => void;
}

export function buildInvoiceShareText(
  invoice: Invoice,
  receipt?: PaymentReceipt | null,
  subscriber?: Subscriber,
  currencyLabel = 'ريال'
): string {
  const remaining = invoice.totalAmount - invoice.paidAmount;
  const lines = [
    'مشروع مياه القرية',
    '========================',
    `رقم الفاتورة: ${invoice.invoiceNumber}`,
    `فترة الفوترة: ${invoice.billingMonth}`,
    `تاريخ الإصدار: ${invoice.issuedAt}`,
    `المشترك: ${invoice.subscriberName}`,
    subscriber?.phone ? `رقم الجوال: ${subscriber.phone}` : '',
    `رقم العداد: ${invoice.meterNumber}`,
    '------------------------',
    `القراءة السابقة: ${invoice.previousReading}`,
    `القراءة الحالية: ${invoice.currentReading}`,
    `الوحدات المستهلكة: ${invoice.consumedUnits} وحدة`,
    `تفصيل الاحتساب: (${invoice.consumedUnits} × ${invoice.unitPriceSnapshot}) + ${invoice.monthlySubscriptionSnapshot}`,
    `إجمالي الفاتورة: ${formatCurrency(invoice.totalAmount, currencyLabel)}`,
    `المبلغ المدفوع: ${formatCurrency(invoice.paidAmount, currencyLabel)}`,
    `المتبقي: ${formatCurrency(remaining, currencyLabel)}`,
    `حالة السداد: ${getInvoiceStatusMeta(invoice.status).label}`,
    `المرجع المحاسبي للفاتورة: ${invoice.referenceId}`,
  ].filter(Boolean);

  if (receipt) {
    lines.push(
      '------------------------',
      `سند قبض رقم: ${receipt.receiptNumber}`,
      `المبلغ المقبوض: ${formatCurrency(receipt.amount, currencyLabel)}`,
      `طريقة الدفع: ${getPaymentMethodLabel(receipt.paymentMethod)}`,
      `تاريخ القبض: ${receipt.collectedAt}`,
      `المرجع المحاسبي للسند: ${receipt.referenceId}`
    );
  }

  lines.push('========================', 'شكرًا لتعاونكم — مشروع مياه القرية');
  return lines.join('\n');
}

export const InvoiceReceiptPrintModal: React.FC<InvoiceReceiptPrintModalProps> = ({
  invoice,
  receipt,
  subscriber,
  currencyLabel = 'ريال',
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const remaining = invoice.totalAmount - invoice.paidAmount;
  const invStatus = getInvoiceStatusMeta(invoice.status);
  const invSync = getSyncStatusMeta(invoice.syncStatus);
  const shareText = buildInvoiceShareText(invoice, receipt, subscriber, currencyLabel);

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setShareNote('تم نسخ نص الفاتورة والسند للحافظة.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareNote('تعذر النسخ التلقائي؛ يمكنك تنزيل الملف أو استخدام الطباعة.');
    }
  };

  const handleShareMessage = async () => {
    setShareNote(null);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `فاتورة ${invoice.invoiceNumber} — مشروع مياه القرية`,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or iframe blocked navigator.share; fallback to clipboard
      }
    }
    await handleCopyText();
  };

  const handleDownloadFile = () => {
    const blob = new Blob([shareText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = receipt
      ? `${invoice.invoiceNumber}_${receipt.receiptNumber}.txt`
      : `${invoice.invoiceNumber}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareNote('تم تنزيل ملف الفاتورة والسند بنجاح.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="معاينة طباعة ومشاركة الفاتورة والسند"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 space-y-5 print-sheet">
        {/* شريط العنوان والإغلاق */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 no-print">
          <h2 className="text-base font-bold text-slate-900">
            معاينة الفاتورة وسند القبض
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* مستند الفاتورة والسند المنظم للطباعة */}
        <div className="border border-slate-200 rounded-2xl p-5 space-y-4 bg-white">
          <div className="text-center border-b border-slate-200 pb-4">
            <h3 className="text-lg font-bold text-slate-900">مشروع مياه القرية</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              إشعار فاتورة استهلاك مياه {receipt ? 'وسند قبض مالي' : ''}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">رقم الفاتورة</span>
              <span className="font-mono-num font-bold text-slate-900 mt-0.5 block">
                {invoice.invoiceNumber}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">تاريخ الإصدار</span>
              <span className="font-mono-num text-slate-900 mt-0.5 block">
                {invoice.issuedAt}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">اسم المشترك</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {invoice.subscriberName}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">رقم العداد · الجوال</span>
              <span className="font-mono-num text-slate-900 mt-0.5 block">
                {invoice.meterNumber}
                {subscriber?.phone ? ` · ${subscriber.phone}` : ''}
              </span>
            </div>
          </div>

          <div className="border-t border-b border-slate-200 py-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">القراءة السابقة ← القراءة الحالية</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {invoice.previousReading} ← {invoice.currentReading}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">الوحدات المستهلكة</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {invoice.consumedUnits} وحدة
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">
                قيمة الاستهلاك ({invoice.consumedUnits} × {invoice.unitPriceSnapshot})
              </span>
              <span className="font-mono-num text-slate-900">
                {formatCurrency(
                  invoice.consumedUnits * invoice.unitPriceSnapshot,
                  currencyLabel
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">الاشتراك الشهري الثابت</span>
              <span className="font-mono-num text-slate-900">
                {formatCurrency(invoice.monthlySubscriptionSnapshot, currencyLabel)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between font-bold text-slate-900">
              <span>إجمالي الفاتورة</span>
              <span className="font-mono-num">
                {formatCurrency(invoice.totalAmount, currencyLabel)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
              <span>المبلغ المدفوع</span>
              <span className="font-mono-num">
                {formatCurrency(invoice.paidAmount, currencyLabel)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-amber-700 font-semibold">
              <span>المتبقي</span>
              <span className="font-mono-num">
                {formatCurrency(remaining, currencyLabel)}
              </span>
            </div>
          </div>

          {receipt && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>بيانات سند القبض</span>
                <span className="font-mono-num">{receipt.receiptNumber}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>المبلغ المقبوض ({getPaymentMethodLabel(receipt.paymentMethod)})</span>
                <span className="font-mono-num font-bold text-emerald-700">
                  {formatCurrency(receipt.amount, currencyLabel)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span>المرجع المحاسبي للسند</span>
                <span className="font-mono-num">{receipt.referenceId}</span>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              حالة الفاتورة: <strong className={invStatus.textClass}>{invStatus.label}</strong>
            </span>
            <span>
              {invoice.referenceId} · {invSync.label}
            </span>
          </div>
        </div>

        {shareNote && (
          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs no-print">
            {shareNote}
          </div>
        )}

        {/* أزرار الطباعة والمشاركة */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[48px] px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>

          <button
            type="button"
            onClick={handleShareMessage}
            className="min-h-[48px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            <span>مشاركة كرسالة</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadFile}
            className="min-h-[48px] px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>حفظ كملف</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyText}
          className="w-full min-h-[40px] text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 no-print cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>نسخ النص المنظم للحافظة</span>
        </button>
      </div>
    </div>
  );
};

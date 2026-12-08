import React, { useState } from 'react';
import {
  CheckCircle2,
  Gauge,
  Printer,
  Receipt,
  Search,
  Share2,
} from 'lucide-react';
import {
  Invoice,
  PaymentMethod,
  PaymentReceipt,
  PricingSettings,
  StaffUser,
  Subscriber,
} from '../types/water';
import { calculateInvoiceTotal, waterRepository } from '../repositories/WaterRepository';
import {
  formatCurrency,
  getInvoiceStatusMeta,
  getSyncStatusMeta,
} from '../utils/formatters';
import { AppShell, NavTabItem } from './AppShell';
import { InvoiceReceiptPrintModal } from './InvoiceReceiptPrintModal';

interface CollectorDashboardProps {
  staff: StaffUser;
  pricing: PricingSettings;
  subscribers: Subscriber[];
  invoices: Invoice[];
  receipts: PaymentReceipt[];
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

type CollectionOption = 'NONE' | 'FULL' | 'PARTIAL';

const COLLECTOR_TABS: NavTabItem[] = [
  { id: 'reading', label: 'القراءات والفوترة', icon: <Gauge className="w-5 h-5" /> },
  { id: 'history', label: 'السجل والطباعة', icon: <Receipt className="w-5 h-5" /> },
];

export const CollectorDashboard: React.FC<CollectorDashboardProps> = ({
  staff,
  pricing,
  subscribers,
  invoices,
  receipts,
  onRefresh,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('reading');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubscriberId, setSelectedSubscriberId] = useState<string>(
    subscribers[subscribers.length - 1]?.id ?? subscribers[0]?.id ?? ''
  );

  const selectedSubscriber =
    subscribers.find((s) => s.id === selectedSubscriberId) ?? subscribers[0];

  // حقول القراءة والفوترة
  const [newReadingInput, setNewReadingInput] = useState<string>('');
  const [billingMonth, setBillingMonth] = useState<string>('ديسمبر 2026');
  const [collectionOption, setCollectionOption] = useState<CollectionOption>('NONE');
  const [partialAmountInput, setPartialAmountInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentNotes, setPaymentNotes] = useState<string>('');

  // حالة التنبيهات والطباعة
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    invoice?: Invoice;
    receipt?: PaymentReceipt | null;
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // تحصيل لاحق لفاتورة مفتوحة للمشترك المختار
  const [settlingInvoice, setSettlingInvoice] = useState<Invoice | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState<string>('');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('CASH');

  // نافذة الطباعة والمشاركة
  const [printTarget, setPrintTarget] = useState<{
    invoice: Invoice;
    receipt?: PaymentReceipt | null;
  } | null>(null);

  const cleanQuery = searchQuery.trim();
  const normalizedPhoneQuery = cleanQuery.replace(/[\s\-()]+/g, '');

  const filteredSubscribers = subscribers.filter((sub) => {
    if (!cleanQuery) return true;
    const normalizedSubPhone = sub.phone.replace(/[\s\-()]+/g, '');
    return (
      sub.name.includes(cleanQuery) ||
      sub.meterNumber.toLowerCase().includes(cleanQuery.toLowerCase()) ||
      (normalizedPhoneQuery.length > 0 && normalizedSubPhone.includes(normalizedPhoneQuery)) ||
      sub.neighborhood.includes(cleanQuery)
    );
  });

  const handleSelectSubscriber = (subId: string) => {
    setSelectedSubscriberId(subId);
    setNewReadingInput('');
    setPartialAmountInput('');
    setCollectionOption('NONE');
    setSettlingInvoice(null);
    setFeedback(null);
  };

  const parsedNewReading = Number(newReadingInput);
  const hasValidNumericReading =
    newReadingInput.trim() !== '' &&
    !Number.isNaN(parsedNewReading) &&
    selectedSubscriber !== undefined &&
    parsedNewReading >= selectedSubscriber.previousReading;

  const consumedUnits =
    hasValidNumericReading && selectedSubscriber
      ? parsedNewReading - selectedSubscriber.previousReading
      : 0;

  const previewTotal = hasValidNumericReading
    ? calculateInvoiceTotal(consumedUnits, pricing.unitPrice, pricing.monthlySubscription)
    : 0;

  const handleSubmitReadingAndInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubscriber) return;
    setFeedback(null);

    if (collectionOption === 'PARTIAL') {
      const partialVal = Number(partialAmountInput);
      if (Number.isNaN(partialVal) || partialVal <= 0 || partialVal > previewTotal) {
        setFeedback({
          type: 'err',
          text: `يرجى إدخال مبلغ دفع جزئي صحيح بين 1 و ${previewTotal} ${pricing.currencyLabel}.`,
        });
        return;
      }
    }

    setIsBusy(true);
    try {
      const createdInvoice = await waterRepository.submitMeterReadingAndCreateInvoice({
        subscriberId: selectedSubscriber.id,
        newReading: Number(newReadingInput),
        billingMonth,
        collectorName: staff.fullName,
      });

      let createdReceipt: PaymentReceipt | null = null;
      let finalInvoice = createdInvoice;

      if (collectionOption === 'FULL' || collectionOption === 'PARTIAL') {
        const payAmount =
          collectionOption === 'FULL'
            ? createdInvoice.totalAmount
            : Number(partialAmountInput);

        createdReceipt = await waterRepository.recordPaymentReceipt({
          invoiceId: createdInvoice.id,
          amount: payAmount,
          paymentMethod,
          collectedByName: staff.fullName,
          notes:
            paymentNotes.trim() ||
            (collectionOption === 'FULL'
              ? 'تحصيل ميداني — سداد كامل'
              : 'تحصيل ميداني — سداد جزئي'),
        });

        finalInvoice = {
          ...createdInvoice,
          paidAmount: payAmount,
          status: payAmount >= createdInvoice.totalAmount ? 'PAID' : 'PARTIAL',
        };
      }

      await onRefresh();
      setNewReadingInput('');
      setPartialAmountInput('');
      setPaymentNotes('');
      setCollectionOption('NONE');

      setFeedback({
        type: 'ok',
        text: createdReceipt
          ? `تم تحديث القراءة وإصدار الفاتورة ${finalInvoice.invoiceNumber} وسند القبض ${createdReceipt.receiptNumber} بمبلغ ${formatCurrency(createdReceipt.amount, pricing.currencyLabel)}.`
          : `تم تحديث القراءة وإصدار الفاتورة ${finalInvoice.invoiceNumber} بمبلغ ${formatCurrency(finalInvoice.totalAmount, pricing.currencyLabel)}.`,
        invoice: finalInvoice,
        receipt: createdReceipt,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تسجيل قراءة العداد.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const openSubscriberInvoices = selectedSubscriber
    ? invoices.filter(
        (inv) => inv.subscriberId === selectedSubscriber.id && inv.status !== 'PAID'
      )
    : [];

  const handleOpenSettle = (inv: Invoice) => {
    setSettlingInvoice(inv);
    setSettleAmountInput(String(inv.totalAmount - inv.paidAmount));
    setSettleMethod('CASH');
  };

  const handleConfirmSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingInvoice) return;
    setIsBusy(true);
    setFeedback(null);
    try {
      const amount = Number(settleAmountInput);
      const createdReceipt = await waterRepository.recordPaymentReceipt({
        invoiceId: settlingInvoice.id,
        amount,
        paymentMethod: settleMethod,
        collectedByName: staff.fullName,
        notes: 'تحصيل ميداني عبر محصّل العدادات',
      });
      await onRefresh();
      const updatedInvoice: Invoice = {
        ...settlingInvoice,
        paidAmount: settlingInvoice.paidAmount + amount,
        status:
          settlingInvoice.paidAmount + amount >= settlingInvoice.totalAmount
            ? 'PAID'
            : 'PARTIAL',
      };
      setSettlingInvoice(null);
      setFeedback({
        type: 'ok',
        text: `تم إصدار سند القبض ${createdReceipt.receiptNumber} بمبلغ ${formatCurrency(amount, pricing.currencyLabel)} للفاتورة ${updatedInvoice.invoiceNumber}.`,
        invoice: updatedInvoice,
        receipt: createdReceipt,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر إصدار سند القبض.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const findLatestReceiptForInvoice = (invoiceId: string): PaymentReceipt | null => {
    return receipts.find((r) => r.invoiceId === invoiceId) ?? null;
  };

  const getSubscriberById = (subscriberId: string): Subscriber | undefined => {
    return subscribers.find((s) => s.id === subscriberId);
  };

  return (
    <AppShell
      session={{ role: 'COLLECTOR', staff }}
      appName={pricing.appName}
      tabs={COLLECTOR_TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {activeTab === 'reading' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* البحث وقائمة المشتركين */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  البحث عن مشترك ({filteredSubscribers.length})
                </h2>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو رقم العداد أو رقم الجوال..."
                  className="w-full min-h-[46px] pr-10 pl-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {filteredSubscribers.map((sub) => {
                const isSelected = selectedSubscriber?.id === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubscriber(sub.id)}
                    className={`w-full text-right p-4 min-h-[68px] transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {sub.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {sub.meterNumber} · <span dir="ltr">{sub.phone}</span> · {sub.neighborhood}
                      </p>
                    </div>
                    <div className="text-left shrink-0">
                      <p className="text-sm font-bold text-slate-900 font-mono-num">
                        {sub.previousReading}
                      </p>
                      <p className="text-[11px] text-slate-500">السابقة</p>
                    </div>
                  </button>
                );
              })}
              {filteredSubscribers.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500">
                  لا يوجد مشترك مطابق للبحث بالاسم أو العداد أو الجوال.
                </div>
              )}
            </div>
          </section>

          {/* شاشة إدخال القراءة وإصدار الفاتورة وسند القبض */}
          <section className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                تسجيل القراءة الحالية وإصدار الفاتورة
              </h2>

              {selectedSubscriber ? (
                <form onSubmit={handleSubmitReadingAndInvoice} className="space-y-5">
                  {/* بيانات المشترك والقراءة السابقة التلقائية */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">المشترك</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {selectedSubscriber.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">رقم العداد</span>
                      <span className="font-semibold font-mono-num text-slate-900 mt-0.5 block">
                        {selectedSubscriber.meterNumber}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">رقم الجوال</span>
                      <span
                        className="font-semibold font-mono-num text-slate-900 mt-0.5 block text-right"
                        dir="ltr"
                      >
                        {selectedSubscriber.phone}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">القراءة السابقة</span>
                      <span className="font-bold font-mono-num text-sky-800 mt-0.5 block">
                        {selectedSubscriber.previousReading} وحدة
                      </span>
                    </div>
                  </div>

                  {/* القراءة الحالية + شهر الفوترة */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="new-reading"
                        className="block text-sm font-medium text-slate-700 mb-1.5"
                      >
                        القراءة الحالية للعداد
                      </label>
                      <input
                        id="new-reading"
                        type="number"
                        min={selectedSubscriber.previousReading}
                        required
                        dir="ltr"
                        value={newReadingInput}
                        onChange={(e) => setNewReadingInput(e.target.value)}
                        placeholder={String(selectedSubscriber.previousReading + 4)}
                        className="w-full min-h-[52px] px-4 py-2 border border-slate-300 rounded-xl text-right font-mono-num text-lg font-bold focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="billing-month"
                        className="block text-sm font-medium text-slate-700 mb-1.5"
                      >
                        فترة الفوترة
                      </label>
                      <input
                        id="billing-month"
                        type="text"
                        required
                        value={billingMonth}
                        onChange={(e) => setBillingMonth(e.target.value)}
                        className="w-full min-h-[52px] px-4 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  </div>

                  {/* الحسبة التلقائية للفاتورة */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>الوحدات المستهلكة (الحالية − السابقة)</span>
                      <span className="font-mono-num font-semibold text-slate-900">
                        {hasValidNumericReading ? `${consumedUnits} وحدة` : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>
                        قيمة الاستهلاك ({formatCurrency(pricing.unitPrice, pricing.currencyLabel)} / وحدة)
                      </span>
                      <span className="font-mono-num text-slate-900">
                        {hasValidNumericReading
                          ? formatCurrency(
                              consumedUnits * pricing.unitPrice,
                              pricing.currencyLabel
                            )
                          : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>الاشتراك الشهري الثابت</span>
                      <span className="font-mono-num text-slate-900">
                        {formatCurrency(pricing.monthlySubscription, pricing.currencyLabel)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-bold text-slate-900">
                      <span>إجمالي الفاتورة</span>
                      <span className="font-mono-num text-sky-800 text-base">
                        {hasValidNumericReading
                          ? formatCurrency(previewTotal, pricing.currencyLabel)
                          : '—'}
                      </span>
                    </div>
                  </div>

                  {/* خيار إصدار سند قبض (كلي أو جزئي) */}
                  <div className="space-y-3 pt-1">
                    <label className="block text-sm font-medium text-slate-700">
                      التحصيل وإصدار سند القبض (اختياري)
                    </label>
                    <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl">
                      {[
                        { id: 'NONE', label: 'فاتورة فقط' },
                        { id: 'FULL', label: 'سداد كامل' },
                        { id: 'PARTIAL', label: 'سداد جزئي' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCollectionOption(opt.id as CollectionOption)}
                          className={`min-h-[44px] px-2 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            collectionOption === opt.id
                              ? 'bg-white text-sky-800 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {collectionOption !== 'NONE' && (
                      <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="collector-pay-amount"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              المبلغ المدفوع ({pricing.currencyLabel})
                            </label>
                            {collectionOption === 'FULL' ? (
                              <div className="min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono-num font-bold text-emerald-700 text-sm flex items-center">
                                {hasValidNumericReading
                                  ? formatCurrency(previewTotal, pricing.currencyLabel)
                                  : 'أدخل القراءة أولًا'}
                              </div>
                            ) : (
                              <input
                                id="collector-pay-amount"
                                type="number"
                                min="1"
                                max={previewTotal || undefined}
                                required
                                dir="ltr"
                                value={partialAmountInput}
                                onChange={(e) => setPartialAmountInput(e.target.value)}
                                placeholder="أدخل المبلغ الجزئي"
                                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-right font-mono-num font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                              />
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="collector-pay-method"
                              className="block text-xs font-medium text-slate-700 mb-1"
                            >
                              طريقة الدفع
                            </label>
                            <select
                              id="collector-pay-method"
                              value={paymentMethod}
                              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                            >
                              <option value="CASH">نقدي</option>
                              <option value="BANK_TRANSFER">تحويل بنكي</option>
                              <option value="POS_CARD">شبكة / بطاقة</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="collector-pay-notes"
                            className="block text-xs font-medium text-slate-700 mb-1"
                          >
                            ملاحظات السند (اختياري)
                          </label>
                          <input
                            id="collector-pay-notes"
                            type="text"
                            value={paymentNotes}
                            onChange={(e) => setPaymentNotes(e.target.value)}
                            placeholder="مثال: تحصيل ميداني عند قراءة العداد"
                            className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-600"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {feedback && (
                    <div
                      className={`p-4 rounded-xl border space-y-3 text-sm ${
                        feedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      <p>{feedback.text}</p>
                      {feedback.type === 'ok' && feedback.invoice && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPrintTarget({
                                invoice: feedback.invoice!,
                                receipt: feedback.receipt,
                              })
                            }
                            className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                            <span>طباعة / مشاركة الفاتورة والسند</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="w-full min-h-[52px] px-6 py-3 bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {collectionOption === 'NONE'
                        ? 'حفظ القراءة وإصدار الفاتورة'
                        : 'حفظ القراءة وإصدار الفاتورة وسند القبض'}
                    </span>
                  </button>
                </form>
              ) : (
                <p className="text-sm text-slate-500">اختر مشتركًا من القائمة للبدء.</p>
              )}
            </div>

            {/* فواتير المشترك المفتوحة لإصدار سند قبض لاحق */}
            {selectedSubscriber && openSubscriberInvoices.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  فواتير غير مسددة للمشترك ({openSubscriberInvoices.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {openSubscriberInvoices.map((inv) => {
                    const remaining = inv.totalAmount - inv.paidAmount;
                    return (
                      <div
                        key={inv.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {inv.invoiceNumber} · {inv.billingMonth}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            الإجمالي: {formatCurrency(inv.totalAmount, pricing.currencyLabel)} · المتبقي:{' '}
                            <strong className="text-amber-700">
                              {formatCurrency(remaining, pricing.currencyLabel)}
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenSettle(inv)}
                            className="min-h-[40px] px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-medium rounded-xl cursor-pointer"
                          >
                            إصدار سند قبض
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPrintTarget({
                                invoice: inv,
                                receipt: findLatestReceiptForInvoice(inv.id),
                              })
                            }
                            aria-label="طباعة ومشاركة"
                            className="min-h-[40px] min-w-[40px] px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>مشاركة</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {settlingInvoice && (
                  <form
                    onSubmit={handleConfirmSettle}
                    className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <p className="text-xs font-bold text-slate-900">
                      تحصيل الفاتورة {settlingInvoice.invoiceNumber}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="number"
                        min="1"
                        max={settlingInvoice.totalAmount - settlingInvoice.paidAmount}
                        required
                        dir="ltr"
                        value={settleAmountInput}
                        onChange={(e) => setSettleAmountInput(e.target.value)}
                        className="min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-right font-mono-num text-sm font-semibold"
                      />
                      <select
                        value={settleMethod}
                        onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                        className="min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                      >
                        <option value="CASH">نقدي</option>
                        <option value="BANK_TRANSFER">تحويل بنكي</option>
                        <option value="POS_CARD">شبكة / بطاقة</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSettlingInvoice(null)}
                        className="min-h-[40px] px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="min-h-[40px] px-4 py-1.5 bg-sky-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                      >
                        اعتماد السند
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* تبويب السجل والطباعة */}
      {activeTab === 'history' && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
            <h2 className="text-base font-bold text-slate-900">
              سجل الفواتير وسندات القبض (طباعة ومشاركة)
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {invoices.map((inv) => {
              const st = getInvoiceStatusMeta(inv.status);
              const sy = getSyncStatusMeta(inv.syncStatus);
              const matchedReceipt = findLatestReceiptForInvoice(inv.id);
              return (
                <div
                  key={inv.id}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {inv.subscriberName} · {inv.invoiceNumber}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      {inv.billingMonth} · {inv.previousReading} ← {inv.currentReading} ({inv.consumedUnits} وحدة) · {inv.referenceId}
                    </p>
                    <p className="text-xs mt-1 tabular-nums">
                      <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className={`font-medium ${sy.textClass}`}>{sy.label}</span>
                      {matchedReceipt && (
                        <>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-600">
                            سند {matchedReceipt.receiptNumber}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <p className="text-base font-bold text-slate-900 font-mono-num">
                        {formatCurrency(inv.totalAmount, pricing.currencyLabel)}
                      </p>
                      <p className="text-xs text-emerald-700 font-mono-num">
                        مدفوع: {formatCurrency(inv.paidAmount, pricing.currencyLabel)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPrintTarget({
                          invoice: inv,
                          receipt: matchedReceipt,
                        })
                      }
                      className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4" />
                      <span>طباعة / مشاركة</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {printTarget && (
        <InvoiceReceiptPrintModal
          invoice={printTarget.invoice}
          receipt={printTarget.receipt}
          subscriber={getSubscriberById(printTarget.invoice.subscriberId)}
          currencyLabel={pricing.currencyLabel}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </AppShell>
  );
};

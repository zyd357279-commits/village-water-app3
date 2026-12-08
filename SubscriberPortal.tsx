import React, { useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  FileText,
  MessageCircle,
  PhoneCall,
  Receipt,
} from 'lucide-react';
import {
  Invoice,
  PaymentReceipt,
  PricingSettings,
  ProjectRegulationItem,
  PumpScheduleItem,
  Subscriber,
} from '../types/water';
import {
  formatCurrency,
  getInvoiceStatusMeta,
  getPaymentMethodLabel,
  getSyncStatusMeta,
} from '../utils/formatters';
import { AppShell, NavTabItem } from './AppShell';

interface SubscriberPortalProps {
  subscriber: Subscriber;
  pricing: PricingSettings;
  invoices: Invoice[];
  receipts: PaymentReceipt[];
  regulations: ProjectRegulationItem[];
  pumpSchedules: PumpScheduleItem[];
  onLogout: () => void;
}

const SUBSCRIBER_TABS: NavTabItem[] = [
  { id: 'invoices', label: 'فواتيري', icon: <FileText className="w-5 h-5" /> },
  { id: 'receipts', label: 'سنداتي', icon: <Receipt className="w-5 h-5" /> },
  { id: 'regulations', label: 'اللائحة', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'schedule', label: 'التشغيل', icon: <CalendarClock className="w-5 h-5" /> },
];

function formatWhatsAppUrl(phone: string, subscriber: Subscriber): string {
  const digits = phone.replace(/\D/g, '');
  const international = digits.startsWith('05') ? `966${digits.slice(1)}` : digits;
  const text = encodeURIComponent(
    `مرحبًا، أنا المشترك ${subscriber.name} (عداد: ${subscriber.meterNumber})، لدي استفسار/بلاغ بخصوص خدمة المياه.`
  );
  return `https://wa.me/${international}?text=${text}`;
}

export const SubscriberPortal: React.FC<SubscriberPortalProps> = ({
  subscriber,
  pricing,
  invoices,
  receipts,
  regulations,
  pumpSchedules,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('invoices');

  const myInvoices = invoices.filter((inv) => inv.subscriberId === subscriber.id);
  const myReceipts = receipts.filter((rcp) => rcp.subscriberId === subscriber.id);

  const totalBilled = myInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalPaid = myInvoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalDue = totalBilled - totalPaid;

  const cleanComplaintsPhone = pricing.complaintsPhone.trim() || '0501112233';

  return (
    <AppShell
      session={{ role: 'SUBSCRIBER', subscriber }}
      appName={pricing.appName}
      tabs={SUBSCRIBER_TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {/* بيانات المشترك والملخص + خانة رقم الشكاوى */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6 items-stretch">
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <p className="text-xs text-slate-500">المبلغ المتبقي عليك</p>
            <p
              className={`text-2xl font-bold mt-1 tabular-nums ${
                totalDue > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatCurrency(totalDue, pricing.currencyLabel)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              المدفوع: {formatCurrency(totalPaid, pricing.currencyLabel)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <p className="text-xs text-slate-500">بيانات العداد والقطاع</p>
            <p className="text-xl font-bold text-slate-900 mt-1 font-mono-num">
              {subscriber.previousReading} وحدة
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {subscriber.meterNumber} · {subscriber.neighborhood}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <p className="text-xs text-slate-500">رقم الجوال والتعرفة</p>
            <p className="text-sm font-bold text-slate-900 mt-1.5 font-mono-num text-right" dir="ltr">
              {subscriber.phone}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {formatCurrency(pricing.unitPrice, pricing.currencyLabel)}/وحدة +{' '}
              {formatCurrency(pricing.monthlySubscription, pricing.currencyLabel)} اشتراك
            </p>
          </div>
        </div>

        {/* خانة واضحة لرقم الشكاوى مع اتصال مباشر أو واتساب */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-600">رقم الشكاوى والطوارئ</p>
            <p
              className="text-lg font-bold text-slate-900 font-mono-num mt-0.5 text-right"
              dir="ltr"
            >
              {cleanComplaintsPhone}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`tel:${cleanComplaintsPhone.replace(/\s+/g, '')}`}
              className="min-h-[44px] px-3 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>اتصال مباشر</span>
            </a>
            <a
              href={formatWhatsAppUrl(cleanComplaintsPhone, subscriber)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>واتساب</span>
            </a>
          </div>
        </div>
      </section>

      {/* 1. فواتيري */}
      {activeTab === 'invoices' && (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            فواتيري ({myInvoices.length})
          </h2>

          {myInvoices.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              لا توجد فواتير مسجلة على حسابك حتى الآن.
            </div>
          ) : (
            <div className="space-y-3">
              {myInvoices.map((inv) => {
                const st = getInvoiceStatusMeta(inv.status);
                const sy = getSyncStatusMeta(inv.syncStatus);
                const remaining = inv.totalAmount - inv.paidAmount;
                return (
                  <article
                    key={inv.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          فاتورة {inv.billingMonth}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {inv.invoiceNumber} · تاريخ الإصدار: {inv.issuedAt} · المرجع:{' '}
                          <span className="font-mono-num">{inv.referenceId}</span>
                        </p>
                      </div>
                      <div className="text-left">
                        <span className={`text-xs font-semibold ${st.textClass}`}>
                          {st.label}
                        </span>
                        <p className="text-lg font-bold text-slate-900 font-mono-num mt-0.5">
                          {formatCurrency(inv.totalAmount, pricing.currencyLabel)}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">القراءة (السابقة ← الحالية)</span>
                        <span className="font-mono-num font-semibold text-slate-800 mt-0.5 block">
                          {inv.previousReading} ← {inv.currentReading}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">الاستهلاك</span>
                        <span className="font-mono-num font-semibold text-slate-800 mt-0.5 block">
                          {inv.consumedUnits} وحدة × {inv.unitPriceSnapshot}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">الاشتراك الشهري</span>
                        <span className="font-mono-num font-semibold text-slate-800 mt-0.5 block">
                          {formatCurrency(inv.monthlySubscriptionSnapshot, pricing.currencyLabel)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">المتبقي للسداد</span>
                        <span
                          className={`font-mono-num font-bold mt-0.5 block ${
                            remaining > 0 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(remaining, pricing.currencyLabel)}
                        </span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 flex items-center gap-2 pt-1">
                      <span>حالة المزامنة:</span>
                      <span className={`font-semibold ${sy.textClass}`}>{sy.label}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. سندات القبض */}
      {activeTab === 'receipts' && (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            سندات القبض ({myReceipts.length})
          </h2>

          {myReceipts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              لا توجد سندات قبض مسجلة على حسابك حتى الآن.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {myReceipts.map((rcp) => {
                const sy = getSyncStatusMeta(rcp.syncStatus);
                return (
                  <div
                    key={rcp.id}
                    className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        سند قبض {rcp.receiptNumber}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">
                        عن الفاتورة {rcp.invoiceNumber} · {getPaymentMethodLabel(rcp.paymentMethod)} ·{' '}
                        {rcp.collectedAt}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        المرجع: <span className="font-mono-num">{rcp.referenceId}</span> ·{' '}
                        <span className={`font-medium ${sy.textClass}`}>{sy.label}</span>
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-base font-bold text-emerald-700 font-mono-num">
                        {formatCurrency(rcp.amount, pricing.currencyLabel)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. لائحة المشروع */}
      {activeTab === 'regulations' && (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            لائحة وضوابط {pricing.appName}
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {regulations.map((item) => (
              <article key={item.id} className="p-5 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {String(item.order).padStart(2, '0')}. {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </article>
            ))}
            {regulations.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                لم يتم نشر بنود في اللائحة بعد.
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. جدول التشغيل حسب الأيام والمناطق */}
      {activeTab === 'schedule' && (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            جدول التشغيل وضخ المياه حسب المناطق والأيام
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pumpSchedules.map((sch) => {
              const isSubscriberSector =
                sch.sector.trim() === subscriber.neighborhood.trim();
              return (
                <article
                  key={sch.id}
                  className={`rounded-2xl p-5 border space-y-2 ${
                    isSubscriberSector
                      ? 'bg-sky-50/70 border-sky-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{sch.sector}</h3>
                    {isSubscriberSector && (
                      <span className="text-xs font-semibold text-sky-800">
                        قطاعك السكني
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700">
                    أيام الضخ: <strong>{sch.days}</strong>
                  </p>
                  <p className="text-sm text-sky-800 font-semibold">
                    ساعات الضخ: {sch.hours}
                  </p>
                  {sch.notes && (
                    <p className="text-xs text-slate-500 pt-1 border-t border-slate-200/70">
                      {sch.notes}
                    </p>
                  )}
                </article>
              );
            })}
            {pumpSchedules.length === 0 && (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                لم يتم تحديد جدول التشغيل بعد.
              </div>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
};

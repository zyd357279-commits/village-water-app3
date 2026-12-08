import React, { useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import {
  Invoice,
  PaymentReceipt,
  PricingSettings,
  ProjectRegulationItem,
  PumpScheduleItem,
  StaffUser,
  Subscriber,
  UserRole,
} from '../types/water';
import { calculateInvoiceTotal, waterRepository } from '../repositories/WaterRepository';
import { formatCurrency, getRoleLabel } from '../utils/formatters';
import { AppShell, NavTabItem } from './AppShell';

interface AdminDashboardProps {
  staff: StaffUser;
  pricing: PricingSettings;
  staffAccounts: StaffUser[];
  subscribers: Subscriber[];
  invoices: Invoice[];
  receipts: PaymentReceipt[];
  regulations: ProjectRegulationItem[];
  pumpSchedules: PumpScheduleItem[];
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

const ADMIN_TABS: NavTabItem[] = [
  { id: 'settings', label: 'الإعدادات', icon: <Settings className="w-5 h-5" /> },
  { id: 'staff', label: 'الموظفون', icon: <UserCog className="w-5 h-5" /> },
  { id: 'subscribers', label: 'المشتركون', icon: <Users className="w-5 h-5" /> },
  { id: 'regulations', label: 'اللائحة', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'schedules', label: 'التشغيل', icon: <CalendarClock className="w-5 h-5" /> },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  staff,
  pricing,
  staffAccounts,
  subscribers,
  invoices,
  receipts,
  regulations,
  pumpSchedules,
  onRefresh,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<string>('settings');
  const [isBusy, setIsBusy] = useState(false);

  // 1. إعدادات التطبيق والتسعير والربط
  const [appNameInput, setAppNameInput] = useState(pricing.appName);
  const [unitPriceInput, setUnitPriceInput] = useState(String(pricing.unitPrice));
  const [monthlySubInput, setMonthlySubInput] = useState(String(pricing.monthlySubscription));
  const [complaintsPhoneInput, setComplaintsPhoneInput] = useState(pricing.complaintsPhone);
  const [externalDbUrlInput, setExternalDbUrlInput] = useState(pricing.externalDbUrl);
  const [accountingApiUrlInput, setAccountingApiUrlInput] = useState(pricing.accountingApiUrl);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // 2. إدارة الموظفين
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffFullName, setStaffFullName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<Exclude<UserRole, 'SUBSCRIBER'>>('COLLECTOR');
  const [staffJobTitle, setStaffJobTitle] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [staffFeedback, setStaffFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // 3. إدارة المشتركين والعدادات
  const [searchQuery, setSearchQuery] = useState('');
  const [showSubForm, setShowSubForm] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subPhone, setSubPhone] = useState('');
  const [subMeter, setSubMeter] = useState('');
  const [subNeighborhood, setSubNeighborhood] = useState('');
  const [subReading, setSubReading] = useState('0');
  const [subActive, setSubActive] = useState(true);
  const [subFeedback, setSubFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // 4. إدارة لائحة المشروع
  const [editingRegId, setEditingRegId] = useState<string | null>(null);
  const [regTitle, setRegTitle] = useState('');
  const [regDesc, setRegDesc] = useState('');
  const [regFeedback, setRegFeedback] = useState<string | null>(null);

  // 5. إدارة جدول التشغيل
  const [editingSchId, setEditingSchId] = useState<string | null>(null);
  const [schSector, setSchSector] = useState('');
  const [schDays, setSchDays] = useState('');
  const [schHours, setSchHours] = useState('');
  const [schNotes, setSchNotes] = useState('');
  const [schFeedback, setSchFeedback] = useState<string | null>(null);

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalCollected = receipts.reduce((sum, rcp) => sum + rcp.amount, 0);

  // معالجات الإعدادات
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);
    setIsBusy(true);
    try {
      await waterRepository.updateAppSettings({
        appName: appNameInput,
        unitPrice: Number(unitPriceInput),
        monthlySubscription: Number(monthlySubInput),
        complaintsPhone: complaintsPhoneInput,
        externalDbUrl: externalDbUrlInput,
        accountingApiUrl: accountingApiUrlInput,
      });
      await onRefresh();
      setSettingsFeedback({
        type: 'ok',
        text: 'تم حفظ إعدادات التطبيق والتسعير والروابط بنجاح.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setIsBusy(true);
    try {
      await waterRepository.resetDemoData();
      setAppNameInput('مشروع مياه القرية');
      setUnitPriceInput('500');
      setMonthlySubInput('200');
      setComplaintsPhoneInput('0501112233');
      setExternalDbUrlInput('https://db-demo.villagewater.local/api/v1');
      setAccountingApiUrlInput('https://accounting-demo.villagewater.local/api/v1/post-entries');
      await onRefresh();
      setSettingsFeedback({
        type: 'ok',
        text: 'تمت استعادة البيانات التجريبية الافتراضية.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  // معالجات الموظفين
  const openAddStaff = () => {
    setEditingStaffId(null);
    setStaffFullName('');
    setStaffUsername('');
    setStaffPassword('');
    setStaffRole('COLLECTOR');
    setStaffJobTitle('');
    setStaffActive(true);
    setStaffFeedback(null);
    setShowStaffForm(true);
  };

  const openEditStaff = (member: StaffUser) => {
    setEditingStaffId(member.id);
    setStaffFullName(member.fullName);
    setStaffUsername(member.username);
    setStaffPassword('');
    setStaffRole(member.role);
    setStaffJobTitle(member.jobTitle);
    setStaffActive(member.isActive);
    setStaffFeedback(null);
    setShowStaffForm(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    setIsBusy(true);
    try {
      if (editingStaffId) {
        await waterRepository.updateStaffAccount(editingStaffId, {
          fullName: staffFullName,
          username: staffUsername,
          password: staffPassword || undefined,
          role: staffRole,
          jobTitle: staffJobTitle,
          isActive: staffActive,
        });
        setStaffFeedback({ type: 'ok', text: 'تم تحديث بيانات الموظف بنجاح.' });
      } else {
        await waterRepository.addStaffAccount({
          fullName: staffFullName,
          username: staffUsername,
          password: staffPassword,
          role: staffRole,
          jobTitle: staffJobTitle,
          isActive: staffActive,
        });
        setStaffFeedback({ type: 'ok', text: 'تمت إضافة الموظف الجديد بنجاح.' });
      }
      setShowStaffForm(false);
      await onRefresh();
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ بيانات الموظف.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleStaff = async (id: string) => {
    setIsBusy(true);
    try {
      await waterRepository.toggleStaffStatus(id);
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  // معالجات المشتركين والعدادات
  const filteredSubscribers = subscribers.filter((sub) => {
    const q = searchQuery.trim();
    if (!q) return true;
    return (
      sub.name.includes(q) ||
      sub.phone.includes(q) ||
      sub.meterNumber.toLowerCase().includes(q.toLowerCase()) ||
      sub.neighborhood.includes(q)
    );
  });

  const openAddSubscriber = () => {
    setEditingSubId(null);
    setSubName('');
    setSubPhone('');
    setSubMeter('');
    setSubNeighborhood('');
    setSubReading('0');
    setSubActive(true);
    setSubFeedback(null);
    setShowSubForm(true);
  };

  const openEditSubscriber = (sub: Subscriber) => {
    setEditingSubId(sub.id);
    setSubName(sub.name);
    setSubPhone(sub.phone);
    setSubMeter(sub.meterNumber);
    setSubNeighborhood(sub.neighborhood);
    setSubReading(String(sub.previousReading));
    setSubActive(sub.isActive);
    setSubFeedback(null);
    setShowSubForm(true);
  };

  const handleSaveSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubFeedback(null);
    setIsBusy(true);
    try {
      if (editingSubId) {
        await waterRepository.updateSubscriber(editingSubId, {
          name: subName,
          phone: subPhone,
          meterNumber: subMeter,
          neighborhood: subNeighborhood,
          previousReading: Number(subReading) || 0,
          isActive: subActive,
        });
        setSubFeedback({
          type: 'ok',
          text: 'تم تحديث بيانات المشترك وقراءة العداد بنجاح.',
        });
      } else {
        const created = await waterRepository.addSubscriber({
          name: subName,
          phone: subPhone,
          meterNumber: subMeter,
          neighborhood: subNeighborhood,
          initialReading: Number(subReading) || 0,
        });
        setSubFeedback({
          type: 'ok',
          text: `تمت إضافة المشترك ${created.name} برقم عداد ${created.meterNumber}.`,
        });
      }
      setShowSubForm(false);
      await onRefresh();
    } catch (err) {
      setSubFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حفظ بيانات المشترك.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  // معالجات لائحة المشروع
  const handleSaveRegulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegFeedback(null);
    setIsBusy(true);
    try {
      if (editingRegId) {
        await waterRepository.updateRegulation(editingRegId, regTitle, regDesc);
        setRegFeedback('تم تحديث البند في لائحة المشروع.');
      } else {
        await waterRepository.addRegulation(regTitle, regDesc);
        setRegFeedback('تمت إضافة البند الجديد إلى لائحة المشروع.');
      }
      setEditingRegId(null);
      setRegTitle('');
      setRegDesc('');
      await onRefresh();
    } catch (err) {
      setRegFeedback(err instanceof Error ? err.message : 'تعذر حفظ البند.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteRegulation = async (id: string) => {
    setIsBusy(true);
    try {
      await waterRepository.deleteRegulation(id);
      if (editingRegId === id) {
        setEditingRegId(null);
        setRegTitle('');
        setRegDesc('');
      }
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  // معالجات جدول التشغيل
  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSchFeedback(null);
    setIsBusy(true);
    try {
      if (editingSchId) {
        await waterRepository.updatePumpSchedule(editingSchId, {
          sector: schSector,
          days: schDays,
          hours: schHours,
          notes: schNotes,
        });
        setSchFeedback('تم تحديث جدول الضخ للقطاع.');
      } else {
        await waterRepository.addPumpSchedule({
          sector: schSector,
          days: schDays,
          hours: schHours,
          notes: schNotes,
        });
        setSchFeedback('تمت إضافة قطاع جديد لجدول التشغيل.');
      }
      setEditingSchId(null);
      setSchSector('');
      setSchDays('');
      setSchHours('');
      setSchNotes('');
      await onRefresh();
    } catch (err) {
      setSchFeedback(err instanceof Error ? err.message : 'تعذر حفظ جدول التشغيل.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    setIsBusy(true);
    try {
      await waterRepository.deletePumpSchedule(id);
      if (editingSchId === id) {
        setEditingSchId(null);
        setSchSector('');
        setSchDays('');
        setSchHours('');
        setSchNotes('');
      }
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  const previewUnits = 5;
  const parsedUnitPrice = Number(unitPriceInput) || 0;
  const parsedMonthlySub = Number(monthlySubInput) || 0;
  const previewTotal = calculateInvoiceTotal(previewUnits, parsedUnitPrice, parsedMonthlySub);

  return (
    <AppShell
      session={{ role: 'ADMIN', staff }}
      appName={pricing.appName}
      tabs={ADMIN_TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {/* ملخص لوحة المشرف */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">المشتركون المسجلون</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {subscribers.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">حسابات الموظفين</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {staffAccounts.filter((s) => s.isActive).length} / {staffAccounts.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">إجمالي الفوترة</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatCurrency(totalBilled, pricing.currencyLabel)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">إجمالي التحصيل</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatCurrency(totalCollected, pricing.currencyLabel)}
          </p>
        </div>
      </section>

      {/* 1. إعدادات التطبيق والتسعير والربط */}
      {activeTab === 'settings' && (
        <section className="max-w-3xl">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                إعدادات التطبيق والتسعير والربط الخارجي
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                تحكم في اسم التطبيق، التعرفة الشهرية، رقم الشكاوى، وروابط الأنظمة الخارجية.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="app-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  اسم التطبيق
                </label>
                <input
                  id="app-name"
                  type="text"
                  required
                  value={appNameInput}
                  onChange={(e) => setAppNameInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="complaints-phone"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  رقم الشكاوى والطوارئ
                </label>
                <input
                  id="complaints-phone"
                  type="tel"
                  required
                  dir="ltr"
                  value={complaintsPhoneInput}
                  onChange={(e) => setComplaintsPhoneInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-right font-mono-num text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="unit-price"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  سعر الوحدة الواحدة (ريال)
                </label>
                <input
                  id="unit-price"
                  type="number"
                  min="0"
                  required
                  dir="ltr"
                  value={unitPriceInput}
                  onChange={(e) => setUnitPriceInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-right font-mono-num text-base font-semibold focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="monthly-sub"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  الاشتراك الشهري الثابت (ريال)
                </label>
                <input
                  id="monthly-sub"
                  type="number"
                  min="0"
                  required
                  dir="ltr"
                  value={monthlySubInput}
                  onChange={(e) => setMonthlySubInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-right font-mono-num text-base font-semibold focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="external-db-url"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  رابط قاعدة البيانات الخارجية (REST API)
                </label>
                <input
                  id="external-db-url"
                  type="url"
                  required
                  dir="ltr"
                  value={externalDbUrlInput}
                  onChange={(e) => setExternalDbUrlInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-left font-mono-num text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label
                  htmlFor="accounting-api-url"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  رابط النظام المحاسبي (JSON POST)
                </label>
                <input
                  id="accounting-api-url"
                  type="url"
                  required
                  dir="ltr"
                  value={accountingApiUrlInput}
                  onChange={(e) => setAccountingApiUrlInput(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2 border border-slate-300 rounded-xl text-left font-mono-num text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-xs font-semibold text-slate-700">
                معاينة المعادلة (لـ {previewUnits} وحدات):
              </p>
              <p className="text-sm text-slate-800 tabular-nums">
                ({previewUnits} × {formatCurrency(parsedUnitPrice, pricing.currencyLabel)}) +{' '}
                {formatCurrency(parsedMonthlySub, pricing.currencyLabel)} ={' '}
                <strong className="text-sky-800">
                  {formatCurrency(previewTotal, pricing.currencyLabel)}
                </strong>
              </p>
            </div>

            {settingsFeedback && (
              <div
                className={`p-3 rounded-xl border text-sm ${
                  settingsFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {settingsFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={isBusy}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة البيانات التجريبية</span>
              </button>

              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[48px] px-6 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>حفظ جميع الإعدادات</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* 2. إدارة حسابات الموظفين */}
      {activeTab === 'staff' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">إدارة حسابات الموظفين</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                إضافة وتعديل وتفعيل أو إيقاف حسابات المشرف والمحاسب ومحصّل العدادات.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddStaff}
              className="min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-medium rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة موظف</span>
            </button>
          </div>

          {staffFeedback && (
            <div
              className={`p-3 rounded-xl border text-sm ${
                staffFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {staffFeedback.text}
            </div>
          )}

          {showStaffForm && (
            <form
              onSubmit={handleSaveStaff}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <h3 className="text-base font-bold text-slate-900">
                {editingStaffId ? 'تعديل حساب موظف' : 'إضافة حساب موظف جديد'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={staffFullName}
                    onChange={(e) => setStaffFullName(e.target.value)}
                    placeholder="مثال: سالم محمد الشهري"
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    اسم المستخدم للدخول
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={staffUsername}
                    onChange={(e) => setStaffUsername(e.target.value)}
                    placeholder="collector2"
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm text-right font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {editingStaffId ? 'كلمة المرور (اتركها فارغة للإبقاء)' : 'كلمة المرور'}
                  </label>
                  <input
                    type="password"
                    required={!editingStaffId}
                    dir="ltr"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm text-right font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الدور الوظيفي
                  </label>
                  <select
                    value={staffRole}
                    onChange={(e) =>
                      setStaffRole(e.target.value as Exclude<UserRole, 'SUBSCRIBER'>)
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="ADMIN">المشرف</option>
                    <option value="ACCOUNTANT">المحاسب</option>
                    <option value="COLLECTOR">محصّل العدادات</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    المسمى الوظيفي
                  </label>
                  <input
                    type="text"
                    value={staffJobTitle}
                    onChange={(e) => setStaffJobTitle(e.target.value)}
                    placeholder="محصّل ميداني"
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 min-h-[44px] text-sm text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={staffActive}
                      onChange={(e) => setStaffActive(e.target.checked)}
                      className="w-4 h-4 accent-sky-700"
                    />
                    <span>الحساب مفعّل</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowStaffForm(false)}
                  className="min-h-[44px] px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  حفظ حساب الموظف
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">الاسم الكامل</th>
                    <th className="py-3.5 px-4 font-semibold">اسم المستخدم</th>
                    <th className="py-3.5 px-4 font-semibold">الدور</th>
                    <th className="py-3.5 px-4 font-semibold">المسمى</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffAccounts.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {member.fullName}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-700">
                        {member.username}
                      </td>
                      <td className="py-3.5 px-4 text-sky-800 font-medium">
                        {getRoleLabel(member.role)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {member.jobTitle}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-xs font-semibold ${
                          member.isActive ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {member.isActive ? 'مفعّل' : 'موقوف'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditStaff(member)}
                            className="min-h-[36px] px-3 py-1 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStaff(member.id)}
                            disabled={member.id === staff.id || isBusy}
                            className="min-h-[36px] px-3 py-1 border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            {member.isActive ? 'إيقاف' : 'تفعيل'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 3. إدارة المشتركين والعدادات */}
      {activeTab === 'subscribers' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو الجوال أو رقم العداد..."
                className="w-full min-h-[44px] pr-10 pl-4 py-2 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <button
              type="button"
              onClick={openAddSubscriber}
              className="min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-medium rounded-xl flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مشترك جديد</span>
            </button>
          </div>

          {subFeedback && (
            <div
              className={`p-3 rounded-xl border text-sm ${
                subFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {subFeedback.text}
            </div>
          )}

          {showSubForm && (
            <form
              onSubmit={handleSaveSubscriber}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <h3 className="text-base font-bold text-slate-900">
                {editingSubId ? 'تعديل بيانات المشترك وقراءة العداد' : 'تسجيل مشترك جديد'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    اسم المشترك الكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    رقم الجوال
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={subPhone}
                    onChange={(e) => setSubPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm text-right font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    رقم العداد
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={subMeter}
                    onChange={(e) => setSubMeter(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm text-right font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    الحي / القطاع
                  </label>
                  <input
                    type="text"
                    value={subNeighborhood}
                    onChange={(e) => setSubNeighborhood(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    قراءة العداد المسجلة
                  </label>
                  <input
                    type="number"
                    min="0"
                    dir="ltr"
                    required
                    value={subReading}
                    onChange={(e) => setSubReading(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm text-right font-mono-num font-semibold"
                  />
                </div>
                {editingSubId && (
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 min-h-[44px] text-sm text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subActive}
                        onChange={(e) => setSubActive(e.target.checked)}
                        className="w-4 h-4 accent-sky-700"
                      />
                      <span>الاشتراك مفعّل</span>
                    </label>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSubForm(false)}
                  className="min-h-[44px] px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  حفظ بيانات المشترك
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">اسم المشترك</th>
                    <th className="py-3.5 px-4 font-semibold">رقم الجوال</th>
                    <th className="py-3.5 px-4 font-semibold">رقم العداد</th>
                    <th className="py-3.5 px-4 font-semibold">الحي / القطاع</th>
                    <th className="py-3.5 px-4 font-semibold">قراءة العداد</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">تعديل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubscribers.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-medium text-slate-900">{sub.name}</td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-700" dir="ltr">
                        {sub.phone}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-700">
                        {sub.meterNumber}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{sub.neighborhood}</td>
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">
                        {sub.previousReading} وحدة
                      </td>
                      <td
                        className={`py-3.5 px-4 text-xs font-semibold ${
                          sub.isActive ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {sub.isActive ? 'مفعّل' : 'موقوف'}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => openEditSubscriber(sub)}
                          className="min-h-[36px] px-3 py-1 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 4. إدارة لائحة المشروع */}
      {activeTab === 'regulations' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveRegulation}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingRegId ? 'تعديل بند في اللائحة' : 'إضافة بند جديد للائحة المشروع'}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                عنوان البند
              </label>
              <input
                type="text"
                required
                value={regTitle}
                onChange={(e) => setRegTitle(e.target.value)}
                placeholder="مثال: ضوابط تركيب العدادات الجديدة"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                نص البند التفصيلي
              </label>
              <textarea
                rows={4}
                required
                value={regDesc}
                onChange={(e) => setRegDesc(e.target.value)}
                placeholder="اكتب نص اللائحة بوضوح للمشتركين..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            {regFeedback && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                {regFeedback}
              </p>
            )}

            <div className="flex justify-end gap-2">
              {editingRegId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRegId(null);
                    setRegTitle('');
                    setRegDesc('');
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                {editingRegId ? 'حفظ التعديل' : 'إضافة البند'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                بنود لائحة المشروع ({regulations.length})
              </h3>
            </div>
            {regulations.map((item) => (
              <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-slate-900">
                    {String(item.order).padStart(2, '0')}. {item.title}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRegId(item.id);
                      setRegTitle(item.title);
                      setRegDesc(item.description);
                      setRegFeedback(null);
                    }}
                    aria-label="تعديل البند"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRegulation(item.id)}
                    aria-label="حذف البند"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {regulations.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                لا توجد بنود في اللائحة حاليًا.
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. إدارة جدول التشغيل */}
      {activeTab === 'schedules' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSchedule}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingSchId ? 'تعديل جدول ضخ القطاع' : 'إضافة قطاع لجدول التشغيل'}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                المنطقة / القطاع
              </label>
              <input
                type="text"
                required
                value={schSector}
                onChange={(e) => setSchSector(e.target.value)}
                placeholder="مثال: الحي الغربي"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                أيام الضخ
              </label>
              <input
                type="text"
                required
                value={schDays}
                onChange={(e) => setSchDays(e.target.value)}
                placeholder="مثال: السبت · الإثنين · الأربعاء"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ساعات الضخ
              </label>
              <input
                type="text"
                required
                value={schHours}
                onChange={(e) => setSchHours(e.target.value)}
                placeholder="مثال: 06:00 صباحًا — 12:00 ظهرًا"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ملاحظات تشغيلية (اختياري)
              </label>
              <input
                type="text"
                value={schNotes}
                onChange={(e) => setSchNotes(e.target.value)}
                placeholder="مثال: ضخ من الخزان العلوي"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            {schFeedback && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                {schFeedback}
              </p>
            )}

            <div className="flex justify-end gap-2">
              {editingSchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSchId(null);
                    setSchSector('');
                    setSchDays('');
                    setSchHours('');
                    setSchNotes('');
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                {editingSchId ? 'حفظ التعديل' : 'إضافة للجدول'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                جدول تشغيل وضخ المياه ({pumpSchedules.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {pumpSchedules.map((sch) => (
                <div key={sch.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900">{sch.sector}</h4>
                    <p className="text-xs text-slate-700">
                      الأيام: <strong>{sch.days}</strong>
                    </p>
                    <p className="text-xs text-sky-800 font-medium">
                      الساعات: {sch.hours}
                    </p>
                    {sch.notes && (
                      <p className="text-xs text-slate-500">{sch.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSchId(sch.id);
                        setSchSector(sch.sector);
                        setSchDays(sch.days);
                        setSchHours(sch.hours);
                        setSchNotes(sch.notes ?? '');
                        setSchFeedback(null);
                      }}
                      aria-label="تعديل الجدول"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSchedule(sch.id)}
                      aria-label="حذف الجدول"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {pumpSchedules.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500">
                  لا توجد قطاعات مسجلة في جدول التشغيل.
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </AppShell>
  );
};

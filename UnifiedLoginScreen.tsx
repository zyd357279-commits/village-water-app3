import React, { useState } from 'react';
import {
  Droplets,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
  Calculator,
  Gauge,
} from 'lucide-react';
import { AuthSession, PricingSettings, UserRole } from '../types/water';
import { waterRepository } from '../repositories/WaterRepository';
import { formatCurrency } from '../utils/formatters';

interface UnifiedLoginScreenProps {
  pricing: PricingSettings;
  onLoginSuccess: (session: AuthSession) => void;
}

interface RoleOption {
  role: UserRole;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'ADMIN',
    label: 'المشرف',
    subtitle: 'إدارة النظام والتسعير والمزامنة',
    icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
  },
  {
    role: 'ACCOUNTANT',
    label: 'المحاسب',
    subtitle: 'الفواتير وسندات القبض والمحاسبة',
    icon: <Calculator className="w-4 h-4 shrink-0" />,
  },
  {
    role: 'COLLECTOR',
    label: 'محصّل العدادات',
    subtitle: 'تسجيل القراءات الميدانية',
    icon: <Gauge className="w-4 h-4 shrink-0" />,
  },
  {
    role: 'SUBSCRIBER',
    label: 'المشترك',
    subtitle: 'عرض الفواتير وسندات السداد',
    icon: <UserCheck className="w-4 h-4 shrink-0" />,
  },
];

interface DemoCredential {
  role: UserRole;
  roleLabel: string;
  primary: string;
  secondary: string;
  displayHint: string;
}

const DEMO_CREDENTIALS: DemoCredential[] = [
  {
    role: 'ADMIN',
    roleLabel: 'المشرف',
    primary: 'admin',
    secondary: '123456',
    displayHint: 'admin · 123456',
  },
  {
    role: 'ACCOUNTANT',
    roleLabel: 'المحاسب',
    primary: 'accountant',
    secondary: '123456',
    displayHint: 'accountant · 123456',
  },
  {
    role: 'COLLECTOR',
    roleLabel: 'محصّل العدادات',
    primary: 'collector',
    secondary: '123456',
    displayHint: 'collector · 123456',
  },
  {
    role: 'SUBSCRIBER',
    roleLabel: 'المشترك',
    primary: 'عبدالله محمد السالم',
    secondary: '0501234567',
    displayHint: 'عبدالله محمد السالم · 0501234567',
  },
];

export const UnifiedLoginScreen: React.FC<UnifiedLoginScreenProps> = ({
  pricing,
  onLoginSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('ADMIN');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [subscriberName, setSubscriberName] = useState('');
  const [subscriberPhone, setSubscriberPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const isSubscriber = selectedRole === 'SUBSCRIBER';
  const activeRoleOption = ROLE_OPTIONS.find((r) => r.role === selectedRole) ?? ROLE_OPTIONS[0];

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setErrorMessage(null);
  };

  const performLogin = async (
    role: UserRole,
    field1: string,
    field2: string
  ) => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const session =
        role === 'SUBSCRIBER'
          ? await waterRepository.authenticateSubscriber(field1, field2)
          : await waterRepository.authenticateStaff(role, field1, field2);
      onLoginSuccess(session);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تسجيل الدخول، حاول مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubscriber) {
      await performLogin('SUBSCRIBER', subscriberName, subscriberPhone);
    } else {
      await performLogin(selectedRole, username, password);
    }
  };

  const handleQuickDemoLogin = async (demo: DemoCredential) => {
    setSelectedRole(demo.role);
    setErrorMessage(null);
    if (demo.role === 'SUBSCRIBER') {
      setSubscriberName(demo.primary);
      setSubscriberPhone(demo.secondary);
    } else {
      setUsername(demo.primary);
      setPassword(demo.secondary);
    }
    await performLogin(demo.role, demo.primary, demo.secondary);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* قسم تسجيل الدخول الموحد */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0">
                <Droplets className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 leading-tight">
                  {pricing.appName || 'مشروع مياه القرية'}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  شاشة تسجيل الدخول الموحدة لإدارة القراءات والفوترة والتحصيل
                </p>
              </div>
            </div>

            {/* اختيار الدور */}
            <div className="mb-6">
              <label className="block text-sm font-semibold text-slate-700 mb-2.5">
                اختر نوع الحساب
              </label>
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-slate-100 rounded-xl"
                role="tablist"
                aria-label="أدوار المستخدمين"
              >
                {ROLE_OPTIONS.map((option) => {
                  const isActive = selectedRole === option.role;
                  return (
                    <button
                      key={option.role}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleRoleSwitch(option.role)}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-sky-800 shadow-sm border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option.icon}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {activeRoleOption.subtitle}
              </p>
            </div>

            {/* نموذج الدخول */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {isSubscriber ? (
                <>
                  <div>
                    <label
                      htmlFor="subscriber-name"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      اسم المشترك
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        id="subscriber-name"
                        type="text"
                        value={subscriberName}
                        onChange={(e) => setSubscriberName(e.target.value)}
                        placeholder="مثال: عبدالله محمد السالم"
                        required
                        className="w-full min-h-[48px] pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="subscriber-phone"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      رقم الجوال
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                        <Phone className="w-4 h-4" />
                      </span>
                      <input
                        id="subscriber-phone"
                        type="tel"
                        dir="ltr"
                        value={subscriberPhone}
                        onChange={(e) => setSubscriberPhone(e.target.value)}
                        placeholder="0501234567"
                        required
                        className="w-full min-h-[48px] pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 text-sm text-right font-mono-num"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="staff-username"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      اسم المستخدم
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        id="staff-username"
                        type="text"
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={
                          selectedRole === 'ADMIN'
                            ? 'admin'
                            : selectedRole === 'ACCOUNTANT'
                              ? 'accountant'
                              : 'collector'
                        }
                        required
                        className="w-full min-h-[48px] pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 text-sm text-right font-mono-num"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="staff-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
                        <KeyRound className="w-4 h-4" />
                      </span>
                      <input
                        id="staff-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        required
                        className="w-full min-h-[48px] pr-10 pl-12 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 text-sm text-right font-mono-num"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute inset-y-0 left-1 min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] px-6 py-3 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{isSubmitting ? 'جارٍ التحقق...' : `تسجيل الدخول كـ ${activeRoleOption.label}`}</span>
              </button>
            </form>
          </div>

          {/* حسابات تجريبية جاهزة للاختبار */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-slate-600">
                بيانات تجريبية جاهزة للاختبار (اضغط للدخول المباشر)
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_CREDENTIALS.map((demo) => (
                <button
                  key={demo.role}
                  type="button"
                  onClick={() => handleQuickDemoLogin(demo)}
                  disabled={isSubmitting}
                  className="min-h-[48px] text-right px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 transition-colors flex flex-col justify-center cursor-pointer"
                >
                  <span className="text-xs font-semibold text-slate-900">
                    {demo.roleLabel}
                  </span>
                  <span className="text-xs text-slate-500 font-mono-num mt-0.5 truncate" dir="ltr">
                    {demo.displayHint}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* اللوحة التعريفية والمعمارية للمشروع */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 flex-1 min-h-[260px] flex flex-col justify-end">
            {!imageLoadFailed ? (
              <img
                src="/src/assets/images/village_water_facility_1796765920072.jpg"
                alt="محطة وخزان مشروع مياه القرية"
                referrerPolicy="no-referrer"
                onError={() => setImageLoadFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-sky-900 via-slate-800 to-slate-900 flex items-center justify-center">
                <Droplets className="w-16 h-16 text-sky-300/40" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />

            <div className="relative p-6 text-white">
              <p className="text-xs text-sky-200 font-medium mb-1">
                نظام فوترة وتحصيل مياه القرية
              </p>
              <h2 className="text-xl font-bold leading-snug mb-3">
                دقة القراءات الميدانية ووضوح الحسابات للمشتركين
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200 tabular-nums">
                <span>سعر الوحدة: {formatCurrency(pricing.unitPrice, pricing.currencyLabel)}</span>
                <span aria-hidden="true">·</span>
                <span>الاشتراك الشهري: {formatCurrency(pricing.monthlySubscription, pricing.currencyLabel)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              معادلة احتساب الفاتورة الحالية
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed tabular-nums">
              إجمالي الفاتورة = (الوحدات المستهلكة × {formatCurrency(pricing.unitPrice, pricing.currencyLabel)}) + {formatCurrency(pricing.monthlySubscription, pricing.currencyLabel)} اشتراك شهري ثابت.
            </p>
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center gap-2">
              <span>بنية بيانات مفصولة عبر WaterRepository</span>
              <span aria-hidden="true">·</span>
              <span>جاهز للربط المحاسبي (referenceId / syncStatus)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

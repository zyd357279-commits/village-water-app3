import { useCallback, useEffect, useState } from 'react';
import {
  AuthSession,
  Invoice,
  PaymentReceipt,
  PricingSettings,
  ProjectRegulationItem,
  PumpScheduleItem,
  StaffUser,
  Subscriber,
} from './types/water';
import { waterRepository } from './repositories/WaterRepository';
import { UnifiedLoginScreen } from './components/UnifiedLoginScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { AccountantDashboard } from './components/AccountantDashboard';
import { CollectorDashboard } from './components/CollectorDashboard';
import { SubscriberPortal } from './components/SubscriberPortal';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [pricing, setPricing] = useState<PricingSettings>({
    appName: 'مشروع مياه القرية',
    unitPrice: 500,
    monthlySubscription: 200,
    currencyLabel: 'ريال',
    complaintsPhone: '0501112233',
    externalDbUrl: 'https://db-demo.villagewater.local/api/v1',
    accountingApiUrl: 'https://accounting-demo.villagewater.local/api/v1/post-entries',
    updatedAt: '2026-12-01',
  });
  const [staffAccounts, setStaffAccounts] = useState<StaffUser[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [regulations, setRegulations] = useState<ProjectRegulationItem[]>([]);
  const [pumpSchedules, setPumpSchedules] = useState<PumpScheduleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAllData = useCallback(async () => {
    const [
      nextPricing,
      nextStaffAccounts,
      nextSubscribers,
      nextInvoices,
      nextReceipts,
      nextRegulations,
      nextSchedules,
    ] = await Promise.all([
      waterRepository.getPricingSettings(),
      waterRepository.getStaffAccounts(),
      waterRepository.getSubscribers(),
      waterRepository.getInvoices(),
      waterRepository.getReceipts(),
      waterRepository.getRegulations(),
      waterRepository.getPumpSchedules(),
    ]);
    setPricing(nextPricing);
    setStaffAccounts(nextStaffAccounts);
    setSubscribers(nextSubscribers);
    setInvoices(nextInvoices);
    setReceipts(nextReceipts);
    setRegulations(nextRegulations);
    setPumpSchedules(nextSchedules);
    if (nextPricing.appName) {
      document.title = `${nextPricing.appName} — إدارة المياه والفوترة`;
    }
  }, []);

  useEffect(() => {
    loadAllData().finally(() => setIsLoading(false));
  }, [loadAllData]);

  const handleLoginSuccess = async (nextSession: AuthSession) => {
    await loadAllData();
    setSession(nextSession);
  };

  const handleLogout = () => {
    setSession(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">جارٍ تحميل بيانات مشروع مياه القرية...</p>
      </div>
    );
  }

  if (!session) {
    return <UnifiedLoginScreen pricing={pricing} onLoginSuccess={handleLoginSuccess} />;
  }

  switch (session.role) {
    case 'ADMIN': {
      const freshAdmin =
        staffAccounts.find((s) => s.id === session.staff.id) ?? session.staff;
      return (
        <AdminDashboard
          staff={freshAdmin}
          pricing={pricing}
          staffAccounts={staffAccounts}
          subscribers={subscribers}
          invoices={invoices}
          receipts={receipts}
          regulations={regulations}
          pumpSchedules={pumpSchedules}
          onRefresh={loadAllData}
          onLogout={handleLogout}
        />
      );
    }
    case 'ACCOUNTANT':
      return (
        <AccountantDashboard
          staff={session.staff}
          pricing={pricing}
          invoices={invoices}
          receipts={receipts}
          onRefresh={loadAllData}
          onLogout={handleLogout}
        />
      );
    case 'COLLECTOR':
      return (
        <CollectorDashboard
          staff={session.staff}
          pricing={pricing}
          subscribers={subscribers}
          invoices={invoices}
          receipts={receipts}
          onRefresh={loadAllData}
          onLogout={handleLogout}
        />
      );
    case 'SUBSCRIBER': {
      const freshSubscriber =
        subscribers.find((s) => s.id === session.subscriber.id) ?? session.subscriber;
      return (
        <SubscriberPortal
          subscriber={freshSubscriber}
          pricing={pricing}
          invoices={invoices}
          receipts={receipts}
          regulations={regulations}
          pumpSchedules={pumpSchedules}
          onLogout={handleLogout}
        />
      );
    }
  }
}

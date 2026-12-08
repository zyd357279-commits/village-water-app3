import React from 'react';
import { Droplets, LogOut } from 'lucide-react';
import { AuthSession } from '../types/water';
import { getRoleLabel } from '../utils/formatters';

export interface NavTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface AppShellProps {
  session: AuthSession;
  appName?: string;
  tabs: NavTabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  session,
  appName = 'مشروع مياه القرية',
  tabs,
  activeTab,
  onTabChange,
  onLogout,
  children,
}) => {
  const userName =
    session.role === 'SUBSCRIBER' ? session.subscriber.name : session.staff.fullName;
  const roleLabel = getRoleLabel(session.role);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* الشريط العلوي الملتزم بالعقد الثلاثي */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </span>
            <span className="text-base sm:text-lg font-bold text-slate-900 whitespace-nowrap shrink-0">
              {appName}
            </span>
          </div>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="التنقل الرئيسي"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-sky-700 text-sky-800 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* شريط هوية المستخدم الحالي */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 text-sm">{userName}</span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-800 font-medium">{roleLabel}</span>
          </div>
          {session.role === 'SUBSCRIBER' ? (
            <div className="flex items-center gap-2 tabular-nums">
              <span>عداد {session.subscriber.meterNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{session.subscriber.neighborhood}</span>
            </div>
          ) : (
            <div className="text-slate-500">{session.staff.jobTitle}</div>
          )}
        </div>
      </div>

      {/* المحتوى الرئيسي */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        {children}
      </main>

      {/* شريط التنقل السفلي للجوال */}
      {tabs.length > 1 && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
          aria-label="التنقل السفلي"
        >
          <div
            className="grid items-center h-16"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    isActive ? 'text-sky-700 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {tab.icon}
                  <span className="truncate max-w-[90px]">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

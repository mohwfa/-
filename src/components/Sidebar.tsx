import React from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  Receipt,
  FileCheck2,
  Landmark,
  Users2,
  UserSquare2,
  BarChart3,
  Package,
  Handshake,
} from 'lucide-react';

export type TabType =
  | 'dashboard'
  | 'invoices'
  | 'items'
  | 'vouchers'
  | 'treasuries'
  | 'parties'
  | 'employees'
  | 'partners'
  | 'reports'
  | 'users';

interface SidebarProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const { currentUser, settings } = useApp();
  const perms = currentUser.permissions;
  const isAdmin = currentUser.role === 'admin';

  // الشرح يظهر عند تمرير الفأرة فقط لإبقاء القائمة هادئة
  const navItems = [
    { id: 'dashboard' as TabType, label: 'الرئيسية', hint: 'نظرة سريعة على اليوم', icon: LayoutDashboard, allowed: perms.canViewDashboard },
    { id: 'invoices' as TabType, label: 'الفواتير', hint: 'المبيعات والمشتريات والمصروفات', icon: Receipt, allowed: true },
    { id: 'items' as TabType, label: 'الأصناف', hint: 'أصناف البيع والشراء وأسعارها', icon: Package, allowed: true },
    { id: 'vouchers' as TabType, label: 'القبض والدفع', hint: 'سندات القبض والصرف', icon: FileCheck2, allowed: true },
    { id: 'parties' as TabType, label: 'الزبائن والموردون', hint: 'من لهم ومن عليهم', icon: Users2, allowed: true },
    { id: 'treasuries' as TabType, label: 'الخزينة والمصارف', hint: 'السيولة والسحب والإيداع', icon: Landmark, allowed: true },
    {
      id: 'employees' as TabType,
      label: 'الموظفون',
      hint: 'الرواتب والسلف والعمولات',
      icon: UserSquare2,
      allowed: settings.showEmployees !== false && (perms.canManageEmployees || perms.canViewEmployeeFinancials || isAdmin),
    },
    {
      id: 'partners' as TabType,
      label: 'الشركاء',
      hint: 'سحوبات وإيداعات المالك والشركاء',
      icon: Handshake,
      allowed: perms.canViewReports || isAdmin,
    },
    { id: 'reports' as TabType, label: 'التقارير', hint: 'الأرباح وكشوف الحساب', icon: BarChart3, allowed: perms.canViewReports || isAdmin },
  ].filter((item) => item.allowed || item.id === currentTab);

  return (
    <aside className="w-full lg:w-56 bg-white border-l border-slate-200 p-2 lg:p-3 shrink-0 no-print lg:rounded-2xl lg:border lg:self-start lg:sticky lg:top-20">
      <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible scrollbar-none">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              title={item.hint}
              onClick={() => onSelectTab(item.id)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-right transition-colors shrink-0 lg:shrink text-sm ${
                isActive ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};

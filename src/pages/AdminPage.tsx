import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Film,
  HardDrive,
  Wallet,
  Megaphone,
  Users,
  BarChart3,
  Lock,
  Database,
  Server,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AdminCatalogPanel } from '../components/admin/AdminCatalogPanel';
import { AdminStoragePanel } from '../components/admin/AdminStoragePanel';
import { AdminMonetizationPanel } from '../components/admin/AdminMonetizationPanel';
import { AdminGrowthPanel } from '../components/admin/AdminGrowthPanel';
import { AdminGovernancePanel } from '../components/admin/AdminGovernancePanel';
import { AdminAnalyticsPanel } from '../components/admin/AdminAnalyticsPanel';

type AdminMainTab = 'catalog' | 'storage' | 'monetization' | 'growth' | 'governance' | 'analytics';

export function AdminPage() {
  const {
    currentUser,
    isAnyAdmin,
    can,
    systemStatus,
    navigate,
    logout,
    paymentRequests,
    playbackErrors,
  } = useApp();
  const { t, getRoleLabel } = useLanguage();

  const tabs = useMemo(() => {
    const list: { id: AdminMainTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [];
    if (can('manage_videos') || can('manage_categories')) {
      list.push({ id: 'catalog', label: t('admin.tabCatalog'), icon: Film });
    }
    if (can('manage_storage')) {
      list.push({
        id: 'storage',
        label: t('admin.tabStorage'),
        icon: HardDrive,
        badge: playbackErrors.length > 0 ? playbackErrors.length : undefined,
      });
    }
    if (can('manage_payments') || can('manage_vip') || can('manage_coins')) {
      const pending = paymentRequests.filter((r) => r.status === 'pending').length;
      list.push({
        id: 'monetization',
        label: t('admin.tabMonetization'),
        icon: Wallet,
        badge: pending > 0 ? pending : undefined,
      });
    }
    if (can('manage_ads') || can('manage_sponsors')) {
      list.push({ id: 'growth', label: t('admin.tabGrowth'), icon: Megaphone });
    }
    if (can('manage_roles') || can('manage_support') || can('manage_comments')) {
      list.push({ id: 'governance', label: t('admin.tabGovernance'), icon: Users });
    }
    if (can('view_analytics') || can('view_audit_logs')) {
      list.push({ id: 'analytics', label: t('admin.tabAnalytics'), icon: BarChart3 });
    }
    return list;
  }, [can, paymentRequests, playbackErrors.length, t]);

  const [activeTab, setActiveTab] = useState<AdminMainTab>(() => tabs[0]?.id || 'catalog');
  const [openBackupNoticeSignal, setOpenBackupNoticeSignal] = useState(0);
  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0]?.id;

  // Strict RBAC guard: unauthenticated or non-admin users cannot access Admin Studio
  if (!currentUser || !isAnyAdmin || tabs.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">
          {t('admin.accessRequiredTitle')}
        </h1>
        <p className="text-sm text-[#9E9EB3]">
          {systemStatus.needsAdminBootstrap
            ? t('admin.needsBootstrapDesc')
            : t('admin.viewerDeniedDesc')}
        </p>
        {currentUser && (
          <p className="text-xs text-[#8E8EA6]">
            Signed in as <strong className="text-white">{currentUser.email}</strong> (
            {getRoleLabel(currentUser.role)})
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          {!currentUser ? (
            <button
              type="button"
              onClick={() => navigate('login')}
              className="rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE123C]"
            >
              {t('admin.signInOrSetup')}
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('login');
              }}
              className="rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE123C]"
            >
              Switch to Admin Account
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="rounded-xl border border-[#2C2C40] bg-[#161622] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E1E2E]"
          >
            {t('common.backToHome')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#222232] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-[#E11D48]" />
            <h1 className="font-display text-2xl font-bold text-white">{t('nav.adminStudio')}</h1>
            <span className="rounded-full bg-[#E11D48]/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
              {getRoleLabel(currentUser.role)}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8E8EA6]">
            {t('admin.signedInAs', {
              name: currentUser.name,
              email: currentUser.email,
              time: new Date(systemStatus.serverTimeUtc).toLocaleString(),
            })}
          </p>
        </div>

        {/* Honest Backend & Persistence Mode Indicator */}
        <button
          type="button"
          onClick={() => {
            if (currentUser.role === 'super_admin') {
              setActiveTab('governance');
              setOpenBackupNoticeSignal((n) => n + 1);
            }
          }}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs transition-colors ${
            systemStatus.cloudDbStatus === 'connected'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15'
          }`}
        >
          {systemStatus.cloudDbStatus === 'connected' ? (
            <>
              <Database className="h-4 w-4 text-emerald-400" />
              <span>Supabase Cloud DB Synced</span>
            </>
          ) : systemStatus.cloudDbStatus === 'table_missing' ? (
            <>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span>Supabase Table Needed</span>
            </>
          ) : (
            <>
              <Server className="h-4 w-4 text-amber-400" />
              <span>{t('admin.localServerMode')}</span>
            </>
          )}
        </button>
      </div>

      {/* Super Admin Persistence Warning when Cloud DB is not yet active */}
      {currentUser.role === 'super_admin' && systemStatus.cloudDbStatus !== 'connected' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-start gap-2.5 max-w-3xl">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-200">
                {systemStatus.cloudDbStatus === 'table_missing'
                  ? 'Supabase connected, but table public.app_state_store is missing — data is still saving locally.'
                  : 'Local Server Mode: Render / Vercel restarts will wipe local files & log users out until Supabase Cloud DB is connected.'}
              </p>
              <p className="text-[11px] text-amber-200/80">
                {systemStatus.cloudDbStatus === 'table_missing'
                  ? 'សូមដំណើរការកូដ SQL 6 បន្ទាត់នៅក្នុង Supabase SQL Editor ដើម្បីរក្សាទុកទិន្នន័យ និង Session ជាអចិន្ត្រៃយ៍។'
                  : 'ដើម្បីកុំឱ្យបាត់វីដេអូ/QR/គណនី និងកុំឱ្យ Logout ពេល Render ឬ Vercel Restart សូមភ្ជាប់ SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + SESSION_SECRET ឬទាញយក Backup (.json)។'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('governance');
              setOpenBackupNoticeSignal((n) => n + 1);
            }}
            className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-300 shrink-0"
          >
            Cloud DB & Backup Setup
          </button>
        </div>
      )}

      {/* Primary Role-Filtered Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'border border-[#242436] bg-[#13131C] text-[#B5B5C7] hover:bg-[#1A1A26] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="rounded-full bg-black/30 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Workspace */}
      <div>
        {effectiveTab === 'catalog' && <AdminCatalogPanel />}
        {effectiveTab === 'storage' && <AdminStoragePanel />}
        {effectiveTab === 'monetization' && <AdminMonetizationPanel />}
        {effectiveTab === 'growth' && <AdminGrowthPanel />}
        {effectiveTab === 'governance' && (
          <AdminGovernancePanel openBackupSignal={openBackupNoticeSignal} />
        )}
        {effectiveTab === 'analytics' && <AdminAnalyticsPanel />}
      </div>
    </div>
  );
}

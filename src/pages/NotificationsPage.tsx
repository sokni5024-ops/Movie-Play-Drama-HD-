import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  Clapperboard,
  Coins,
  Info,
  ChevronRight,
  Crown,
  Wallet,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { NotificationCategory } from '../types';

type FilterTab = 'all' | 'unread' | NotificationCategory;

export function NotificationsPage() {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    navigate,
  } = useApp();
  const { t, formatRelativeDate } = useLanguage();

  const [tab, setTab] = useState<FilterTab>('all');

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (tab === 'unread') return !n.isRead;
      if (tab === 'all') return true;
      return n.category === tab;
    });
  }, [notifications, tab]);

  const getVisuals = (category: NotificationCategory) => {
    switch (category) {
      case 'episode':
        return { Icon: Clapperboard, color: 'text-[#E11D48] bg-[#E11D48]/15' };
      case 'vip':
        return { Icon: Crown, color: 'text-[#F59E0B] bg-amber-500/15' };
      case 'wallet':
        return { Icon: Wallet, color: 'text-emerald-400 bg-emerald-500/15' };
      case 'coins':
        return { Icon: Coins, color: 'text-amber-300 bg-amber-500/15' };
      case 'sponsor':
        return { Icon: Sparkles, color: 'text-purple-300 bg-purple-500/15' };
      default:
        return { Icon: Info, color: 'text-sky-400 bg-sky-500/15' };
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#222232] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#E11D48]">
            <Bell className="h-4 w-4" />
            <span>{t('notifications.activityCenter')}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            {t('nav.notifications')}
          </h1>
          <p className="mt-1 text-sm text-[#9898B0] tabular-nums">
            {t('notifications.summary', { count: unreadNotificationsCount })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2B2B3F] bg-[#161621] px-3.5 text-xs font-semibold text-white hover:bg-[#202030]"
            >
              <CheckCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t('notifications.markAllRead')}</span>
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearNotifications}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('common.clear')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: t('notifications.tabAll') },
            { id: 'unread', label: t('notifications.tabUnread', { count: unreadNotificationsCount }) },
            { id: 'episode', label: t('notifications.tabEpisodes') },
            { id: 'vip', label: t('notifications.tabVip') },
            { id: 'wallet', label: t('notifications.tabWallet') },
            { id: 'coins', label: t('notifications.tabCoins') },
            { id: 'sponsor', label: t('notifications.tabSponsors') },
            { id: 'system', label: t('notifications.tabSystem') },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              tab === item.id
                ? 'bg-[#E11D48] text-white'
                : 'bg-[#171722] text-[#A6A6BA] hover:bg-[#222232] hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#242434] bg-[#13131C] px-6 py-16 text-center">
          <Bell className="mx-auto h-8 w-8 text-[#6E6E85]" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            {t('notifications.emptyTitle')}
          </h2>
          <p className="mt-1 text-sm text-[#8F8FA6]">{t('notifications.emptyDesc')}</p>
        </div>
      ) : (
        <div className="divide-y divide-[#222232] overflow-hidden rounded-2xl border border-[#242434] bg-[#13131C]">
          {filtered.map((n) => {
            const { Icon, color } = getVisuals(n.category);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  markNotificationRead(n.id);
                  if (n.targetPage) navigate(n.targetPage, n.targetParams);
                }}
                className={`flex w-full items-start gap-4 p-4 text-left transition-colors hover:bg-[#191926] ${
                  !n.isRead ? 'bg-[#171724]' : ''
                }`}
              >
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-bold text-white">{n.title}</p>
                    {!n.isRead && (
                      <span className="text-[11px] font-semibold text-[#E11D48]">
                        {t('common.new')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#B8B8CC] leading-relaxed">{n.message}</p>
                  <p className="mt-1.5 text-xs text-[#7E7E94]">{formatRelativeDate(n.createdAt)}</p>
                </div>
                {n.targetPage && <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-[#7E7E94]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

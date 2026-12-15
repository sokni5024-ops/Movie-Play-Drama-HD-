import React from 'react';
import { Crown, CheckCircle2, LockOpen } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface AccessBadgeProps {
  isVip: boolean;
  unlocked?: boolean;
  coinPrice?: number;
  size?: 'sm' | 'md';
}

export function AccessBadge({
  isVip,
  unlocked = false,
  coinPrice,
  size = 'sm',
}: AccessBadgeProps) {
  const { t } = useLanguage();
  const padding = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  if (isVip && unlocked) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-semibold tracking-tight whitespace-nowrap shrink-0 bg-amber-500/20 text-amber-300 border border-amber-400/35 ${padding}`}
      >
        <LockOpen className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        <span>{t('common.vipUnlocked')}</span>
      </span>
    );
  }

  if (isVip) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-semibold tracking-tight whitespace-nowrap shrink-0 bg-[#F59E0B] text-[#0B0B0F] shadow-sm ${padding}`}
      >
        <Crown className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
        <span>{t('common.vip')}{coinPrice ? ` · ${coinPrice}c` : ''}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded font-semibold tracking-tight whitespace-nowrap shrink-0 bg-[#0B0B0F]/85 text-emerald-300 border border-emerald-400/35 backdrop-blur-sm ${padding}`}
    >
      <CheckCircle2 className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{t('common.free')}</span>
    </span>
  );
}

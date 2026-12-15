import React, { useState } from 'react';
import {
  User,
  Crown,
  Wallet,
  Coins,
  ShieldCheck,
  History,
  ListVideo,
  Headphones,
  LogOut,
  Save,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatCurrencyCents } from '../utils/rbac';

export function ProfilePage() {
  const { currentUser, isAnyAdmin, history, playlists, updateProfile, logout, navigate } = useApp();
  const { t, getRoleLabel } = useLanguage();
  const [name, setName] = useState(currentUser?.name || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setBio(currentUser.bio);
    }
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <User className="mx-auto h-10 w-10 text-[#E11D48]" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">
          {t('profile.signInRequired')}
        </h1>
        <p className="mt-2 text-sm text-[#9E9EB3]">{t('profile.signInDesc')}</p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="mt-6 rounded-xl bg-[#E11D48] px-6 py-2.5 text-sm font-semibold text-white"
        >
          {t('common.signIn')}
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({ name: name.trim(), bio: bio.trim() });
    setSaving(false);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-[#252536] bg-[#13131C] p-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E11D48] font-display text-xl font-bold text-white">
            {currentUser.avatarInitials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-white">{currentUser.name}</h1>
              <span className="rounded-md bg-[#1E1E2E] px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                {getRoleLabel(currentUser.role)}
              </span>
            </div>
            <p className="text-xs text-[#9E9EB3]">{currentUser.email}</p>
            <p className="mt-1 font-mono text-[11px] text-[#7E7E94]">ID: {currentUser.id}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAnyAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-bold text-white hover:bg-[#BE123C]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{t('nav.adminStudio')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2E2E44] bg-[#191926] px-4 text-xs font-semibold text-[#D6D6E3] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('common.signOut')}</span>
          </button>
        </div>
      </div>

      {/* Account Balances & Quick Links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('vip')}
          className="rounded-2xl border border-amber-500/30 bg-[#13131C] p-4 text-left hover:bg-[#181824] transition-colors"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Crown className="h-4 w-4" />
            <span>{t('nav.vipMembership')}</span>
          </div>
          <p className="mt-2 font-display text-base font-bold text-white">
            {currentUser.isVip
              ? currentUser.vipPlanName || t('profile.activeVip')
              : t('profile.standardTier')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8E8EA6]">
            {currentUser.vipExpiresAt
              ? t('profile.expiresUtc', { date: currentUser.vipExpiresAt.slice(0, 10) })
              : t('profile.viewVipPlans')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('wallet')}
          className="rounded-2xl border border-emerald-500/30 bg-[#13131C] p-4 text-left hover:bg-[#181824] transition-colors"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <Wallet className="h-4 w-4" />
            <span>{t('profile.moneyWallet')}</span>
          </div>
          <p className="mt-2 font-display text-xl font-bold text-white tabular-nums">
            {formatCurrencyCents(currentUser.moneyBalanceCents)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8E8EA6]">{t('profile.topUpOrConvert')}</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('wallet')}
          className="rounded-2xl border border-[#2A2A3E] bg-[#13131C] p-4 text-left hover:bg-[#181824] transition-colors"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
            <Coins className="h-4 w-4" />
            <span>{t('profile.goldCoinWallet')}</span>
          </div>
          <p className="mt-2 font-display text-xl font-bold text-white tabular-nums">
            {currentUser.coinBalance.toLocaleString()} {t('common.coins')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8E8EA6]">
            {t('profile.unlockedItems', { count: currentUser.unlockedIds.length })}
          </p>
        </button>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-white">
          {t('profile.settingsHeading')}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.displayName')}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('profile.accountRole')}
            </label>
            <input
              type="text"
              disabled
              value={getRoleLabel(currentUser.role)}
              className="h-10 w-full rounded-xl border border-[#242434] bg-[#0F0F16] px-3.5 text-sm text-[#8E8EA6]"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
            {t('profile.bioLabel')}
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={t('profile.bioPlaceholder')}
            className="w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] p-3 text-sm text-white"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('history')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2A2A3D] bg-[#181825] px-3 text-xs text-[#D6D6E3] hover:text-white"
            >
              <History className="h-3.5 w-3.5" />
              <span>{t('profile.historyBtn', { count: history.length })}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('playlists')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2A2A3D] bg-[#181825] px-3 text-xs text-[#D6D6E3] hover:text-white"
            >
              <ListVideo className="h-3.5 w-3.5" />
              <span>{t('profile.playlistsBtn', { count: playlists.length })}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('support')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2A2A3D] bg-[#181825] px-3 text-xs text-[#D6D6E3] hover:text-white"
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>{t('nav.supportDesk')}</span>
            </button>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E11D48] px-5 text-xs font-bold text-white hover:bg-[#BE123C] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? t('common.saving') : t('profile.saveChanges')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Copy,
  Check,
  Coins,
  Link2,
  Users,
  Gift,
  Infinity as InfinityIcon,
  Share2,
  LogIn,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

export function InviteFriendsPage() {
  const { currentUser, referralConfig, referralRecords, navigate, showToast } = useApp();
  const { t } = useLanguage();
  const [copiedType, setCopiedType] = useState<'link' | 'code' | null>(null);

  const inviteLink = useMemo(() => {
    if (!currentUser?.referralCode) return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(currentUser.referralCode)}`;
  }, [currentUser?.referralCode]);

  const myReferrals = useMemo(() => {
    if (!currentUser) return [];
    return referralRecords.filter((r) => r.referrerUserId === currentUser.id);
  }, [currentUser, referralRecords]);

  const totalCoinsEarned = useMemo(
    () => myReferrals.reduce((acc, r) => acc + r.referrerCoinsAwarded, 0),
    [myReferrals]
  );

  const handleCopy = async (text: string, type: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      showToast(type === 'link' ? t('referrals.linkCopiedToast') : t('referrals.codeCopiedToast'));
      window.setTimeout(() => setCopiedType(null), 2200);
    } catch {
      showToast(t('referrals.copyFailedToast'), 'warning');
    }
  };

  const handleNativeShare = async () => {
    if (!inviteLink || !currentUser) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Movie Play Drama HD',
          text: `Join me on Movie Play Drama HD with my invite code ${currentUser.referralCode}!`,
          url: inviteLink,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopy(inviteLink, 'link');
  };

  const isUnlimited =
    referralConfig.maxReferralsPerUser === null || referralConfig.maxReferralsPerUser <= 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#222232] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <UserPlus className="h-4 w-4" />
            <span>{t('referrals.kicker')}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            {t('referrals.heading')}
          </h1>
          <p className="mt-1 text-sm text-[#9898B0]">
            {t('referrals.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('wallet')}
          className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-[#2C2C42] bg-[#161622] px-4 text-xs font-semibold text-amber-300 hover:bg-[#1E1E2E] whitespace-nowrap shrink-0"
        >
          <Coins className="h-4 w-4" />
          <span>{t('referrals.openWallet')}</span>
        </button>
      </div>

      {/* Reward Rules Banner */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-[#15141B] to-[#12121A] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Coins className="h-4 w-4" />
            <span>{t('referrals.yourRewardTitle')}</span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            +{referralConfig.referrerRewardCoins.toLocaleString()}{' '}
            <span className="text-sm font-normal text-amber-300">{t('common.goldCoins')}</span>
          </p>
          <p className="mt-1 text-[11px] text-[#9E9EB3]">
            {t('referrals.yourRewardDesc')}
          </p>
        </div>

        <div className="rounded-2xl border border-[#252538] bg-[#13131C] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <Gift className="h-4 w-4" />
            <span>{t('referrals.friendBonusTitle')}</span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            +{referralConfig.refereeBonusCoins.toLocaleString()}{' '}
            <span className="text-sm font-normal text-emerald-300">{t('common.goldCoins')}</span>
          </p>
          <p className="mt-1 text-[11px] text-[#9E9EB3]">
            {referralConfig.refereeBonusCoins > 0
              ? t('referrals.friendBonusDesc')
              : t('referrals.configuredByAdmin')}
          </p>
        </div>

        <div className="rounded-2xl border border-[#252538] bg-[#13131C] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <InfinityIcon className="h-4 w-4" />
            <span>{t('referrals.inviteLimitTitle')}</span>
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {isUnlimited
              ? t('referrals.unlimited')
              : t('referrals.friendsLimit', { max: referralConfig.maxReferralsPerUser ?? 0 })}
          </p>
          <p className="mt-1 text-[11px] text-[#9E9EB3]">
            {referralConfig.enabled
              ? isUnlimited
                ? t('referrals.unlimitedDesc')
                : t('referrals.limitedDesc', {
                    count: myReferrals.length,
                    max: referralConfig.maxReferralsPerUser ?? 0,
                  })
              : t('referrals.pausedDesc')}
          </p>
        </div>
      </div>

      {/* Sign-in Prompt for Guests OR Share Card for Logged-in Users */}
      {!currentUser ? (
        <div className="rounded-2xl border border-[#262638] bg-[#13131C] p-8 text-center space-y-4">
          <UserPlus className="mx-auto h-9 w-9 text-[#E11D48]" />
          <h2 className="font-display text-lg font-bold text-white">
            {t('referrals.signInPromptTitle')}
          </h2>
          <p className="mx-auto max-w-md text-xs text-[#9E9EB3]">
            {t('referrals.signInPromptDesc')}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#BE123C]"
            >
              <LogIn className="h-4 w-4" /> {t('common.signIn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('register')}
              className="rounded-xl border border-[#2C2C42] bg-[#1A1A28] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#242436]"
            >
              {t('common.createAccount')}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Unique Referral Code & Link Box */}
          <div className="rounded-2xl border border-[#28283C] bg-[#13131C] p-5 sm:p-6 space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#B5B5C7]">
                  {t('referrals.codeLabel')}
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-xl border border-amber-500/35 bg-[#0D0D14] px-4 py-3 font-mono text-base font-bold tracking-wider text-amber-300">
                    {currentUser.referralCode}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentUser.referralCode, 'code')}
                    className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-[#2E2E44] bg-[#1B1B28] px-4 text-xs font-semibold text-white hover:bg-[#252538] shrink-0"
                  >
                    {copiedType === 'code' ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-400" /> {t('referrals.copied')}
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" /> {t('referrals.copyCode')}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#B5B5C7]">
                  {t('referrals.linkLabel')}
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex flex-1 items-center gap-2 overflow-hidden rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3.5 py-3 text-xs text-[#D6D6E3]">
                    <Link2 className="h-4 w-4 shrink-0 text-[#E11D48]" />
                    <span className="truncate font-mono">{inviteLink}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(inviteLink, 'link')}
                    className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-bold text-white hover:bg-[#BE123C] shrink-0"
                  >
                    {copiedType === 'link' ? (
                      <>
                        <Check className="h-4 w-4" /> {t('referrals.copied')}
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" /> {t('referrals.copyLink')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222234] pt-4">
              <div className="flex flex-wrap items-center gap-6 text-xs">
                <div>
                  <span className="text-[#8E8EA6]">{t('referrals.friendsJoined')} </span>
                  <strong className="font-mono text-white tabular-nums">{myReferrals.length}</strong>
                </div>
                <div>
                  <span className="text-[#8E8EA6]">{t('referrals.totalEarned')} </span>
                  <strong className="font-mono text-amber-300 tabular-nums">
                    +{totalCoinsEarned.toLocaleString()} {t('common.goldCoins')}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <Share2 className="h-3.5 w-3.5" /> {t('referrals.shareLinkBtn')}
              </button>
            </div>
          </div>

          {/* Real Referral History */}
          <div className="rounded-2xl border border-[#242436] bg-[#12121A] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#E11D48]" />
              <h2 className="font-display text-base font-bold text-white">
                {t('referrals.invitedHeading', { count: myReferrals.length })}
              </h2>
            </div>

            {myReferrals.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8E8EA6]">
                {t('referrals.noInvited')}
              </p>
            ) : (
              <div className="space-y-2">
                {myReferrals.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#232336] bg-[#171722] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{rec.refereeName}</p>
                      <p className="text-[11px] text-[#8E8EA6]">
                        {t('referrals.joinedAt', { date: new Date(rec.createdAt).toLocaleString() })}{' '}
                        <span className="font-mono">{rec.referralCodeUsed}</span>
                      </p>
                    </div>
                    <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono font-bold text-amber-300">
                      +{rec.referrerCoinsAwarded} {t('common.goldCoins')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import {
  Wallet,
  Coins,
  QrCode,
  Gift,
  ArrowRightLeft,
  Upload,
  X,
  AlertTriangle,
  Lock,
  CheckCircle2,
  UserPlus,
  Copy,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatCurrencyCents } from '../utils/rbac';
import { MoneyTopUpPackage } from '../types';
import { QrCodeImage, imageFileToDataUrl } from '../components/QrCodeImage';

async function fileToDataUrl(file: File): Promise<string | null> {
  const { dataUrl } = await imageFileToDataUrl(file, 1200);
  return dataUrl;
}

export function WalletPage() {
  const {
    currentUser,
    moneyTopUpPackages,
    walletQrConfig,
    coinEconomy,
    coinRewardClaims,
    paymentRequests,
    moneyTransactions,
    coinTransactions,
    submitQrPayment,
    convertMoneyToCoins,
    claimCoinReward,
    referralConfig,
    playlists,
    navigate,
    showToast,
  } = useApp();
  const { t, formatRelativeDate } = useLanguage();

  const [tab, setTab] = useState<'money' | 'coins'>('money');
  const [selectedPkg, setSelectedPkg] = useState<MoneyTopUpPackage | null>(null);
  const [referenceCode, setReferenceCode] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [convertDollars, setConvertDollars] = useState('5');
  const [busy, setBusy] = useState(false);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
    actionLabel?: string;
    actionPage?: 'profile' | 'playlists' | 'login';
  } | null>(null);
  const [error, setError] = useState('');

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <Wallet className="mx-auto h-10 w-10 text-emerald-400" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">
          {t('wallet.signInTitle')}
        </h1>
        <p className="mt-2 text-sm text-[#9E9EB3]">
          {t('wallet.signInDesc')}
        </p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="mt-6 rounded-xl bg-[#E11D48] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#BE123C]"
        >
          {t('common.signIn')}
        </button>
      </div>
    );
  }

  const activePackages = moneyTopUpPackages.filter((p) => p.active);
  const myTopUps = paymentRequests.filter(
    (p) => p.type === 'wallet_topup' && p.userId === currentUser.id
  );
  const myMoneyTx = moneyTransactions.filter((t) => t.userId === currentUser.id);
  const myCoinTx = coinTransactions.filter((t) => t.userId === currentUser.id);

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (!dataUrl) {
      showToast('Upload a PNG/JPG/WEBP image under 1.2MB', 'error');
      return;
    }
    setReceiptUrl(dataUrl);
  };

  const handleSubmitWalletQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setError('');
    if (!referenceCode.trim() || !receiptUrl.trim()) {
      setError(t('wallet.errRefReceipt'));
      return;
    }
    setBusy(true);
    const res = await submitQrPayment({
      type: 'wallet_topup',
      targetId: selectedPkg.id,
      referenceCode: referenceCode.trim(),
      receiptImageUrl: receiptUrl.trim(),
      payerNote: payerNote.trim(),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Submission failed');
      return;
    }
    setSelectedPkg(null);
    setReferenceCode('');
    setPayerNote('');
    setReceiptUrl('');
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round((parseFloat(convertDollars) || 0) * 100);
    if (cents < 100) {
      showToast('Minimum conversion is $1.00', 'error');
      return;
    }
    setBusy(true);
    const res = await convertMoneyToCoins(cents);
    setBusy(false);
    if (!res.ok) {
      showToast(res.error || 'Conversion failed', 'error');
    }
  };

  const handleClaim = async (key: string, amount: number) => {
    setClaimFeedback(null);
    setClaimingKey(key);
    const res = await claimCoinReward(key);
    setClaimingKey(null);
    if (!res.ok) {
      const msg = res.error || 'Reward not eligible right now';
      const actionPage =
        key === 'profile_complete' && /bio/i.test(msg)
          ? 'profile'
          : key === 'first_playlist' && /playlist/i.test(msg)
          ? 'playlists'
          : /auth|sign in|session/i.test(msg)
          ? 'login'
          : undefined;
      const actionLabel =
        actionPage === 'profile'
          ? 'Go to Profile'
          : actionPage === 'playlists'
          ? 'Go to Playlists'
          : actionPage === 'login'
          ? 'Sign In'
          : undefined;
      setClaimFeedback({ type: 'warning', message: msg, actionLabel, actionPage });
      showToast(msg, 'warning');
      return;
    }
    setClaimFeedback({
      type: 'success',
      message: `+${amount} Gold Coins credited to your wallet!`,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      {/* Dual Wallet Balances Banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#0F1B17] via-[#13131C] to-[#111119] p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <Wallet className="h-4 w-4" />
              <span>{t('wallet.moneyLedgerTitle')}</span>
            </span>
            <span className="text-[11px] text-[#9E9EB3]">{t('wallet.adminApprovedBalance')}</span>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-white tabular-nums">
            {formatCurrencyCents(currentUser.moneyBalanceCents)}
          </p>
          <p className="mt-1 text-xs text-[#9E9EB3]">
            {t('wallet.moneyBannerDesc')}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-[#1C170E] via-[#13131C] to-[#111119] p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
              <Coins className="h-4 w-4" />
              <span>{t('profile.goldCoinWallet')}</span>
            </span>
            <span className="text-[11px] text-[#9E9EB3]">
              {t('wallet.goldRate', { rate: coinEconomy.coinsPerUsd })}
            </span>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-white tabular-nums">
            {currentUser.coinBalance.toLocaleString()} {t('common.coins')}
          </p>
          <p className="mt-1 text-xs text-[#9E9EB3]">
            {t('wallet.goldBannerDesc')}
          </p>
        </div>
      </div>

      {/* Wallet Section Tabs */}
      <div className="flex items-center gap-2 border-b border-[#222232] pb-3">
        <button
          type="button"
          onClick={() => setTab('money')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
            tab === 'money'
              ? 'bg-emerald-500 text-[#0B0B0F]'
              : 'bg-[#171722] text-[#B8B8CC] hover:text-white'
          }`}
        >
          <Wallet className="h-4 w-4" />
          <span>{t('wallet.tabMoney')}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('coins')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
            tab === 'coins'
              ? 'bg-[#F59E0B] text-[#0B0B0F]'
              : 'bg-[#171722] text-[#B8B8CC] hover:text-white'
          }`}
        >
          <Coins className="h-4 w-4" />
          <span>{t('wallet.tabCoins')}</span>
        </button>
      </div>

      {/* MONEY WALLET TAB */}
      {tab === 'money' && (
        <div className="space-y-6">
          {/* Top-Up Packages */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {activePackages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between rounded-2xl border border-[#252536] bg-[#13131C] p-4"
              >
                <div>
                  {pkg.badge && (
                    <span className="inline-block rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                      {pkg.badge}
                    </span>
                  )}
                  <h2 className="mt-2 font-display text-base font-bold text-white">{pkg.name}</h2>
                  <p className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
                    {formatCurrencyCents(pkg.priceCents)}
                  </p>
                  <p className="mt-1 text-xs text-[#9E9EB3]">
                    {t('wallet.creditsAmount', { amount: formatCurrencyCents(pkg.creditCents) })}
                    {pkg.bonusCoins > 0 ? ` ${t('wallet.bonusGoldCoins', { coins: pkg.bonusCoins })}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPkg(pkg);
                    setError('');
                  }}
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-[#0B0B0F] hover:bg-emerald-400"
                >
                  <QrCode className="h-4 w-4" />
                  <span>{t('wallet.topUpViaQr')}</span>
                </button>
              </div>
            ))}
          </div>

          {/* Convert Approved Money Balance -> Gold Coins */}
          <form
            onSubmit={handleConvert}
            className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <ArrowRightLeft className="h-4 w-4" />
                <span>{t('wallet.convertTitle')}</span>
              </div>
              <p className="mt-1 text-xs text-[#9E9EB3]">
                {t('wallet.convertDesc', { rate: coinEconomy.coinsPerUsd })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#8E8EA6]">
                  $
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={convertDollars}
                  onChange={(e) => setConvertDollars(e.target.value)}
                  className="h-10 w-28 rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-7 pr-3 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy || currentUser.moneyBalanceCents < 100}
                className="h-10 rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 disabled:opacity-45"
              >
                {t('wallet.convertBtn', {
                  coins: Math.max(
                    0,
                    Math.floor((parseFloat(convertDollars) || 0) * coinEconomy.coinsPerUsd)
                  ),
                })}
              </button>
            </div>
          </form>

          {/* Pending/Reviewed Top-Ups & Immutable Money Ledger */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-white">
                {t('wallet.topUpSubmissions', { count: myTopUps.length })}
              </h3>
              {myTopUps.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8F8FA6]">{t('wallet.noTopUps')}</p>
              ) : (
                <div className="space-y-2">
                  {myTopUps.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#252536] bg-[#171723] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {req.targetLabel} ({formatCurrencyCents(req.amountCents)})
                        </p>
                        <p className="font-mono text-[11px] text-[#8E8EA6]">
                          {t('vip.refLabel')} {req.referenceCode} · {formatRelativeDate(req.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`font-bold uppercase ${
                          req.status === 'approved'
                            ? 'text-emerald-400'
                            : req.status === 'rejected'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {req.status === 'approved'
                          ? t('common.approved')
                          : req.status === 'rejected'
                          ? t('common.rejected')
                          : t('common.pending')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                <h3 className="font-display text-sm font-bold text-white">
                  {t('wallet.immutableMoneyHistory', { count: myMoneyTx.length })}
                </h3>
              </div>
              {myMoneyTx.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8F8FA6]">
                  {t('wallet.noMoneyTx')}
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {myMoneyTx.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#252536] bg-[#171723] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{tx.description}</p>
                        <p className="text-[11px] text-[#8E8EA6]">
                          {formatRelativeDate(tx.createdAt)} · {t('wallet.balanceLabel')}{' '}
                          {formatCurrencyCents(tx.balanceAfterCents)}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          tx.amountCents >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {tx.amountCents >= 0 ? '+' : ''}
                        {formatCurrencyCents(tx.amountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GOLD COIN WALLET TAB */}
      {tab === 'coins' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Anti-Duplicate Server Rewards */}
          <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-[#F59E0B]" />
              <h3 className="font-display text-sm font-bold text-white">
                {t('wallet.earnCoinsHeading')}
              </h3>
            </div>
            {claimFeedback && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  claimFeedback.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  {claimFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <span>{claimFeedback.message}</span>
                </span>
                {claimFeedback.actionPage && claimFeedback.actionLabel && (
                  <button
                    type="button"
                    onClick={() => navigate(claimFeedback.actionPage!)}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#0B0B0F] hover:bg-amber-400"
                  >
                    {claimFeedback.actionLabel}
                  </button>
                )}
              </div>
            )}
            <div className="space-y-2.5">
              {coinEconomy.rewards
                .filter((r) => r.active)
                .map((rule) => {
                  const lastClaim = (coinRewardClaims || {})[rule.key];
                  let claimedRecently = false;
                  let hoursRemaining = 0;
                  if (lastClaim) {
                    if (rule.cooldownHours === 0) claimedRecently = true;
                    else {
                      const elapsed = (Date.now() - Date.parse(lastClaim)) / 3_600_000;
                      if (elapsed < rule.cooldownHours) {
                        claimedRecently = true;
                        hoursRemaining = Math.max(1, Math.ceil(rule.cooldownHours - elapsed));
                      }
                    }
                  }
                  const hasBio = (currentUser.bio || '').trim().length >= 5;
                  const hasCustomPlaylist = playlists.some((p) => !p.isDefault);
                  const needsBio = rule.key === 'profile_complete' && !hasBio && !claimedRecently;
                  const needsPlaylist =
                    rule.key === 'first_playlist' && !hasCustomPlaylist && !claimedRecently;
                  const isClaimingThis = claimingKey === rule.key;

                  return (
                    <div
                      key={rule.key}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-[#252536] bg-[#171723] p-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white">{rule.label}</p>
                        <p className="text-[11px] text-[#9E9EB3]">
                          +{rule.amount} {t('common.goldCoins')} ·{' '}
                          {rule.cooldownHours === 0
                            ? t('wallet.oneTimeReward')
                            : t('wallet.everyHours', { hours: rule.cooldownHours })}
                        </p>
                        {needsBio && (
                          <p className="mt-1 text-[11px] text-amber-300/90">
                            Requires a short bio (5+ chars) in your Profile first.
                          </p>
                        )}
                        {needsPlaylist && (
                          <p className="mt-1 text-[11px] text-amber-300/90">
                            Create a custom playlist in Playlists first.
                          </p>
                        )}
                        {claimedRecently && hoursRemaining > 0 && (
                          <p className="mt-1 text-[11px] text-emerald-300/80">
                            Next claim available in {hoursRemaining}h
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {needsBio && (
                          <button
                            type="button"
                            onClick={() => navigate('profile')}
                            className="inline-flex h-9 items-center rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                          >
                            Add Bio
                          </button>
                        )}
                        {needsPlaylist && (
                          <button
                            type="button"
                            onClick={() => navigate('playlists')}
                            className="inline-flex h-9 items-center rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                          >
                            Create Playlist
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(claimingKey) || claimedRecently}
                          onClick={() => handleClaim(rule.key, rule.amount)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 disabled:bg-[#252536] disabled:text-[#8E8EA6]"
                        >
                          {claimedRecently ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              <span>{t('wallet.claimed')}</span>
                            </>
                          ) : isClaimingThis ? (
                            <span>Claiming...</span>
                          ) : (
                            <span>{t('wallet.claimCoins', { coins: rule.amount })}</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              {referralConfig.enabled && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-white flex items-center gap-1.5">
                      <UserPlus className="h-3.5 w-3.5 text-[#F59E0B]" />
                      <span>{t('wallet.inviteViaLink')}</span>
                    </p>
                    <p className="text-[11px] text-amber-200/80">
                      {t('wallet.invitePerFriend', { coins: referralConfig.referrerRewardCoins })} ·{' '}
                      {referralConfig.maxReferralsPerUser === null
                        ? t('wallet.unlimitedInvites')
                        : t('wallet.upToInvites', { max: referralConfig.maxReferralsPerUser })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('referrals')}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400"
                  >
                    <span>{t('wallet.inviteBtn')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Immutable Coin Transaction History */}
          <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              <h3 className="font-display text-sm font-bold text-white">
                {t('wallet.immutableCoinLedger', { count: myCoinTx.length })}
              </h3>
            </div>
            {myCoinTx.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8F8FA6]">
                {t('wallet.noCoinTx')}
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {myCoinTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#252536] bg-[#171723] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{tx.description}</p>
                      <p className="text-[11px] text-[#8E8EA6]">
                        {formatRelativeDate(tx.createdAt)} · {t('wallet.balanceLabel')} {tx.balanceAfter}c
                      </p>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        tx.amount >= 0 ? 'text-amber-300' : 'text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {tx.amount}c
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Separate Money Wallet QR Payment Modal */}
      {selectedPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPkg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-500/40 bg-[#14141E] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#242434] pb-3">
              <div>
                <p className="text-xs font-bold text-emerald-400">{walletQrConfig.label}</p>
                <h3 className="font-display text-lg font-bold text-white">
                  {selectedPkg.name} — {formatCurrencyCents(selectedPkg.priceCents)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9E9EB3] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#28283B] bg-[#0F0F17] p-4 flex flex-col sm:flex-row gap-4 items-center">
              <QrCodeImage
                src={walletQrConfig.qrImageUrl}
                alt="Money Wallet QR"
                sizeClassName="h-44 w-44"
                fallbackText={t('wallet.adminUploadQr')}
                accent="emerald"
                allowZoom={true}
                caption={`${walletQrConfig.label} — ${selectedPkg.name} (${formatCurrencyCents(selectedPkg.priceCents)})`}
              />

              <div className="w-full flex-1 text-xs space-y-2 text-[#D6D6E3]">
                <div className="rounded-lg border border-[#26263A] bg-[#151521] p-2.5 space-y-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-[#8E8EA6]">
                      {t('vip.provider')}
                    </p>
                    <p className="font-semibold text-white">{walletQrConfig.providerName || '—'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#222234] pt-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#8E8EA6]">
                        {t('vip.account')}
                      </p>
                      <p className="font-semibold text-white break-words">
                        {walletQrConfig.accountName || '—'}
                      </p>
                    </div>
                    {walletQrConfig.accountName && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(walletQrConfig.accountName);
                          showToast('Account name copied');
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#2E2E44] bg-[#1C1C2B] px-2 py-1 text-[11px] font-medium text-[#D6D6E3] hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#222234] pt-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#8E8EA6]">
                        {t('vip.numberId')}
                      </p>
                      <p className="font-mono text-sm font-bold text-emerald-300 break-all">
                        {walletQrConfig.accountNumber || '—'}
                      </p>
                    </div>
                    {walletQrConfig.accountNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(walletQrConfig.accountNumber);
                          showToast('Account number copied');
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-[#9E9EB3] leading-relaxed">
                  {walletQrConfig.instructions}
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmitWalletQr} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
                  {t('wallet.transferRefLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="e.g. WLT-2026-881203"
                  className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
                  {t('wallet.receiptLabel')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={receiptUrl}
                    onChange={(e) => setReceiptUrl(e.target.value)}
                    placeholder={t('vip.receiptPlaceholder')}
                    className="h-10 flex-1 rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
                  />
                  <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#2E2E44] bg-[#1A1A26] px-3 text-xs font-semibold text-white hover:bg-[#242436]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t('common.upload')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadReceipt}
                      className="sr-only"
                    />
                  </label>
                </div>
                {receiptUrl && (
                  <img
                    src={receiptUrl}
                    alt="Receipt preview"
                    className="mt-2 h-24 rounded-lg border border-[#2C2C42] object-cover"
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
                  {t('vip.payerNoteLabel')}
                </label>
                <input
                  type="text"
                  value={payerNote}
                  onChange={(e) => setPayerNote(e.target.value)}
                  placeholder={t('wallet.payerNotePlaceholder')}
                  className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl bg-emerald-500 text-xs font-bold text-[#0B0B0F] hover:bg-emerald-400 disabled:opacity-50"
              >
                {busy ? t('wallet.submitting') : t('wallet.submitWalletReceipt')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

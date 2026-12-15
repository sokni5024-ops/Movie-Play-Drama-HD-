import React, { useState } from 'react';
import {
  Crown,
  Check,
  QrCode,
  Wallet,
  Upload,
  Clock,
  ShieldCheck,
  X,
  AlertTriangle,
  Copy,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatCurrencyCents } from '../utils/rbac';
import { VipPlan } from '../types';
import { QrCodeImage, imageFileToDataUrl } from '../components/QrCodeImage';

async function fileToDataUrl(file: File): Promise<string | null> {
  const { dataUrl } = await imageFileToDataUrl(file, 1200);
  return dataUrl;
}

export function VipPage() {
  const {
    currentUser,
    vipPlans,
    vipQrConfig,
    paymentRequests,
    systemStatus,
    submitQrPayment,
    purchaseVipWithMoneyWallet,
    navigate,
    showToast,
  } = useApp();
  const { t, formatRelativeDate } = useLanguage();

  const [selectedPlan, setSelectedPlan] = useState<VipPlan | null>(null);
  const [referenceCode, setReferenceCode] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activePlans = vipPlans.filter((p) => p.active);
  const myVipPayments = paymentRequests.filter(
    (p) => p.type === 'vip' && (!currentUser || p.userId === currentUser.id)
  );

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (!dataUrl) {
      showToast('Upload a PNG/JPG/WEBP receipt image under 1.2MB', 'error');
      return;
    }
    setReceiptUrl(dataUrl);
  };

  const handleSubmitVipQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setError('');
    if (!referenceCode.trim() || !receiptUrl.trim()) {
      setError(t('vip.errRefReceiptRequired'));
      return;
    }
    setSubmitting(true);
    const res = await submitQrPayment({
      type: 'vip',
      targetId: selectedPlan.id,
      referenceCode: referenceCode.trim(),
      receiptImageUrl: receiptUrl.trim(),
      payerNote: payerNote.trim(),
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Submission failed');
      return;
    }
    setSelectedPlan(null);
    setReferenceCode('');
    setPayerNote('');
    setReceiptUrl('');
  };

  const handlePayWithWallet = async (plan: VipPlan) => {
    if (!currentUser) {
      navigate('login');
      return;
    }
    setSubmitting(true);
    const res = await purchaseVipWithMoneyWallet(plan.id);
    setSubmitting(false);
    if (!res.ok) {
      showToast(res.error || 'Insufficient approved Money Wallet balance', 'error');
    }
  };

  const vipDaysLeft =
    currentUser?.isVip && currentUser.vipExpiresAt
      ? Math.max(
          0,
          Math.ceil(
            (Date.parse(currentUser.vipExpiresAt) - Date.parse(systemStatus.serverTimeUtc)) /
              86_400_000
          )
        )
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-8">
      {/* Header & Active VIP Status */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-[#1A1510] via-[#13131C] to-[#111119] p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
              <Crown className="h-4 w-4" />
              <span>{t('vip.badgeTitle')}</span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
              {t('vip.heroTitle')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#C2C2D4]">
              {t('vip.heroDesc')}
            </p>
          </div>

          <div className="rounded-2xl border border-[#2C2C42] bg-[#0F0F17]/90 p-4 min-w-[260px]">
            {currentUser?.isVip ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Crown className="h-4 w-4" />
                  <span>{currentUser.vipPlanName || t('vip.activeMember')}</span>
                </p>
                {currentUser.vipExpiresAt ? (
                  <p className="text-xs text-[#CFCFE0] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      {t('profile.expiresUtc', { date: currentUser.vipExpiresAt.slice(0, 10) })}
                      {vipDaysLeft !== null ? ` ${t('vip.daysLeft', { days: vipDaysLeft })}` : ''}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-emerald-400">{t('vip.activePlatformPass')}</p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-white">{t('vip.standardViewerTier')}</p>
                <p className="text-xs text-[#9E9EB3]">
                  {t('profile.moneyWallet')}:{' '}
                  <span className="font-mono font-bold text-emerald-400">
                    {formatCurrencyCents(currentUser?.moneyBalanceCents ?? 0)}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* VIP Plans Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {activePlans.map((plan) => {
          const canPayWallet = (currentUser?.moneyBalanceCents ?? 0) >= plan.priceCents;
          return (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-[#26263A] bg-[#13131C] p-5 hover:border-amber-500/45 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold uppercase text-amber-300">
                    {plan.durationDays} {t('common.days')}
                  </span>
                  {plan.badge && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-display text-lg font-bold text-white">{plan.name}</h2>
                <p className="mt-1 font-display text-3xl font-bold text-white tabular-nums">
                  {formatCurrencyCents(plan.priceCents)}
                </p>
                <p className="mt-2 text-xs text-[#9E9EB3] leading-relaxed">{plan.description}</p>

                <ul className="mt-4 space-y-2 border-t border-[#222232] pt-4 text-xs text-[#D6D6E3]">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      navigate('login');
                      return;
                    }
                    setSelectedPlan(plan);
                    setError('');
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 transition-colors"
                >
                  <QrCode className="h-4 w-4" />
                  <span>{t('vip.payViaQr')}</span>
                </button>

                <button
                  type="button"
                  disabled={submitting || !canPayWallet}
                  onClick={() => handlePayWithWallet(plan)}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#2C2C42] bg-[#181825] text-xs font-semibold text-white hover:bg-[#222234] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    {canPayWallet ? t('vip.activateWithWallet') : t('vip.insufficientWallet')}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* User's VIP Payment Receipts History */}
      {currentUser && (
        <section className="rounded-2xl border border-[#242434] bg-[#13131C] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-bold text-white">
              {t('vip.requestsHeading', { count: myVipPayments.length })}
            </h2>
          </div>

          {myVipPayments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8F8FA6]">
              {t('vip.noRequests')}
            </p>
          ) : (
            <div className="space-y-2.5">
              {myVipPayments.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252536] bg-[#171723] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {req.targetLabel} ·{' '}
                      <span className="font-mono text-amber-300">
                        {formatCurrencyCents(req.amountCents)}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#9E9EB3] font-mono">
                      {t('vip.refLabel')} {req.referenceCode} · {formatRelativeDate(req.createdAt)}
                    </p>
                    {req.reviewNote && (
                      <p className="mt-1 text-[11px] text-amber-200">
                        {t('vip.adminNote')} {req.reviewNote}
                      </p>
                    )}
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
        </section>
      )}

      {/* Separate VIP QR Payment & Receipt Upload Modal */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPlan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#14141E] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#242434] pb-3">
              <div>
                <p className="text-xs font-bold text-amber-300">{vipQrConfig.label}</p>
                <h3 className="font-display text-lg font-bold text-white">
                  {selectedPlan.name} — {formatCurrencyCents(selectedPlan.priceCents)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9E9EB3] hover:bg-[#1F1F2E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#28283B] bg-[#0F0F17] p-4 flex flex-col sm:flex-row gap-4 items-center">
              <QrCodeImage
                src={vipQrConfig.qrImageUrl}
                alt="VIP Payment QR"
                sizeClassName="h-44 w-44"
                fallbackText={t('vip.adminUploadQr')}
                accent="amber"
                allowZoom={true}
                caption={`${vipQrConfig.label} — ${selectedPlan.name} (${formatCurrencyCents(selectedPlan.priceCents)})`}
              />

              <div className="w-full flex-1 text-xs space-y-2 text-[#D6D6E3]">
                <div className="rounded-lg border border-[#26263A] bg-[#151521] p-2.5 space-y-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-[#8E8EA6]">
                      {t('vip.provider')}
                    </p>
                    <p className="font-semibold text-white">{vipQrConfig.providerName || '—'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#222234] pt-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-[#8E8EA6]">
                        {t('vip.account')}
                      </p>
                      <p className="font-semibold text-white break-words">
                        {vipQrConfig.accountName || '—'}
                      </p>
                    </div>
                    {vipQrConfig.accountName && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(vipQrConfig.accountName);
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
                      <p className="font-mono text-sm font-bold text-amber-300 break-all">
                        {vipQrConfig.accountNumber || '—'}
                      </p>
                    </div>
                    {vipQrConfig.accountNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(vipQrConfig.accountNumber);
                          showToast('Account number copied');
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-[#9E9EB3] leading-relaxed">
                  {vipQrConfig.instructions}
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmitVipQr} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
                  {t('vip.txnRefLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="e.g. TXN-2026-994102"
                  className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
                  {t('vip.receiptScreenshotLabel')}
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
                  placeholder={t('vip.payerNotePlaceholder')}
                  className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded-xl bg-[#F59E0B] text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 disabled:opacity-50"
              >
                {submitting ? t('vip.submittingReceipt') : t('vip.submitReceipt')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

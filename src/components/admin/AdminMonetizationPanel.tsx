import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Crown,
  Wallet,
  Coins,
  QrCode,
  Plus,
  Trash2,
  Receipt,
  ExternalLink,
  X,
  UserPlus,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { VipPlanKind } from '../../types';
import { formatCurrencyCents } from '../../utils/rbac';
import { QrCodeImage, imageFileToDataUrl } from '../QrCodeImage';

type MoneySubTab = 'queue' | 'vip' | 'wallet' | 'coins' | 'referrals' | 'ledgers';

export function AdminMonetizationPanel() {
  const {
    can,
    paymentRequests,
    vipPlans,
    vipQrConfig,
    moneyTopUpPackages,
    walletQrConfig,
    coinEconomy,
    referralConfig,
    referralRecords,
    moneyTransactions,
    coinTransactions,
    reviewPaymentRequest,
    createVipPlan,
    updateVipPlan,
    deleteVipPlan,
    updateVipQrConfig,
    createWalletPackage,
    updateWalletPackage,
    deleteWalletPackage,
    updateWalletQrConfig,
    updateCoinEconomy,
    updateReferralConfig,
  } = useApp();

  const defaultTab: MoneySubTab = can('manage_payments')
    ? 'queue'
    : can('manage_vip')
    ? 'vip'
    : 'coins';
  const [subTab, setSubTab] = useState<MoneySubTab>(defaultTab);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // VIP Plan form
  const [planName, setPlanName] = useState('');
  const [planKind, setPlanKind] = useState<VipPlanKind>('custom');
  const [planDays, setPlanDays] = useState(45);
  const [planPriceDollars, setPlanPriceDollars] = useState('14.99');
  const [planBadge, setPlanBadge] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [vipQrDraft, setVipQrDraft] = useState(vipQrConfig);

  // Money Top-Up Package form
  const [pkgName, setPkgName] = useState('');
  const [pkgPriceDollars, setPkgPriceDollars] = useState('15.00');
  const [pkgCreditDollars, setPkgCreditDollars] = useState('15.00');
  const [pkgBonusCoins, setPkgBonusCoins] = useState(100);
  const [walletQrDraft, setWalletQrDraft] = useState(walletQrConfig);

  // Coin Economy & Referral forms
  const [coinDraft, setCoinDraft] = useState(coinEconomy);
  const [refDraft, setRefDraft] = useState(referralConfig);
  const [refUnlimited, setRefUnlimited] = useState(
    referralConfig.maxReferralsPerUser === null || referralConfig.maxReferralsPerUser <= 0
  );
  const [refMaxCap, setRefMaxCap] = useState(referralConfig.maxReferralsPerUser || 100);
  const [vipQrUploadError, setVipQrUploadError] = useState('');
  const [walletQrUploadError, setWalletQrUploadError] = useState('');

  useEffect(() => {
    setVipQrDraft(vipQrConfig);
  }, [vipQrConfig]);

  useEffect(() => {
    setWalletQrDraft(walletQrConfig);
  }, [walletQrConfig]);

  const handleUploadQrFile = async (
    target: 'vip' | 'wallet',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (target === 'vip') setVipQrUploadError('');
    else setWalletQrUploadError('');

    const { dataUrl, error } = await imageFileToDataUrl(file);
    if (!dataUrl) {
      if (target === 'vip') setVipQrUploadError(error || 'Failed to upload QR image.');
      else setWalletQrUploadError(error || 'Failed to upload QR image.');
      return;
    }
    if (target === 'vip') {
      setVipQrDraft((prev) => ({ ...prev, qrImageUrl: dataUrl }));
    } else {
      setWalletQrDraft((prev) => ({ ...prev, qrImageUrl: dataUrl }));
    }
  };

  const pendingCount = paymentRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {can('manage_payments') && (
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'queue'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            Receipt Approvals ({pendingCount} pending)
          </button>
        )}
        {can('manage_vip') && (
          <button
            type="button"
            onClick={() => {
              setVipQrDraft(vipQrConfig);
              setSubTab('vip');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'vip'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            VIP Plans & VIP QR
          </button>
        )}
        {can('manage_payments') && (
          <button
            type="button"
            onClick={() => {
              setWalletQrDraft(walletQrConfig);
              setSubTab('wallet');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'wallet'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            Money Wallet & Wallet QR
          </button>
        )}
        {can('manage_coins') && (
          <>
            <button
              type="button"
              onClick={() => {
                setCoinDraft(coinEconomy);
                setSubTab('coins');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                subTab === 'coins'
                  ? 'bg-[#E11D48] text-white'
                  : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              Gold Coin Economy
            </button>
            <button
              type="button"
              onClick={() => {
                setRefDraft(referralConfig);
                setRefUnlimited(
                  referralConfig.maxReferralsPerUser === null ||
                    referralConfig.maxReferralsPerUser <= 0
                );
                setRefMaxCap(referralConfig.maxReferralsPerUser || 100);
                setSubTab('referrals');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                subTab === 'referrals'
                  ? 'bg-[#E11D48] text-white'
                  : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite Friends ({referralRecords.length})
            </button>
          </>
        )}
        {(can('manage_payments') || can('manage_coins')) && (
          <button
            type="button"
            onClick={() => setSubTab('ledgers')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'ledgers'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            Immutable Ledgers
          </button>
        )}
      </div>

      {/* TAB: PAYMENT RECEIPT QUEUE */}
      {subTab === 'queue' && can('manage_payments') && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-200">
            Balances and VIP memberships are NEVER activated on receipt upload. Server-verified atomic approval
            credits the user strictly once and records an immutable ledger entry.
          </div>

          {paymentRequests.length === 0 ? (
            <div className="rounded-xl border border-[#222232] bg-[#12121A] p-6 text-center text-xs text-[#8E8EA6]">
              No QR payment receipts submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {paymentRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#252538] bg-[#13131C] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            req.type === 'vip'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {req.type === 'vip' ? 'VIP QR' : 'Money Wallet QR'}
                        </span>
                        <span className="text-sm font-bold text-white">{req.targetLabel}</span>
                        <span className="font-mono text-sm font-bold text-emerald-300">
                          {formatCurrencyCents(req.amountCents)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9E9EB3]">
                        User: <strong className="text-white">{req.userName}</strong> ({req.userEmail}) · Ref:{' '}
                        <span className="font-mono text-white">{req.referenceCode}</span>
                      </p>
                      {req.payerNote && (
                        <p className="mt-1 text-xs text-[#8E8EA6]">Note: {req.payerNote}</p>
                      )}
                      <p className="mt-1 text-[11px] text-[#7A7A92]">
                        Submitted {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {req.receiptImageUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxImage(req.receiptImageUrl)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2E2E44] bg-[#1A1A26] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#242436]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> View Receipt
                        </button>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : req.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  </div>

                  {req.status === 'pending' ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[#222234] pt-3">
                      <input
                        value={reviewNotes[req.id] || ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional verification note / rejection reason..."
                        className="flex-1 min-w-[200px] rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          reviewPaymentRequest(req.id, 'approved', reviewNotes[req.id] || '')
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Credit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewPaymentRequest(req.id, 'rejected', reviewNotes[req.id] || 'Rejected by admin')
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  ) : (
                    <p className="border-t border-[#222234] pt-2 text-[11px] text-[#8E8EA6]">
                      Reviewed by {req.reviewedByName || 'Admin'} at{' '}
                      {req.reviewedAt ? new Date(req.reviewedAt).toLocaleString() : ''}{' '}
                      {req.reviewNote ? `— "${req.reviewNote}"` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: VIP PLANS & SEPARATE VIP QR */}
      {subTab === 'vip' && can('manage_vip') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!planName.trim()) return;
                const priceCents = Math.max(100, Math.round(Number(planPriceDollars) * 100));
                const ok = await createVipPlan({
                  name: planName.trim(),
                  kind: planKind,
                  durationDays: Math.max(1, Number(planDays) || 30),
                  priceCents,
                  badge: planBadge.trim() || undefined,
                  description: planDesc.trim(),
                  perks: ['Ad-free playback', 'All VIP dramas & movies unlocked', 'Priority HD streaming'],
                  active: true,
                });
                if (ok) {
                  setPlanName('');
                  setPlanBadge('');
                  setPlanDesc('');
                }
              }}
              className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-white">Create Custom / Standard VIP Plan</h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Plan Name (e.g. Weekend Pass)"
                  className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <select
                  value={planKind}
                  onChange={(e) => setPlanKind(e.target.value as VipPlanKind)}
                  className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                >
                  <option value="monthly">Monthly</option>
                  <option value="3_month">3-Month</option>
                  <option value="6_month">6-Month</option>
                  <option value="12_month">12-Month</option>
                  <option value="custom">Custom Duration</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Duration (days)</label>
                  <input
                    type="number"
                    min={1}
                    value={planDays}
                    onChange={(e) => setPlanDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={planPriceDollars}
                    onChange={(e) => setPlanPriceDollars(e.target.value)}
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Badge</label>
                  <input
                    value={planBadge}
                    onChange={(e) => setPlanBadge(e.target.value)}
                    placeholder="Best Value"
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <input
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
                placeholder="Short plan description..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0B0B0F] hover:bg-[#D97706]"
              >
                <Plus className="h-3.5 w-3.5" /> Add VIP Plan
              </button>
            </form>

            {/* Existing VIP Plans */}
            <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-2">
              <h4 className="font-display text-sm font-bold text-white">Configured VIP Plans</h4>
              {vipPlans.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#242436] bg-[#171722] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {p.name} <span className="text-amber-300">({p.durationDays}d)</span>
                    </p>
                    <p className="font-mono text-emerald-300">{formatCurrencyCents(p.priceCents)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateVipPlan(p.id, { active: !p.active })}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                        p.active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-zinc-700/40 text-zinc-400'
                      }`}
                    >
                      {p.active ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteVipPlan(p.id)}
                      className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Separate VIP QR Configuration */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateVipQrConfig(vipQrDraft);
            }}
            className="rounded-xl border border-amber-500/25 bg-[#12121A] p-4 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Separate VIP QR Payment Settings
              </h3>
            </div>
            <p className="text-xs text-[#8E8EA6]">
              Used exclusively for VIP subscription payments (separate from Money Wallet Top-Up QR).
            </p>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                QR Display Title
              </label>
              <input
                value={vipQrDraft.label}
                onChange={(e) => setVipQrDraft({ ...vipQrDraft, label: e.target.value })}
                placeholder="e.g. VIP Membership QR Desk"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                  Bank / Payment Provider (ធនាគារ)
                </label>
                <input
                  value={vipQrDraft.providerName}
                  onChange={(e) => setVipQrDraft({ ...vipQrDraft, providerName: e.target.value })}
                  placeholder="e.g. ABA Bank / ACLEDA / KHQR"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                  Account Holder Name (ឈ្មោះគណនី / ឈ្មោះកុង)
                </label>
                <input
                  value={vipQrDraft.accountName}
                  onChange={(e) => setVipQrDraft({ ...vipQrDraft, accountName: e.target.value })}
                  placeholder="e.g. SORN THANNATHEB"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Bank Account Number / Merchant ID (លេខគណនី / លេខកុង)
              </label>
              <input
                value={vipQrDraft.accountNumber}
                onChange={(e) => setVipQrDraft({ ...vipQrDraft, accountNumber: e.target.value })}
                placeholder="e.g. 001 234 567"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                VIP QR Image (Upload QR Image or Paste Link)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={vipQrDraft.qrImageUrl.startsWith('data:image/') ? '' : vipQrDraft.qrImageUrl}
                  onChange={(e) => {
                    setVipQrUploadError('');
                    setVipQrDraft({ ...vipQrDraft, qrImageUrl: e.target.value });
                  }}
                  placeholder={
                    vipQrDraft.qrImageUrl.startsWith('data:image/')
                      ? 'Uploaded QR image ready (paste URL to replace)'
                      : 'Paste image URL or Google Drive share link...'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload QR</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadQrFile('vip', e)}
                    className="sr-only"
                  />
                </label>
                {vipQrDraft.qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setVipQrDraft({ ...vipQrDraft, qrImageUrl: '' })}
                    className="rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-2 text-xs text-[#A6A6BA] hover:text-rose-400"
                    title="Remove QR image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {vipQrUploadError && (
                <p className="mt-1 text-[11px] text-rose-400">{vipQrUploadError}</p>
              )}
              <p className="mt-1 text-[10px] text-[#8E8EA6]">
                Recommended: click <strong className="text-amber-300">Upload QR</strong> directly from your phone or computer so viewers can scan it immediately.
              </p>
            </div>

            {/* Live VIP QR Preview */}
            <div className="rounded-xl border border-[#242436] bg-[#0E0E15] p-3 flex flex-col sm:flex-row items-center gap-3.5">
              <QrCodeImage
                src={vipQrDraft.qrImageUrl}
                alt="VIP QR Preview"
                sizeClassName="h-28 w-28"
                fallbackText="No VIP QR uploaded yet"
                accent="amber"
                allowZoom={true}
                caption={vipQrDraft.label || 'VIP Payment QR'}
              />
              <div className="min-w-0 flex-1 text-xs space-y-1 text-[#C5C5D6] w-full">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                  Live Viewer Preview
                </p>
                <p className="truncate">
                  <span className="text-[#8E8EA6]">Bank:</span>{' '}
                  <strong className="text-white">{vipQrDraft.providerName || '—'}</strong>
                </p>
                <p className="truncate">
                  <span className="text-[#8E8EA6]">Account Name:</span>{' '}
                  <strong className="text-white">{vipQrDraft.accountName || '—'}</strong>
                </p>
                <p className="truncate font-mono">
                  <span className="font-sans text-[#8E8EA6]">Account No:</span>{' '}
                  <strong className="text-amber-300">{vipQrDraft.accountNumber || '—'}</strong>
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Payment Verification Instructions
              </label>
              <textarea
                rows={3}
                value={vipQrDraft.instructions}
                onChange={(e) => setVipQrDraft({ ...vipQrDraft, instructions: e.target.value })}
                placeholder="Payment verification instructions..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0B0B0F] hover:bg-[#D97706]"
            >
              Save VIP QR Configuration
            </button>
          </form>
        </div>
      )}

      {/* TAB: MONEY WALLET PACKAGES & SEPARATE WALLET QR */}
      {subTab === 'wallet' && can('manage_payments') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!pkgName.trim()) return;
                const ok = await createWalletPackage({
                  name: pkgName.trim(),
                  priceCents: Math.max(100, Math.round(Number(pkgPriceDollars) * 100)),
                  creditCents: Math.max(100, Math.round(Number(pkgCreditDollars) * 100)),
                  bonusCoins: Math.max(0, Number(pkgBonusCoins) || 0),
                  active: true,
                });
                if (ok) setPkgName('');
              }}
              className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-white">Add Money Top-Up Package</h3>
              <input
                required
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Package Name (e.g. $15 Credit Bundle)"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Pay Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pkgPriceDollars}
                    onChange={(e) => setPkgPriceDollars(e.target.value)}
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Wallet Credit ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pkgCreditDollars}
                    onChange={(e) => setPkgCreditDollars(e.target.value)}
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">Bonus Coins</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgBonusCoins}
                    onChange={(e) => setPkgBonusCoins(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" /> Add Top-Up Package
              </button>
            </form>

            <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-2">
              <h4 className="font-display text-sm font-bold text-white">Active Money Packages</h4>
              {moneyTopUpPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#242436] bg-[#171722] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{pkg.name}</p>
                    <p className="text-[#9E9EB3]">
                      Pay {formatCurrencyCents(pkg.priceCents)} → Credit{' '}
                      <span className="text-emerald-300">{formatCurrencyCents(pkg.creditCents)}</span>
                      {pkg.bonusCoins > 0 ? ` + ${pkg.bonusCoins} bonus coins` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateWalletPackage(pkg.id, { active: !pkg.active })}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                        pkg.active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-zinc-700/40 text-zinc-400'
                      }`}
                    >
                      {pkg.active ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWalletPackage(pkg.id)}
                      className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Separate Money Wallet QR */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateWalletQrConfig(walletQrDraft);
            }}
            className="rounded-xl border border-emerald-500/25 bg-[#12121A] p-4 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Separate Money Wallet Top-Up QR Settings
              </h3>
            </div>
            <p className="text-xs text-[#8E8EA6]">
              Used exclusively for Money Wallet top-up deposits (kept strictly separate from VIP QR).
            </p>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                QR Display Title
              </label>
              <input
                value={walletQrDraft.label}
                onChange={(e) => setWalletQrDraft({ ...walletQrDraft, label: e.target.value })}
                placeholder="e.g. Money Wallet Top-Up QR Desk"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                  Bank / Payment Provider (ធនាគារ)
                </label>
                <input
                  value={walletQrDraft.providerName}
                  onChange={(e) => setWalletQrDraft({ ...walletQrDraft, providerName: e.target.value })}
                  placeholder="e.g. ABA Bank / ACLEDA / KHQR"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                  Account Holder Name (ឈ្មោះគណនី / ឈ្មោះកុង)
                </label>
                <input
                  value={walletQrDraft.accountName}
                  onChange={(e) => setWalletQrDraft({ ...walletQrDraft, accountName: e.target.value })}
                  placeholder="e.g. SORN THANNATHEB"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Bank Account Number / Merchant ID (លេខគណនី / លេខកុង)
              </label>
              <input
                value={walletQrDraft.accountNumber}
                onChange={(e) => setWalletQrDraft({ ...walletQrDraft, accountNumber: e.target.value })}
                placeholder="e.g. 001 234 567"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Wallet QR Image (Upload QR Image or Paste Link)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={walletQrDraft.qrImageUrl.startsWith('data:image/') ? '' : walletQrDraft.qrImageUrl}
                  onChange={(e) => {
                    setWalletQrUploadError('');
                    setWalletQrDraft({ ...walletQrDraft, qrImageUrl: e.target.value });
                  }}
                  placeholder={
                    walletQrDraft.qrImageUrl.startsWith('data:image/')
                      ? 'Uploaded QR image ready (paste URL to replace)'
                      : 'Paste image URL or Google Drive share link...'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload QR</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadQrFile('wallet', e)}
                    className="sr-only"
                  />
                </label>
                {walletQrDraft.qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setWalletQrDraft({ ...walletQrDraft, qrImageUrl: '' })}
                    className="rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-2 text-xs text-[#A6A6BA] hover:text-rose-400"
                    title="Remove QR image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {walletQrUploadError && (
                <p className="mt-1 text-[11px] text-rose-400">{walletQrUploadError}</p>
              )}
              <p className="mt-1 text-[10px] text-[#8E8EA6]">
                Recommended: click <strong className="text-emerald-300">Upload QR</strong> directly from your phone or computer so viewers can scan it immediately.
              </p>
            </div>

            {/* Live Wallet QR Preview */}
            <div className="rounded-xl border border-[#242436] bg-[#0E0E15] p-3 flex flex-col sm:flex-row items-center gap-3.5">
              <QrCodeImage
                src={walletQrDraft.qrImageUrl}
                alt="Money Wallet QR Preview"
                sizeClassName="h-28 w-28"
                fallbackText="No Wallet QR uploaded yet"
                accent="emerald"
                allowZoom={true}
                caption={walletQrDraft.label || 'Money Wallet Top-Up QR'}
              />
              <div className="min-w-0 flex-1 text-xs space-y-1 text-[#C5C5D6] w-full">
                <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                  Live Viewer Preview
                </p>
                <p className="truncate">
                  <span className="text-[#8E8EA6]">Bank:</span>{' '}
                  <strong className="text-white">{walletQrDraft.providerName || '—'}</strong>
                </p>
                <p className="truncate">
                  <span className="text-[#8E8EA6]">Account Name:</span>{' '}
                  <strong className="text-white">{walletQrDraft.accountName || '—'}</strong>
                </p>
                <p className="truncate font-mono">
                  <span className="font-sans text-[#8E8EA6]">Account No:</span>{' '}
                  <strong className="text-emerald-300">{walletQrDraft.accountNumber || '—'}</strong>
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Deposit Instructions
              </label>
              <textarea
                rows={3}
                value={walletQrDraft.instructions}
                onChange={(e) => setWalletQrDraft({ ...walletQrDraft, instructions: e.target.value })}
                placeholder="Deposit instructions..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Save Money Wallet QR
            </button>
          </form>
        </div>
      )}

      {/* TAB: GOLD COIN ECONOMY */}
      {subTab === 'coins' && can('manage_coins') && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateCoinEconomy(coinDraft);
          }}
          className="rounded-xl border border-[#222232] bg-[#12121A] p-5 space-y-4"
        >
          <h3 className="font-display text-sm font-bold text-white">Gold Coin Pricing & Rewards</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Coins per $1.00 USD</label>
              <input
                type="number"
                min={1}
                value={coinDraft.coinsPerUsd}
                onChange={(e) =>
                  setCoinDraft({ ...coinDraft, coinsPerUsd: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Default Episode Coin Price</label>
              <input
                type="number"
                min={0}
                value={coinDraft.defaultEpisodeCoinPrice}
                onChange={(e) =>
                  setCoinDraft({ ...coinDraft, defaultEpisodeCoinPrice: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Default Movie Coin Price</label>
              <input
                type="number"
                min={0}
                value={coinDraft.defaultMovieCoinPrice}
                onChange={(e) =>
                  setCoinDraft({ ...coinDraft, defaultMovieCoinPrice: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-amber-300">Anti-Duplicate Reward Rules</h4>
            {coinDraft.rewards.map((r, idx) => (
              <div
                key={r.key}
                className="grid gap-2 sm:grid-cols-4 items-center rounded-lg border border-[#242436] bg-[#171722] p-3"
              >
                <span className="text-xs font-semibold text-white">{r.label}</span>
                <div>
                  <label className="block text-[10px] text-[#8E8EA6]">Coins</label>
                  <input
                    type="number"
                    min={1}
                    value={r.amount}
                    onChange={(e) => {
                      const next = [...coinDraft.rewards];
                      next[idx] = { ...r, amount: Number(e.target.value) };
                      setCoinDraft({ ...coinDraft, rewards: next });
                    }}
                    className="w-full rounded border border-[#2C2C40] bg-[#12121A] px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8E8EA6]">Cooldown (hrs, 0=once)</label>
                  <input
                    type="number"
                    min={0}
                    value={r.cooldownHours}
                    onChange={(e) => {
                      const next = [...coinDraft.rewards];
                      next[idx] = { ...r, cooldownHours: Number(e.target.value) };
                      setCoinDraft({ ...coinDraft, rewards: next });
                    }}
                    className="w-full rounded border border-[#2C2C40] bg-[#12121A] px-2 py-1 text-xs text-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#D6D6E3]">
                  <input
                    type="checkbox"
                    checked={r.active}
                    onChange={(e) => {
                      const next = [...coinDraft.rewards];
                      next[idx] = { ...r, active: e.target.checked };
                      setCoinDraft({ ...coinDraft, rewards: next });
                    }}
                    className="accent-amber-500"
                  />
                  Active
                </label>
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#E11D48] px-5 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            Save Coin Economy
          </button>
        </form>
      )}

      {/* TAB: INVITE FRIENDS / REFERRAL PROGRAM SETTINGS */}
      {subTab === 'referrals' && can('manage_coins') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateReferralConfig({
                enabled: refDraft.enabled,
                referrerRewardCoins: Math.max(0, Number(refDraft.referrerRewardCoins) || 0),
                refereeBonusCoins: Math.max(0, Number(refDraft.refereeBonusCoins) || 0),
                maxReferralsPerUser: refUnlimited ? null : Math.max(1, Number(refMaxCap) || 1),
              });
            }}
            className="rounded-xl border border-amber-500/25 bg-[#12121A] p-5 space-y-4 h-fit"
          >
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Invite Friends Referral Rewards (Admin Controlled)
              </h3>
              <p className="mt-1 text-xs text-[#8E8EA6]">
                Every user automatically receives a guaranteed-unique referral code. Customize Gold Coin rewards freely or keep referrals Unlimited.
              </p>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={refDraft.enabled}
                onChange={(e) => setRefDraft({ ...refDraft, enabled: e.target.checked })}
                className="h-4 w-4 accent-[#E11D48]"
              />
              Enable Invite Friends Gold Coin Rewards
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[#9E9EB3]">
                  Gold Coins per Friend Invited (Inviter)
                </label>
                <input
                  type="number"
                  min={0}
                  value={refDraft.referrerRewardCoins}
                  onChange={(e) =>
                    setRefDraft({
                      ...refDraft,
                      referrerRewardCoins: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#9E9EB3]">
                  Welcome Bonus Coins (Invited Friend)
                </label>
                <input
                  type="number"
                  min={0}
                  value={refDraft.refereeBonusCoins}
                  onChange={(e) =>
                    setRefDraft({
                      ...refDraft,
                      refereeBonusCoins: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#242436] bg-[#171722] p-3.5 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={refUnlimited}
                  onChange={(e) => setRefUnlimited(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
                Unlimited Referrals per Member (No Cap)
              </label>

              {!refUnlimited && (
                <div>
                  <label className="mb-1 block text-[11px] text-[#9E9EB3]">
                    Max Rewarded Friends per User
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={refMaxCap}
                    onChange={(e) => setRefMaxCap(Math.max(1, Number(e.target.value)))}
                    className="w-40 rounded-lg border border-[#2C2C40] bg-[#12121A] px-3 py-1.5 text-xs text-white"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              className="rounded-lg bg-[#F59E0B] px-5 py-2 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400"
            >
              Save Referral Settings
            </button>
          </form>

          {/* Real Referral Records Table */}
          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
            <h4 className="font-display text-sm font-bold text-white">
              Recorded Friend Referrals ({referralRecords.length})
            </h4>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {referralRecords.length === 0 ? (
                <p className="text-xs text-[#8E8EA6]">
                  No friend referrals recorded yet. Real referrals appear here automatically when new members sign up with an invite link.
                </p>
              ) : (
                referralRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#232334] bg-[#171722] px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {rec.referrerName} → <span className="text-emerald-300">{rec.refereeName}</span>
                      </p>
                      <p className="text-[11px] text-[#8E8EA6]">
                        Code <span className="font-mono text-amber-300">{rec.referralCodeUsed}</span> ·{' '}
                        {new Date(rec.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="text-amber-300">+{rec.referrerCoinsAwarded}c inviter</p>
                      {rec.refereeCoinsAwarded > 0 && (
                        <p className="text-[10px] text-emerald-300">
                          +{rec.refereeCoinsAwarded}c friend
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: IMMUTABLE LEDGERS */}
      {subTab === 'ledgers' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-emerald-300">
              Immutable Money Wallet Ledger ({moneyTransactions.length})
            </h4>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {moneyTransactions.length === 0 ? (
                <p className="text-xs text-[#8E8EA6]">No money wallet transactions recorded.</p>
              ) : (
                moneyTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-[#232334] bg-[#171722] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">{tx.description}</p>
                      <p className="text-[11px] text-[#8E8EA6]">
                        {tx.type} · {new Date(tx.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className={tx.amountCents >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        {tx.amountCents >= 0 ? '+' : ''}
                        {formatCurrencyCents(tx.amountCents)}
                      </p>
                      <p className="text-[10px] text-[#8E8EA6]">
                        Bal: {formatCurrencyCents(tx.balanceAfterCents)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-amber-300">
              Immutable Gold Coin Ledger ({coinTransactions.length})
            </h4>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {coinTransactions.length === 0 ? (
                <p className="text-xs text-[#8E8EA6]">No coin transactions recorded.</p>
              ) : (
                coinTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-[#232334] bg-[#171722] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">{tx.description}</p>
                      <p className="text-[11px] text-[#8E8EA6]">
                        {tx.type} · {new Date(tx.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className={tx.amount >= 0 ? 'text-amber-300' : 'text-rose-300'}>
                        {tx.amount >= 0 ? '+' : ''}
                        {tx.amount} coins
                      </p>
                      <p className="text-[10px] text-[#8E8EA6]">Bal: {tx.balanceAfter}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Receipt Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-2xl w-full rounded-2xl border border-[#2E2E44] bg-[#12121A] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute right-3 top-3 rounded-lg bg-black/70 p-2 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImage}
              alt="Uploaded payment receipt"
              className="max-h-[75vh] w-full rounded-xl object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}

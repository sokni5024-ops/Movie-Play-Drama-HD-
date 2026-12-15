import React, { useState } from 'react';
import { Play, Mail, Lock, User, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

export function LoginPage() {
  const {
    login,
    loginWithGoogle,
    bootstrapSuperAdmin,
    systemStatus,
    isSupabaseConnected,
    navigate,
  } = useApp();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await login(email.trim(), password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Invalid credentials');
      return;
    }
    navigate('home');
  };

  const handleGoogle = async () => {
    setError('');
    setGoogleBusy(true);
    const res = await loginWithGoogle();
    setGoogleBusy(false);
    if (!res.ok && res.error) setError(res.error);
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setBusy(true);
    const res = await bootstrapSuperAdmin(adminName.trim(), adminEmail.trim(), adminPassword);
    setBusy(false);
    if (!res.ok) {
      setAdminError(res.error || 'Could not initialize Super Admin');
      return;
    }
    navigate('admin');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14 space-y-6">
      <div className="rounded-2xl border border-[#262638] bg-[#13131C] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E11D48] text-white">
            <Play className="h-4 w-4 fill-current ml-0.5" />
          </span>
          <div>
            <h1 className="font-display text-xl font-bold text-white">{t('common.signIn')}</h1>
            <p className="text-xs text-[#9E9EB3]">{t('auth.accountSubtitle')}</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.emailAddress')}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-10 pr-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.password')}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-10 pr-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-xl bg-[#E11D48] text-sm font-bold text-white hover:bg-[#BE123C] disabled:opacity-50 transition-colors"
          >
            {busy ? t('auth.signingIn') : t('common.signIn')}
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            disabled={googleBusy}
            onClick={handleGoogle}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#2C2C42] bg-[#181825] text-xs font-semibold text-white hover:bg-[#222234] disabled:opacity-50 transition-colors"
          >
            <span>
              {googleBusy
                ? 'Connecting to Google...'
                : isSupabaseConnected
                ? t('auth.continueGoogle')
                : t('auth.googleRequiresSetup')}
            </span>
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-[#9E9EB3]">
          {t('auth.newToPlatform')}{' '}
          <button
            type="button"
            onClick={() => navigate('register')}
            className="font-semibold text-[#E11D48] hover:text-rose-400"
          >
            {t('auth.createViewerAccount')}
          </button>
        </p>
      </div>

      {systemStatus.needsAdminBootstrap && (
        <div className="rounded-2xl border border-amber-500/35 bg-[#161412] p-6 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            <span>{t('auth.firstRunTitle')}</span>
          </div>
          <p className="text-xs text-[#C2C2D4] leading-relaxed">{t('auth.firstRunDesc')}</p>

          {adminError && (
            <p className="rounded-lg bg-rose-500/15 p-2.5 text-xs text-rose-200">{adminError}</p>
          )}

          <form onSubmit={handleBootstrapAdmin} className="space-y-3">
            <input
              type="text"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder={t('auth.adminFullName')}
              className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
            />
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder={t('auth.superAdminEmail')}
              className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
            />
            <input
              type="password"
              required
              minLength={8}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder={t('auth.strongPassword')}
              className="h-10 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-xl bg-[#F59E0B] text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 disabled:opacity-50"
            >
              {t('auth.initSuperAdmin')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function RegisterPage() {
  const { register, navigate, pendingReferralCode, referralConfig } = useApp();
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(pendingReferralCode || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (pendingReferralCode && !referralCode) {
      setReferralCode(pendingReferralCode);
    }
  }, [pendingReferralCode, referralCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await register(name.trim(), email.trim(), password, referralCode.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Registration failed');
      return;
    }
    navigate('home');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-[#262638] bg-[#13131C] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E11D48] text-white">
            <Play className="h-4 w-4 fill-current ml-0.5" />
          </span>
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              {t('common.createAccount')}
            </h1>
            <p className="text-xs text-[#9E9EB3]">{t('auth.standardRegistration')}</p>
          </div>
        </div>

        {pendingReferralCode && referralConfig.enabled && (
          <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            {t('auth.invitedViaCode')}{' '}
            <strong className="font-mono text-amber-300">{pendingReferralCode}</strong>{' '}
            {referralConfig.refereeBonusCoins > 0
              ? t('auth.welcomeBonusNote', { coins: referralConfig.refereeBonusCoins })
              : t('auth.friendEarnNote')}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.displayName')}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('auth.yourNamePlaceholder')}
                className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-10 pr-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.emailAddress')}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-10 pr-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.password')}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.passwordMinPlaceholder')}
                className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] pl-10 pr-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#C2C2D4]">
              {t('auth.referralCodeLabel')}
            </label>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="e.g. MP-8F3K9A2B"
              className="h-11 w-full rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3.5 font-mono text-sm uppercase text-white placeholder-[#6D6D84] focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-xl bg-[#E11D48] text-sm font-bold text-white hover:bg-[#BE123C] disabled:opacity-50 transition-colors"
          >
            {busy ? t('auth.creatingAccount') : t('common.createAccount')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#9E9EB3]">
          {t('auth.alreadyRegistered')}{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="font-semibold text-[#E11D48] hover:text-rose-400"
          >
            {t('common.signIn')}
          </button>
        </p>
      </div>
    </div>
  );
}

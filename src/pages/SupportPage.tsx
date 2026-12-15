import React from 'react';
import {
  Headphones,
  Mail,
  MessageCircle,
  ExternalLink,
  Clock,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { isValidMediaUrl } from '../utils/mediaSources';

export function SupportPage() {
  const { supportConfig, navigate } = useApp();
  const { t } = useLanguage();

  const links = [
    {
      label: t('support.telegramLabel'),
      href: supportConfig.telegramUrl,
      desc: t('support.telegramDesc'),
    },
    {
      label: t('support.whatsappLabel'),
      href: supportConfig.whatsappUrl,
      desc: t('support.whatsappDesc'),
    },
    {
      label: t('support.helpCenterLabel'),
      href: supportConfig.helpCenterUrl,
      desc: t('support.helpCenterDesc'),
    },
  ].filter((item) => item.href && isValidMediaUrl(item.href));

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div className="border-b border-[#222232] pb-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#E11D48]">
          <Headphones className="h-4 w-4" />
          <span>{t('support.kicker')}</span>
        </div>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
          {supportConfig.headline || t('support.defaultHeadline')}
        </h1>
        {supportConfig.hoursText && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-[#9E9EB3]">
            <Clock className="h-4 w-4 text-amber-400" />
            <span>{supportConfig.hoursText}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_300px]">
        {/* Contact Channels */}
        <div className="space-y-3">
          {supportConfig.email && (
            <a
              href={`mailto:${encodeURIComponent(supportConfig.email)}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#252536] bg-[#13131C] p-4 hover:border-[#3A3A54] transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E11D48]/15 text-[#E11D48]">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">{t('support.emailSupport')}</p>
                  <p className="text-xs text-[#A6A6BA]">{supportConfig.email}</p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-[#8E8EA6]" />
            </a>
          )}

          {links.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#252536] bg-[#13131C] p-4 hover:border-[#3A3A54] transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-[#F59E0B]">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">{item.label}</p>
                  <p className="text-xs text-[#9E9EB3]">{item.desc}</p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-[#8E8EA6]" />
            </a>
          ))}

          {!supportConfig.email && links.length === 0 && (
            <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-6 text-sm text-[#9E9EB3]">
              {t('support.notConfigured')}
            </div>
          )}

          <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-4 text-xs text-[#B8B8CC] flex items-start gap-3">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-white">{t('support.reminderTitle')}</p>
              <p className="leading-relaxed">
                {t('support.reminderPrefix')}{' '}
                <button
                  type="button"
                  onClick={() => navigate('vip')}
                  className="text-amber-300 underline"
                >
                  {t('common.vip')}
                </button>{' '}
                {t('support.reminderOr')}{' '}
                <button
                  type="button"
                  onClick={() => navigate('wallet')}
                  className="text-emerald-400 underline"
                >
                  {t('nav.moneyAndCoins')}
                </button>{' '}
                {t('support.reminderSuffix')}
              </p>
            </div>
          </div>
        </div>

        {/* Support QR Card */}
        <div className="rounded-2xl border border-[#252536] bg-[#13131C] p-5 text-center flex flex-col items-center justify-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <QrCode className="h-4 w-4" />
            <span>{supportConfig.supportQrLabel || t('support.scanForSupport')}</span>
          </div>

          {supportConfig.supportQrImageUrl ? (
            <div className="mt-4 rounded-2xl bg-white p-3">
              <img
                src={supportConfig.supportQrImageUrl}
                alt="Support QR Code"
                className="h-48 w-48 object-contain"
              />
            </div>
          ) : (
            <div className="mt-4 flex h-48 w-48 flex-col items-center justify-center rounded-2xl border border-dashed border-[#34344C] bg-[#0F0F17] p-4 text-center">
              <QrCode className="h-8 w-8 text-[#6E6E85]" />
              <p className="mt-2 text-xs text-[#8E8EA6]">
                {t('support.adminUploadQr')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

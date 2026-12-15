import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Megaphone, Sparkles, FastForward } from 'lucide-react';
import { AdCampaign, AdPlacement, SponsorPlacement } from '../types';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { isValidMediaUrl, resolveThumbnailUrl } from '../utils/mediaSources';

function getTodayCapKey(adId: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `mpdh_adcap_${adId}_${day}`;
}

function getDailyAdImpressions(adId: string): number {
  try {
    return Number(sessionStorage.getItem(getTodayCapKey(adId)) || '0');
  } catch {
    return 0;
  }
}

function incrementDailyAdImpressions(adId: string): void {
  try {
    const next = getDailyAdImpressions(adId) + 1;
    sessionStorage.setItem(getTodayCapKey(adId), String(next));
  } catch {
    // ignore storage errors
  }
}

export function selectEligibleAds(
  ads: AdCampaign[],
  placement: AdPlacement,
  customPlacementKey?: string
): AdCampaign[] {
  const now = Date.now();
  return ads.filter((ad) => {
    if (!ad.active) return false;
    if (ad.placement !== placement) return false;
    if (placement === 'custom' && customPlacementKey && ad.customPlacementKey !== customPlacementKey) {
      return false;
    }
    if (ad.startAt && Date.parse(ad.startAt) > now) return false;
    if (ad.endAt && Date.parse(ad.endAt) < now) return false;
    if (getDailyAdImpressions(ad.id) >= Math.max(1, ad.frequencyCapPerDay || 5)) return false;
    return isValidMediaUrl(ad.destinationUrl);
  });
}

export function AdPlacementSlot({
  placement,
  customPlacementKey,
  className = '',
}: {
  placement: AdPlacement;
  customPlacementKey?: string;
  className?: string;
}) {
  const { ads, trackAdImpression, trackAdClick } = useApp();
  const { t } = useLanguage();
  const [useBackup, setUseBackup] = useState(false);
  const trackedRef = useRef<string | null>(null);

  const eligible = useMemo(
    () => selectEligibleAds(ads, placement, customPlacementKey),
    [ads, placement, customPlacementKey]
  );

  const activeAd = eligible[0];

  useEffect(() => {
    if (!activeAd || trackedRef.current === activeAd.id) return;
    trackedRef.current = activeAd.id;
    incrementDailyAdImpressions(activeAd.id);
    trackAdImpression(activeAd.id);
  }, [activeAd, trackAdImpression]);

  if (!activeAd) return null;

  const targetUrl =
    useBackup && activeAd.backupUrl && isValidMediaUrl(activeAd.backupUrl)
      ? activeAd.backupUrl
      : activeAd.destinationUrl;

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-[#28283B] bg-[#13131C] p-3.5 sm:p-4 ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {activeAd.thumbnailUrl && (
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackAdClick(activeAd.id)}
            className="relative h-24 sm:h-20 w-full sm:w-36 shrink-0 overflow-hidden rounded-xl border border-[#2A2A3D] bg-black"
          >
            <img
              src={resolveThumbnailUrl(activeAd.thumbnailUrl)}
              alt={activeAd.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </a>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-300">
            <Megaphone className="h-3.5 w-3.5" />
            <span>{t('ads.sponsoredAd')}</span>
          </div>
          <p className="mt-1 font-display text-sm font-bold text-white truncate">{activeAd.name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <a
              href={targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackAdClick(activeAd.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#E11D48] px-3 text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              <span>{t('ads.visitOffer')}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            {activeAd.backupUrl && isValidMediaUrl(activeAd.backupUrl) && (
              <button
                type="button"
                onClick={() => setUseBackup((v) => !v)}
                className="text-[11px] text-[#9E9EB3] underline hover:text-white"
              >
                {useBackup ? t('ads.usePrimaryLink') : t('ads.backupUrl')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SponsorPlacementSlot({
  placement,
  videoId,
  className = '',
}: {
  placement: SponsorPlacement;
  videoId?: string;
  className?: string;
}) {
  const { sponsors, trackSponsorImpression, trackSponsorClick } = useApp();
  const { t } = useLanguage();
  const [useBackupIds, setUseBackupIds] = useState<Record<string, boolean>>({});
  const trackedSetRef = useRef<Set<string>>(new Set());

  const activeSponsors = useMemo(() => {
    const now = Date.now();
    return sponsors.filter((sp) => {
      if (!sp.active) return false;
      if (!sp.placements.includes(placement)) return false;
      if (sp.startAt && Date.parse(sp.startAt) > now) return false;
      if (sp.endAt && Date.parse(sp.endAt) < now) return false;
      if (videoId && sp.targetVideoIds.length > 0 && !sp.targetVideoIds.includes(videoId)) {
        return false;
      }
      return isValidMediaUrl(sp.destinationUrl);
    });
  }, [sponsors, placement, videoId]);

  useEffect(() => {
    for (const sp of activeSponsors) {
      if (!trackedSetRef.current.has(sp.id)) {
        trackedSetRef.current.add(sp.id);
        trackSponsorImpression(sp.id);
      }
    }
  }, [activeSponsors, trackSponsorImpression]);

  if (activeSponsors.length === 0) return null;

  return (
    <section className={`space-y-3 ${className}`}>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9898B0]">
        <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
        <span>{t('ads.officialPartners')}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {activeSponsors.map((sp) => {
          const backupActive = Boolean(useBackupIds[sp.id]);
          const href =
            backupActive && sp.backupUrl && isValidMediaUrl(sp.backupUrl)
              ? sp.backupUrl
              : sp.destinationUrl;
          return (
            <div
              key={sp.id}
              className="flex items-center gap-3.5 rounded-2xl border border-[#262638] bg-[#13131C] p-3.5"
            >
              {(sp.logoUrl || sp.thumbnailUrl) && (
                <img
                  src={resolveThumbnailUrl(sp.logoUrl || sp.thumbnailUrl)}
                  alt={sp.name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#2B2B3F] bg-[#0F0F16] object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-white truncate">{sp.name}</p>
                {sp.tagline && <p className="text-xs text-[#9E9EB3] line-clamp-1">{sp.tagline}</p>}
                <div className="mt-1.5 flex items-center gap-3">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackSponsorClick(sp.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-amber-300"
                  >
                    <span>{t('ads.learnMore')}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {sp.backupUrl && isValidMediaUrl(sp.backupUrl) && (
                    <button
                      type="button"
                      onClick={() =>
                        setUseBackupIds((prev) => ({ ...prev, [sp.id]: !prev[sp.id] }))
                      }
                      className="text-[11px] text-[#8E8EA6] underline hover:text-white"
                    >
                      {backupActive ? t('ads.primary') : t('ads.backupLink')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function VideoAdOverlay({
  ad,
  slotLabel,
  onComplete,
}: {
  ad: AdCampaign;
  slotLabel: 'Pre-Roll' | 'Mid-Roll' | 'Post-Roll';
  onComplete: () => void;
}) {
  const { trackAdImpression, trackAdClick } = useApp();
  const { t } = useLanguage();
  const [elapsed, setElapsed] = useState(0);
  const [useBackup, setUseBackup] = useState(false);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!trackedRef.current) {
      trackedRef.current = true;
      incrementDailyAdImpressions(ad.id);
      trackAdImpression(ad.id);
    }
  }, [ad.id, trackAdImpression]);

  useEffect(() => {
    const total = Math.max(3, ad.durationSeconds || 10);
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= total) {
          window.clearInterval(timer);
          onComplete();
          return total;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ad.durationSeconds, onComplete]);

  const total = Math.max(3, ad.durationSeconds || 10);
  const remaining = Math.max(0, total - elapsed);
  const skipLeft = Math.max(0, (ad.skipDelaySeconds ?? 5) - elapsed);
  const href =
    useBackup && ad.backupUrl && isValidMediaUrl(ad.backupUrl) ? ad.backupUrl : ad.destinationUrl;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-amber-500/40 bg-black shadow-2xl">
      {ad.mediaUrl && isValidMediaUrl(ad.mediaUrl) ? (
        <video
          src={ad.mediaUrl}
          poster={resolveThumbnailUrl(ad.thumbnailUrl)}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-contain bg-black"
        />
      ) : (
        <img
          src={resolveThumbnailUrl(ad.thumbnailUrl)}
          alt={ad.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-85"
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/60" />

      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-lg bg-black/80 px-3 py-1.5 text-xs text-amber-300 backdrop-blur-sm">
        <Megaphone className="h-3.5 w-3.5" />
        <span className="font-semibold">
          {t('ads.slotAd', { slot: slotLabel, seconds: remaining })}
        </span>
      </div>

      <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold text-white">{ad.name}</p>
          <div className="mt-2 flex items-center gap-3">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackAdClick(ad.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400"
            >
              <span>{t('ads.visitAdvertiser')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {ad.backupUrl && isValidMediaUrl(ad.backupUrl) && (
              <button
                type="button"
                onClick={() => setUseBackup((v) => !v)}
                className="text-xs text-white/80 underline"
              >
                {useBackup ? t('ads.primaryUrl') : t('ads.backupUrl')}
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={skipLeft > 0}
          onClick={onComplete}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-black/80 px-4 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-60"
        >
          <FastForward className="h-3.5 w-3.5" />
          <span>{skipLeft > 0 ? t('ads.skipIn', { seconds: skipLeft }) : t('ads.skipAd')}</span>
        </button>
      </div>
    </div>
  );
}

import React from 'react';
import { BookmarkPlus, Play, Layers } from 'lucide-react';
import { VideoItem } from '../types';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatDuration, getEpisodeCount } from '../data/seedData';
import { MediaPoster } from './MediaPoster';
import { AccessBadge } from './AccessBadge';

interface VideoCardProps {
  video: VideoItem;
  variant?: 'grid' | 'compact';
  progressPercent?: number;
  episodeLabel?: string;
  onSelect?: () => void;
}

export function VideoCard({
  video,
  variant = 'grid',
  progressPercent,
  episodeLabel,
  onSelect,
}: VideoCardProps) {
  const { navigate, categories, openPlaylistModal, isContentUnlocked } = useApp();
  const { t, getCategoryName, formatViews } = useLanguage();

  const category = categories.find((c) => c.id === video.categoryId);
  const episodeCount = getEpisodeCount(video);
  const unlocked = isContentUnlocked(video.id);

  const handleOpen = () => {
    if (onSelect) {
      onSelect();
      return;
    }
    if (video.type === 'short') {
      navigate('shorts', { shortId: video.id });
    } else {
      navigate('watch', { videoId: video.id });
    }
  };

  if (variant === 'compact') {
    return (
      <div
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        className="group flex gap-3 rounded-lg p-1.5 transition-colors duration-150 hover:bg-[#191924] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
      >
        <div className="relative w-40 shrink-0 overflow-hidden rounded-md border border-[#262635]">
          <MediaPoster
            src={video.thumbnailUrl}
            alt={video.title}
            title={video.title}
            gradient={video.posterGradient}
            crop={video.thumbnailCrop}
          />
          <div className="absolute left-1.5 top-1.5">
            <AccessBadge isVip={video.isVip} unlocked={video.isVip && unlocked} />
          </div>
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
            {formatDuration(video.durationSeconds)}
          </span>
          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
              <div
                className="h-full bg-[#E11D48]"
                style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
              />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <h3 className="font-display text-sm font-semibold leading-snug text-[#F4F4F6] line-clamp-2 group-hover:text-white">
            {video.title}
          </h3>
          {episodeLabel && (
            <p className="mt-1 text-xs font-medium text-[#E11D48] truncate">{episodeLabel}</p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#9E9EB3]">
            <span className="truncate">{video.studioName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatViews(video.views)}</span>
          </div>
          {video.type === 'drama' && episodeCount > 0 && (
            <p className="mt-0.5 text-xs text-[#7E7E94] tabular-nums">
              {video.seasons?.length}{' '}
              {video.seasons?.length === 1 ? t('common.seasonSingular') : t('common.seasonPlural')} ·{' '}
              {episodeCount}{' '}
              {episodeCount === 1 ? t('common.episodeSingular') : t('common.episodePlural')}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <article className="group flex flex-col">
      <div
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        className="relative overflow-hidden rounded-xl border border-[#242433] bg-[#14141C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
      >
        <MediaPoster
          src={video.thumbnailUrl}
          alt={video.title}
          title={video.title}
          gradient={video.posterGradient}
          crop={video.thumbnailCrop}
        />

        {/* Subtle bottom scrim for duration & episode readability */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        {/* Hover play center affordance */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E11D48] text-white shadow-lg shadow-black/40 transition-transform duration-200 group-hover:scale-105">
            <Play className="h-5 w-5 fill-current ml-0.5" />
          </div>
        </div>

        {/* Top-left Access Label */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <AccessBadge
            isVip={video.isVip}
            unlocked={video.isVip && unlocked}
            coinPrice={video.isVip && !unlocked ? video.coinPrice : undefined}
          />
        </div>

        {/* Top-right quick playlist save button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openPlaylistModal(video.id);
          }}
          aria-label={t('home.saveToPlaylist')}
          title={t('home.saveToPlaylist')}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg bg-black/75 text-white/90 backdrop-blur-sm opacity-90 sm:opacity-0 transition-all duration-150 hover:bg-[#E11D48] hover:text-white group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <BookmarkPlus className="h-4 w-4" />
        </button>

        {/* Bottom-left Drama Season/Episode info */}
        {video.type === 'drama' && episodeCount > 0 && (
          <span className="absolute bottom-2 left-2.5 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-sm tabular-nums">
            <Layers className="h-3 w-3 text-[#E11D48]" />
            <span>{episodeCount} {t('common.epsShort')}</span>
          </span>
        )}

        {/* Bottom-right Duration */}
        <span className="absolute bottom-2 right-2.5 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
          {formatDuration(video.durationSeconds)}
        </span>

        {/* Watch Progress Bar */}
        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/25">
            <div
              className="h-full bg-[#E11D48]"
              style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
            />
          </div>
        )}
      </div>

      {/* Card Body: Clean Unboxed Metadata */}
      <div className="mt-3 flex gap-3 px-0.5">
        <div
          aria-hidden="true"
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C1C27] border border-[#2A2A3B] font-display text-xs font-bold text-[#E11D48]"
        >
          {video.studioName
            .split(' ')
            .slice(0, 2)
            .map((w) => w[0])
            .join('')}
        </div>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={handleOpen}
            className="text-left font-display text-[15px] font-semibold leading-snug text-[#F4F4F6] line-clamp-2 hover:text-white transition-colors"
          >
            {video.title}
          </button>
          <p className="mt-1 text-xs text-[#9E9EB3] truncate">
            {video.studioName}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#808096] tabular-nums">
            <span>{category ? getCategoryName(category) : t('common.drama')}</span>
            <span aria-hidden="true">·</span>
            <span>{formatViews(video.views)}</span>
            <span aria-hidden="true">·</span>
            <span>{video.releaseYear}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-400 font-medium">{video.rating.toFixed(1)} ★</span>
          </div>
        </div>
      </div>
    </article>
  );
}

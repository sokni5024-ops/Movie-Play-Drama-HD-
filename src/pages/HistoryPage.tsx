import React, { useMemo, useState } from 'react';
import { History, Trash2, Search, Play, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { MediaPoster } from '../components/MediaPoster';
import { formatDuration } from '../data/seedData';

export function HistoryPage() {
  const { history, videos, navigate, removeHistoryItem, clearHistory } = useApp();
  const { t, formatRelativeDate } = useLanguage();
  const [filterText, setFilterText] = useState('');

  const items = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return history
      .map((entry) => {
        const video = videos.find((v) => v.id === entry.videoId);
        if (!video) return null;
        let epLabel = '';
        if (entry.episodeId && video.seasons) {
          for (const s of video.seasons) {
            const ep = s.episodes.find((e) => e.id === entry.episodeId);
            if (ep) {
              epLabel = `${t('watch.seasonLabel', { num: s.seasonNumber })} · ${t('common.episodeSingular')} ${ep.episodeNumber}: ${ep.title}`;
              break;
            }
          }
        }
        if (
          q &&
          !video.title.toLowerCase().includes(q) &&
          !epLabel.toLowerCase().includes(q) &&
          !video.studioName.toLowerCase().includes(q)
        ) {
          return null;
        }
        const percent = Math.min(
          100,
          Math.round((entry.progressSeconds / Math.max(1, entry.durationSeconds)) * 100)
        );
        return { entry, video, epLabel, percent };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [history, videos, filterText, t]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#222232] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#E11D48]">
            <History className="h-4 w-4" />
            <span>{t('history.personalLibrary')}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            {t('nav.watchHistory')}
          </h1>
          <p className="mt-1 text-sm text-[#9898B0] tabular-nums">
            {t('history.sessionsRecorded', {
              count: history.length,
              unit:
                history.length === 1
                  ? t('history.sessionSingular')
                  : t('history.sessionPlural'),
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E7E94]" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={t('history.filterPlaceholder')}
              className="h-10 w-48 sm:w-56 rounded-xl border border-[#2B2B3F] bg-[#14141C] pl-9 pr-3 text-xs text-white placeholder-[#787890] focus:border-[#E11D48] focus:outline-none"
            />
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('common.clearAll')}</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#242434] bg-[#13131C] px-6 py-16 text-center">
          <History className="mx-auto h-9 w-9 text-[#6E6E85]" />
          <h2 className="mt-3 font-display text-lg font-semibold text-white">
            {history.length === 0 ? t('history.emptyTitle') : t('history.noMatchTitle')}
          </h2>
          <p className="mt-1 text-sm text-[#8F8FA6]">
            {history.length === 0 ? t('history.emptyDesc') : t('history.tryDifferentTerm')}
          </p>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="mt-5 rounded-xl bg-[#E11D48] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            {t('history.browseCatalog')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ entry, video, epLabel, percent }) => (
            <div
              key={entry.id}
              className="group flex flex-col sm:flex-row gap-4 rounded-2xl border border-[#242434] bg-[#13131C] p-3 hover:border-[#34344B] transition-colors"
            >
              <button
                type="button"
                onClick={() =>
                  navigate('watch', { videoId: video.id, episodeId: entry.episodeId })
                }
                className="relative w-full sm:w-56 shrink-0 overflow-hidden rounded-xl bg-black"
              >
                <MediaPoster
                  src={video.thumbnailUrl}
                  alt={video.title}
                  title={video.title}
                  gradient={video.posterGradient}
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E11D48] text-white">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[11px] text-white tabular-nums">
                  {formatDuration(entry.progressSeconds)} / {formatDuration(entry.durationSeconds)}
                </span>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                  <div className="h-full bg-[#E11D48]" style={{ width: `${Math.max(4, percent)}%` }} />
                </div>
              </button>

              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate('watch', { videoId: video.id, episodeId: entry.episodeId })
                      }
                      className="text-left font-display text-base font-bold text-white hover:text-[#E11D48] transition-colors line-clamp-1"
                    >
                      {video.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHistoryItem(entry.id)}
                      aria-label={t('common.remove')}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8F8FA6] hover:bg-[#1E1E2C] hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {epLabel && (
                    <p className="mt-1 text-xs font-semibold text-[#E11D48]">{epLabel}</p>
                  )}

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#9898B0] tabular-nums">
                    <span>{video.studioName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('history.watched', { date: formatRelativeDate(entry.watchedAt) })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('history.complete', { percent })}</span>
                  </div>
                </div>

                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      navigate('watch', { videoId: video.id, episodeId: entry.episodeId })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D1D2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{t('history.resumeWatching')}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

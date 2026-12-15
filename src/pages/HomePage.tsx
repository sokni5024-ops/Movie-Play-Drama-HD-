import React, { useMemo, useState } from 'react';
import { Play, BookmarkPlus, Clapperboard, ChevronRight, Layers, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { VideoCard } from '../components/VideoCard';
import { MediaPoster } from '../components/MediaPoster';
import { AccessBadge } from '../components/AccessBadge';
import { AdPlacementSlot, SponsorPlacementSlot } from '../components/AdAndSponsorSlots';
import { getEpisodeCount } from '../data/seedData';
import {
  NAV_CATEGORIES,
  matchesNavCategory,
  type NavCategoryKey,
} from '../utils/categories';

export function HomePage() {
  const {
    publishedVideos: videos,
    categories,
    history,
    navigate,
    openPlaylistModal,
    isContentUnlocked,
    can,
  } = useApp();

  const { t, getCategoryName, formatViews } = useLanguage();

  const [selectedCategoryKey, setSelectedCategoryKey] = useState<NavCategoryKey>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'vip'>('all');

  const standardVideos = useMemo(
    () => videos.filter((v) => v.type !== 'short'),
    [videos]
  );

  const shortVideos = useMemo(
    () => videos.filter((v) => v.type === 'short'),
    [videos]
  );

  const featuredVideo = useMemo(
    () => standardVideos.find((v) => v.isFeatured) || standardVideos[0],
    [standardVideos]
  );

  const filteredVideos = useMemo(() => {
    return standardVideos.filter((v) => {
      if (!matchesNavCategory(v, selectedCategoryKey, categories)) {
        return false;
      }
      if (accessFilter === 'free' && v.isVip) return false;
      if (accessFilter === 'vip' && !v.isVip) return false;
      return true;
    });
  }, [standardVideos, selectedCategoryKey, categories, accessFilter]);

  const continueWatching = useMemo(() => {
    return history
      .slice(0, 4)
      .map((item) => {
        const video = videos.find((v) => v.id === item.videoId);
        if (!video) return null;
        let epLabel: string | undefined;
        if (item.episodeId && video.seasons) {
          for (const s of video.seasons) {
            const ep = s.episodes.find((e) => e.id === item.episodeId);
            if (ep) {
              epLabel = `S${s.seasonNumber} E${ep.episodeNumber} · ${ep.title}`;
              break;
            }
          }
        }
        return {
          item,
          video,
          epLabel,
          percent: Math.round((item.progressSeconds / Math.max(1, item.durationSeconds)) * 100),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [history, videos]);

  const activeNavCategory =
    NAV_CATEGORIES.find((c) => c.key === selectedCategoryKey) || NAV_CATEGORIES[0];
  const featuredCategory = categories.find((c) => c.id === featuredVideo?.categoryId);
  const featuredEpisodes = featuredVideo ? getEpisodeCount(featuredVideo) : 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-8">
      {/* Category & Access Interactive Filter Bar (EXACTLY 5 Canonical Categories) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={t('nav.categories')}
          data-testid="category-nav-bar"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0"
        >
          {NAV_CATEGORIES.map((cat) => {
            const active = selectedCategoryKey === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-category-key={cat.key}
                onClick={() => setSelectedCategoryKey(cat.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0B0B0F]'
                    : 'bg-[#181822] text-[#C2C2D4] hover:bg-[#232333] hover:text-white'
                }`}
              >
                {t(cat.translationKey)}
              </button>
            );
          })}
        </div>

        {/* Free / VIP Segmented Filter */}
        <div
          role="group"
          aria-label={t('home.accessFilterAria')}
          className="inline-flex items-center self-start rounded-lg border border-[#262636] bg-[#14141C] p-1 shrink-0"
        >
          {(['all', 'free', 'vip'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setAccessFilter(mode)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                accessFilter === mode
                  ? mode === 'vip'
                    ? 'bg-[#F59E0B] text-[#0B0B0F]'
                    : 'bg-[#E11D48] text-white'
                  : 'text-[#9E9EB3] hover:text-white'
              }`}
            >
              {mode === 'all' ? t('common.all') : mode === 'free' ? t('common.free') : t('common.vip')}
            </button>
          ))}
        </div>
      </div>

      {/* Dominant Featured Hero Spotlight (shown when viewing All Titles) */}
      {featuredVideo && selectedCategoryKey === 'all' && accessFilter === 'all' && (
        <section
          aria-label={t('home.featuredPremiere')}
          className="relative overflow-hidden rounded-2xl border border-[#252536] bg-[#14141C]"
        >
          <div className="relative h-[340px] sm:h-[400px] lg:h-[440px] w-full">
            <MediaPoster
              src={featuredVideo.backdropUrl || featuredVideo.thumbnailUrl}
              alt={featuredVideo.title}
              title={featuredVideo.title}
              gradient={featuredVideo.posterGradient}
              aspect="none"
              crop={featuredVideo.thumbnailCrop}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-[#0B0B0F]/65 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0F]/95 via-[#0B0B0F]/55 to-transparent" />

            <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8 lg:p-10">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <AccessBadge
                    isVip={featuredVideo.isVip}
                    unlocked={featuredVideo.isVip && isContentUnlocked(featuredVideo.id)}
                    size="md"
                  />
                  <span className="text-xs font-medium text-[#D6D6E3]">
                    {t('home.featuredPremiere')}
                    {featuredCategory ? ` · ${getCategoryName(featuredCategory)}` : ''}
                    {featuredEpisodes > 0
                      ? ` · ${featuredEpisodes} ${
                          featuredEpisodes === 1
                            ? t('common.episodeSingular')
                            : t('common.episodePlural')
                        }`
                      : ''}
                  </span>
                </div>

                <h1 className="mt-3 font-display text-2xl sm:text-4xl lg:text-[42px] font-bold leading-[1.1] tracking-tight text-white text-balance">
                  {featuredVideo.title}
                </h1>

                <p className="mt-3 max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#CFCFE0] line-clamp-2 sm:line-clamp-3">
                  {featuredVideo.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-[#A5A5BA] tabular-nums">
                  <span>{featuredVideo.studioName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredVideo.releaseYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatViews(featuredVideo.views)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-400">
                    {featuredVideo.rating.toFixed(1)} ★
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('watch', { videoId: featuredVideo.id })}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#E11D48] px-6 text-sm font-semibold text-white shadow-lg shadow-rose-950/40 hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{t('home.watchNow')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openPlaylistModal(featuredVideo.id)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#34344A] bg-[#161622]/85 px-5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-[#222234] transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                    <span>{t('home.saveToPlaylist')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Continue Watching Shelf */}
      {continueWatching.length > 0 && selectedCategoryKey === 'all' && accessFilter === 'all' && (
        <section aria-labelledby="continue-watching-heading">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#E11D48]" />
              <h2 id="continue-watching-heading" className="font-display text-lg font-bold text-white">
                {t('home.continueWatching')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('history')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1B5] hover:text-white transition-colors"
            >
              <span>{t('home.fullHistory')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {continueWatching.map(({ item, video, epLabel, percent }) => (
              <VideoCard
                key={item.id}
                video={video}
                progressPercent={percent}
                episodeLabel={epLabel}
                onSelect={() =>
                  navigate('watch', { videoId: video.id, episodeId: item.episodeId })
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Home Sponsored Banner & Partners */}
      <AdPlacementSlot placement="home" />
      <SponsorPlacementSlot placement="home" />

      {/* Main Video Grid */}
      <section aria-labelledby="catalog-grid-heading">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 id="catalog-grid-heading" className="font-display text-lg sm:text-xl font-bold text-white">
              {selectedCategoryKey === 'all'
                ? t('home.trendingHeading')
                : t(activeNavCategory.translationKey)}
            </h2>
            <p className="mt-0.5 text-xs text-[#8F8FA6] tabular-nums">
              {t('home.availableInHd', {
                count: filteredVideos.length,
                unit:
                  filteredVideos.length === 1
                    ? t('common.titleSingular')
                    : t('common.titlePlural'),
              })}
            </p>
          </div>
          {selectedCategoryKey !== 'all' && (
            <button
              type="button"
              onClick={() => navigate('category', { categorySlug: activeNavCategory.slug })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:text-rose-400"
            >
              <span>{t('home.openCategoryPage')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {filteredVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242433] bg-[#13131B] px-6 py-16 text-center">
            <Layers className="h-9 w-9 text-[#E11D48]" />
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              {standardVideos.length === 0
                ? t('home.emptyCatalogTitle')
                : t('home.noFilterMatchTitle')}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-[#8F8FA6]">
              {standardVideos.length === 0
                ? t('home.emptyCatalogDesc')
                : t('home.noFilterMatchDesc')}
            </p>
            {standardVideos.length === 0 ? (
              can('manage_videos') && (
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="mt-5 rounded-xl bg-[#E11D48] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                >
                  {t('home.openAdminAddVideo')}
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryKey('all');
                  setAccessFilter('all');
                }}
                className="mt-4 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
              >
                {t('home.resetFilters')}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVideos.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        )}
      </section>

      {/* Vertical Shorts Spotlight Strip */}
      {shortVideos.length > 0 && (
        <section aria-labelledby="shorts-strip-heading" className="border-t border-[#1F1F2D] pt-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-5 w-5 text-[#E11D48]" />
              <h2 id="shorts-strip-heading" className="font-display text-lg sm:text-xl font-bold text-white">
                {t('home.dramaShorts')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('shorts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:text-rose-400"
            >
              <span>{t('home.watchVerticalFeed')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shortVideos.slice(0, 4).map((short) => (
              <button
                key={short.id}
                type="button"
                onClick={() => navigate('shorts', { shortId: short.id })}
                className="group relative overflow-hidden rounded-xl border border-[#262636] bg-[#14141C] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
              >
                <MediaPoster
                  src={short.thumbnailUrl}
                  alt={short.title}
                  title={short.title}
                  gradient={short.posterGradient}
                  aspect="vertical"
                  crop={short.thumbnailCrop}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <p className="font-display text-sm font-semibold leading-snug text-white line-clamp-2">
                    {short.title}
                  </p>
                  <p className="mt-1 text-xs text-white/75 tabular-nums">
                    {formatViews(short.views)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

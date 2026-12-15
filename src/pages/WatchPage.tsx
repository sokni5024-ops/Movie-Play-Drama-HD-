import React, { useMemo, useState } from 'react';
import {
  Heart,
  BookmarkPlus,
  Share2,
  Crown,
  ChevronDown,
  ChevronUp,
  Play,
  Lock,
  Send,
  Layers,
  Coins,
  ArrowLeft,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { CustomVideoPlayer } from '../components/CustomVideoPlayer';
import { AccessBadge } from '../components/AccessBadge';
import { VideoCard } from '../components/VideoCard';
import { MediaPoster } from '../components/MediaPoster';
import {
  AdPlacementSlot,
  SponsorPlacementSlot,
  VideoAdOverlay,
  selectEligibleAds,
} from '../components/AdAndSponsorSlots';
import { formatDuration } from '../data/seedData';
import { getOrderedPlayableSources, resolveThumbnailUrl } from '../utils/mediaSources';
import { AdCampaign, Episode } from '../types';

export function WatchPage() {
  const {
    videos,
    publishedVideos,
    categories,
    ads,
    route,
    navigate,
    currentUser,
    can,
    history,
    comments,
    toggleLike,
    openPlaylistModal,
    addComment,
    deleteComment,
    recordHistory,
    recordPlaybackError,
    trackVideoView,
    isContentUnlocked,
    unlockContentWithCoins,
    showToast,
  } = useApp();
  const { t, getCategoryName, formatViews, formatRelativeDate } = useLanguage();

  const canPreviewDrafts = can('manage_videos');
  const visibleCatalog = canPreviewDrafts ? videos : publishedVideos;

  const video = useMemo(
    () =>
      visibleCatalog.find((v) => v.id === route.params.videoId) ||
      visibleCatalog.find((v) => v.type !== 'short') ||
      visibleCatalog[0],
    [visibleCatalog, route.params.videoId]
  );

  // Determine initial season & episode for multi-season dramas
  const activeEpisodeContext = useMemo(() => {
    if (!video || !video.seasons || video.seasons.length === 0) {
      return { seasonNumber: 1, episode: null as Episode | null };
    }
    if (route.params.episodeId) {
      for (const s of video.seasons) {
        const found = s.episodes.find((e) => e.id === route.params.episodeId);
        if (found) return { seasonNumber: s.seasonNumber, episode: found };
      }
    }
    const firstSeason = video.seasons[0];
    return {
      seasonNumber: firstSeason.seasonNumber,
      episode: firstSeason.episodes[0] || null,
    };
  }, [video, route.params.episodeId]);

  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(activeEpisodeContext.seasonNumber);
  const [descExpanded, setDescExpanded] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [activeVideoAd, setActiveVideoAd] = useState<{
    ad: AdCampaign;
    slotLabel: 'Pre-Roll' | 'Mid-Roll' | 'Post-Roll';
  } | null>(null);
  const midRollTriggeredRef = React.useRef<boolean>(false);
  const postRollTriggeredRef = React.useRef<boolean>(false);
  const viewTrackedIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    setSelectedSeasonNum(activeEpisodeContext.seasonNumber);
  }, [activeEpisodeContext.seasonNumber, video?.id]);

  React.useEffect(() => {
    if (!video || viewTrackedIdRef.current === video.id) return;
    viewTrackedIdRef.current = video.id;
    trackVideoView(video.id);
  }, [video, trackVideoView]);

  React.useEffect(() => {
    midRollTriggeredRef.current = false;
    postRollTriggeredRef.current = false;
    if (!video || currentUser?.isVip) {
      setActiveVideoAd(null);
      return;
    }
    const preRolls = selectEligibleAds(ads, 'pre_roll');
    if (preRolls.length > 0) {
      setActiveVideoAd({ ad: preRolls[0], slotLabel: 'Pre-Roll' });
    } else {
      setActiveVideoAd(null);
    }
  }, [video?.id, activeEpisodeContext.episode?.id, currentUser?.isVip]);

  if (!video) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-xl font-bold text-white">{t('watch.unavailableTitle')}</h1>
        <p className="mt-2 text-sm text-[#9898B0]">{t('watch.unavailableDesc')}</p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="mt-4 rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-semibold text-white"
        >
          {t('common.backToHome')}
        </button>
      </div>
    );
  }

  const activeEpisode = activeEpisodeContext.episode;
  const activeSeason = video.seasons?.find((s) => s.seasonNumber === selectedSeasonNum) || video.seasons?.[0];

  const allEpisodes = useMemo(() => {
    if (!video.seasons) return [];
    return video.seasons.flatMap((s) =>
      s.episodes.map((ep) => ({ seasonNumber: s.seasonNumber, episode: ep }))
    );
  }, [video.seasons]);

  const currentEpIndex = activeEpisode
    ? allEpisodes.findIndex((item) => item.episode.id === activeEpisode.id)
    : -1;
  const nextEpEntry = currentEpIndex >= 0 && currentEpIndex < allEpisodes.length - 1
    ? allEpisodes[currentEpIndex + 1]
    : null;

  const itemIsVip = activeEpisode ? activeEpisode.isVip : video.isVip;
  const itemCoinPrice = activeEpisode ? activeEpisode.coinPrice || video.coinPrice || 30 : video.coinPrice || 40;
  const targetUnlockId = activeEpisode ? activeEpisode.id : video.id;
  const unlocked = isContentUnlocked(video.id, activeEpisode?.id);
  const isLockedVip = itemIsVip && !unlocked;

  const playableSources = useMemo(
    () =>
      getOrderedPlayableSources(
        activeEpisode ? activeEpisode.sources : video.sources,
        activeEpisode ? activeEpisode.videoUrl : video.videoUrl
      ),
    [activeEpisode, video.sources, video.videoUrl]
  );

  const savedHistoryEntry = history.find(
    (h) => h.videoId === video.id && h.episodeId === activeEpisode?.id
  );

  const category = categories.find((c) => c.id === video.categoryId);
  const isLiked = currentUser?.likedIds.includes(video.id) ?? false;
  const videoComments = comments.filter((c) => c.videoId === video.id);

  const relatedVideos = useMemo(
    () =>
      publishedVideos
        .filter((v) => v.id !== video.id && v.type !== 'short')
        .sort((a, b) => (a.categoryId === video.categoryId ? -1 : 1) - (b.categoryId === video.categoryId ? -1 : 1))
        .slice(0, 6),
    [publishedVideos, video.id, video.categoryId]
  );

  const handleUnlockCurrent = () => {
    const label = activeEpisode
      ? `${video.title} — S${activeEpisodeContext.seasonNumber} E${activeEpisode.episodeNumber}`
      : video.title;
    unlockContentWithCoins(targetUnlockId, label, itemCoinPrice);
  };

  const handleShare = () => {
    const url = `${window.location.origin}/#watch/${video.slug}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(t('watch.linkCopied'));
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    addComment(video.id, commentInput);
    setCommentInput('');
  };

  const playerTitle = video.title;
  const playerSubtitle = activeEpisode
    ? `Season ${activeEpisodeContext.seasonNumber} · Episode ${activeEpisode.episodeNumber}: ${activeEpisode.title}`
    : `${video.studioName} · ${video.releaseYear}`;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Subtle back breadcrumb */}
      <div className="mb-3 flex items-center gap-2 text-xs text-[#9898B0]">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="inline-flex items-center gap-1 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t('nav.home')}</span>
        </button>
        <span aria-hidden="true">/</span>
        {category && (
          <>
            <button
              type="button"
              onClick={() => navigate('category', { categorySlug: category.slug })}
              className="hover:text-white transition-colors"
            >
              {getCategoryName(category)}
            </button>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="truncate text-[#D6D6E3]">{video.title}</span>
      </div>

      {/* Main 2-Column Watch Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Left Column: Player, Details, Comments */}
        <div className="min-w-0 space-y-5">
          {!video.isPublished && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200">
              {t('watch.draftPreview')}
            </div>
          )}

          {activeVideoAd ? (
            <VideoAdOverlay
              ad={activeVideoAd.ad}
              slotLabel={activeVideoAd.slotLabel}
              onComplete={() => {
                const finishedSlot = activeVideoAd.slotLabel;
                setActiveVideoAd(null);
                if (finishedSlot === 'Post-Roll' && autoPlayNext && nextEpEntry) {
                  navigate('watch', { videoId: video.id, episodeId: nextEpEntry.episode.id });
                }
              }}
            />
          ) : (
            <CustomVideoPlayer
              sources={playableSources}
              poster={resolveThumbnailUrl(activeEpisode?.thumbnailUrl || video.backdropUrl || video.thumbnailUrl)}
              title={playerTitle}
              subtitle={playerSubtitle}
              preferredAspect={video.type === 'short' ? '9:16' : video.thumbnailCrop?.aspect}
              fallbackDuration={activeEpisode ? activeEpisode.durationSeconds : video.durationSeconds}
              initialTime={savedHistoryEntry?.progressSeconds || 0}
              isLockedVip={isLockedVip}
              coinPrice={itemCoinPrice}
              userCoinBalance={currentUser?.coinBalance ?? 0}
              isSignedIn={Boolean(currentUser)}
              hasNextEpisode={Boolean(nextEpEntry)}
              onNextEpisode={
                autoPlayNext && nextEpEntry
                  ? () => navigate('watch', { videoId: video.id, episodeId: nextEpEntry.episode.id })
                  : undefined
              }
              onEnded={() => {
                if (!currentUser?.isVip && !postRollTriggeredRef.current) {
                  const postRolls = selectEligibleAds(ads, 'post_roll');
                  if (postRolls.length > 0) {
                    postRollTriggeredRef.current = true;
                    setActiveVideoAd({ ad: postRolls[0], slotLabel: 'Post-Roll' });
                    return;
                  }
                }
                if (autoPlayNext && nextEpEntry) {
                  navigate('watch', { videoId: video.id, episodeId: nextEpEntry.episode.id });
                }
              }}
              onUnlockWithCoins={handleUnlockCurrent}
              onGoToVip={() => navigate('vip')}
              onGoToWallet={() => navigate('wallet')}
              onProgress={(curr, dur) => {
                recordHistory(video.id, curr, dur, activeEpisode?.id);
                if (
                  !currentUser?.isVip &&
                  !midRollTriggeredRef.current &&
                  dur > 30 &&
                  curr / dur >= 0.5
                ) {
                  const midRolls = selectEligibleAds(ads, 'mid_roll');
                  if (midRolls.length > 0) {
                    midRollTriggeredRef.current = true;
                    setActiveVideoAd({ ad: midRolls[0], slotLabel: 'Mid-Roll' });
                  }
                }
              }}
              onPlaybackError={(src, code, msg) =>
                recordPlaybackError({
                  videoId: video.id,
                  episodeId: activeEpisode?.id,
                  sourceId: src.id,
                  sourceLabel: src.label,
                  provider: src.provider,
                  errorCode: code,
                  errorMessage: msg,
                })
              }
            />
          )}

          <AdPlacementSlot placement="video_page" />
          <SponsorPlacementSlot placement="video_page" videoId={video.id} />

          {/* Title & Primary Actions */}
          <div className="flex flex-col gap-4 border-b border-[#222232] pb-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AccessBadge
                    isVip={itemIsVip}
                    unlocked={itemIsVip && unlocked}
                    coinPrice={isLockedVip ? itemCoinPrice : undefined}
                    size="md"
                  />
                  {video.releaseDate && (
                    <span className="font-mono text-xs text-[#8E8EA6] tabular-nums">
                      {t('watch.released', { date: video.releaseDate })}
                    </span>
                  )}
                  {activeEpisode && (
                    <span className="font-mono text-xs font-semibold text-[#E11D48]">
                      S{activeEpisodeContext.seasonNumber} · E{activeEpisode.episodeNumber}
                    </span>
                  )}
                </div>
                <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold text-white leading-tight text-balance">
                  {video.title}
                  {activeEpisode ? ` — ${activeEpisode.title}` : ''}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9E9EB3] tabular-nums">
                  <span className="font-medium text-[#D6D6E3]">{video.studioName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatViews(video.views)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{video.releaseYear}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-400">{video.rating.toFixed(1)} ★</span>
                </div>
              </div>
            </div>

            {/* Action Buttons Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleLike(video.id)}
                className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors tabular-nums ${
                  isLiked
                    ? 'border-[#E11D48] bg-[#E11D48]/15 text-[#E11D48]'
                    : 'border-[#2A2A3D] bg-[#161621] text-[#E2E2EC] hover:bg-[#1F1F2E]'
                }`}
              >
                <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
                <span>{video.likes.toLocaleString()}</span>
              </button>

              <button
                type="button"
                onClick={() => openPlaylistModal(video.id)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2A2A3D] bg-[#161621] px-4 text-xs font-semibold text-[#E2E2EC] hover:bg-[#1F1F2E] transition-colors"
              >
                <BookmarkPlus className="h-4 w-4" />
                <span>{t('home.saveToPlaylist')}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2A2A3D] bg-[#161621] px-4 text-xs font-semibold text-[#E2E2EC] hover:bg-[#1F1F2E] transition-colors"
              >
                <Share2 className="h-4 w-4" />
                <span>{t('common.share')}</span>
              </button>

              {isLockedVip && (
                <button
                  type="button"
                  onClick={handleUnlockCurrent}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400 transition-colors ml-auto"
                >
                  <Coins className="h-4 w-4" />
                  <span>{t('watch.unlockNow', { coins: itemCoinPrice })}</span>
                </button>
              )}
            </div>
          </div>

          {/* Synopsis & Cast Card */}
          <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9E9EB3]">
              <span className="font-semibold text-white">{t('watch.synopsis')}</span>
              {category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getCategoryName(category)}</span>
                </>
              )}
              {video.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{video.tags.join(' / ')}</span>
                </>
              )}
            </div>

            <p
              className={`mt-2.5 text-sm leading-relaxed text-[#D4D4E0] ${
                descExpanded ? '' : 'line-clamp-3'
              }`}
            >
              {activeEpisode ? activeEpisode.synopsis : video.description}
              {activeEpisode && (
                <span className="block mt-2 text-[#9E9EB3]">
                  {t('watch.seriesOverview')} {video.description}
                </span>
              )}
            </p>

            {video.cast.length > 0 && (
              <p className="mt-3 text-xs text-[#9898B0]">
                <span className="font-semibold text-[#D6D6E3]">{t('watch.starring')} </span>
                {video.cast.join(', ')}
              </p>
            )}

            <button
              type="button"
              onClick={() => setDescExpanded((v) => !v)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:text-rose-400"
            >
              <span>{descExpanded ? t('watch.showLess') : t('watch.showFullDetails')}</span>
              {descExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Comments Section */}
          <section aria-labelledby="comments-heading" className="pt-1">
            <h2 id="comments-heading" className="font-display text-base font-bold text-white tabular-nums">
              {t('watch.comments', { count: videoComments.length })}
            </h2>

            <form onSubmit={handlePostComment} className="mt-3 flex gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E1E2B] font-display text-xs font-bold text-[#E11D48]">
                {currentUser?.avatarInitials || '?'}
              </div>
              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={
                    currentUser
                      ? t('watch.commentPlaceholder')
                      : t('watch.commentSignInPlaceholder')
                  }
                  className="h-10 flex-1 rounded-xl border border-[#28283B] bg-[#14141C] px-3.5 text-sm text-white placeholder-[#787890] focus:border-[#E11D48] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('watch.post')}</span>
                </button>
              </div>
            </form>

            <div className="mt-5 space-y-4">
              {videoComments.length === 0 ? (
                <p className="rounded-xl border border-[#222230] bg-[#12121A] p-5 text-center text-sm text-[#8F8FA6]">
                  {t('watch.noComments')}
                </p>
              ) : (
                videoComments.map((c) => {
                  const canDeleteComment =
                    can('manage_comments') || (currentUser && c.userId === currentUser.id);
                  return (
                    <div key={c.id} className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1D1D2A] border border-[#2C2C3F] font-display text-xs font-bold text-white">
                        {c.authorInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{c.authorName}</span>
                          {c.authorIsVip && (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-400">
                              <Crown className="h-3 w-3" /> {t('common.vip')}
                            </span>
                          )}
                          <span className="text-[#7E7E94]">{formatRelativeDate(c.createdAt)}</span>
                          {canDeleteComment && (
                            <button
                              type="button"
                              onClick={() => deleteComment(c.id)}
                              aria-label={t('watch.deleteComment')}
                              className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#8E8EA6] hover:text-rose-400"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>{t('common.remove')}</span>
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-[#D6D6E3]">{c.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Drama Seasons & Episodes + Up Next */}
        <aside className="space-y-6">
          {/* Multi-Season Drama Episodes Panel */}
          {video.type === 'drama' && video.seasons && video.seasons.length > 0 && (
            <section className="rounded-2xl border border-[#262636] bg-[#13131C] p-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#222232] pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#E11D48]" />
                  <h2 className="font-display text-sm font-bold text-white">
                    {t('watch.seasonsEpisodes')}
                  </h2>
                </div>
                <label className="flex items-center gap-1.5 text-xs text-[#9E9EB3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPlayNext}
                    onChange={(e) => setAutoPlayNext(e.target.checked)}
                    className="rounded accent-[#E11D48]"
                  />
                  <span>{t('watch.autoNext')}</span>
                </label>
              </div>

              {/* Season Tabs */}
              <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {video.seasons.map((season) => (
                  <button
                    key={season.seasonNumber}
                    type="button"
                    onClick={() => setSelectedSeasonNum(season.seasonNumber)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      selectedSeasonNum === season.seasonNumber
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#1B1B27] text-[#A6A6BA] hover:bg-[#242436] hover:text-white'
                    }`}
                  >
                    {t('watch.seasonLabel', { num: season.seasonNumber })}
                  </button>
                ))}
              </div>

              {activeSeason && (
                <>
                  <p className="mt-2 text-xs text-[#8E8EA6]">
                    {activeSeason.title} · {activeSeason.episodes.length}{' '}
                    {activeSeason.episodes.length === 1
                      ? t('common.episodeSingular')
                      : t('common.episodePlural')}
                  </p>

                  {/* Quick Episode Number Grid */}
                  <div className="mt-3 grid grid-cols-5 gap-1.5">
                    {activeSeason.episodes.map((ep) => {
                      const isCurrent = activeEpisode?.id === ep.id;
                      const epUnlocked = isContentUnlocked(video.id, ep.id);
                      return (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => navigate('watch', { videoId: video.id, episodeId: ep.id })}
                          className={`relative flex h-10 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors tabular-nums ${
                            isCurrent
                              ? 'border-[#E11D48] bg-[#E11D48] text-white'
                              : 'border-[#2A2A3D] bg-[#1A1A26] text-[#D6D6E3] hover:border-[#43435E] hover:text-white'
                          }`}
                        >
                          <span>{ep.episodeNumber}</span>
                          {ep.isVip && !epUnlocked && (
                            <Crown className="absolute right-1 top-1 h-2.5 w-2.5 text-[#F59E0B]" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Detailed Episode List */}
                  <div className="mt-4 max-h-[380px] space-y-2 overflow-y-auto pr-1">
                    {activeSeason.episodes.map((ep) => {
                      const isCurrent = activeEpisode?.id === ep.id;
                      const epUnlocked = isContentUnlocked(video.id, ep.id);
                      return (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => navigate('watch', { videoId: video.id, episodeId: ep.id })}
                          className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition-colors ${
                            isCurrent
                              ? 'border-[#E11D48]/60 bg-[#E11D48]/10'
                              : 'border-transparent bg-[#181823] hover:bg-[#1E1E2C]'
                          }`}
                        >
                          <div className="relative w-24 shrink-0 overflow-hidden rounded-md bg-black">
                            <MediaPoster
                              src={ep.thumbnailUrl || video.thumbnailUrl}
                              alt={ep.title}
                              title={ep.title}
                              gradient={video.posterGradient}
                            />
                            <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[10px] text-white tabular-nums">
                              {formatDuration(ep.durationSeconds)}
                            </span>
                            {isCurrent && (
                              <span className="absolute inset-0 flex items-center justify-center bg-black/45">
                                <Play className="h-4 w-4 fill-current text-[#E11D48]" />
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#9E9EB3]">
                                EP {ep.episodeNumber}
                              </span>
                              {ep.isVip ? (
                                epUnlocked ? (
                                  <span className="text-[10px] font-semibold text-amber-300">
                                    {t('common.vipUnlocked')}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#F59E0B]">
                                    <Lock className="h-2.5 w-2.5" />
                                    {t('common.vip')} · {ep.coinPrice}c
                                  </span>
                                )
                              ) : (
                                <span className="text-[10px] font-semibold text-emerald-400">
                                  {t('common.free')}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-semibold text-white">
                              {ep.title}
                            </p>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#8F8FA6]">
                              {ep.synopsis}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}

          {/* Related / Up Next */}
          <section>
            <h2 className="mb-3 font-display text-sm font-bold text-white">{t('watch.upNext')}</h2>
            <div className="space-y-2">
              {relatedVideos.map((rel) => (
                <VideoCard key={rel.id} video={rel} variant="compact" />
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

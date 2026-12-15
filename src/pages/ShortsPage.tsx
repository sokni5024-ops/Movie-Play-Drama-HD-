import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Heart,
  MessageSquare,
  BookmarkPlus,
  Share2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Film,
  Send,
  X,
  Crown,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { MediaPoster } from '../components/MediaPoster';
import { AdPlacementSlot, SponsorPlacementSlot } from '../components/AdAndSponsorSlots';
import { resolveThumbnailUrl } from '../utils/mediaSources';

export function ShortsPage() {
  const {
    publishedVideos: videos,
    route,
    navigate,
    currentUser,
    can,
    toggleLike,
    openPlaylistModal,
    comments,
    addComment,
    trackVideoView,
    showToast,
  } = useApp();
  const { t, formatViews, formatRelativeDate } = useLanguage();

  const shorts = useMemo(() => videos.filter((v) => v.type === 'short'), [videos]);

  const initialIndex = useMemo(() => {
    if (!route.params.shortId) return 0;
    const idx = shorts.findIndex((s) => s.id === route.params.shortId);
    return idx >= 0 ? idx : 0;
  }, [shorts, route.params.shortId]);

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [initialIndex]);

  const currentShort = shorts[activeIndex] || shorts[0];

  const trackedShortRef = useRef<string | null>(null);

  useEffect(() => {
    setVideoFailed(false);
    setProgress(0);
    setIsPlaying(true);
    if (currentShort && trackedShortRef.current !== currentShort.id) {
      trackedShortRef.current = currentShort.id;
      trackVideoView(currentShort.id);
    }
  }, [currentShort, trackVideoView]);

  // Keyboard up/down navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => Math.min(shorts.length - 1, prev + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shorts.length]);

  // Sync HTML5 video play/pause & mute
  useEffect(() => {
    const el = videoRef.current;
    if (!el || videoFailed) return;
    el.muted = isMuted;
    if (isPlaying) {
      el.play().catch(() => {
        // Autoplay restriction fallback
      });
    } else {
      el.pause();
    }
  }, [isPlaying, isMuted, currentShort?.id, videoFailed]);

  // Fallback simulated timer when external stream isn't available
  useEffect(() => {
    if (!videoFailed || !isPlaying || !currentShort) return;
    const duration = Math.max(15, currentShort.durationSeconds);
    const interval = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + (100 / duration) * 0.2));
    }, 200);
    return () => window.clearInterval(interval);
  }, [videoFailed, isPlaying, currentShort]);

  if (!currentShort) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-xl font-bold text-white">{t('shorts.emptyTitle')}</h1>
        <p className="mt-2 text-sm text-[#9E9EB3]">{t('shorts.emptyDesc')}</p>
        <button
          type="button"
          onClick={() => navigate(can('manage_videos') ? 'admin' : 'home')}
          className="mt-5 rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-semibold text-white"
        >
          {can('manage_videos') ? t('nav.adminStudio') : t('common.backToHome')}
        </button>
      </div>
    );
  }

  const isLiked = currentUser?.likedIds.includes(currentShort.id) ?? false;
  const shortComments = comments.filter((c) => c.videoId === currentShort.id);
  const linkedDrama = currentShort.linkedDramaId
    ? videos.find((v) => v.id === currentShort.linkedDramaId)
    : undefined;

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(currentShort.id, commentText);
    setCommentText('');
  };

  const handleShare = () => {
    const url = `${window.location.origin}/#shorts/${currentShort.slug}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(t('shorts.linkCopied'));
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-116px)] lg:min-h-[calc(100vh-64px)] max-w-5xl items-center justify-center gap-6 px-3 py-4 sm:px-6">
      {/* Vertical 9:16 Stage */}
      <div className="relative flex items-center gap-4">
        <div className="relative h-[calc(100vh-144px)] max-h-[760px] min-h-[500px] aspect-[9/16] w-full max-w-[410px] overflow-hidden rounded-2xl border border-[#2B2B3D] bg-black shadow-2xl">
          {/* Media surface */}
          <div
            onClick={() => setIsPlaying((p) => !p)}
            className="relative h-full w-full cursor-pointer"
          >
            {!videoFailed ? (
              <video
                ref={videoRef}
                key={currentShort.id}
                src={currentShort.videoUrl}
                poster={resolveThumbnailUrl(currentShort.thumbnailUrl) || undefined}
                loop
                playsInline
                muted={isMuted}
                onError={() => setVideoFailed(true)}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.duration > 0) {
                    setProgress((v.currentTime / v.duration) * 100);
                  }
                }}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="relative h-full w-full">
                <MediaPoster
                  src={currentShort.thumbnailUrl}
                  alt={currentShort.title}
                  title={currentShort.title}
                  gradient={currentShort.posterGradient}
                  aspect="none"
                  crop={currentShort.thumbnailCrop}
                  className={`h-full w-full ${isPlaying ? 'scale-[1.04]' : 'scale-100'} transition-transform duration-[4000ms] ease-linear`}
                />
              </div>
            )}

            {/* Top controls */}
            <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent p-3.5">
              <span className="font-mono text-xs font-medium text-white/90 tabular-nums">
                {t('common.shorts')} · {activeIndex + 1} / {shorts.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                aria-label={isMuted ? 'Unmute short' : 'Mute short'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/80"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            {/* Pause center indicator */}
            {!isPlaying && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm">
                  <Play className="h-7 w-7 fill-current ml-0.5" />
                </div>
              </div>
            )}

            {/* Bottom info & full drama jump */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent p-4 pr-16">
              <p className="text-xs font-semibold text-white/85">{currentShort.studioName}</p>
              <h1 className="mt-1 font-display text-base font-bold leading-snug text-white">
                {currentShort.title}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-white/80 line-clamp-2">
                {currentShort.description}
              </p>

              {linkedDrama && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('watch', { videoId: linkedDrama.id });
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span className="truncate max-w-[210px]">
                    {t('shorts.watchFull', { title: linkedDrama.title })}
                  </span>
                </button>
              )}
            </div>

            {/* Bottom Progress Hairline */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
              <div
                className="h-full bg-[#E11D48] transition-[width] duration-150"
                style={{ width: `${Math.min(100, progress)}%` }}
              />
            </div>
          </div>

          {/* Right Vertical Action Rail (inside frame on mobile, crisp overlay) */}
          <div className="absolute bottom-16 right-2.5 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80">
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current ml-0.5" />}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleLike(currentShort.id)}
              aria-label="Like short"
              className="flex flex-col items-center gap-1 text-white"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${
                  isLiked ? 'bg-[#E11D48] text-white' : 'bg-black/60 text-white hover:bg-black/80'
                }`}
              >
                <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} />
              </span>
              <span className="font-mono text-[11px] font-medium tabular-nums drop-shadow">
                {currentShort.likes.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              aria-label="Open comments"
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80">
                <MessageSquare className="h-5 w-5" />
              </span>
              <span className="font-mono text-[11px] font-medium tabular-nums drop-shadow">
                {shortComments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openPlaylistModal(currentShort.id)}
              aria-label="Save short to playlist"
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80">
                <BookmarkPlus className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium drop-shadow">{t('common.save')}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={t('common.share')}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hover:bg-black/80">
                <Share2 className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium drop-shadow">{t('common.share')}</span>
            </button>
          </div>
        </div>

        {/* Desktop Previous / Next Vertical Navigation Controls */}
        <div className="hidden sm:flex flex-col gap-3">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            aria-label="Previous short"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#2B2B3E] bg-[#161621] text-white hover:bg-[#232334] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= shorts.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(shorts.length - 1, i + 1))}
            aria-label="Next short"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#2B2B3E] bg-[#161621] text-white hover:bg-[#232334] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Prev/Next Floating Switcher */}
      <div className="sm:hidden fixed right-3 top-16 z-30 flex flex-col gap-2">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
          aria-label="Previous short"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white border border-white/15 disabled:opacity-30"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={activeIndex >= shorts.length - 1}
          onClick={() => setActiveIndex((i) => Math.min(shorts.length - 1, i + 1))}
          aria-label="Next short"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white border border-white/15 disabled:opacity-30"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {/* Desktop Queue Sidebar */}
      <aside className="hidden lg:flex w-72 flex-col rounded-2xl border border-[#242434] bg-[#12121A] p-4 max-h-[760px]">
        <div className="flex items-center justify-between border-b border-[#222232] pb-3">
          <h2 className="font-display text-sm font-bold text-white">{t('shorts.upNext')}</h2>
          <span className="font-mono text-xs text-[#8E8EA6] tabular-nums">
            {t('shorts.clipsCount', { count: shorts.length })}
          </span>
        </div>
        <div className="mt-3 space-y-2 overflow-y-auto pr-1">
          {shorts.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors ${
                idx === activeIndex
                  ? 'bg-[#1F1F2E] border border-[#E11D48]/50'
                  : 'border border-transparent hover:bg-[#191926]'
              }`}
            >
              <div className="h-16 w-11 shrink-0 overflow-hidden rounded-md bg-black">
                <MediaPoster
                  src={item.thumbnailUrl}
                  alt={item.title}
                  title={item.title}
                  gradient={item.posterGradient}
                  aspect="none"
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white line-clamp-2">{item.title}</p>
                <p className="mt-1 text-[11px] text-[#8F8FA6] tabular-nums">
                  {formatViews(item.views)}
                </p>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-3 border-t border-[#222232] pt-3">
          <AdPlacementSlot placement="shorts" />
          <SponsorPlacementSlot placement="shorts" />
        </div>
      </aside>

      {/* Comments Drawer Modal */}
      {commentsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm"
          onClick={() => setCommentsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[78vh] w-full max-w-md flex-col rounded-t-2xl sm:rounded-2xl border border-[#2B2B3F] bg-[#14141D]"
          >
            <div className="flex items-center justify-between border-b border-[#242434] px-4 py-3">
              <h3 className="font-display text-sm font-bold text-white tabular-nums">
                {t('watch.comments', { count: shortComments.length })}
              </h3>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label={t('common.close')}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9E9EB3] hover:bg-[#1F1F2E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {shortComments.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#8C8CA3]">
                  {t('shorts.firstComment')}
                </p>
              ) : (
                shortComments.map((c) => (
                  <div key={c.id} className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#222232] font-display text-xs font-bold text-white">
                      {c.authorInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-white">{c.authorName}</span>
                        {c.authorIsVip && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-400">
                            <Crown className="h-3 w-3" /> {t('common.vip')}
                          </span>
                        )}
                        <span className="text-[#7E7E94]">{formatRelativeDate(c.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-[#D6D6E3] leading-relaxed">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleCommentSubmit}
              className="flex items-center gap-2 border-t border-[#242434] p-3"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={t('shorts.addComment')}
                className="h-10 flex-1 rounded-xl border border-[#2C2C42] bg-[#0D0D14] px-3.5 text-sm text-white placeholder-[#73738B] focus:border-[#E11D48] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send comment"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E11D48] text-white hover:bg-[#BE123C]"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

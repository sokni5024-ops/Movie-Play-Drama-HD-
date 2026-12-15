import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  Volume1,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  Crown,
  Coins,
  Lock,
  Gauge,
  SkipForward,
  AlertTriangle,
  RefreshCw,
  Server,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw as ResetIcon,
  Expand,
  Shrink,
  Monitor,
  RectangleVertical,
} from 'lucide-react';
import { ThumbnailAspect, VideoSource } from '../types';
import { formatDuration } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getProviderLabel,
  resolveVideoSource,
} from '../utils/mediaSources';

const PREVIEW_LIMIT_SECONDS = 15;
const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface AttemptedFailure {
  sourceId: string;
  label: string;
  provider: string;
  reason: string;
}

type PlayerFrameMode = '16:9' | '9:16' | '4:3' | 'full';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;
const ZOOM_STEP = 0.1;

interface CustomVideoPlayerProps {
  sources: VideoSource[];
  poster?: string;
  title: string;
  subtitle?: string;
  preferredAspect?: ThumbnailAspect;
  fallbackDuration: number;
  initialTime?: number;
  isLockedVip: boolean;
  coinPrice: number;
  userCoinBalance: number;
  isSignedIn: boolean;
  hasNextEpisode?: boolean;
  onNextEpisode?: () => void;
  onUnlockWithCoins: () => void;
  onGoToVip: () => void;
  onGoToWallet: () => void;
  onProgress?: (currentTime: number, duration: number) => void;
  onPlaybackError?: (source: VideoSource, errorCode: string, errorMessage: string) => void;
  onEnded?: () => void;
}

export function CustomVideoPlayer({
  sources,
  poster,
  title,
  subtitle,
  preferredAspect,
  fallbackDuration,
  initialTime = 0,
  isLockedVip,
  coinPrice,
  userCoinBalance,
  isSignedIn,
  hasNextEpisode,
  onNextEpisode,
  onUnlockWithCoins,
  onGoToVip,
  onGoToWallet,
  onProgress,
  onPlaybackError,
  onEnded,
}: CustomVideoPlayerProps) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastSavedRef = useRef<number>(0);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const defaultFrameMode: PlayerFrameMode =
    preferredAspect === '9:16' ? '9:16' : preferredAspect === '4:3' ? '4:3' : '16:9';

  const [sourceIndex, setSourceIndex] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState<AttemptedFailure[]>([]);
  const [failoverNotice, setFailoverNotice] = useState<string | null>(null);
  const [allSourcesFailed, setAllSourcesFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(Math.max(1, fallbackDuration));
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [expandedFullView, setExpandedFullView] = useState(false);
  const [frameMode, setFrameMode] = useState<PlayerFrameMode>(defaultFrameMode);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [controlsVisible, setControlsVisible] = useState(true);
  const [previewExpired, setPreviewExpired] = useState(false);
  const [embedPreviewElapsed, setEmbedPreviewElapsed] = useState(0);

  const clampZoom = (value: number) =>
    Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value)) * 100) / 100;

  const updateZoom = useCallback((nextZoom: number) => {
    const clamped = clampZoom(nextZoom);
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const resetZoomAndPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const sourcesSignature = useMemo(
    () => sources.map((s) => `${s.id}:${s.url}:${s.status}:${s.priority}`).join('|'),
    [sources]
  );

  // Reset player cleanly when video/episode changes
  useEffect(() => {
    setSourceIndex(0);
    setFailedAttempts([]);
    setFailoverNotice(null);
    setAllSourcesFailed(sources.length === 0);
    setPreviewExpired(false);
    setEmbedPreviewElapsed(0);
    setDuration(Math.max(1, fallbackDuration));
    const startAt = isLockedVip ? 0 : Math.min(initialTime, Math.max(0, fallbackDuration - 5));
    setCurrentTime(startAt);
    setIsPlaying(false);
    setFrameMode(defaultFrameMode);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    lastSavedRef.current = 0;
  }, [
    sourcesSignature,
    title,
    subtitle,
    fallbackDuration,
    isLockedVip,
    initialTime,
    sources.length,
    defaultFrameMode,
  ]);

  // Lock body scroll when in Full View overlay
  useEffect(() => {
    if (!expandedFullView) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedFullView(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [expandedFullView]);

  const activeSource = sources[sourceIndex] || null;
  const resolved = useMemo(
    () => (activeSource ? resolveVideoSource(activeSource) : null),
    [activeSource]
  );

  const advanceToBackupOrFail = useCallback(
    (source: VideoSource, errorCode: string, reason: string) => {
      onPlaybackError?.(source, errorCode, reason);
      setFailedAttempts((prev) => [
        ...prev.filter((f) => f.sourceId !== source.id),
        {
          sourceId: source.id,
          label: source.label,
          provider: getProviderLabel(source.provider),
          reason,
        },
      ]);

      const nextIndex = sourceIndex + 1;
      if (nextIndex < sources.length) {
        const nextSource = sources[nextIndex];
        setFailoverNotice(
          `${source.label} failed (${reason}). Switching to backup: ${nextSource.label}...`
        );
        setSourceIndex(nextIndex);
      } else {
        setFailoverNotice(null);
        setAllSourcesFailed(true);
        setIsPlaying(false);
      }
    },
    [onPlaybackError, sourceIndex, sources]
  );

  // Immediately handle unsupported/malformed source URLs by failing over to next backup
  useEffect(() => {
    if (!resolved || allSourcesFailed) return;
    if (resolved.kind === 'unsupported') {
      advanceToBackupOrFail(
        resolved.source,
        'UNSUPPORTED_SOURCE',
        resolved.errorReason || 'Incompatible or unauthorized media link.'
      );
    }
  }, [resolved, allSourcesFailed, advanceToBackupOrFail]);

  // Attach HLS.js or direct video source to <video>
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const videoEl = videoRef.current;
    if (!videoEl || !resolved || allSourcesFailed) return;
    if (resolved.kind !== 'hls' && resolved.kind !== 'direct') return;

    videoEl.volume = isMuted ? 0 : volume;
    videoEl.muted = isMuted;
    videoEl.playbackRate = playbackRate;

    if (resolved.kind === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
        });
        hlsRef.current = hls;
        hls.loadSource(resolved.playbackUrl);
        hls.attachMedia(videoEl);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setFailoverNotice(null);
          if (!isLockedVip && initialTime > 0) {
            videoEl.currentTime = initialTime;
          }
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            hls.destroy();
            hlsRef.current = null;
            const detail =
              data.type === Hls.ErrorTypes.NETWORK_ERROR
                ? `HLS network error (${data.details}) — stream unreachable or blocked by CORS.`
                : `HLS media decode error (${data.details}).`;
            advanceToBackupOrFail(resolved.source, `HLS_${data.type}`, detail);
          }
        });
      } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = resolved.playbackUrl;
      } else {
        advanceToBackupOrFail(
          resolved.source,
          'HLS_UNSUPPORTED_BROWSER',
          'This browser does not support HLS playback for this stream.'
        );
      }
    } else {
      videoEl.src = resolved.playbackUrl;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved?.playbackUrl, resolved?.kind, allSourcesFailed, retryToken]);

  // Unlocking VIP clears paywall immediately
  useEffect(() => {
    if (!isLockedVip && previewExpired) {
      setPreviewExpired(false);
      setEmbedPreviewElapsed(0);
      if (videoRef.current && (resolved?.kind === 'direct' || resolved?.kind === 'hls')) {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
  }, [isLockedVip, previewExpired, resolved?.kind]);

  // Enforce 15s VIP free preview countdown for official Embed sources too
  useEffect(() => {
    if (!isLockedVip || previewExpired || resolved?.kind !== 'embed' || allSourcesFailed) return;
    const timer = window.setInterval(() => {
      setEmbedPreviewElapsed((prev) => {
        const next = prev + 1;
        if (next >= PREVIEW_LIMIT_SECONDS) {
          setPreviewExpired(true);
          return PREVIEW_LIMIT_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLockedVip, previewExpired, resolved?.kind, allSourcesFailed]);

  // Keep volume & speed synced on native video element
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
    el.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate]);

  // Periodically record watch history
  useEffect(() => {
    if (!onProgress || resolved?.kind === 'embed') return;
    if (Math.abs(currentTime - lastSavedRef.current) >= 4) {
      lastSavedRef.current = currentTime;
      onProgress(currentTime, duration);
    }
  }, [currentTime, duration, onProgress, resolved?.kind]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide controls while playing
  useEffect(() => {
    if (!isPlaying || speedMenuOpen || previewExpired) {
      setControlsVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setControlsVisible(false), 2800);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentTime, speedMenuOpen, previewExpired]);

  const togglePlay = () => {
    if (previewExpired || allSourcesFailed || resolved?.kind === 'embed') return;
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play()
        .then(() => {
          setIsPlaying(true);
          setFailoverNotice(null);
        })
        .catch(() => {
          // Browser autoplay/media rejection
        });
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const seekTo = (targetSec: number) => {
    if (resolved?.kind === 'embed' || allSourcesFailed) return;
    let clamped = Math.max(0, Math.min(duration, targetSec));
    if (isLockedVip && clamped >= PREVIEW_LIMIT_SECONDS) {
      clamped = PREVIEW_LIMIT_SECONDS;
      setPreviewExpired(true);
      setIsPlaying(false);
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = clamped;
      }
      setCurrentTime(clamped);
      return;
    }
    setPreviewExpired(false);
    setCurrentTime(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const skipBy = (delta: number) => seekTo(currentTime + delta);

  const toggleMute = () => setIsMuted((m) => !m);

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    if (val === 0) setIsMuted(true);
    else if (isMuted) setIsMuted(false);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleManualSwitchSource = (idx: number) => {
    setAllSourcesFailed(false);
    setFailoverNotice(null);
    setSourceIndex(idx);
    setRetryToken((t) => t + 1);
  };

  const handleRetryAll = () => {
    setFailedAttempts([]);
    setAllSourcesFailed(false);
    setFailoverNotice(null);
    setSourceIndex(0);
    setRetryToken((t) => t + 1);
  };

  const handleReplayPreview = () => {
    setPreviewExpired(false);
    setEmbedPreviewElapsed(0);
    setCurrentTime(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom };
      dragStartRef.current = null;
    } else if (e.touches.length === 1 && zoom > 1) {
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const nextDist = Math.hypot(dx, dy);
      if (pinchStartRef.current.dist > 10) {
        updateZoom(pinchStartRef.current.zoom * (nextDist / pinchStartRef.current.dist));
      }
    } else if (e.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      const limit = 240 * (zoom - 1);
      setPan({
        x: Math.max(-limit, Math.min(limit, dragStartRef.current.panX + dx)),
        y: Math.max(-limit, Math.min(limit, dragStartRef.current.panY + dy)),
      });
    }
  };

  const handleTouchEnd = () => {
    pinchStartRef.current = null;
    dragStartRef.current = null;
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        updateZoom(zoom + ZOOM_STEP);
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        updateZoom(zoom - ZOOM_STEP);
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        resetZoomAndPan();
        return;
      }
      if (resolved?.kind === 'embed') return;
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        skipBy(10);
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        skipBy(-10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleVideoElementError = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    if (!resolved || resolved.kind === 'embed') return;
    const mediaError = e.currentTarget.error;
    let code = 'MEDIA_ERROR';
    let message = 'Unable to load or play this video link.';
    if (mediaError) {
      switch (mediaError.code) {
        case mediaError.MEDIA_ERR_ABORTED:
          code = 'MEDIA_ERR_ABORTED';
          message = 'Video playback was aborted before completion.';
          break;
        case mediaError.MEDIA_ERR_NETWORK:
          code = 'MEDIA_ERR_NETWORK';
          message = 'Network error while fetching stream (check connectivity or CORS).';
          break;
        case mediaError.MEDIA_ERR_DECODE:
          code = 'MEDIA_ERR_DECODE';
          message = 'Video stream could not be decoded by this browser.';
          break;
        case mediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
          code = 'MEDIA_ERR_SRC_NOT_SUPPORTED';
          message = 'Format not supported or link returned an invalid/unauthorized media response.';
          break;
      }
    }
    advanceToBackupOrFail(resolved.source, code, message);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const previewMarkerPct = duration > 0 ? Math.min(100, (PREVIEW_LIMIT_SECONDS / duration) * 100) : 0;
  const previewSecondsLeft =
    resolved?.kind === 'embed'
      ? Math.max(0, PREVIEW_LIMIT_SECONDS - embedPreviewElapsed)
      : Math.max(0, Math.ceil(PREVIEW_LIMIT_SECONDS - currentTime));
  const hasEnoughCoins = userCoinBalance >= coinPrice;

  const stageFrameClass = expandedFullView
    ? 'fixed inset-0 z-50 h-dvh w-screen rounded-none border-0'
    : isFullscreen
    ? 'h-full w-full rounded-none border-0'
    : frameMode === '9:16'
    ? 'aspect-[9/16] w-full max-h-[82vh] sm:max-w-[460px] mx-auto rounded-2xl border border-[#252536]'
    : frameMode === '4:3'
    ? 'aspect-[4/3] w-full rounded-2xl border border-[#252536]'
    : frameMode === 'full'
    ? 'h-[76vh] min-h-[380px] max-h-[840px] w-full rounded-2xl border border-[#252536]'
    : 'aspect-video w-full rounded-2xl border border-[#252536]';

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="space-y-3">
      {/* Main Adaptive Cinema Stage */}
      <div
        ref={containerRef}
        onMouseMove={() => setControlsVisible(true)}
        onMouseLeave={() => {
          if (isPlaying && !speedMenuOpen) setControlsVisible(false);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`group relative overflow-hidden bg-black select-none shadow-2xl transition-[height] duration-200 ${stageFrameClass}`}
      >
        {/* 1. Error State (No playable source or all sources failed) */}
        {allSourcesFailed || !resolved ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#0C0C12] p-5 sm:p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-base sm:text-lg font-bold text-white">
              {t('player.unableToPlay')}
            </h3>
            <p className="mt-1 max-w-md text-xs sm:text-sm text-[#A5A5BA]">
              {sources.length === 0 ? t('player.noActiveSources') : t('player.allSourcesFailed')}
            </p>

            {failedAttempts.length > 0 && (
              <div className="mt-4 max-h-28 w-full max-w-lg overflow-y-auto rounded-xl border border-[#262636] bg-[#13131C] p-3 text-left text-xs space-y-1.5">
                {failedAttempts.map((fail) => (
                  <div key={fail.sourceId} className="flex flex-col">
                    <span className="font-semibold text-rose-300">
                      {fail.label} ({fail.provider})
                    </span>
                    <span className="text-[#9E9EB3]">{fail.reason}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {sources.length > 0 && (
                <button
                  type="button"
                  onClick={handleRetryAll}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t('player.retrySources')}</span>
                </button>
              )}
              {hasNextEpisode && onNextEpisode && (
                <button
                  type="button"
                  onClick={onNextEpisode}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2E2E44] bg-[#1A1A26] px-4 text-xs font-semibold text-white hover:bg-[#242436]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>{t('player.skipNextEpisode')}</span>
                </button>
              )}
            </div>
          </div>
        ) : resolved.kind === 'embed' ? (
          /* 2. Official Embed Player (Google Drive /preview, TeraBox /sharing/embed, YouTube/Vimeo) */
          <div className="relative h-full w-full overflow-hidden bg-black">
            <div
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="h-full w-full transition-transform duration-150 ease-out"
            >
              <iframe
                key={`${resolved.source.id}-${retryToken}`}
                src={resolved.playbackUrl}
                title={title}
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-forms"
                className="h-full w-full border-0"
              />
            </div>
          </div>
        ) : (
          /* 3. Direct HTML5 Video & HLS (.m3u8) Player */
          <div className="relative h-full w-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              key={`${resolved.source.id}-${retryToken}`}
              poster={poster || undefined}
              playsInline
              onClick={togglePlay}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (Number.isFinite(v.duration) && v.duration > 0) {
                  setDuration(v.duration);
                  if (!isLockedVip && initialTime > 0 && initialTime < v.duration - 5) {
                    v.currentTime = initialTime;
                    setCurrentTime(initialTime);
                  }
                }
                // Auto-adapt frame for portrait videos if no explicit crop was set
                if (v.videoWidth > 0 && v.videoHeight > 0 && v.videoHeight > v.videoWidth * 1.15) {
                  setFrameMode('9:16');
                }
              }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (isLockedVip && v.currentTime >= PREVIEW_LIMIT_SECONDS) {
                  v.pause();
                  v.currentTime = PREVIEW_LIMIT_SECONDS;
                  setCurrentTime(PREVIEW_LIMIT_SECONDS);
                  setIsPlaying(false);
                  setPreviewExpired(true);
                  return;
                }
                setCurrentTime(v.currentTime);
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                if (onEnded) {
                  onEnded();
                } else if (hasNextEpisode && onNextEpisode) {
                  onNextEpisode();
                }
              }}
              onError={handleVideoElementError}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className={`h-full w-full cursor-pointer bg-black transition-transform duration-150 ease-out ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              }`}
            />
          </div>
        )}

        {/* Top Overlay: Title (Direct/HLS only so Embed videos stay 100% unobstructed) + VIP Preview Countdown */}
        {!allSourcesFailed && resolved && (resolved.kind !== 'embed' || (isLockedVip && !previewExpired)) && (
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 ${
              resolved.kind !== 'embed'
                ? 'bg-gradient-to-b from-black/85 via-black/35 to-transparent'
                : ''
            } p-3 sm:p-4 transition-opacity duration-200 ${
              controlsVisible || !isPlaying || isLockedVip ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {resolved.kind !== 'embed' ? (
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-bold text-white truncate drop-shadow">
                  {title}
                </p>
                {subtitle && <p className="text-xs text-white/75 truncate">{subtitle}</p>}
              </div>
            ) : (
              <div />
            )}

            {isLockedVip && !previewExpired && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-400/40 bg-black/80 px-3 py-1.5 backdrop-blur-md shrink-0">
                <Crown className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                  {t('player.freePreview', { seconds: previewSecondsLeft })}
                </span>
                <button
                  type="button"
                  onClick={onUnlockWithCoins}
                  className="ml-1 rounded-md bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0F] hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  {t('player.unlockShort', { coins: coinPrice })}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Floating Zoom & Exit Bar inside Expanded Full View / Native Fullscreen */}
        {(expandedFullView || isFullscreen) && !allSourcesFailed && resolved && (
          <div className="pointer-events-auto absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-1.5 text-xs text-white shadow-xl backdrop-blur-md">
            <button
              type="button"
              onClick={() => updateZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              aria-label={t('player.zoomOut')}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-40"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => updateZoom(Number(e.target.value))}
              aria-label={t('player.zoom')}
              className="h-1 w-20 sm:w-28 cursor-pointer accent-[#E11D48]"
            />
            <button
              type="button"
              onClick={() => updateZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              aria-label={t('player.zoomIn')}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-40"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[38px] text-center font-mono text-[11px] tabular-nums text-white/90">
              {zoomPercent}%
            </span>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={resetZoomAndPan}
                className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/20"
              >
                {t('player.resetZoom')}
              </button>
            )}
            <div className="mx-0.5 h-4 w-px bg-white/20" />
            <button
              type="button"
              onClick={() => {
                if (isFullscreen) {
                  document.exitFullscreen?.().catch(() => {});
                }
                setExpandedFullView(false);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#BE123C] whitespace-nowrap"
            >
              <Shrink className="h-3 w-3" />
              <span>{t('player.exitExpandView')}</span>
            </button>
          </div>
        )}

        {/* Automatic Backup Failover Banner */}
        {failoverNotice && !allSourcesFailed && (
          <div className="absolute left-4 top-16 z-20 max-w-md rounded-xl border border-amber-500/40 bg-black/85 px-3.5 py-2 text-xs text-amber-200 backdrop-blur-md">
            {failoverNotice}
          </div>
        )}

        {/* Center Play Trigger for Direct / HLS */}
        {!allSourcesFailed &&
          resolved &&
          resolved.kind !== 'embed' &&
          !isPlaying &&
          !previewExpired && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={t('player.play')}
              className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#E11D48] text-white shadow-2xl shadow-black/60 hover:scale-105 hover:bg-[#BE123C] transition-all"
            >
              <Play className="h-7 w-7 fill-current ml-1" />
            </button>
          )}

        {/* VIP Free Preview Expired Unlock Gate */}
        {previewExpired && isLockedVip && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#09090E]/92 p-4 sm:p-6 backdrop-blur-md">
            <div className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#14141E] p-5 sm:p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/30">
                <Lock className="h-6 w-6" />
              </div>

              <h3 className="mt-3 font-display text-lg sm:text-xl font-bold text-white">
                {t('player.previewEnded')}
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#A5A5BA] leading-relaxed">
                {t('player.previewEndedDesc', { label: subtitle || title })}
              </p>

              {isSignedIn && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#1D1D2B] px-3 py-1.5 text-xs text-[#C6C6D6] tabular-nums">
                  <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>
                    {t('player.walletBalance')}{' '}
                    <strong className="font-mono text-amber-300">
                      {userCoinBalance.toLocaleString()} {t('common.coinsLower')}
                    </strong>
                  </span>
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                {hasEnoughCoins || !isSignedIn ? (
                  <button
                    type="button"
                    onClick={onUnlockWithCoins}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 text-sm font-bold text-[#0B0B0F] hover:bg-amber-400 transition-colors"
                  >
                    <Coins className="h-4 w-4" />
                    <span>{t('player.unlockEpisode', { coins: coinPrice })}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onGoToWallet}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 text-sm font-bold text-[#0B0B0F] hover:bg-amber-400 transition-colors"
                  >
                    <Coins className="h-4 w-4" />
                    <span>{t('player.topUpCoins', { needed: coinPrice - userCoinBalance })}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onGoToVip}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                >
                  <Crown className="h-4 w-4" />
                  <span>{t('player.upgradeVip')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReplayPreview}
                  className="mt-0.5 text-xs font-medium text-[#9E9EB3] hover:text-white transition-colors py-1"
                >
                  {t('player.replayPreview')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Native Controls Bar (Direct & HLS modes) */}
        {!allSourcesFailed && resolved && resolved.kind !== 'embed' && (
          <div
            className={`absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-8 sm:px-4 transition-opacity duration-200 ${
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Seek Scrubber */}
            <div className="relative mb-2.5 flex items-center group/seek">
              <div className="relative h-1.5 w-full rounded-full bg-white/25 group-hover/seek:h-2 transition-all">
                <div
                  className="h-full rounded-full bg-[#E11D48]"
                  style={{ width: `${progressPct}%` }}
                />
                {isLockedVip && (
                  <div
                    title="15s Free Preview Limit"
                    style={{ left: `${previewMarkerPct}%` }}
                    className="absolute top-1/2 h-3 w-1 -translate-y-1/2 rounded-full bg-[#F59E0B]"
                  />
                )}
              </div>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.5}
                value={Math.min(duration, currentTime)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek video timeline"
                className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
              />
            </div>

            {/* Buttons Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/15 transition-colors"
                >
                  {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                </button>

                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  aria-label="Rewind 10 seconds"
                  title="Back 10s (J)"
                  className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  aria-label="Forward 10 seconds"
                  title="Forward 10s (L)"
                  className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                >
                  <RotateCw className="h-4 w-4" />
                </button>

                {hasNextEpisode && onNextEpisode && (
                  <button
                    type="button"
                    onClick={onNextEpisode}
                    aria-label="Next episode"
                    title="Next Episode"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    title="Mute (M)"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4" />
                    ) : volume < 0.5 ? (
                      <Volume1 className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="Volume"
                    className="hidden sm:block h-1 w-16 md:w-20 cursor-pointer accent-[#E11D48]"
                  />
                </div>

                <span className="ml-1 font-mono text-xs text-white/90 tabular-nums whitespace-nowrap">
                  {formatDuration(currentTime)} <span className="text-white/50">/</span>{' '}
                  {formatDuration(duration)}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-2">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSpeedMenuOpen((v) => !v)}
                    aria-label="Playback speed"
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 font-mono text-xs font-semibold text-white/90 hover:bg-white/15 hover:text-white transition-colors tabular-nums"
                  >
                    <Gauge className="h-3.5 w-3.5" />
                    <span>{playbackRate}x</span>
                  </button>

                  {speedMenuOpen && (
                    <div className="absolute bottom-11 right-0 z-30 w-28 rounded-xl border border-[#2F2F44] bg-[#14141E]/95 p-1.5 shadow-2xl backdrop-blur-md">
                      <p className="px-2 py-1 text-[10px] font-semibold text-[#8E8EA6]">
                        {t('player.speed')}
                      </p>
                      {PLAYBACK_SPEEDS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => {
                            setPlaybackRate(spd);
                            setSpeedMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors tabular-nums ${
                            playbackRate === spd
                              ? 'bg-[#E11D48] font-bold text-white'
                              : 'text-[#D4D4E0] hover:bg-white/10'
                          }`}
                        >
                          <span>{spd}x</span>
                          {spd === 1 && (
                            <span className="font-sans text-[10px] opacity-75">
                              {t('player.normal')}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? t('player.exitFullscreen') : t('player.fullscreen')}
                  title={t('player.fullscreen')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                >
                  {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Adaptive Display Frame & Free Zoom Controls Bar */}
      {!allSourcesFailed && resolved && (
        <div
          data-testid="player-zoom-bar"
          className="flex flex-col gap-2.5 rounded-xl border border-[#242434] bg-[#13131C] px-3.5 py-2.5 lg:flex-row lg:items-center lg:justify-between"
        >
          {/* Frame Aspect Presets + Fit/Fill + Full View */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E9EB3] mr-1">
              <Monitor className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>{t('player.frameLabel')}</span>
            </span>
            {(
              [
                { id: '16:9', label: '16:9' },
                { id: '9:16', label: '9:16' },
                { id: '4:3', label: '4:3' },
                { id: 'full', label: t('player.frameFull') },
              ] as { id: PlayerFrameMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFrameMode(opt.id)}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  frameMode === opt.id
                    ? 'bg-white text-[#0B0B0F]'
                    : 'border border-[#2A2A3D] bg-[#1A1A26] text-[#C6C6D6] hover:bg-[#232336] hover:text-white'
                }`}
              >
                {opt.id === '9:16' && <RectangleVertical className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            ))}

            {resolved.kind !== 'embed' && (
              <button
                type="button"
                onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                className={`inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  fitMode === 'cover'
                    ? 'bg-[#E11D48] text-white'
                    : 'border border-[#2A2A3D] bg-[#1A1A26] text-[#C6C6D6] hover:text-white'
                }`}
              >
                {fitMode === 'cover' ? t('player.fillScreen') : t('player.fitScreen')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpandedFullView(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#2A2A3D] bg-[#1A1A26] px-2.5 text-xs font-semibold text-white hover:bg-[#252538] whitespace-nowrap"
            >
              <Expand className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>{t('player.expandView')}</span>
            </button>
          </div>

          {/* Free Zoom In / Zoom Out Controls (50% - 300%) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#9E9EB3] whitespace-nowrap">
              {t('player.zoom')}:
            </span>
            <button
              type="button"
              onClick={() => updateZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              aria-label={t('player.zoomOut')}
              title={t('player.zoomOut')}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2A2A3D] bg-[#1A1A26] text-white hover:bg-[#252538] disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" />
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => updateZoom(Number(e.target.value))}
              aria-label={t('player.zoom')}
              className="h-1.5 w-28 sm:w-36 cursor-pointer accent-[#E11D48]"
            />

            <button
              type="button"
              onClick={() => updateZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              aria-label={t('player.zoomIn')}
              title={t('player.zoomIn')}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2A2A3D] bg-[#1A1A26] text-white hover:bg-[#252538] disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <span className="min-w-[44px] rounded-md bg-[#1A1A26] px-2 py-1 text-center font-mono text-xs font-bold text-white tabular-nums">
              {zoomPercent}%
            </span>

            <button
              type="button"
              onClick={resetZoomAndPan}
              disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#2A2A3D] bg-[#1A1A26] px-2.5 text-xs font-semibold text-[#C6C6D6] hover:bg-[#252538] hover:text-white disabled:opacity-40 whitespace-nowrap"
            >
              <ResetIcon className="h-3.5 w-3.5" />
              <span>{t('player.resetZoom')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Multi-Source Selector & Authorized Playback Bar */}
      {sources.length > 0 && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-[#242434] bg-[#13131C] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E9EB3]">
              <Server className="h-3.5 w-3.5 text-[#E11D48]" />
              <span>{t('player.sources')}</span>
            </span>
            {sources.map((src, idx) => {
              const active = idx === sourceIndex && !allSourcesFailed;
              const hadError = failedAttempts.some((f) => f.sourceId === src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => handleManualSwitchSource(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#E11D48] text-white'
                      : hadError
                      ? 'border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'border border-[#2A2A3D] bg-[#1A1A26] text-[#C6C6D6] hover:bg-[#232336] hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-80">#{src.priority}</span>
                  <span>{src.label}</span>
                  <span className="text-[10px] opacity-75">· {getProviderLabel(src.provider)}</span>
                </button>
              );
            })}
          </div>

          {resolved && resolved.kind === 'embed' && !allSourcesFailed && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {sourceIndex + 1 < sources.length && (
                <button
                  type="button"
                  onClick={() =>
                    advanceToBackupOrFail(
                      resolved.source,
                      'EMBED_FALLBACK_REQUESTED',
                      'Viewer switched to next backup source because the embed did not start.'
                    )
                  }
                  className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                >
                  {t('player.embedBlocked')}
                </button>
              )}
              <a
                href={resolved.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#2C2C42] bg-[#191926] px-2.5 py-1 text-[11px] font-medium text-[#D6D6E3] hover:text-white"
              >
                <ExternalLink className="h-3 w-3" />
                <span>{t('player.openLink')}</span>
              </a>
            </div>
          )}
        </div>
      )}

      {resolved?.embedNotice && !allSourcesFailed && (
        <p className="px-1 text-xs text-[#8E8EA6]">{resolved.embedNotice}</p>
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Film } from 'lucide-react';
import { ThumbnailCrop } from '../types';
import { getThumbnailCandidates } from '../utils/mediaSources';

interface MediaPosterProps {
  src?: string;
  alt: string;
  title: string;
  gradient?: string;
  aspect?: 'video' | 'vertical' | 'square' | 'classic' | 'none' | '16:9' | '9:16' | '1:1' | '4:3';
  crop?: ThumbnailCrop;
  className?: string;
  onLoadStateChange?: (state: 'idle' | 'loaded' | 'error') => void;
}

export function MediaPoster({
  src,
  alt,
  title,
  gradient = 'from-rose-950 via-zinc-900 to-stone-950',
  aspect = 'video',
  crop,
  className = '',
  onLoadStateChange,
}: MediaPosterProps) {
  const candidates = useMemo(() => getThumbnailCandidates(src), [src]);
  const [candidateIndex, setCandidateIndex] = useState(0);

  // Reset candidate index whenever src changes so updated/pasted URLs retry immediately
  useEffect(() => {
    setCandidateIndex(0);
    if (!src || !src.trim()) {
      onLoadStateChange?.('idle');
    }
  }, [src, onLoadStateChange]);

  const activeSrc = candidates[candidateIndex] || '';
  const allFailed = candidates.length > 0 && candidateIndex >= candidates.length;

  useEffect(() => {
    if (allFailed) {
      onLoadStateChange?.('error');
    }
  }, [allFailed, onLoadStateChange]);

  const aspectClass =
    aspect === 'video' || aspect === '16:9'
      ? 'aspect-video'
      : aspect === 'vertical' || aspect === '9:16'
      ? 'aspect-[9/16]'
      : aspect === 'square' || aspect === '1:1'
      ? 'aspect-square'
      : aspect === 'classic' || aspect === '4:3'
      ? 'aspect-[4/3]'
      : '';

  const focalX = crop?.focalX ?? 50;
  const focalY = crop?.focalY ?? 50;
  const zoom = crop?.zoom ?? 1;

  if (!activeSrc || allFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${aspectClass} ${className} flex flex-col items-center justify-center p-4 text-center`}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/45 text-white/80">
          <Film className="h-5 w-5" />
        </div>
        <span className="mt-2 font-display text-xs font-semibold text-white/90 line-clamp-2">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#101018] ${aspectClass} ${className}`}>
      <img
        key={activeSrc}
        src={activeSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => onLoadStateChange?.('loaded')}
        onError={() => setCandidateIndex((idx) => idx + 1)}
        style={{
          objectPosition: `${focalX}% ${focalY}%`,
          transform: zoom > 1 ? `scale(${zoom})` : undefined,
        }}
        className="h-full w-full object-cover transition-transform duration-300"
      />
    </div>
  );
}

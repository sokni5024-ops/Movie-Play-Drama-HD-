import React, { useEffect, useMemo, useState } from 'react';
import { QrCode, ZoomIn, X, AlertTriangle } from 'lucide-react';
import { getThumbnailCandidates } from '../utils/mediaSources';

/**
 * Reads an uploaded QR/receipt image and compresses oversized phone screenshots
 * onto a clean white-backed canvas so it always fits safely under the 2MB limit
 * while keeping QR modules crisp and easily scannable.
 */
export async function imageFileToDataUrl(
  file: File,
  maxDimension = 1000
): Promise<{ dataUrl: string | null; error?: string }> {
  if (!file.type.startsWith('image/')) {
    return { dataUrl: null, error: 'Please select a valid image file (PNG, JPG, WebP).' };
  }
  if (file.size > 15_000_000) {
    return { dataUrl: null, error: 'Image is too large (max 15 MB).' };
  }

  const rawDataUrl = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl) {
    return { dataUrl: null, error: 'Failed to read image file.' };
  }

  // If already a standard web format and small enough, keep original pixels untouched
  const isStandardMime = /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(rawDataUrl);
  if (isStandardMime && rawDataUrl.length <= 900_000) {
    return { dataUrl: rawDataUrl };
  }

  // Resize/re-encode cleanly via canvas
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl.length <= 2_000_000 ? rawDataUrl : null });
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      // Try crisp PNG first for QR sharp edges; fall back to high-quality JPEG if large
      let out = canvas.toDataURL('image/png');
      if (out.length > 1_600_000) {
        out = canvas.toDataURL('image/jpeg', 0.9);
      }
      if (out.length > 2_000_000) {
        out = canvas.toDataURL('image/jpeg', 0.78);
      }
      if (out.length > 2_100_000) {
        resolve({ dataUrl: null, error: 'Image is still too large after compression. Try a smaller QR screenshot.' });
        return;
      }
      resolve({ dataUrl: out });
    };
    img.onerror = () => {
      resolve({ dataUrl: null, error: 'Could not decode image. Please upload a PNG or JPG file.' });
    };
    img.src = rawDataUrl;
  });
}

interface QrCodeImageProps {
  src?: string;
  alt: string;
  sizeClassName?: string;
  fallbackText?: string;
  accent?: 'amber' | 'emerald' | 'rose';
  allowZoom?: boolean;
  caption?: string;
}

export function QrCodeImage({
  src,
  alt,
  sizeClassName = 'h-44 w-44',
  fallbackText = 'Upload QR image in Admin Studio',
  accent = 'amber',
  allowZoom = true,
  caption,
}: QrCodeImageProps) {
  const candidates = useMemo(() => getThumbnailCandidates(src), [src]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [failedAll, setFailedAll] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setFailedAll(false);
  }, [src]);

  const activeUrl = candidates[candidateIndex] || '';
  const borderClass =
    accent === 'emerald'
      ? 'border-emerald-500/40'
      : accent === 'rose'
      ? 'border-rose-500/40'
      : 'border-amber-500/40';
  const iconClass =
    accent === 'emerald'
      ? 'text-emerald-400'
      : accent === 'rose'
      ? 'text-rose-400'
      : 'text-amber-400';

  if (!src?.trim()) {
    return (
      <div
        className={`flex ${sizeClassName} shrink-0 flex-col items-center justify-center rounded-xl border border-dashed ${borderClass} bg-[#161622] p-3 text-center`}
      >
        <QrCode className={`h-8 w-8 ${iconClass}`} />
        <span className="mt-1.5 text-[11px] text-[#A6A6BA]">{fallbackText}</span>
      </div>
    );
  }

  if (failedAll || !activeUrl) {
    return (
      <div
        className={`flex ${sizeClassName} shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-rose-500/45 bg-rose-950/20 p-3 text-center`}
      >
        <AlertTriangle className="h-7 w-7 text-rose-400" />
        <span className="mt-1.5 text-[11px] font-medium text-rose-200 leading-snug">
          QR image could not load
        </span>
        <span className="mt-1 text-[10px] text-[#B5B5C7] leading-tight">
          Upload QR directly or share Drive file as &ldquo;Anyone with the link&rdquo;
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="relative group shrink-0">
        <button
          type="button"
          onClick={() => allowZoom && setZoomed(true)}
          disabled={!allowZoom}
          title={allowZoom ? 'Click to enlarge QR code for scanning' : undefined}
          className={`block rounded-xl bg-white p-2.5 shadow-lg ${
            allowZoom ? 'cursor-zoom-in hover:ring-2 hover:ring-white/60 transition-all' : 'cursor-default'
          }`}
        >
          <img
            src={activeUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => {
              if (candidateIndex + 1 < candidates.length) {
                setCandidateIndex((prev) => prev + 1);
              } else {
                setFailedAll(true);
              }
            }}
            className={`${sizeClassName} object-contain rounded-md bg-white`}
          />
        </button>
        {allowZoom && (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="mt-1.5 flex w-full items-center justify-center gap-1 text-[11px] font-medium text-[#B5B5C7] hover:text-white"
          >
            <ZoomIn className="h-3 w-3" />
            <span>Tap to Enlarge QR</span>
          </button>
        )}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setZoomed(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Close enlarged QR"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs font-bold text-zinc-900 pr-6">{caption || alt}</p>
            <img
              src={activeUrl}
              alt={alt}
              referrerPolicy="no-referrer"
              className="mx-auto mt-3 max-h-[70vh] w-full max-w-[320px] object-contain"
            />
            <p className="mt-3 text-[11px] text-zinc-500">
              Scan directly with your banking app or take a screenshot to scan from gallery.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

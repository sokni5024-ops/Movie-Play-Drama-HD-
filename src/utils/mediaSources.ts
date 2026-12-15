import { SourceProvider, VideoSource } from '../types';

export type ResolvedPlaybackKind = 'direct' | 'hls' | 'embed' | 'unsupported';

export interface ResolvedSource {
  source: VideoSource;
  kind: ResolvedPlaybackKind;
  playbackUrl: string;
  originalUrl: string;
  providerLabel: string;
  embedNotice?: string;
  errorReason?: string;
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

const GOOGLE_DRIVE_HOSTS = new Set([
  'drive.google.com',
  'docs.google.com',
  'drive.usercontent.google.com',
]);
const TERABOX_HOST_SUFFIXES = [
  'terabox.com',
  '1024terabox.com',
  'teraboxapp.com',
  '4funbox.com',
  'nephobox.com',
  'mirrobox.com',
  'momerybox.com',
];
const OFFICIAL_EMBED_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
  'vimeo.com',
  'player.vimeo.com',
  'dailymotion.com',
  'geo.dailymotion.com',
  'www.dailymotion.com',
];

export function isValidMediaUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function isValidThumbnailUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true; // Empty allowed (uses styled poster fallback)
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) return true;
  return isValidMediaUrl(trimmed);
}

function isTeraBoxHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return TERABOX_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

export function detectSourceProvider(rawUrl: string): SourceProvider {
  const trimmed = rawUrl.trim();
  if (!isValidMediaUrl(trimmed)) return 'direct';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase();

    if (pathLower.endsWith('.m3u8') || parsed.search.toLowerCase().includes('.m3u8')) {
      return 'hls';
    }
    if (GOOGLE_DRIVE_HOSTS.has(host)) {
      return 'google_drive';
    }
    if (isTeraBoxHost(host)) {
      return 'terabox';
    }
    if (OFFICIAL_EMBED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
      return 'embed';
    }
    if (/\.(mp4|webm|ogg|ogv|mov|m4v)(\?|$)/i.test(pathLower)) {
      return 'direct';
    }
    return 'direct';
  } catch {
    return 'direct';
  }
}

export function getProviderLabel(provider: SourceProvider): string {
  switch (provider) {
    case 'hls':
      return 'HLS Stream (.m3u8)';
    case 'google_drive':
      return 'Google Drive';
    case 'terabox':
      return 'TeraBox';
    case 'embed':
      return 'Official Embed';
    case 'direct':
    default:
      return 'Direct Video';
  }
}

function extractGoogleDriveFileId(parsed: URL): string | null {
  const pathMatch =
    parsed.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{10,})/) ||
    parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathMatch?.[1]) return pathMatch[1];
  const idParam = parsed.searchParams.get('id');
  if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
  return null;
}

export function isGoogleDriveUrl(rawUrl?: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return GOOGLE_DRIVE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Returns ordered direct-image URL candidates for thumbnails/posters.
 * Automatically converts Google Drive share links (/file/d/ID/view, ?id=ID, uc?id=ID)
 * and Dropbox share links (?dl=0 -> ?raw=1) into directly embeddable image URLs.
 */
export function getThumbnailCandidates(rawUrl?: string): string[] {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/')) {
    return [trimmed];
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (GOOGLE_DRIVE_HOSTS.has(host) || host === 'lh3.googleusercontent.com') {
      const fileId = extractGoogleDriveFileId(parsed);
      if (fileId) {
        return [
          `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
          `https://lh3.googleusercontent.com/d/${fileId}=w1600`,
          `https://drive.google.com/uc?export=view&id=${fileId}`,
        ];
      }
    }

    if (host === 'dropbox.com' || host.endsWith('.dropbox.com')) {
      const direct = new URL(parsed.toString());
      direct.searchParams.delete('dl');
      direct.searchParams.set('raw', '1');
      return [direct.toString(), trimmed];
    }

    return [trimmed];
  } catch {
    return [trimmed];
  }
}

export function resolveThumbnailUrl(rawUrl?: string): string {
  return getThumbnailCandidates(rawUrl)[0] || '';
}

function extractTeraBoxShareKey(parsed: URL): string | null {
  const surlParam = parsed.searchParams.get('surl');
  if (surlParam && /^[a-zA-Z0-9_-]{4,}$/.test(surlParam)) return surlParam;
  const pathMatch = parsed.pathname.match(/\/s\/([a-zA-Z0-9_-]{4,})/);
  if (pathMatch?.[1]) {
    // Official TeraBox share URLs sometimes begin with '1' prefix before the surl key
    return pathMatch[1].startsWith('1') && pathMatch[1].length > 8
      ? pathMatch[1].slice(1)
      : pathMatch[1];
  }
  return null;
}

function isOfficialEmbedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return OFFICIAL_EMBED_HOSTS.some((h) => host === h);
}

function resolveOfficialEmbedUrl(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const vid = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (vid && /^[a-zA-Z0-9_-]{6,}$/.test(vid)) {
      return `https://www.youtube-nocookie.com/embed/${vid}?rel=0`;
    }
  }
  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    const embedMatch = parsed.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,})/);
    if (embedMatch?.[1]) {
      return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}?rel=0`;
    }
    const vid = parsed.searchParams.get('v');
    if (vid && /^[a-zA-Z0-9_-]{6,}$/.test(vid)) {
      return `https://www.youtube-nocookie.com/embed/${vid}?rel=0`;
    }
  }
  if (host === 'player.vimeo.com') {
    const idMatch = parsed.pathname.match(/^\/video\/(\d+)/);
    if (idMatch?.[1]) return `https://player.vimeo.com/video/${idMatch[1]}`;
  }
  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
  }
  if (host === 'dailymotion.com' || host === 'www.dailymotion.com' || host === 'geo.dailymotion.com') {
    if (parsed.pathname.includes('/player.html') || parsed.pathname.startsWith('/embed/')) {
      const safe = new URL(parsed.toString());
      safe.protocol = 'https:';
      return safe.toString();
    }
  }
  return null;
}

export function resolveVideoSource(source: VideoSource): ResolvedSource {
  const raw = source.url.trim();
  const providerLabel = getProviderLabel(source.provider);

  if (!isValidMediaUrl(raw)) {
    return {
      source,
      kind: 'unsupported',
      playbackUrl: '',
      originalUrl: raw,
      providerLabel,
      errorReason: 'Invalid URL format. Only authorized http:// or https:// media links are allowed.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      source,
      kind: 'unsupported',
      playbackUrl: '',
      originalUrl: raw,
      providerLabel,
      errorReason: 'Malformed URL cannot be parsed.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // HLS Stream
  if (source.provider === 'hls' || parsed.pathname.toLowerCase().endsWith('.m3u8')) {
    return {
      source,
      kind: 'hls',
      playbackUrl: parsed.toString(),
      originalUrl: raw,
      providerLabel: 'HLS Stream (.m3u8)',
    };
  }

  // Google Drive official /preview embed
  if (source.provider === 'google_drive' || GOOGLE_DRIVE_HOSTS.has(host)) {
    if (!GOOGLE_DRIVE_HOSTS.has(host)) {
      return {
        source,
        kind: 'unsupported',
        playbackUrl: '',
        originalUrl: raw,
        providerLabel: 'Google Drive',
        errorReason:
          'This link is not hosted on drive.google.com or docs.google.com. Paste an official Google Drive share URL.',
      };
    }
    const fileId = extractGoogleDriveFileId(parsed);
    if (!fileId) {
      return {
        source,
        kind: 'unsupported',
        playbackUrl: '',
        originalUrl: raw,
        providerLabel: 'Google Drive',
        errorReason:
          'Could not extract a valid Google Drive file ID. Paste a link like https://drive.google.com/file/d/FILE_ID/view.',
      };
    }
    return {
      source,
      kind: 'embed',
      playbackUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      originalUrl: raw,
      providerLabel: 'Google Drive Embed',
      embedNotice:
        'Using official Google Drive /preview embed. Ensure the file sharing permission is set to authorized viewers.',
    };
  }

  // TeraBox official share embed
  if (source.provider === 'terabox' || isTeraBoxHost(host)) {
    if (!isTeraBoxHost(host)) {
      return {
        source,
        kind: 'unsupported',
        playbackUrl: '',
        originalUrl: raw,
        providerLabel: 'TeraBox',
        errorReason:
          'This link does not match an official TeraBox share domain. Paste an authorized TeraBox share URL.',
      };
    }
    const shareKey = extractTeraBoxShareKey(parsed);
    if (!shareKey) {
      return {
        source,
        kind: 'unsupported',
        playbackUrl: '',
        originalUrl: raw,
        providerLabel: 'TeraBox',
        errorReason:
          'Could not recognize a valid TeraBox share key (/s/... or ?surl=...). Paste an authorized TeraBox share URL.',
      };
    }
    return {
      source,
      kind: 'embed',
      playbackUrl: `https://${host}/sharing/embed?surl=${encodeURIComponent(shareKey)}&resolution=1080&autoplay=false`,
      originalUrl: raw,
      providerLabel: 'TeraBox Embed',
      embedNotice:
        'Using official TeraBox share embed. Some regions or browsers may restrict third-party embeds; switch to a backup source if playback does not start.',
    };
  }

  // Official third-party embeds (YouTube, Vimeo, Dailymotion)
  if (source.provider === 'embed' || isOfficialEmbedHost(host)) {
    const embedUrl = resolveOfficialEmbedUrl(parsed);
    if (embedUrl) {
      return {
        source,
        kind: 'embed',
        playbackUrl: embedUrl,
        originalUrl: raw,
        providerLabel: 'Official Embed',
      };
    }
    return {
      source,
      kind: 'unsupported',
      playbackUrl: '',
      originalUrl: raw,
      providerLabel: 'Official Embed',
      errorReason:
        'Embed URL host is not in the supported official embed list (YouTube, Vimeo, Dailymotion, Google Drive, TeraBox).',
    };
  }

  // Direct HTML5 compatible video link
  return {
    source,
    kind: 'direct',
    playbackUrl: parsed.toString(),
    originalUrl: raw,
    providerLabel: 'Direct Video',
  };
}

/**
 * Returns playable (non-disabled) sources sorted by priority ascending,
 * with 'primary' preferred over 'backup' on equal priority.
 */
export function getOrderedPlayableSources(
  sources: VideoSource[] | undefined,
  fallbackDirectUrl?: string
): VideoSource[] {
  const list = (sources || []).filter((s) => s.status !== 'disabled');
  if (list.length > 0) {
    return [...list].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.role !== b.role) return a.role === 'primary' ? -1 : 1;
      return 0;
    });
  }
  if (fallbackDirectUrl && fallbackDirectUrl.trim()) {
    return [
      {
        id: 'default-primary',
        label: 'Primary Stream',
        provider: detectSourceProvider(fallbackDirectUrl),
        url: fallbackDirectUrl.trim(),
        role: 'primary',
        priority: 1,
        status: 'active',
        errorCount: 0,
      },
    ];
  }
  return [];
}

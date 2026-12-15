import type {
  AdCampaign,
  AppNotification,
  Category,
  CoinEconomyConfig,
  CommentItem,
  MoneyTopUpPackage,
  QrPaymentConfig,
  ReferralConfig,
  SponsorItem,
  SupportConfig,
  VideoItem,
  VipPlan,
} from '../types/index.ts';

export const POSTER_GRADIENTS: string[] = [
  'from-rose-950 via-stone-900 to-amber-950',
  'from-slate-950 via-indigo-950 to-zinc-900',
  'from-amber-950 via-rose-950 to-neutral-950',
  'from-cyan-950 via-slate-900 to-indigo-950',
  'from-emerald-950 via-zinc-900 to-stone-950',
  'from-fuchsia-950 via-purple-950 to-slate-950',
];

export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cat-chinese-series',
    name: 'Chinese Series',
    slug: 'chinese-series',
    description: 'Episodic Chinese drama series in full HD.',
  },
  {
    id: 'cat-ai-movies',
    name: 'AI Movies',
    slug: 'ai-movies',
    description: 'AI-crafted feature films, sci-fi stories, and visual cinema.',
  },
  {
    id: 'cat-chinese-movies-completed',
    name: 'Chinese Movies (Completed)',
    slug: 'chinese-movies-completed',
    description: 'Full-length completed Chinese feature films ready to watch in HD.',
  },
  {
    id: 'cat-manhwa-manga',
    name: 'Manhwa & Manga',
    slug: 'manhwa-manga',
    description: 'Manhwa and manga adaptations, animated chapters, and series.',
  },
];

// Clean production catalog: zero demo/sample videos preloaded.
// Authorized admins publish real movies, dramas, and shorts via Admin Studio.
export const SEED_VIDEOS: VideoItem[] = [];

export const SEED_NOTIFICATIONS: AppNotification[] = [];

export const SEED_COMMENTS: CommentItem[] = [];

export const DEFAULT_VIP_PLANS: VipPlan[] = [
  {
    id: 'vip-1m',
    name: '1-Month VIP Pass',
    kind: 'monthly',
    durationDays: 30,
    priceCents: 699,
    description: 'Full 30-day VIP access to all locked movies and drama episodes.',
    perks: [
      'Unlimited VIP movies & multi-season drama episodes',
      'Zero pre-roll, mid-roll, or post-roll video ads',
      'Full 1080p HD playback with speed & resume controls',
      'Server-timed automatic expiry notifications',
    ],
    active: true,
  },
  {
    id: 'vip-3m',
    name: '3-Month VIP Pass',
    kind: '3_month',
    durationDays: 90,
    priceCents: 1799,
    badge: 'Popular',
    description: '90 days of uninterrupted drama streaming with 14% savings.',
    perks: [
      'Everything in Monthly VIP for 90 days',
      'Ad-free viewing across Home, Watch & Shorts',
      'Priority playback on backup HD mirrors',
      'VIP Crown badge on profile & community comments',
    ],
    active: true,
  },
  {
    id: 'vip-6m',
    name: '6-Month VIP Pass',
    kind: '6_month',
    durationDays: 180,
    priceCents: 3199,
    badge: 'Save 24%',
    description: 'Half-year VIP pass built for multi-season drama followers.',
    perks: [
      '180 days of all-access VIP streaming',
      'No ads & instant unlock on new episode drops',
      'Early access to HD Originals & director cuts',
      'VIP expiry reminder 3 days before renewal',
    ],
    active: true,
  },
  {
    id: 'vip-12m',
    name: '12-Month Annual VIP',
    kind: '12_month',
    durationDays: 365,
    priceCents: 5499,
    badge: 'Best Value',
    description: 'Full 365-day archive membership with maximum annual savings.',
    perks: [
      '365 days unlimited access to the entire VIP library',
      'Zero ads across the entire platform',
      'Every future drama premiere included automatically',
      'Dedicated VIP support priority',
    ],
    active: true,
  },
];

export const DEFAULT_MONEY_TOPUP_PACKAGES: MoneyTopUpPackage[] = [
  {
    id: 'pkg-5',
    name: '$5 Starter Top-Up',
    priceCents: 500,
    creditCents: 500,
    bonusCoins: 0,
    active: true,
  },
  {
    id: 'pkg-15',
    name: '$15 Standard Top-Up',
    priceCents: 1500,
    creditCents: 1500,
    bonusCoins: 25,
    badge: 'Popular',
    active: true,
  },
  {
    id: 'pkg-30',
    name: '$30 Drama Bundle',
    priceCents: 3000,
    creditCents: 3000,
    bonusCoins: 75,
    badge: '+75 Bonus Coins',
    active: true,
  },
  {
    id: 'pkg-60',
    name: '$60 Collector Vault',
    priceCents: 6000,
    creditCents: 6000,
    bonusCoins: 200,
    badge: '+200 Bonus Coins',
    active: true,
  },
];

export const DEFAULT_COIN_ECONOMY: CoinEconomyConfig = {
  coinsPerUsd: 100,
  defaultEpisodeCoinPrice: 30,
  defaultMovieCoinPrice: 40,
  rewards: [
    {
      key: 'daily_checkin',
      label: 'Daily Check-In Bonus',
      amount: 15,
      cooldownHours: 24,
      active: true,
    },
    {
      key: 'profile_complete',
      label: 'Complete Your Profile Bio',
      amount: 25,
      cooldownHours: 0,
      active: true,
    },
    {
      key: 'first_playlist',
      label: 'Create Your First Playlist',
      amount: 20,
      cooldownHours: 0,
      active: true,
    },
  ],
};

export const DEFAULT_REFERRAL_CONFIG: ReferralConfig = {
  enabled: true,
  referrerRewardCoins: 50,
  refereeBonusCoins: 20,
  maxReferralsPerUser: null, // null = Unlimited referrals per member
};

export const DEFAULT_VIP_QR_CONFIG: QrPaymentConfig = {
  label: 'VIP Membership QR Desk',
  providerName: 'Authorized Bank / QR Transfer',
  accountName: 'Movie Play Drama HD — VIP Billing',
  accountNumber: 'Configure in Admin Studio → VIP QR',
  qrImageUrl: '',
  instructions:
    'Scan the VIP QR code, transfer the exact plan amount, then upload your payment receipt and reference code. VIP activates only after admin approval.',
};

export const DEFAULT_WALLET_QR_CONFIG: QrPaymentConfig = {
  label: 'Money Wallet Top-Up QR Desk',
  providerName: 'Authorized Bank / QR Transfer',
  accountName: 'Movie Play Drama HD — Wallet Treasury',
  accountNumber: 'Configure in Admin Studio → Wallet QR',
  qrImageUrl: '',
  instructions:
    'Scan the Money Wallet QR code (separate from VIP QR), complete your transfer, and upload the receipt screenshot. Balance credits only after server-verified approval.',
};

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  headline: 'Movie Play Drama HD Support Desk',
  hoursText: 'Daily 09:00 – 22:00 UTC',
  email: 'support@movieplay.example',
  telegramUrl: '',
  whatsappUrl: '',
  helpCenterUrl: '',
  supportQrLabel: 'Scan Support QR',
  supportQrImageUrl: '',
};

export const DEFAULT_ADS: AdCampaign[] = [];
export const DEFAULT_SPONSORS: SponsorItem[] = [];

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatViews(views: number): string {
  if (views >= 1_000_000) {
    return `${(views / 1_000_000).toFixed(1)}M views`;
  }
  if (views >= 1_000) {
    return `${(views / 1_000).toFixed(1)}K views`;
  }
  return `${views} views`;
}

export function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getEpisodeCount(video: VideoItem): number {
  if (!video.seasons) return 0;
  return video.seasons.reduce((acc, s) => acc + s.episodes.length, 0);
}

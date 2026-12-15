export type ContentType = 'movie' | 'drama' | 'short';

export type ThumbnailAspect = '16:9' | '9:16' | '1:1' | '4:3';

export interface ThumbnailCrop {
  aspect: ThumbnailAspect;
  focalX: number; // 0..100
  focalY: number; // 0..100
  zoom: number;   // 1..2
}

export type SourceProvider = 'direct' | 'hls' | 'google_drive' | 'terabox' | 'embed';
export type SourceRole = 'primary' | 'backup';
export type SourceStatus = 'active' | 'degraded' | 'disabled' | 'broken';

export interface VideoSource {
  id: string;
  label: string;
  provider: SourceProvider;
  url: string;
  role?: SourceRole;
  priority: number; // 1 = highest priority
  status: SourceStatus;
  errorCount: number;
  notes?: string;
  lastError?: string;
  lastErrorAt?: string;
}

export interface PlaybackErrorLog {
  id: string;
  videoId: string;
  videoTitle: string;
  episodeId?: string;
  episodeTitle?: string;
  sourceId: string;
  sourceLabel: string;
  provider: SourceProvider;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface Episode {
  id: string;
  episodeNumber: number;
  title: string;
  synopsis: string;
  durationSeconds: number;
  thumbnailUrl: string;
  videoUrl: string;
  isVip: boolean;
  coinPrice: number;
  releaseDate?: string;
  sources: VideoSource[];
}

export interface Season {
  seasonNumber: number;
  title: string;
  episodes: Episode[];
}

export interface VideoItem {
  id: string;
  title: string;
  slug: string;
  type: ContentType;
  categoryId: string;
  description: string;
  thumbnailUrl: string;
  backdropUrl?: string;
  posterGradient?: string;
  thumbnailCrop?: ThumbnailCrop;
  videoUrl: string;
  durationSeconds: number;
  releaseDate: string; // YYYY-MM-DD
  releaseYear: number;
  rating: number;
  views: number;
  likes: number;
  studioName: string;
  cast: string[];
  tags: string[];
  isVip: boolean;
  coinPrice: number;
  isFeatured: boolean;
  isPublished: boolean;
  deletedAt?: string | null;
  createdAt: string;
  seasons?: Season[];
  sources: VideoSource[];
  linkedDramaId?: string;
}

export interface VideoDraft {
  id: string;
  authorId: string;
  targetVideoId?: string | null;
  payload: Record<string, unknown>;
  updatedAt: string;
}

export type AdminRole =
  | 'super_admin'
  | 'video_manager'
  | 'moderator'
  | 'payment_manager'
  | 'vip_manager'
  | 'ads_manager'
  | 'sponsor_manager'
  | 'storage_manager'
  | 'support'
  | 'analytics_viewer';

export type UserRole = 'viewer' | AdminRole;

export type AdminPermission =
  | 'manage_videos'
  | 'publish_videos'
  | 'manage_categories'
  | 'manage_storage'
  | 'manage_comments'
  | 'manage_payments'
  | 'manage_vip'
  | 'manage_coins'
  | 'manage_ads'
  | 'manage_sponsors'
  | 'manage_support'
  | 'manage_roles'
  | 'view_analytics'
  | 'view_audit_logs';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  permissions: AdminPermission[];
  avatarInitials: string;
  bio: string;
  isVip: boolean;
  vipPlanId?: string;
  vipPlanName?: string;
  vipExpiresAt?: string;
  moneyBalanceCents: number;
  coinBalance: number;
  unlockedIds: string[];
  likedIds: string[];
  referralCode: string;
  referredByUserId?: string;
  createdAt: string;
  authProvider?: 'local_server' | 'supabase_email' | 'supabase_google';
}

export interface WatchHistoryItem {
  id: string;
  userId?: string;
  videoId: string;
  episodeId?: string;
  progressSeconds: number;
  durationSeconds: number;
  watchedAt: string;
}

export interface Playlist {
  id: string;
  userId?: string;
  name: string;
  description: string;
  videoIds: string[];
  isDefault?: boolean;
  createdAt: string;
}

export type VipPlanKind = 'monthly' | '3_month' | '6_month' | '12_month' | 'custom';

export interface VipPlan {
  id: string;
  name: string;
  kind: VipPlanKind;
  durationDays: number;
  priceCents: number;
  badge?: string;
  description: string;
  perks: string[];
  active: boolean;
}

export interface MoneyTopUpPackage {
  id: string;
  name: string;
  priceCents: number;
  creditCents: number;
  bonusCoins: number;
  badge?: string;
  active: boolean;
}

export interface CoinRewardRule {
  key: string;
  label: string;
  amount: number;
  cooldownHours: number; // 0 = one-time lifetime claim
  active: boolean;
}

export interface CoinEconomyConfig {
  coinsPerUsd: number;
  defaultEpisodeCoinPrice: number;
  defaultMovieCoinPrice: number;
  rewards: CoinRewardRule[];
}

export interface ReferralConfig {
  enabled: boolean;
  referrerRewardCoins: number;
  refereeBonusCoins: number;
  maxReferralsPerUser: number | null; // null = unlimited
}

export interface ReferralRecord {
  id: string;
  referrerUserId: string;
  referrerName: string;
  refereeUserId: string;
  refereeName: string;
  refereeEmail: string;
  referralCodeUsed: string;
  referrerCoinsAwarded: number;
  refereeCoinsAwarded: number;
  createdAt: string;
}

export interface QrPaymentConfig {
  label: string;
  providerName: string;
  accountName: string;
  accountNumber: string;
  qrImageUrl: string;
  instructions: string;
}

export type PaymentRequestType = 'vip' | 'wallet_topup';
export type PaymentRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentRequest {
  id: string;
  idempotencyKey: string;
  userId: string;
  userName: string;
  userEmail: string;
  type: PaymentRequestType;
  targetId: string;
  targetLabel: string;
  amountCents: number;
  referenceCode: string;
  receiptImageUrl: string;
  payerNote: string;
  status: PaymentRequestStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface MoneyWalletTransaction {
  id: string;
  userId: string;
  type: 'topup_approved' | 'vip_purchase' | 'coin_conversion' | 'refund';
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export interface CoinWalletTransaction {
  id: string;
  userId: string;
  type:
    | 'reward'
    | 'referral_reward'
    | 'conversion'
    | 'topup_bonus'
    | 'episode_unlock'
    | 'admin_adjustment';
  amount: number;
  balanceAfter: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export type AdPlacement =
  | 'home'
  | 'video_page'
  | 'pre_roll'
  | 'mid_roll'
  | 'post_roll'
  | 'shorts'
  | 'custom';

export interface AdCampaign {
  id: string;
  name: string;
  placement: AdPlacement;
  customPlacementKey?: string;
  thumbnailUrl: string;
  mediaUrl?: string;
  destinationUrl: string;
  backupUrl?: string;
  durationSeconds: number;
  skipDelaySeconds: number;
  frequencyCapPerDay: number;
  startAt?: string;
  endAt?: string;
  active: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export type SponsorPlacement = 'home' | 'video_page' | 'shorts' | 'custom';

export interface SponsorItem {
  id: string;
  name: string;
  tagline: string;
  logoUrl: string;
  thumbnailUrl: string;
  destinationUrl: string;
  backupUrl?: string;
  placements: SponsorPlacement[];
  targetVideoIds: string[];
  startAt?: string;
  endAt?: string;
  active: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export interface SupportConfig {
  headline: string;
  hoursText: string;
  email: string;
  telegramUrl: string;
  whatsappUrl: string;
  helpCenterUrl: string;
  supportQrLabel: string;
  supportQrImageUrl: string;
}

export type NotificationCategory = 'episode' | 'vip' | 'wallet' | 'coins' | 'sponsor' | 'system';

export interface AppNotification {
  id: string;
  userId?: string | null; // null = global broadcast
  category: NotificationCategory;
  title: string;
  message: string;
  isRead: boolean;
  targetPage?: AppPage;
  targetParams?: RouteParams;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  videoId: string;
  userId?: string;
  authorName: string;
  authorInitials: string;
  authorIsVip: boolean;
  text: string;
  likes: number;
  createdAt: string;
}

export interface AdminActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  createdAt: string;
}

export interface AnalyticsBucketRow {
  bucket: string;
  visitors: number;
  videoViews: number;
  adImpressions: number;
  adClicks: number;
  sponsorClicks: number;
  vipActivations: number;
  paymentsApproved: number;
  revenueCents: number;
  coinsRewarded: number;
  coinsSpent: number;
  storageErrors: number;
}

export interface ServerSystemStatus {
  mode: 'supabase' | 'local_server';
  supabaseConfigured: boolean;
  supabaseServerKeyConfigured: boolean;
  cloudDbStatus?: 'connected' | 'table_missing' | 'error' | 'not_configured';
  cloudDbLastSyncAt?: string;
  cloudDbError?: string;
  sessionSecretPersistent?: boolean;
  isEphemeralHost?: boolean;
  envDiagnostics?: {
    hasSupabaseUrl: boolean;
    hasServiceRoleKey: boolean;
    hasAnonKey: boolean;
    hasSessionSecret: boolean;
  };
  googleOAuthEnabled?: boolean;
  publicSupabaseUrl?: string;
  publicSupabaseAnonKey?: string;
  serverTimeUtc: string;
  needsAdminBootstrap: boolean;
  envAdminConfigured: boolean;
}

export type AppPage =
  | 'home'
  | 'shorts'
  | 'watch'
  | 'search'
  | 'category'
  | 'profile'
  | 'history'
  | 'playlists'
  | 'notifications'
  | 'vip'
  | 'wallet'
  | 'referrals'
  | 'support'
  | 'login'
  | 'register'
  | 'admin';

export interface RouteParams {
  videoId?: string;
  episodeId?: string;
  shortId?: string;
  categorySlug?: string;
  query?: string;
  playlistId?: string;
}

export interface RouteState {
  page: AppPage;
  params: RouteParams;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

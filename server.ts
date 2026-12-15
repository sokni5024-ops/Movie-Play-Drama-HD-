import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import type {
  AdCampaign,
  AdminActivityLog,
  AdminPermission,
  AnalyticsBucketRow,
  AppNotification,
  Category,
  CoinEconomyConfig,
  CoinWalletTransaction,
  CommentItem,
  Episode,
  MoneyTopUpPackage,
  MoneyWalletTransaction,
  PaymentRequest,
  PlaybackErrorLog,
  Playlist,
  QrPaymentConfig,
  ReferralConfig,
  ReferralRecord,
  SponsorItem,
  SupportConfig,
  UserAccount,
  UserRole,
  VideoDraft,
  VideoItem,
  VideoSource,
  VipPlan,
  WatchHistoryItem,
} from './src/types/index.ts';
import {
  DEFAULT_ADS,
  DEFAULT_COIN_ECONOMY,
  DEFAULT_MONEY_TOPUP_PACKAGES,
  DEFAULT_REFERRAL_CONFIG,
  DEFAULT_SPONSORS,
  DEFAULT_SUPPORT_CONFIG,
  DEFAULT_VIP_PLANS,
  DEFAULT_VIP_QR_CONFIG,
  DEFAULT_WALLET_QR_CONFIG,
  SEED_CATEGORIES,
  SEED_COMMENTS,
  SEED_NOTIFICATIONS,
  SEED_VIDEOS,
} from './src/data/seedData.ts';
import {
  ADMIN_ROLES,
  escapeCsvCell,
  hasPermission,
  isAdminRole,
  resolveEffectivePermissions,
} from './src/utils/rbac.ts';

// -----------------------------------------------------------------------------
// Server-Only Configuration (Never exposed to frontend)
// -----------------------------------------------------------------------------
const PORT = Number(process.env.PORT || 3000);
const IS_VERCEL = Boolean(process.env.VERCEL);
const IS_PROD = process.env.NODE_ENV === 'production' || IS_VERCEL;
function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return trimmed;
    if (/\/(rest|auth|storage|realtime|functions)\/v\d+/i.test(parsed.pathname)) {
      return parsed.origin;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

const SUPABASE_URL = normalizeSupabaseUrl(
  process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_PROJECT_URL ||
    ''
);
const SUPABASE_ANON_KEY = (
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();
const SUPABASE_SERVICE_ROLE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  ''
).trim();
const ENV_ADMIN_EMAIL = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
const ENV_ADMIN_PASSWORD = (process.env.ADMIN_BOOTSTRAP_PASSWORD || '').trim();
const IS_RENDER = Boolean(process.env.RENDER || process.env.RENDER_EXTERNAL_URL);
const IS_EPHEMERAL_HOST = IS_VERCEL || IS_RENDER;
// Path-confined local store directory (/tmp on Vercel serverless read-only FS)
const DATA_DIR = IS_VERCEL
  ? path.resolve('/tmp', '.movieplay_data')
  : path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'movieplay_store.json');

const SESSION_SECRET_PERSISTENT = Boolean(
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 24) ||
    (SUPABASE_SERVICE_ROLE_KEY && SUPABASE_SERVICE_ROLE_KEY.length >= 24)
);

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 24) {
    return process.env.SESSION_SECRET.trim();
  }
  // Derive a deterministic, high-entropy signing key in memory from SUPABASE_SERVICE_ROLE_KEY
  // so sessions remain valid across Render restarts and Vercel serverless instances without
  // writing secret files to disk.
  if (SUPABASE_SERVICE_ROLE_KEY && SUPABASE_SERVICE_ROLE_KEY.length >= 24) {
    return crypto
      .createHmac('sha256', SUPABASE_SERVICE_ROLE_KEY)
      .update('movieplay-drama-hd-session-key-v1')
      .digest('hex');
  }
  // In-memory random fallback for local preview (never written to disk)
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();

const supabaseServer =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

// Can verify user Supabase JWTs with either service-role key or public anon key
const supabaseAuthClient =
  supabaseServer ||
  (SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null);

interface StoredUser extends UserAccount {
  passwordHash?: string;
  passwordSalt?: string;
}

interface AnalyticsEvent {
  id: string;
  eventType:
    | 'visitor'
    | 'video_view'
    | 'ad_impression'
    | 'ad_click'
    | 'sponsor_impression'
    | 'sponsor_click'
    | 'vip_activated'
    | 'payment_approved'
    | 'coin_reward'
    | 'coin_spend'
    | 'storage_error';
  visitorId?: string;
  userId?: string;
  targetId?: string;
  amountNumeric?: number;
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  categories: Category[];
  videos: VideoItem[];
  drafts: VideoDraft[];
  comments: CommentItem[];
  history: WatchHistoryItem[];
  playlists: Playlist[];
  vipPlans: VipPlan[];
  moneyTopUpPackages: MoneyTopUpPackage[];
  coinEconomy: CoinEconomyConfig;
  referralConfig: ReferralConfig;
  referralRecords: ReferralRecord[];
  vipQrConfig: QrPaymentConfig;
  walletQrConfig: QrPaymentConfig;
  supportConfig: SupportConfig;
  paymentRequests: PaymentRequest[];
  moneyTransactions: MoneyWalletTransaction[];
  coinTransactions: CoinWalletTransaction[];
  coinRewardClaims: Record<string, Record<string, string>>; // userId -> rewardKey -> ISO
  ads: AdCampaign[];
  sponsors: SponsorItem[];
  notifications: AppNotification[];
  playbackErrors: PlaybackErrorLog[];
  activityLogs: AdminActivityLog[];
  analyticsEvents: AnalyticsEvent[];
  idempotencyCache: Record<string, { status: number; body: unknown; createdAt: string }>;
  vipExpiringNotified: Record<string, string>; // userId -> expiry ISO
}

// -----------------------------------------------------------------------------
// Password Hashing & HMAC-SHA256 Session Tokens
// -----------------------------------------------------------------------------
function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, iat: Date.now(), exp: Date.now() + SESSION_TTL_SECONDS * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || !decoded.exp || decoded.exp < Date.now()) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}

function stripUserSecrets(u: StoredUser): UserAccount {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = u;
  return {
    ...pub,
    permissions: resolveEffectivePermissions(u.role, u.permissions),
  };
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isSafeHttpOrImageUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (allowDataImage && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 2_200_000;
  }
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeText(val: unknown, maxLen = 400): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

// -----------------------------------------------------------------------------
// Store Load / Save & Server-Time VIP Expiration Sweep
// -----------------------------------------------------------------------------
function generateUniqueReferralCode(existingUsers: StoredUser[]): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const taken = new Set(
    existingUsers.map((u) => (u.referralCode || '').toUpperCase()).filter(Boolean)
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const bytes = crypto.randomBytes(8);
    let body = '';
    for (let i = 0; i < 8; i += 1) {
      body += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `MP-${body}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
  return `MP-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

function createInitialStore(): StoreData {
  const users: StoredUser[] = [];
  if (ENV_ADMIN_EMAIL && ENV_ADMIN_PASSWORD.length >= 8) {
    const { hash, salt } = hashPassword(ENV_ADMIN_PASSWORD);
    users.push({
      id: 'usr-super-admin',
      name: 'Super Admin',
      email: ENV_ADMIN_EMAIL,
      role: 'super_admin',
      permissions: resolveEffectivePermissions('super_admin'),
      avatarInitials: 'SA',
      bio: 'Platform Super Administrator',
      isVip: true,
      vipPlanName: 'Platform Admin Pass',
      moneyBalanceCents: 0,
      coinBalance: 0,
      unlockedIds: [],
      likedIds: [],
      referralCode: generateUniqueReferralCode(users),
      createdAt: new Date().toISOString(),
      authProvider: 'local_server',
      passwordHash: hash,
      passwordSalt: salt,
    });
  }

  return {
    users,
    categories: structuredClone(SEED_CATEGORIES),
    videos: structuredClone(SEED_VIDEOS),
    drafts: [],
    comments: structuredClone(SEED_COMMENTS),
    history: [],
    playlists: [],
    vipPlans: structuredClone(DEFAULT_VIP_PLANS),
    moneyTopUpPackages: structuredClone(DEFAULT_MONEY_TOPUP_PACKAGES),
    coinEconomy: structuredClone(DEFAULT_COIN_ECONOMY),
    referralConfig: structuredClone(DEFAULT_REFERRAL_CONFIG),
    referralRecords: [],
    vipQrConfig: structuredClone(DEFAULT_VIP_QR_CONFIG),
    walletQrConfig: structuredClone(DEFAULT_WALLET_QR_CONFIG),
    supportConfig: structuredClone(DEFAULT_SUPPORT_CONFIG),
    paymentRequests: [],
    moneyTransactions: [],
    coinTransactions: [],
    coinRewardClaims: {},
    ads: structuredClone(DEFAULT_ADS),
    sponsors: structuredClone(DEFAULT_SPONSORS),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    playbackErrors: [],
    activityLogs: [],
    analyticsEvents: [],
    idempotencyCache: {},
    vipExpiringNotified: {},
  };
}

let store: StoreData = createInitialStore();

const CLOUD_STATE_TABLE = 'app_state_store';
const CLOUD_STATE_KEY = 'primary_store_v1';
let cloudDbStatus: 'connected' | 'table_missing' | 'error' | 'not_configured' = supabaseServer
  ? 'error'
  : 'not_configured';
let cloudDbLastSyncAt: string | undefined;
let cloudDbError: string | undefined;
let lastCloudHydratedMs = 0;
let lastCloudUpdatedAt: string | null = null;
let hasHydratedFromCloud = false;
let cloudWriteDirty = false;
let activeHydrationPromise: Promise<void> | null = null;
let cloudWriteChain: Promise<void> = Promise.resolve();
let googleOAuthEnabledCache = false;
let googleOAuthCheckedMs = 0;

async function refreshGoogleOAuthStatus(force = false): Promise<void> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_URL.startsWith('https://')) {
    googleOAuthEnabledCache = false;
    return;
  }
  const now = Date.now();
  if (!force && now - googleOAuthCheckedMs < 30_000) return;
  googleOAuthCheckedMs = now;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const json = (await res.json()) as { external?: Record<string, boolean> };
      googleOAuthEnabledCache = Boolean(json?.external?.google);
    }
  } catch {
    // Keep last known value on transient network error
  }
}

function normalizeLoadedStore(parsed: Partial<StoreData>): boolean {
  store = {
    ...createInitialStore(),
    ...parsed,
  };
  let changed = false;
  if (!Array.isArray(store.users)) {
    store.users = [];
    changed = true;
  }
  for (const u of store.users) {
    if (!u.referralCode || typeof u.referralCode !== 'string') {
      u.referralCode = generateUniqueReferralCode(store.users);
      changed = true;
    }
    if (ENV_ADMIN_EMAIL && u.email.toLowerCase() === ENV_ADMIN_EMAIL && u.role !== 'super_admin') {
      u.role = 'super_admin';
      u.permissions = resolveEffectivePermissions('super_admin');
      changed = true;
    }
  }
  if (!store.referralConfig) {
    store.referralConfig = structuredClone(DEFAULT_REFERRAL_CONFIG);
    changed = true;
  }
  if (!Array.isArray(store.referralRecords)) {
    store.referralRecords = [];
    changed = true;
  }
  if (!store.coinRewardClaims || typeof store.coinRewardClaims !== 'object') {
    store.coinRewardClaims = {};
    changed = true;
  }
  return changed;
}

function writeLocalStoreCache(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_FILE);
  } catch (err) {
    console.error('[Store] Failed to persist local store cache:', err);
  }
}

function loadStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      const changed = normalizeLoadedStore(parsed);
      if (changed) writeLocalStoreCache();
    } else {
      writeLocalStoreCache();
    }
  } catch (err) {
    console.error('[Store] Failed to load local store, initializing clean store:', err);
    store = createInitialStore();
  }
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('Could not find the table')
  );
}

async function persistStoreToCloudNow(): Promise<void> {
  if (!supabaseServer) {
    cloudWriteDirty = false;
    return;
  }
  const nowIso = new Date().toISOString();
  const { error } = await supabaseServer
    .from(CLOUD_STATE_TABLE)
    .upsert(
      {
        key: CLOUD_STATE_KEY,
        payload: store,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );
  if (error) {
    if (isMissingTableError(error)) {
      cloudDbStatus = 'table_missing';
      cloudDbError =
        'Table public.app_state_store has not been created yet in Supabase SQL Editor.';
    } else {
      cloudDbStatus = 'error';
      cloudDbError = error.message || 'Failed to sync state to Supabase.';
    }
    console.error('[CloudStore] Persist error:', cloudDbError);
    return;
  }
  cloudWriteDirty = false;
  cloudDbStatus = 'connected';
  cloudDbError = undefined;
  cloudDbLastSyncAt = nowIso;
  lastCloudUpdatedAt = nowIso;
  lastCloudHydratedMs = Date.now();
  hasHydratedFromCloud = true;
}

function flushPendingCloudSave(): Promise<void> {
  if (!supabaseServer || !cloudWriteDirty) return cloudWriteChain;
  cloudWriteChain = cloudWriteChain
    .catch(() => {})
    .then(() => {
      if (!cloudWriteDirty) return;
      return persistStoreToCloudNow();
    });
  return cloudWriteChain;
}

async function ensureStoreHydrated(forceRefresh = false): Promise<void> {
  if (!supabaseServer) {
    cloudDbStatus = 'not_configured';
    return;
  }
  const now = Date.now();
  const ttlMs = IS_VERCEL ? 1200 : 5000;
  if (
    hasHydratedFromCloud &&
    !forceRefresh &&
    now - lastCloudHydratedMs < ttlMs &&
    cloudDbStatus === 'connected'
  ) {
    return;
  }
  if (cloudDbStatus === 'table_missing' && !forceRefresh && now - lastCloudHydratedMs < 15_000) {
    return;
  }
  if (activeHydrationPromise) {
    return activeHydrationPromise;
  }

  activeHydrationPromise = (async () => {
    try {
      // Wait for any in-flight cloud write before pulling
      if (cloudWriteDirty) {
        await flushPendingCloudSave();
      }
      const { data, error } = await supabaseServer
        .from(CLOUD_STATE_TABLE)
        .select('payload, updated_at')
        .eq('key', CLOUD_STATE_KEY)
        .maybeSingle();

      lastCloudHydratedMs = Date.now();

      if (error) {
        if (isMissingTableError(error)) {
          cloudDbStatus = 'table_missing';
          cloudDbError =
            'Table public.app_state_store has not been created yet in Supabase SQL Editor.';
        } else {
          cloudDbStatus = 'error';
          cloudDbError = error.message || 'Unable to connect to Supabase cloud store.';
        }
        return;
      }

      cloudDbStatus = 'connected';
      cloudDbError = undefined;

      if (data && data.payload && typeof data.payload === 'object') {
        const remoteUpdatedAt = typeof data.updated_at === 'string' ? data.updated_at : null;
        if (!hasHydratedFromCloud || remoteUpdatedAt !== lastCloudUpdatedAt) {
          const normalizedChanged = normalizeLoadedStore(data.payload as Partial<StoreData>);
          lastCloudUpdatedAt = remoteUpdatedAt;
          cloudDbLastSyncAt = remoteUpdatedAt || new Date().toISOString();
          hasHydratedFromCloud = true;
          writeLocalStoreCache();
          if (normalizedChanged) {
            cloudWriteDirty = true;
            await flushPendingCloudSave();
          }
        }
      } else {
        // First time syncing to an empty cloud table: seed it from current store
        hasHydratedFromCloud = true;
        cloudWriteDirty = true;
        await flushPendingCloudSave();
      }
    } catch (err) {
      cloudDbStatus = 'error';
      cloudDbError = err instanceof Error ? err.message : 'Cloud store hydration failed.';
      console.error('[CloudStore] Hydration error:', cloudDbError);
    } finally {
      activeHydrationPromise = null;
    }
  })();

  return activeHydrationPromise;
}

function saveStore(): void {
  writeLocalStoreCache();
  if (supabaseServer) {
    cloudWriteDirty = true;
    // Kick off background sync immediately; mutation middleware also awaits flushPendingCloudSave()
    void flushPendingCloudSave();
  }
}

function pushNotification(notif: Omit<AppNotification, 'id' | 'createdAt' | 'isRead'>): void {
  store.notifications.unshift({
    ...notif,
    id: `ntf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 500) {
    store.notifications = store.notifications.slice(0, 500);
  }
}

function logActivity(
  actor: StoredUser,
  action: string,
  targetType: string,
  summary: string,
  targetId?: string
): void {
  store.activityLogs.unshift({
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (store.activityLogs.length > 1000) {
    store.activityLogs = store.activityLogs.slice(0, 1000);
  }
}

function recordAnalytics(
  eventType: AnalyticsEvent['eventType'],
  opts: { visitorId?: string; userId?: string; targetId?: string; amountNumeric?: number } = {}
): void {
  store.analyticsEvents.push({
    id: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    eventType,
    visitorId: opts.visitorId,
    userId: opts.userId,
    targetId: opts.targetId,
    amountNumeric: opts.amountNumeric ?? 0,
    createdAt: new Date().toISOString(),
  });
  if (store.analyticsEvents.length > 25_000) {
    store.analyticsEvents = store.analyticsEvents.slice(-25_000);
  }
}

// Enforce VIP Expiration & Expiring-Soon Notifications strictly by Server UTC Time
function sweepVipExpirations(): boolean {
  const nowMs = Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  let dirty = false;

  for (const user of store.users) {
    if (!user.isVip || !user.vipExpiresAt) continue;
    const expMs = Date.parse(user.vipExpiresAt);
    if (!Number.isFinite(expMs)) continue;

    if (expMs <= nowMs) {
      user.isVip = false;
      const expiredPlan = user.vipPlanName || 'VIP Membership';
      user.vipPlanId = undefined;
      user.vipPlanName = undefined;
      user.vipExpiresAt = undefined;
      pushNotification({
        userId: user.id,
        category: 'vip',
        title: 'VIP Membership Expired',
        message: `Your ${expiredPlan} expired on ${new Date(expMs).toUTCString()}. Renew anytime via VIP QR or Money Wallet.`,
        targetPage: 'vip',
      });
      dirty = true;
    } else if (
      expMs - nowMs <= threeDaysMs &&
      store.vipExpiringNotified[user.id] !== user.vipExpiresAt
    ) {
      store.vipExpiringNotified[user.id] = user.vipExpiresAt;
      const daysLeft = Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000)));
      pushNotification({
        userId: user.id,
        category: 'vip',
        title: `VIP Expiring in ${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'}`,
        message: `Your ${user.vipPlanName || 'VIP Pass'} expires on ${new Date(expMs).toISOString().slice(0, 10)} UTC.`,
        targetPage: 'vip',
      });
      dirty = true;
    }
  }
  if (dirty) saveStore();
  return dirty;
}

loadStore();
sweepVipExpirations();
if (!IS_VERCEL) {
  setInterval(() => {
    sweepVipExpirations();
  }, 60_000).unref();
}

// -----------------------------------------------------------------------------
// Express App, Security Headers & Sliding-Window Rate Limiters
// -----------------------------------------------------------------------------
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const origin = req.headers.origin;
  if (origin && req.path.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Idempotency-Key, X-Visitor-Id, X-Requested-With'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

const SESSION_COOKIE_NAME = 'mpdh_session';

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isSecureRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || xfProto === 'https' || IS_PROD;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
    ...(secure ? ['Secure', 'Partitioned'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    ...(secure ? ['Secure', 'Partitioned'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function createRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const history = (buckets.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again.' });
      return;
    }
    history.push(now);
    buckets.set(ip, history);
    next();
  };
}

const authLimiter = createRateLimiter(60_000, 25);
const paymentLimiter = createRateLimiter(60_000, 20);
const apiLimiter = createRateLimiter(60_000, 240);

app.use('/api', apiLimiter);

// CSRF guard for cookie-authenticated state-changing requests
app.use('/api', (req, res, next) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (!isMutation) {
    next();
    return;
  }
  const hasBearer = Boolean(req.headers.authorization && req.headers.authorization.startsWith('Bearer '));
  const cookies = parseCookieHeader(req.headers.cookie);
  const hasCookieSession = Boolean(cookies[SESSION_COOKIE_NAME]);
  if (!hasBearer && hasCookieSession) {
    const hasCustomHeader = String(req.headers['x-requested-with'] || '').toLowerCase() === 'xmlhttprequest';
    const originHeader = String(req.headers.origin || '').trim();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    let originMatchesHost = false;
    if (originHeader && hostHeader) {
      try {
        originMatchesHost = new URL(originHeader).host === hostHeader;
      } catch {
        originMatchesHost = false;
      }
    }
    if (!hasCustomHeader && !originMatchesHost) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
  }
  next();
});

// Durable Supabase Cloud Store hydration (before routes) + flush (before mutation responses)
app.use('/api', async (req, res, next) => {
  try {
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    await ensureStoreHydrated(isMutation);
    if (isMutation && supabaseServer) {
      const origJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (cloudWriteDirty) {
          flushPendingCloudSave()
            .catch((err) => console.error('[CloudStore] Flush error:', err))
            .finally(() => {
              origJson(body);
            });
          return res;
        }
        return origJson(body);
      }) as typeof res.json;
    }
    next();
  } catch (err) {
    next(err);
  }
});

// -----------------------------------------------------------------------------
// Auth Middleware (Bearer Local HMAC or Supabase JWT Verification)
// -----------------------------------------------------------------------------
interface AuthedRequest extends Request {
  user?: StoredUser;
}

async function resolveUserFromToken(token: string): Promise<StoredUser | undefined> {
  if (!token) return undefined;

  // 1. Try local HMAC token
  const localUid = verifySessionToken(token);
  if (localUid) {
    return store.users.find((u) => u.id === localUid);
  }

  // 2. If Supabase client is configured (service role OR anon key), verify Supabase JWT
  if (supabaseAuthClient) {
    try {
      const { data, error } = await supabaseAuthClient.auth.getUser(token);
      if (!error && data.user) {
        const email = (data.user.email || '').toLowerCase();
        let existing = store.users.find((u) => u.id === data.user.id || (email && u.email === email));

        // Resolve role/permissions from Supabase profiles table or ADMIN_BOOTSTRAP_EMAIL if available
        let syncedRole: UserRole | undefined;
        let syncedPermissions: AdminPermission[] | undefined;
        let syncedName: string | undefined;

        if (email && ENV_ADMIN_EMAIL && email === ENV_ADMIN_EMAIL) {
          syncedRole = 'super_admin';
          syncedPermissions = resolveEffectivePermissions('super_admin');
        } else if (supabaseServer) {
          try {
            const { data: profileRow } = await supabaseServer
              .from('profiles')
              .select('role, permissions, display_name')
              .eq('id', data.user.id)
              .maybeSingle();
            if (profileRow) {
              const candidateRole = profileRow.role as UserRole | undefined;
              if (
                candidateRole &&
                (candidateRole === 'viewer' || (ADMIN_ROLES as string[]).includes(candidateRole))
              ) {
                syncedRole = candidateRole;
              }
              if (Array.isArray(profileRow.permissions)) {
                syncedPermissions = profileRow.permissions as AdminPermission[];
              }
              if (typeof profileRow.display_name === 'string' && profileRow.display_name.trim()) {
                syncedName = profileRow.display_name.trim();
              }
            }
          } catch {
            // profiles table may not exist yet; continue with local store
          }
        }

        if (!existing && email) {
          const name =
            syncedName ||
            (data.user.user_metadata?.full_name as string) ||
            (data.user.user_metadata?.name as string) ||
            email.split('@')[0];
          const finalRole: UserRole = syncedRole || 'viewer';
          existing = {
            id: data.user.id,
            name,
            email,
            role: finalRole,
            permissions: resolveEffectivePermissions(finalRole, syncedPermissions),
            avatarInitials: makeInitials(name),
            bio: '',
            isVip: finalRole === 'super_admin',
            moneyBalanceCents: 0,
            coinBalance: 0,
            unlockedIds: [],
            likedIds: [],
            referralCode: generateUniqueReferralCode(store.users),
            createdAt: new Date().toISOString(),
            authProvider:
              data.user.app_metadata?.provider === 'google'
                ? 'supabase_google'
                : 'supabase_email',
          };
          store.users.push(existing);
          saveStore();
        } else if (existing && syncedRole && existing.role === 'viewer' && syncedRole !== 'viewer') {
          existing.role = syncedRole;
          existing.permissions = resolveEffectivePermissions(syncedRole, syncedPermissions);
          saveStore();
        }
        return existing;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function resolveUserFromRequest(req: Request): Promise<StoredUser | undefined> {
  const header = req.headers.authorization;
  const bearerToken = header && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = (cookies[SESSION_COOKIE_NAME] || '').trim();

  if (bearerToken) {
    const fromBearer = await resolveUserFromToken(bearerToken);
    if (fromBearer) return fromBearer;
  }
  if (cookieToken && cookieToken !== bearerToken) {
    return resolveUserFromToken(cookieToken);
  }
  return undefined;
}

async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  req.user = await resolveUserFromRequest(req);
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

function requireAnyAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Session expired or not signed in. Please sign in again.' });
    return;
  }
  if (!isAdminRole(req.user.role)) {
    res.status(403).json({
      error: `Forbidden: admin authorization required (signed in as ${req.user.email}, role: ${req.user.role})`,
    });
    return;
  }
  next();
}

function requirePermission(perm: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Session expired or not signed in. Please sign in again.' });
      return;
    }
    if (!hasPermission(req.user, perm)) {
      res.status(403).json({
        error: `Forbidden: account ${req.user.email} (${req.user.role}) is missing required permission (${perm})`,
      });
      return;
    }
    next();
  };
}

function getSystemStatus() {
  const hasSuperAdmin = store.users.some((u) => u.role === 'super_admin');
  const hasPublicSupabase = Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      SUPABASE_URL.startsWith('https://') &&
      !SUPABASE_URL.includes('YOUR-PROJECT-REF')
  );
  return {
    mode: hasPublicSupabase || cloudDbStatus === 'connected' ? ('supabase' as const) : ('local_server' as const),
    supabaseConfigured: hasPublicSupabase,
    supabaseServerKeyConfigured: Boolean(supabaseServer),
    cloudDbStatus,
    cloudDbLastSyncAt,
    cloudDbError,
    sessionSecretPersistent: SESSION_SECRET_PERSISTENT,
    isEphemeralHost: IS_EPHEMERAL_HOST,
    envDiagnostics: {
      hasSupabaseUrl: Boolean(SUPABASE_URL && SUPABASE_URL.startsWith('https://')),
      hasServiceRoleKey: Boolean(SUPABASE_SERVICE_ROLE_KEY && SUPABASE_SERVICE_ROLE_KEY.length >= 20),
      hasAnonKey: Boolean(SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.length >= 20),
      hasSessionSecret: Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 24),
    },
    googleOAuthEnabled: googleOAuthEnabledCache,
    publicSupabaseUrl: hasPublicSupabase ? SUPABASE_URL : undefined,
    publicSupabaseAnonKey: hasPublicSupabase ? SUPABASE_ANON_KEY : undefined,
    serverTimeUtc: new Date().toISOString(),
    needsAdminBootstrap: !hasSuperAdmin,
    envAdminConfigured: Boolean(ENV_ADMIN_EMAIL && ENV_ADMIN_PASSWORD),
  };
}

function buildBootstrapPayload(user?: StoredUser) {
  sweepVipExpirations();
  const adminCanVideos = hasPermission(user, 'manage_videos');
  const visibleVideos = adminCanVideos
    ? store.videos
    : store.videos.filter((v) => v.isPublished && !v.deletedAt);

  const visibleNotifications = store.notifications.filter(
    (n) => !n.userId || (user && n.userId === user.id)
  );

  const visiblePayments =
    hasPermission(user, 'manage_payments') || hasPermission(user, 'manage_vip')
      ? store.paymentRequests
      : user
      ? store.paymentRequests.filter((p) => p.userId === user.id)
      : [];

  const visibleMoneyTx = hasPermission(user, 'manage_payments')
    ? store.moneyTransactions
    : user
    ? store.moneyTransactions.filter((t) => t.userId === user.id)
    : [];

  const visibleCoinTx = hasPermission(user, 'manage_coins')
    ? store.coinTransactions
    : user
    ? store.coinTransactions.filter((t) => t.userId === user.id)
    : [];

  const visibleReferrals = hasPermission(user, 'manage_coins')
    ? store.referralRecords
    : user
    ? store.referralRecords.filter((r) => r.referrerUserId === user.id || r.refereeUserId === user.id)
    : [];

  return {
    systemStatus: getSystemStatus(),
    currentUser: user ? stripUserSecrets(user) : null,
    categories: store.categories,
    videos: visibleVideos,
    drafts: adminCanVideos ? store.drafts : [],
    comments: store.comments,
    history: user ? store.history.filter((h) => h.userId === user.id) : [],
    playlists: user ? store.playlists.filter((p) => p.userId === user.id) : [],
    vipPlans: hasPermission(user, 'manage_vip')
      ? store.vipPlans
      : store.vipPlans.filter((p) => p.active),
    moneyTopUpPackages: hasPermission(user, 'manage_payments')
      ? store.moneyTopUpPackages
      : store.moneyTopUpPackages.filter((p) => p.active),
    coinEconomy: store.coinEconomy,
    referralConfig: store.referralConfig,
    referralRecords: visibleReferrals,
    vipQrConfig: store.vipQrConfig,
    walletQrConfig: store.walletQrConfig,
    supportConfig: store.supportConfig,
    paymentRequests: visiblePayments,
    moneyTransactions: visibleMoneyTx,
    coinTransactions: visibleCoinTx,
    coinRewardClaims: user ? store.coinRewardClaims[user.id] || {} : {},
    ads: hasPermission(user, 'manage_ads') ? store.ads : store.ads.filter((a) => a.active),
    sponsors: hasPermission(user, 'manage_sponsors')
      ? store.sponsors
      : store.sponsors.filter((s) => s.active),
    notifications: visibleNotifications,
    playbackErrors:
      hasPermission(user, 'manage_storage') || hasPermission(user, 'view_analytics')
        ? store.playbackErrors
        : [],
    activityLogs: hasPermission(user, 'view_audit_logs') ? store.activityLogs : [],
    users: hasPermission(user, 'manage_roles') ? store.users.map(stripUserSecrets) : [],
  };
}

// -----------------------------------------------------------------------------
// System & Bootstrap Routes
// -----------------------------------------------------------------------------
app.get('/api/system/status', async (_req, res) => {
  sweepVipExpirations();
  await refreshGoogleOAuthStatus();
  res.json(getSystemStatus());
});

app.get('/api/bootstrap', attachUser, async (req: AuthedRequest, res) => {
  await refreshGoogleOAuthStatus();
  // Sliding 30-day HttpOnly session cookie renewal so active users never get randomly signed out
  if (req.user) {
    setSessionCookie(req, res, signSessionToken(req.user.id));
  }
  const visitorId = sanitizeText(req.headers['x-visitor-id'], 80);
  if (visitorId) {
    const today = new Date().toISOString().slice(0, 10);
    const alreadySeen = store.analyticsEvents.some(
      (e) =>
        e.eventType === 'visitor' &&
        e.visitorId === visitorId &&
        e.createdAt.slice(0, 10) === today
    );
    if (!alreadySeen) {
      recordAnalytics('visitor', { visitorId, userId: req.user?.id });
      saveStore();
    }
  }
  res.json(buildBootstrapPayload(req.user));
});

// -----------------------------------------------------------------------------
// Auth Routes (Register, Login, One-Time Super Admin Bootstrap, Profile)
// -----------------------------------------------------------------------------
app.post('/api/auth/bootstrap-admin', authLimiter, (req, res) => {
  if (store.users.some((u) => u.role === 'super_admin')) {
    res.status(403).json({ error: 'Super Admin has already been initialized.' });
    return;
  }
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Valid name and email are required.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Super Admin password must be at least 8 characters.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const admin: StoredUser = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    name,
    email,
    role: 'super_admin',
    permissions: resolveEffectivePermissions('super_admin'),
    avatarInitials: makeInitials(name),
    bio: 'Platform Super Administrator',
    isVip: true,
    vipPlanName: 'Platform Admin Pass',
    moneyBalanceCents: 0,
    coinBalance: 0,
    unlockedIds: [],
    likedIds: [],
    referralCode: generateUniqueReferralCode(store.users),
    createdAt: new Date().toISOString(),
    authProvider: 'local_server',
    passwordHash: hash,
    passwordSalt: salt,
  };
  store.users.push(admin);
  logActivity(admin, 'bootstrap_super_admin', 'user', `Initialized Super Admin ${email}`, admin.id);
  saveStore();

  const token = signSessionToken(admin.id);
  setSessionCookie(req, res, token);
  res.status(201).json({
    token,
    user: stripUserSecrets(admin),
    bootstrap: buildBootstrapPayload(admin),
  });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawReferralCode = sanitizeText(req.body?.referralCode, 40).toUpperCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Valid name and email address are required.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let referrer: StoredUser | undefined;
  if (rawReferralCode) {
    referrer = store.users.find(
      (u) => (u.referralCode || '').toUpperCase() === rawReferralCode && u.email !== email
    );
    if (!referrer) {
      res.status(400).json({ error: 'Referral code not found. Leave blank or verify the invite link.' });
      return;
    }
  }

  const { hash, salt } = hashPassword(password);
  const user: StoredUser = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    name,
    email,
    role: 'viewer',
    permissions: [],
    avatarInitials: makeInitials(name),
    bio: '',
    isVip: false,
    moneyBalanceCents: 0,
    coinBalance: 0,
    unlockedIds: [],
    likedIds: [],
    referralCode: generateUniqueReferralCode(store.users),
    referredByUserId: referrer?.id,
    createdAt: new Date().toISOString(),
    authProvider: 'local_server',
    passwordHash: hash,
    passwordSalt: salt,
  };
  store.users.push(user);

  // Process Referral Gold Coin Rewards (Server-Authoritative, Unlimited or Admin-Capped)
  if (referrer && store.referralConfig.enabled) {
    const existingCount = store.referralRecords.filter(
      (r) => r.referrerUserId === referrer!.id
    ).length;
    const cap = store.referralConfig.maxReferralsPerUser;
    const underLimit = cap === null || cap <= 0 || existingCount < cap;
    if (underLimit) {
      const referrerAward = Math.max(0, Math.floor(store.referralConfig.referrerRewardCoins || 0));
      const refereeAward = Math.max(0, Math.floor(store.referralConfig.refereeBonusCoins || 0));
      const recordId = `ref-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

      if (referrerAward > 0) {
        referrer.coinBalance += referrerAward;
        store.coinTransactions.unshift({
          id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          userId: referrer.id,
          type: 'referral_reward',
          amount: referrerAward,
          balanceAfter: referrer.coinBalance,
          description: `Friend referral bonus (${user.name} joined via ${referrer.referralCode})`,
          referenceId: recordId,
          createdAt: new Date().toISOString(),
        });
        recordAnalytics('coin_reward', {
          userId: referrer.id,
          targetId: recordId,
          amountNumeric: referrerAward,
        });
        pushNotification({
          userId: referrer.id,
          category: 'coins',
          title: `Friend Joined! +${referrerAward} Gold Coins`,
          message: `${user.name} registered using your invite link (${referrer.referralCode}).`,
          targetPage: 'referrals',
        });
      }

      if (refereeAward > 0) {
        user.coinBalance += refereeAward;
        store.coinTransactions.unshift({
          id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          userId: user.id,
          type: 'referral_reward',
          amount: refereeAward,
          balanceAfter: user.coinBalance,
          description: `Welcome referral bonus from ${referrer.name}`,
          referenceId: recordId,
          createdAt: new Date().toISOString(),
        });
        recordAnalytics('coin_reward', {
          userId: user.id,
          targetId: recordId,
          amountNumeric: refereeAward,
        });
      }

      store.referralRecords.unshift({
        id: recordId,
        referrerUserId: referrer.id,
        referrerName: referrer.name,
        refereeUserId: user.id,
        refereeName: user.name,
        refereeEmail: user.email,
        referralCodeUsed: referrer.referralCode,
        referrerCoinsAwarded: referrerAward,
        refereeCoinsAwarded: refereeAward,
        createdAt: new Date().toISOString(),
      });
    }
  }

  store.playlists.push({
    id: `pl-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    userId: user.id,
    name: 'Watch Later',
    description: 'Saved titles queued for your next session.',
    videoIds: [],
    isDefault: true,
    createdAt: new Date().toISOString(),
  });
  saveStore();

  const token = signSessionToken(user.id);
  setSessionCookie(req, res, token);
  res.status(201).json({
    token,
    user: stripUserSecrets(user),
    bootstrap: buildBootstrapPayload(user),
  });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = store.users.find((u) => u.email === email);
  if (!user || !user.passwordHash || !user.passwordSalt) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  sweepVipExpirations();
  const token = signSessionToken(user.id);
  setSessionCookie(req, res, token);
  res.json({
    token,
    user: stripUserSecrets(user),
    bootstrap: buildBootstrapPayload(user),
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.patch('/api/profile', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    user.name = sanitizeText(req.body.name, 80);
    user.avatarInitials = makeInitials(user.name);
  }
  if (typeof req.body?.bio === 'string') {
    user.bio = sanitizeText(req.body.bio, 300);
  }
  saveStore();
  res.json({ user: stripUserSecrets(user) });
});

// -----------------------------------------------------------------------------
// Viewer Interactions (Likes, Comments, History, Playlists, Notifications)
// -----------------------------------------------------------------------------
app.post('/api/videos/:id/like', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id && !v.deletedAt);
  if (!video) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  const idx = user.likedIds.indexOf(video.id);
  let liked = false;
  if (idx >= 0) {
    user.likedIds.splice(idx, 1);
    video.likes = Math.max(0, video.likes - 1);
  } else {
    user.likedIds.push(video.id);
    video.likes += 1;
    liked = true;
  }
  saveStore();
  res.json({ liked, likes: video.likes, likedIds: user.likedIds });
});

app.post('/api/videos/:id/comments', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id && !v.deletedAt);
  if (!video) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  const text = sanitizeText(req.body?.text, 800);
  if (!text) {
    res.status(400).json({ error: 'Comment text is required' });
    return;
  }
  const cmt: CommentItem = {
    id: `cmt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    videoId: video.id,
    userId: user.id,
    authorName: user.name,
    authorInitials: user.avatarInitials,
    authorIsVip: user.isVip,
    text,
    likes: 0,
    createdAt: new Date().toISOString(),
  };
  store.comments.unshift(cmt);
  saveStore();
  res.status(201).json({ comment: cmt });
});

app.delete('/api/comments/:id', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idx = store.comments.findIndex((c) => c.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  const cmt = store.comments[idx];
  const canDelete = cmt.userId === user.id || hasPermission(user, 'manage_comments');
  if (!canDelete) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  store.comments.splice(idx, 1);
  if (cmt.userId !== user.id) {
    logActivity(user, 'moderate_delete_comment', 'comment', `Removed comment by ${cmt.authorName}`, cmt.id);
  }
  saveStore();
  res.json({ ok: true });
});

app.post('/api/history', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const videoId = sanitizeText(req.body?.videoId, 100);
  const episodeId = req.body?.episodeId ? sanitizeText(req.body.episodeId, 100) : undefined;
  const progressSeconds = Math.max(0, Math.floor(Number(req.body?.progressSeconds) || 0));
  const durationSeconds = Math.max(1, Math.floor(Number(req.body?.durationSeconds) || 1));
  if (!videoId) {
    res.status(400).json({ error: 'videoId required' });
    return;
  }
  const existingIdx = store.history.findIndex(
    (h) => h.userId === user.id && h.videoId === videoId && h.episodeId === episodeId
  );
  const entry: WatchHistoryItem = {
    id: existingIdx >= 0 ? store.history[existingIdx].id : `hist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    userId: user.id,
    videoId,
    episodeId,
    progressSeconds,
    durationSeconds,
    watchedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) store.history.splice(existingIdx, 1);
  store.history.unshift(entry);
  saveStore();
  res.json({ history: store.history.filter((h) => h.userId === user.id) });
});

app.delete('/api/history/:id', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  store.history = store.history.filter((h) => !(h.id === req.params.id && h.userId === user.id));
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/history', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  store.history = store.history.filter((h) => h.userId !== user.id);
  saveStore();
  res.json({ ok: true });
});

app.post('/api/playlists', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const name = sanitizeText(req.body?.name, 80);
  const description = sanitizeText(req.body?.description, 240);
  const initialVideoId = sanitizeText(req.body?.initialVideoId, 100);
  if (!name) {
    res.status(400).json({ error: 'Playlist name required' });
    return;
  }
  const pl: Playlist = {
    id: `pl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    name,
    description,
    videoIds: initialVideoId ? [initialVideoId] : [],
    createdAt: new Date().toISOString(),
  };
  store.playlists.push(pl);
  saveStore();
  res.status(201).json({ playlist: pl });
});

app.patch('/api/playlists/:id', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const pl = store.playlists.find((p) => p.id === req.params.id && p.userId === user.id);
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  const name = sanitizeText(req.body?.name, 80);
  const description = sanitizeText(req.body?.description, 240);
  if (!name) {
    res.status(400).json({ error: 'Playlist name required' });
    return;
  }
  pl.name = name;
  pl.description = description;
  saveStore();
  res.json({ playlist: pl });
});

app.delete('/api/playlists/:id', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  store.playlists = store.playlists.filter((p) => !(p.id === req.params.id && p.userId === user.id));
  saveStore();
  res.json({ ok: true });
});

app.post('/api/playlists/:id/toggle', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const pl = store.playlists.find((p) => p.id === req.params.id && p.userId === user.id);
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  const videoId = sanitizeText(req.body?.videoId, 100);
  if (!videoId) {
    res.status(400).json({ error: 'videoId required' });
    return;
  }
  const idx = pl.videoIds.indexOf(videoId);
  const added = idx < 0;
  if (added) pl.videoIds.push(videoId);
  else pl.videoIds.splice(idx, 1);
  saveStore();
  res.json({ added, playlist: pl });
});

app.post('/api/notifications/:id/read', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const n = store.notifications.find(
    (x) => x.id === req.params.id && (!x.userId || x.userId === user.id)
  );
  if (n) {
    n.isRead = true;
    saveStore();
  }
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  for (const n of store.notifications) {
    if (!n.userId || n.userId === user.id) n.isRead = true;
  }
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/notifications', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  store.notifications = store.notifications.filter((n) => n.userId !== user.id);
  saveStore();
  res.json({ ok: true });
});

// -----------------------------------------------------------------------------
// Real Tracking Endpoints (Views, Ads, Sponsors, Playback Errors)
// -----------------------------------------------------------------------------
app.post('/api/track/view', attachUser, (req: AuthedRequest, res) => {
  const videoId = sanitizeText(req.body?.videoId, 100);
  const visitorId = sanitizeText(req.headers['x-visitor-id'], 80);
  const video = store.videos.find((v) => v.id === videoId && !v.deletedAt);
  if (!video) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  video.views += 1;
  recordAnalytics('video_view', { visitorId, userId: req.user?.id, targetId: video.id });
  saveStore();
  res.json({ views: video.views });
});

app.post('/api/track/ad', attachUser, (req: AuthedRequest, res) => {
  const adId = sanitizeText(req.body?.adId, 100);
  const event = req.body?.event === 'click' ? 'click' : 'impression';
  const visitorId = sanitizeText(req.headers['x-visitor-id'], 80);
  const ad = store.ads.find((a) => a.id === adId && a.active);
  if (!ad) {
    res.status(404).json({ error: 'Ad not found' });
    return;
  }
  if (event === 'click') {
    ad.clicks += 1;
    recordAnalytics('ad_click', { visitorId, userId: req.user?.id, targetId: ad.id });
  } else {
    ad.impressions += 1;
    recordAnalytics('ad_impression', { visitorId, userId: req.user?.id, targetId: ad.id });
  }
  saveStore();
  res.json({ ok: true, impressions: ad.impressions, clicks: ad.clicks });
});

app.post('/api/track/sponsor', attachUser, (req: AuthedRequest, res) => {
  const sponsorId = sanitizeText(req.body?.sponsorId, 100);
  const event = req.body?.event === 'click' ? 'click' : 'impression';
  const visitorId = sanitizeText(req.headers['x-visitor-id'], 80);
  const sp = store.sponsors.find((s) => s.id === sponsorId && s.active);
  if (!sp) {
    res.status(404).json({ error: 'Sponsor not found' });
    return;
  }
  if (event === 'click') {
    sp.clicks += 1;
    recordAnalytics('sponsor_click', { visitorId, userId: req.user?.id, targetId: sp.id });
  } else {
    sp.impressions += 1;
    recordAnalytics('sponsor_impression', { visitorId, userId: req.user?.id, targetId: sp.id });
  }
  saveStore();
  res.json({ ok: true, impressions: sp.impressions, clicks: sp.clicks });
});

app.post('/api/track/playback-error', attachUser, (req: AuthedRequest, res) => {
  const videoId = sanitizeText(req.body?.videoId, 100);
  const episodeId = req.body?.episodeId ? sanitizeText(req.body.episodeId, 100) : undefined;
  const sourceId = sanitizeText(req.body?.sourceId, 100);
  const sourceLabel = sanitizeText(req.body?.sourceLabel, 120) || 'Unknown Source';
  const provider = sanitizeText(req.body?.provider, 30) as VideoSource['provider'];
  const errorCode = sanitizeText(req.body?.errorCode, 60) || 'PLAYBACK_ERROR';
  const errorMessage = sanitizeText(req.body?.errorMessage, 300) || 'Playback error occurred';

  const video = store.videos.find((v) => v.id === videoId);
  const logEntry: PlaybackErrorLog = {
    id: `err-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    videoId,
    videoTitle: video?.title || videoId,
    episodeId,
    sourceId,
    sourceLabel,
    provider: provider || 'direct',
    errorCode,
    errorMessage,
    createdAt: new Date().toISOString(),
  };
  store.playbackErrors.unshift(logEntry);
  if (store.playbackErrors.length > 200) store.playbackErrors = store.playbackErrors.slice(0, 200);

  if (video) {
    const patchSource = (s: VideoSource) => {
      if (s.id !== sourceId) return;
      s.errorCount += 1;
      s.lastError = errorMessage;
      s.lastErrorAt = logEntry.createdAt;
      if (s.errorCount >= 3 && s.status === 'active') s.status = 'degraded';
    };
    video.sources.forEach(patchSource);
    video.seasons?.forEach((sec) => sec.episodes.forEach((ep) => ep.sources.forEach(patchSource)));
  }

  recordAnalytics('storage_error', {
    visitorId: sanitizeText(req.headers['x-visitor-id'], 80),
    userId: req.user?.id,
    targetId: sourceId,
  });
  saveStore();
  res.status(201).json({ ok: true });
});

// -----------------------------------------------------------------------------
// Server-Authoritative Payments, VIP, Money Wallet & Gold Coin Wallet
// -----------------------------------------------------------------------------
app.post('/api/payments/submit', paymentLimiter, attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idempotencyKey = sanitizeText(
    req.headers['idempotency-key'] || req.body?.idempotencyKey,
    120
  );
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Idempotency-Key header is required.' });
    return;
  }
  const cacheKey = `${user.id}:pay:${idempotencyKey}`;
  if (store.idempotencyCache[cacheKey]) {
    const cached = store.idempotencyCache[cacheKey];
    res.status(cached.status).json(cached.body);
    return;
  }

  const type = req.body?.type === 'vip' ? 'vip' : req.body?.type === 'wallet_topup' ? 'wallet_topup' : null;
  const targetId = sanitizeText(req.body?.targetId, 100);
  const referenceCode = sanitizeText(req.body?.referenceCode, 100);
  const receiptImageUrl = typeof req.body?.receiptImageUrl === 'string' ? req.body.receiptImageUrl.trim() : '';
  const payerNote = sanitizeText(req.body?.payerNote, 300);

  if (!type || !targetId || !referenceCode) {
    res.status(400).json({ error: 'Payment type, target plan/package, and reference code are required.' });
    return;
  }
  if (!receiptImageUrl || !isSafeHttpOrImageUrl(receiptImageUrl, true)) {
    res.status(400).json({ error: 'A valid receipt image upload or HTTPS URL is required.' });
    return;
  }

  // Server-authoritative price lookup (NEVER trust client-supplied price)
  let amountCents = 0;
  let targetLabel = '';
  if (type === 'vip') {
    const plan = store.vipPlans.find((p) => p.id === targetId && p.active);
    if (!plan) {
      res.status(404).json({ error: 'Selected VIP plan is not active.' });
      return;
    }
    amountCents = plan.priceCents;
    targetLabel = `${plan.name} (${plan.durationDays}d)`;
  } else {
    const pkg = store.moneyTopUpPackages.find((p) => p.id === targetId && p.active);
    if (!pkg) {
      res.status(404).json({ error: 'Selected Money Wallet package is not active.' });
      return;
    }
    amountCents = pkg.priceCents;
    targetLabel = pkg.name;
  }

  const payment: PaymentRequest = {
    id: `pay-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    idempotencyKey,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    type,
    targetId,
    targetLabel,
    amountCents,
    referenceCode,
    receiptImageUrl,
    payerNote,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  store.paymentRequests.unshift(payment);
  pushNotification({
    userId: user.id,
    category: type === 'vip' ? 'vip' : 'wallet',
    title: type === 'vip' ? 'VIP Receipt Submitted' : 'Money Wallet Top-Up Submitted',
    message: `Receipt #${referenceCode} for ${targetLabel} is pending admin verification.`,
    targetPage: type === 'vip' ? 'vip' : 'wallet',
  });

  const body = { payment, bootstrap: buildBootstrapPayload(user) };
  store.idempotencyCache[cacheKey] = { status: 201, body, createdAt: new Date().toISOString() };
  saveStore();
  res.status(201).json(body);
});

app.post('/api/vip/purchase-with-wallet', paymentLimiter, attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idempotencyKey = sanitizeText(req.headers['idempotency-key'], 120);
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Idempotency-Key header is required.' });
    return;
  }
  const cacheKey = `${user.id}:vipwallet:${idempotencyKey}`;
  if (store.idempotencyCache[cacheKey]) {
    res.status(store.idempotencyCache[cacheKey].status).json(store.idempotencyCache[cacheKey].body);
    return;
  }

  const planId = sanitizeText(req.body?.planId, 100);
  const plan = store.vipPlans.find((p) => p.id === planId && p.active);
  if (!plan) {
    res.status(404).json({ error: 'VIP plan not found.' });
    return;
  }
  if (user.moneyBalanceCents < plan.priceCents) {
    res.status(400).json({ error: 'Insufficient approved Money Wallet balance.' });
    return;
  }

  user.moneyBalanceCents -= plan.priceCents;
  const baseMs = Math.max(Date.now(), user.vipExpiresAt ? Date.parse(user.vipExpiresAt) || 0 : 0);
  const nextExpiry = new Date(baseMs + plan.durationDays * 86_400_000).toISOString();
  user.isVip = true;
  user.vipPlanId = plan.id;
  user.vipPlanName = plan.name;
  user.vipExpiresAt = nextExpiry;

  store.moneyTransactions.unshift({
    id: `mtx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    type: 'vip_purchase',
    amountCents: -plan.priceCents,
    balanceAfterCents: user.moneyBalanceCents,
    description: `Purchased ${plan.name} (${plan.durationDays} days)`,
    referenceId: plan.id,
    createdAt: new Date().toISOString(),
  });

  pushNotification({
    userId: user.id,
    category: 'vip',
    title: `${plan.name} Activated`,
    message: `Your VIP access is active until ${nextExpiry.slice(0, 10)} UTC.`,
    targetPage: 'vip',
  });
  recordAnalytics('vip_activated', { userId: user.id, targetId: plan.id, amountNumeric: plan.priceCents });

  const body = { bootstrap: buildBootstrapPayload(user) };
  store.idempotencyCache[cacheKey] = { status: 200, body, createdAt: new Date().toISOString() };
  saveStore();
  res.json(body);
});

app.post('/api/wallet/convert-to-coins', paymentLimiter, attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idempotencyKey = sanitizeText(req.headers['idempotency-key'], 120);
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Idempotency-Key header is required.' });
    return;
  }
  const cacheKey = `${user.id}:convert:${idempotencyKey}`;
  if (store.idempotencyCache[cacheKey]) {
    res.status(store.idempotencyCache[cacheKey].status).json(store.idempotencyCache[cacheKey].body);
    return;
  }

  const amountCents = Math.floor(Number(req.body?.amountCents) || 0);
  if (amountCents < 100 || amountCents > 100_000) {
    res.status(400).json({ error: 'Conversion amount must be between $1.00 and $1,000.00.' });
    return;
  }
  if (user.moneyBalanceCents < amountCents) {
    res.status(400).json({ error: 'Insufficient approved Money Wallet balance.' });
    return;
  }

  const coinsEarned = Math.floor((amountCents / 100) * store.coinEconomy.coinsPerUsd);
  if (coinsEarned <= 0) {
    res.status(400).json({ error: 'Conversion yields zero coins.' });
    return;
  }

  user.moneyBalanceCents -= amountCents;
  user.coinBalance += coinsEarned;

  const refId = `conv-${Date.now()}`;
  store.moneyTransactions.unshift({
    id: `mtx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    type: 'coin_conversion',
    amountCents: -amountCents,
    balanceAfterCents: user.moneyBalanceCents,
    description: `Converted to ${coinsEarned} Gold Coins`,
    referenceId: refId,
    createdAt: new Date().toISOString(),
  });
  store.coinTransactions.unshift({
    id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    type: 'conversion',
    amount: coinsEarned,
    balanceAfter: user.coinBalance,
    description: `Converted from Money Wallet ($${(amountCents / 100).toFixed(2)})`,
    referenceId: refId,
    createdAt: new Date().toISOString(),
  });
  pushNotification({
    userId: user.id,
    category: 'coins',
    title: `+${coinsEarned} Gold Coins Added`,
    message: `Converted $${(amountCents / 100).toFixed(2)} from Money Wallet to Gold Coins.`,
    targetPage: 'wallet',
  });

  const body = { coinsEarned, bootstrap: buildBootstrapPayload(user) };
  store.idempotencyCache[cacheKey] = { status: 200, body, createdAt: new Date().toISOString() };
  saveStore();
  res.json(body);
});

app.post('/api/coins/claim-reward', paymentLimiter, attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const rewardKey = sanitizeText(req.body?.rewardKey, 80);
  const rule = store.coinEconomy.rewards.find((r) => r.key === rewardKey && r.active);
  if (!rule || rule.amount <= 0) {
    res.status(404).json({ error: 'Reward rule is not active.' });
    return;
  }

  // Server-enforced eligibility checks
  if (rule.key === 'profile_complete' && (user.bio || '').trim().length < 5) {
    res.status(400).json({ error: 'Add a short profile bio (at least 5 characters) in Profile first before claiming this reward.' });
    return;
  }
  if (
    rule.key === 'first_playlist' &&
    !store.playlists.some((p) => p.userId === user.id && !p.isDefault)
  ) {
    res.status(400).json({ error: 'Create a custom playlist in Playlists first before claiming this reward.' });
    return;
  }

  if (!store.coinRewardClaims || typeof store.coinRewardClaims !== 'object') {
    store.coinRewardClaims = {};
  }
  const userClaims = store.coinRewardClaims[user.id] || {};
  const lastClaimIso = userClaims[rewardKey];
  if (lastClaimIso) {
    if (rule.cooldownHours === 0) {
      res.status(409).json({ error: 'This one-time reward has already been claimed.' });
      return;
    }
    const elapsedHrs = (Date.now() - Date.parse(lastClaimIso)) / (60 * 60 * 1000);
    if (elapsedHrs < rule.cooldownHours) {
      const hrsLeft = Math.ceil(rule.cooldownHours - elapsedHrs);
      res.status(409).json({ error: `Already claimed. Try again in ${hrsLeft}h.` });
      return;
    }
  }

  const nowIso = new Date().toISOString();
  store.coinRewardClaims[user.id] = { ...userClaims, [rewardKey]: nowIso };
  user.coinBalance = (Number(user.coinBalance) || 0) + rule.amount;

  store.coinTransactions.unshift({
    id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    type: 'reward',
    amount: rule.amount,
    balanceAfter: user.coinBalance,
    description: `Reward: ${rule.label}`,
    referenceId: rewardKey,
    createdAt: nowIso,
  });
  pushNotification({
    userId: user.id,
    category: 'coins',
    title: `+${rule.amount} Gold Coins Earned`,
    message: `You claimed "${rule.label}".`,
    targetPage: 'wallet',
  });
  recordAnalytics('coin_reward', { userId: user.id, targetId: rewardKey, amountNumeric: rule.amount });
  saveStore();
  res.json({ amount: rule.amount, bootstrap: buildBootstrapPayload(user) });
});

app.post('/api/coins/unlock', paymentLimiter, attachUser, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const targetId = sanitizeText(req.body?.targetId, 120);
  if (!targetId) {
    res.status(400).json({ error: 'targetId is required' });
    return;
  }
  if (user.unlockedIds.includes(targetId)) {
    res.json({ alreadyUnlocked: true, bootstrap: buildBootstrapPayload(user) });
    return;
  }

  // Server-authoritative coin price lookup (NEVER trust client coinPrice)
  let serverCoinPrice: number | null = null;
  let itemTitle = targetId;
  for (const v of store.videos) {
    if (v.id === targetId && !v.deletedAt) {
      serverCoinPrice = v.coinPrice ?? store.coinEconomy.defaultMovieCoinPrice;
      itemTitle = v.title;
      break;
    }
    if (v.seasons) {
      for (const s of v.seasons) {
        const ep = s.episodes.find((e) => e.id === targetId);
        if (ep) {
          serverCoinPrice = ep.coinPrice ?? store.coinEconomy.defaultEpisodeCoinPrice;
          itemTitle = `${v.title} — S${s.seasonNumber} E${ep.episodeNumber}`;
          break;
        }
      }
    }
    if (serverCoinPrice !== null) break;
  }

  if (serverCoinPrice === null) {
    res.status(404).json({ error: 'Content item not found.' });
    return;
  }
  if (user.coinBalance < serverCoinPrice) {
    res.status(400).json({ error: `Insufficient Gold Coins (need ${serverCoinPrice}c).` });
    return;
  }

  user.coinBalance -= serverCoinPrice;
  user.unlockedIds.push(targetId);

  store.coinTransactions.unshift({
    id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: user.id,
    type: 'episode_unlock',
    amount: -serverCoinPrice,
    balanceAfter: user.coinBalance,
    description: `Unlocked ${itemTitle}`,
    referenceId: targetId,
    createdAt: new Date().toISOString(),
  });
  recordAnalytics('coin_spend', { userId: user.id, targetId, amountNumeric: serverCoinPrice });
  saveStore();
  res.json({ unlocked: true, bootstrap: buildBootstrapPayload(user) });
});

// -----------------------------------------------------------------------------
// Admin: Payments Approval / Rejection (Atomic & Immutable)
// -----------------------------------------------------------------------------
app.post('/api/admin/payments/:id/review', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const actor = req.user!;
  const payment = store.paymentRequests.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment request not found.' });
    return;
  }
  const authorized =
    hasPermission(actor, 'manage_payments') ||
    (payment.type === 'vip' && hasPermission(actor, 'manage_vip'));
  if (!authorized) {
    res.status(403).json({ error: 'Forbidden: missing payment review permission.' });
    return;
  }
  if (payment.status !== 'pending') {
    res.status(409).json({ error: `Payment request is already ${payment.status}.` });
    return;
  }

  const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'rejected' ? 'rejected' : null;
  if (!decision) {
    res.status(400).json({ error: 'Decision must be approved or rejected.' });
    return;
  }
  const reviewNote = sanitizeText(req.body?.reviewNote, 300);
  const targetUser = store.users.find((u) => u.id === payment.userId);
  if (!targetUser) {
    res.status(404).json({ error: 'Payer account no longer exists.' });
    return;
  }

  const nowIso = new Date().toISOString();
  payment.status = decision;
  payment.reviewNote = reviewNote;
  payment.reviewedBy = actor.id;
  payment.reviewedByName = actor.name;
  payment.reviewedAt = nowIso;

  if (decision === 'approved') {
    if (payment.type === 'vip') {
      const plan = store.vipPlans.find((p) => p.id === payment.targetId);
      const durationDays = plan?.durationDays || 30;
      const baseMs = Math.max(
        Date.now(),
        targetUser.vipExpiresAt ? Date.parse(targetUser.vipExpiresAt) || 0 : 0
      );
      const nextExpiry = new Date(baseMs + durationDays * 86_400_000).toISOString();
      targetUser.isVip = true;
      targetUser.vipPlanId = payment.targetId;
      targetUser.vipPlanName = plan?.name || payment.targetLabel;
      targetUser.vipExpiresAt = nextExpiry;

      pushNotification({
        userId: targetUser.id,
        category: 'vip',
        title: 'VIP Payment Approved',
        message: `Receipt #${payment.referenceCode} approved! ${targetUser.vipPlanName} is active until ${nextExpiry.slice(0, 10)} UTC.`,
        targetPage: 'vip',
      });
      recordAnalytics('vip_activated', {
        userId: targetUser.id,
        targetId: payment.targetId,
        amountNumeric: payment.amountCents,
      });
    } else {
      const pkg = store.moneyTopUpPackages.find((p) => p.id === payment.targetId);
      const creditCents = pkg?.creditCents || payment.amountCents;
      const bonusCoins = pkg?.bonusCoins || 0;
      targetUser.moneyBalanceCents += creditCents;
      store.moneyTransactions.unshift({
        id: `mtx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        userId: targetUser.id,
        type: 'topup_approved',
        amountCents: creditCents,
        balanceAfterCents: targetUser.moneyBalanceCents,
        description: `Approved Money Wallet Top-Up (${payment.targetLabel})`,
        referenceId: payment.id,
        createdAt: nowIso,
      });
      if (bonusCoins > 0) {
        targetUser.coinBalance += bonusCoins;
        store.coinTransactions.unshift({
          id: `ctx-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          userId: targetUser.id,
          type: 'topup_bonus',
          amount: bonusCoins,
          balanceAfter: targetUser.coinBalance,
          description: `Top-Up Bonus Gold Coins (${payment.targetLabel})`,
          referenceId: payment.id,
          createdAt: nowIso,
        });
      }
      pushNotification({
        userId: targetUser.id,
        category: 'wallet',
        title: 'Money Wallet Credited',
        message: `Receipt #${payment.referenceCode} approved! +$${(creditCents / 100).toFixed(2)} credited${bonusCoins > 0 ? ` (+${bonusCoins} bonus coins)` : ''}.`,
        targetPage: 'wallet',
      });
    }
    recordAnalytics('payment_approved', {
      userId: targetUser.id,
      targetId: payment.id,
      amountNumeric: payment.amountCents,
    });
  } else {
    pushNotification({
      userId: targetUser.id,
      category: payment.type === 'vip' ? 'vip' : 'wallet',
      title: 'Payment Receipt Rejected',
      message: `Receipt #${payment.referenceCode} was rejected.${reviewNote ? ` Reason: ${reviewNote}` : ''}`,
      targetPage: payment.type === 'vip' ? 'vip' : 'wallet',
    });
  }

  logActivity(
    actor,
    `payment_${decision}`,
    'payment_request',
    `${decision.toUpperCase()} ${payment.type} receipt #${payment.referenceCode} ($${(payment.amountCents / 100).toFixed(2)}) for ${payment.userEmail}`,
    payment.id
  );
  saveStore();
  res.json({ payment, bootstrap: buildBootstrapPayload(actor) });
});

// -----------------------------------------------------------------------------
// Admin: Videos, Drafts, Recycle Bin, Categories, Seasons & Episodes
// -----------------------------------------------------------------------------
app.post('/api/admin/videos', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const title = sanitizeText(req.body?.title, 160);
  if (!title) {
    res.status(400).json({ error: 'Video title is required.' });
    return;
  }
  const wantsPublish = Boolean(req.body?.isPublished);
  const isPublished = wantsPublish && hasPermission(actor, 'publish_videos');
  const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'title';
  const id = `vid-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const video: VideoItem = {
    id,
    title,
    slug: `${slugBase}-${id.slice(-4)}`,
    type: req.body?.type === 'drama' ? 'drama' : req.body?.type === 'short' ? 'short' : 'movie',
    categoryId: sanitizeText(req.body?.categoryId, 80) || store.categories[0]?.id || 'cat-historical',
    description: sanitizeText(req.body?.description, 2000),
    thumbnailUrl: isSafeHttpOrImageUrl(String(req.body?.thumbnailUrl || ''), true)
      ? String(req.body?.thumbnailUrl || '').trim()
      : '',
    backdropUrl: isSafeHttpOrImageUrl(String(req.body?.backdropUrl || ''), true)
      ? String(req.body?.backdropUrl || '').trim()
      : '',
    posterGradient: sanitizeText(req.body?.posterGradient, 120) || 'from-rose-950 via-stone-900 to-amber-950',
    thumbnailCrop: req.body?.thumbnailCrop || { aspect: '16:9', focalX: 50, focalY: 50, zoom: 1 },
    videoUrl: isSafeHttpOrImageUrl(String(req.body?.videoUrl || ''))
      ? String(req.body?.videoUrl || '').trim()
      : '',
    durationSeconds: Math.max(15, Math.floor(Number(req.body?.durationSeconds) || 3600)),
    releaseDate: sanitizeText(req.body?.releaseDate, 20) || new Date().toISOString().slice(0, 10),
    releaseYear: Number(req.body?.releaseYear) || new Date().getFullYear(),
    rating: Math.min(10, Math.max(1, Number(req.body?.rating) || 8.8)),
    views: 0,
    likes: 0,
    studioName: sanitizeText(req.body?.studioName, 100) || 'Movie Play Originals',
    cast: Array.isArray(req.body?.cast) ? req.body.cast.map((c: unknown) => sanitizeText(c, 80)).filter(Boolean) : [],
    tags: Array.isArray(req.body?.tags) ? req.body.tags.map((t: unknown) => sanitizeText(t, 50)).filter(Boolean) : [],
    isVip: Boolean(req.body?.isVip),
    coinPrice: Math.max(0, Math.floor(Number(req.body?.coinPrice) || 0)),
    isFeatured: Boolean(req.body?.isFeatured),
    isPublished,
    deletedAt: null,
    createdAt: new Date().toISOString(),
    seasons: req.body?.type === 'drama' ? [{ seasonNumber: 1, title: 'Season 1', episodes: [] }] : undefined,
    sources: Array.isArray(req.body?.sources) ? req.body.sources : [],
  };
  store.videos.unshift(video);
  if (isPublished) {
    pushNotification({
      userId: null,
      category: 'episode',
      title: `New ${video.type === 'drama' ? 'Drama' : video.type === 'short' ? 'Short' : 'Movie'}: ${video.title}`,
      message: `Now streaming in HD on Movie Play Drama HD.`,
      targetPage: video.type === 'short' ? 'shorts' : 'watch',
      targetParams: video.type === 'short' ? { shortId: video.id } : { videoId: video.id },
    });
  }
  logActivity(actor, 'create_video', 'video', `Created "${video.title}" (${isPublished ? 'published' : 'draft'})`, video.id);
  saveStore();
  res.status(201).json({ video, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/videos/:id', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const b = req.body || {};
  if (typeof b.title === 'string' && b.title.trim()) video.title = sanitizeText(b.title, 160);
  if (typeof b.description === 'string') video.description = sanitizeText(b.description, 2000);
  if (b.type === 'movie' || b.type === 'drama' || b.type === 'short') video.type = b.type;
  if (typeof b.categoryId === 'string') video.categoryId = sanitizeText(b.categoryId, 80);
  if (typeof b.studioName === 'string') video.studioName = sanitizeText(b.studioName, 100);
  if (typeof b.releaseDate === 'string') video.releaseDate = sanitizeText(b.releaseDate, 20);
  if (typeof b.releaseYear === 'number') video.releaseYear = b.releaseYear;
  if (typeof b.durationSeconds === 'number') video.durationSeconds = Math.max(15, Math.floor(b.durationSeconds));
  if (typeof b.isVip === 'boolean') video.isVip = b.isVip;
  if (typeof b.coinPrice === 'number') video.coinPrice = Math.max(0, Math.floor(b.coinPrice));
  if (typeof b.isFeatured === 'boolean') video.isFeatured = b.isFeatured;
  if (typeof b.thumbnailUrl === 'string' && isSafeHttpOrImageUrl(b.thumbnailUrl, true)) video.thumbnailUrl = b.thumbnailUrl.trim();
  if (typeof b.backdropUrl === 'string' && isSafeHttpOrImageUrl(b.backdropUrl, true)) video.backdropUrl = b.backdropUrl.trim();
  if (typeof b.videoUrl === 'string' && isSafeHttpOrImageUrl(b.videoUrl)) video.videoUrl = b.videoUrl.trim();
  if (Array.isArray(b.tags)) video.tags = b.tags.map((t: unknown) => sanitizeText(t, 50)).filter(Boolean);
  if (Array.isArray(b.cast)) video.cast = b.cast.map((c: unknown) => sanitizeText(c, 80)).filter(Boolean);
  if (b.thumbnailCrop) video.thumbnailCrop = b.thumbnailCrop;
  if (typeof b.isPublished === 'boolean') {
    if (!hasPermission(actor, 'publish_videos')) {
      res.status(403).json({ error: 'Forbidden: missing publish_videos permission.' });
      return;
    }
    video.isPublished = b.isPublished;
  }
  logActivity(actor, 'update_video', 'video', `Updated "${video.title}"`, video.id);
  saveStore();
  res.json({ video, bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/videos/:id/trash', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  video.deletedAt = new Date().toISOString();
  video.isPublished = false;
  logActivity(actor, 'trash_video', 'video', `Moved "${video.title}" to Recycle Bin`, video.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/videos/:id/restore', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  video.deletedAt = null;
  logActivity(actor, 'restore_video', 'video', `Restored "${video.title}" from Recycle Bin`, video.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/videos/:id', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const idx = store.videos.findIndex((v) => v.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const [removed] = store.videos.splice(idx, 1);
  logActivity(actor, 'delete_video_permanent', 'video', `Permanently deleted "${removed.title}"`, removed.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

// Auto-Saved Video Drafts
app.post('/api/admin/drafts', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const id = sanitizeText(req.body?.id, 100) || `drf-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const targetVideoId = req.body?.targetVideoId ? sanitizeText(req.body.targetVideoId, 100) : null;
  const payload = typeof req.body?.payload === 'object' && req.body.payload ? req.body.payload : {};
  const existingIdx = store.drafts.findIndex((d) => d.id === id);
  const draft: VideoDraft = {
    id,
    authorId: actor.id,
    targetVideoId,
    payload,
    updatedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) store.drafts[existingIdx] = draft;
  else store.drafts.unshift(draft);
  saveStore();
  res.json({ draft, bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/drafts/:id', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.drafts = store.drafts.filter((d) => d.id !== req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

// Categories
app.post('/api/admin/categories', attachUser, requirePermission('manage_categories'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const name = sanitizeText(req.body?.name, 80);
  const description = sanitizeText(req.body?.description, 300);
  if (!name) {
    res.status(400).json({ error: 'Category name required' });
    return;
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
  const cat: Category = { id: `cat-${Date.now()}`, name, slug, description };
  store.categories.push(cat);
  logActivity(actor, 'create_category', 'category', `Created category "${name}"`, cat.id);
  saveStore();
  res.status(201).json({ category: cat, bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/categories/:id', attachUser, requirePermission('manage_categories'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.categories = store.categories.filter((c) => c.id !== req.params.id);
  logActivity(actor, 'delete_category', 'category', `Deleted category ${req.params.id}`, req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

// Drama Seasons & Episodes
app.post('/api/admin/videos/:id/seasons', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  if (!video.seasons) video.seasons = [];
  const nextNum = video.seasons.reduce((m, s) => Math.max(m, s.seasonNumber), 0) + 1;
  video.seasons.push({
    seasonNumber: nextNum,
    title: sanitizeText(req.body?.title, 100) || `Season ${nextNum}`,
    episodes: [],
  });
  logActivity(actor, 'add_season', 'video', `Added Season ${nextNum} to "${video.title}"`, video.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/videos/:id/episodes', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  if (!video.seasons || video.seasons.length === 0) {
    video.seasons = [{ seasonNumber: 1, title: 'Season 1', episodes: [] }];
  }
  const seasonNum = Number(req.body?.seasonNumber) || 1;
  let season = video.seasons.find((s) => s.seasonNumber === seasonNum);
  if (!season) {
    season = { seasonNumber: seasonNum, title: `Season ${seasonNum}`, episodes: [] };
    video.seasons.push(season);
  }
  const ep: Episode = {
    id: `ep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    episodeNumber: Math.max(1, Number(req.body?.episodeNumber) || season.episodes.length + 1),
    title: sanitizeText(req.body?.title, 160) || 'New Episode',
    synopsis: sanitizeText(req.body?.synopsis, 600),
    durationSeconds: Math.max(60, Number(req.body?.durationSeconds) || 2700),
    thumbnailUrl: isSafeHttpOrImageUrl(String(req.body?.thumbnailUrl || ''), true)
      ? String(req.body?.thumbnailUrl || '').trim()
      : video.thumbnailUrl,
    videoUrl: isSafeHttpOrImageUrl(String(req.body?.videoUrl || ''))
      ? String(req.body?.videoUrl || '').trim()
      : '',
    isVip: Boolean(req.body?.isVip),
    coinPrice: Math.max(0, Math.floor(Number(req.body?.coinPrice) || 0)),
    sources: Array.isArray(req.body?.sources) ? req.body.sources : [],
  };
  season.episodes.push(ep);
  if (video.isPublished) {
    pushNotification({
      userId: null,
      category: 'episode',
      title: `New Episode: ${video.title}`,
      message: `S${seasonNum} E${ep.episodeNumber} "${ep.title}" is now available.`,
      targetPage: 'watch',
      targetParams: { videoId: video.id, episodeId: ep.id },
    });
  }
  logActivity(actor, 'add_episode', 'episode', `Added S${seasonNum}E${ep.episodeNumber} to "${video.title}"`, ep.id);
  saveStore();
  res.status(201).json({ episode: ep, bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/videos/:id/episodes/:epId', attachUser, requirePermission('manage_videos'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const video = store.videos.find((v) => v.id === req.params.id);
  if (video?.seasons) {
    video.seasons.forEach((s) => {
      s.episodes = s.episodes.filter((e) => e.id !== req.params.epId);
    });
  }
  logActivity(actor, 'delete_episode', 'episode', `Removed episode ${req.params.epId}`, req.params.epId);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

// -----------------------------------------------------------------------------
// Admin: Storage Manager (Authorized Links & Playback Errors)
// -----------------------------------------------------------------------------
app.post('/api/admin/storage/sources', attachUser, requirePermission('manage_storage'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const videoId = sanitizeText(req.body?.videoId, 100);
  const episodeId = req.body?.episodeId ? sanitizeText(req.body.episodeId, 100) : undefined;
  const url = String(req.body?.url || '').trim();
  if (!videoId || !url || !isSafeHttpOrImageUrl(url)) {
    res.status(400).json({ error: 'Valid videoId and HTTP(S) source URL required.' });
    return;
  }
  const video = store.videos.find((v) => v.id === videoId);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const src: VideoSource = {
    id: `src-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    label: sanitizeText(req.body?.label, 100) || 'Authorized Stream',
    provider: req.body?.provider || 'direct',
    url,
    priority: Math.max(1, Number(req.body?.priority) || 1),
    status: req.body?.status || 'active',
    errorCount: 0,
    notes: sanitizeText(req.body?.notes, 200) || undefined,
  };
  if (episodeId && video.seasons) {
    for (const s of video.seasons) {
      const ep = s.episodes.find((e) => e.id === episodeId);
      if (ep) {
        ep.sources.push(src);
        ep.sources.sort((a, b) => a.priority - b.priority);
        break;
      }
    }
  } else {
    video.sources.push(src);
    video.sources.sort((a, b) => a.priority - b.priority);
  }
  logActivity(actor, 'add_storage_source', 'video_source', `Added ${src.provider} source "${src.label}"`, src.id);
  saveStore();
  res.status(201).json({ source: src, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/storage/sources/:sourceId', attachUser, requirePermission('manage_storage'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const videoId = sanitizeText(req.body?.videoId, 100);
  const episodeId = req.body?.episodeId ? sanitizeText(req.body.episodeId, 100) : undefined;
  const video = store.videos.find((v) => v.id === videoId);
  if (!video) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  const list = episodeId
    ? video.seasons?.flatMap((s) => s.episodes).find((e) => e.id === episodeId)?.sources
    : video.sources;
  const src = list?.find((s) => s.id === req.params.sourceId);
  if (!src) {
    res.status(404).json({ error: 'Source not found.' });
    return;
  }
  if (req.body?.status) src.status = req.body.status;
  if (typeof req.body?.priority === 'number') src.priority = Math.max(1, req.body.priority);
  if (req.body?.resetErrors) {
    src.errorCount = 0;
    src.lastError = undefined;
    src.lastErrorAt = undefined;
  }
  list?.sort((a, b) => a.priority - b.priority);
  logActivity(actor, 'update_storage_source', 'video_source', `Updated source "${src.label}" (${src.status})`, src.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/storage/sources/:sourceId', attachUser, requirePermission('manage_storage'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const videoId = sanitizeText(req.query.videoId, 100);
  const episodeId = req.query.episodeId ? sanitizeText(req.query.episodeId, 100) : undefined;
  const video = store.videos.find((v) => v.id === videoId);
  if (video) {
    if (episodeId && video.seasons) {
      video.seasons.forEach((s) =>
        s.episodes.forEach((e) => {
          if (e.id === episodeId) e.sources = e.sources.filter((x) => x.id !== req.params.sourceId);
        })
      );
    } else {
      video.sources = video.sources.filter((x) => x.id !== req.params.sourceId);
    }
  }
  logActivity(actor, 'delete_storage_source', 'video_source', `Deleted source ${req.params.sourceId}`, req.params.sourceId);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/storage/errors', attachUser, requirePermission('manage_storage'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.playbackErrors = [];
  logActivity(actor, 'clear_playback_errors', 'playback_error', 'Cleared playback error log');
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

// -----------------------------------------------------------------------------
// Admin: VIP Plans, VIP QR, Money Packages, Wallet QR, Coin Economy
// -----------------------------------------------------------------------------
app.post('/api/admin/vip/plans', attachUser, requirePermission('manage_vip'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const name = sanitizeText(req.body?.name, 80);
  const durationDays = Math.max(1, Math.floor(Number(req.body?.durationDays) || 30));
  const priceCents = Math.max(50, Math.floor(Number(req.body?.priceCents) || 699));
  if (!name) {
    res.status(400).json({ error: 'Plan name required.' });
    return;
  }
  const plan: VipPlan = {
    id: `vip-${Date.now()}`,
    name,
    kind: req.body?.kind || 'custom',
    durationDays,
    priceCents,
    badge: sanitizeText(req.body?.badge, 40) || undefined,
    description: sanitizeText(req.body?.description, 240),
    perks: Array.isArray(req.body?.perks) && req.body.perks.length > 0
      ? req.body.perks.map((p: unknown) => sanitizeText(p, 140)).filter(Boolean)
      : ['Full VIP catalog access', 'Zero video ads', 'Server-timed automatic expiration'],
    active: req.body?.active !== false,
  };
  store.vipPlans.push(plan);
  logActivity(actor, 'create_vip_plan', 'vip_plan', `Created VIP plan "${plan.name}"`, plan.id);
  saveStore();
  res.status(201).json({ plan, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/vip/plans/:id', attachUser, requirePermission('manage_vip'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const plan = store.vipPlans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: 'VIP plan not found' });
    return;
  }
  if (typeof req.body?.name === 'string') plan.name = sanitizeText(req.body.name, 80);
  if (typeof req.body?.durationDays === 'number') plan.durationDays = Math.max(1, Math.floor(req.body.durationDays));
  if (typeof req.body?.priceCents === 'number') plan.priceCents = Math.max(50, Math.floor(req.body.priceCents));
  if (typeof req.body?.active === 'boolean') plan.active = req.body.active;
  logActivity(actor, 'update_vip_plan', 'vip_plan', `Updated VIP plan "${plan.name}"`, plan.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/vip/plans/:id', attachUser, requirePermission('manage_vip'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.vipPlans = store.vipPlans.filter((p) => p.id !== req.params.id);
  logActivity(actor, 'delete_vip_plan', 'vip_plan', `Deleted VIP plan ${req.params.id}`, req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.put('/api/admin/vip/qr', attachUser, requirePermission('manage_vip'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const qrImg = typeof req.body?.qrImageUrl === 'string' ? req.body.qrImageUrl.trim() : '';
  if (qrImg && !isSafeHttpOrImageUrl(qrImg, true)) {
    res.status(400).json({ error: 'Invalid VIP QR image URL.' });
    return;
  }
  store.vipQrConfig = {
    label: sanitizeText(req.body?.label, 100) || store.vipQrConfig.label,
    providerName: sanitizeText(req.body?.providerName, 100),
    accountName: sanitizeText(req.body?.accountName, 120),
    accountNumber: sanitizeText(req.body?.accountNumber, 120),
    qrImageUrl: qrImg,
    instructions: sanitizeText(req.body?.instructions, 500),
  };
  logActivity(actor, 'update_vip_qr', 'settings', 'Updated VIP QR payment settings');
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/wallet/packages', attachUser, requirePermission('manage_payments'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const name = sanitizeText(req.body?.name, 80);
  const priceCents = Math.max(100, Math.floor(Number(req.body?.priceCents) || 500));
  const creditCents = Math.max(100, Math.floor(Number(req.body?.creditCents) || priceCents));
  const bonusCoins = Math.max(0, Math.floor(Number(req.body?.bonusCoins) || 0));
  if (!name) {
    res.status(400).json({ error: 'Package name required.' });
    return;
  }
  const pkg: MoneyTopUpPackage = {
    id: `pkg-${Date.now()}`,
    name,
    priceCents,
    creditCents,
    bonusCoins,
    badge: sanitizeText(req.body?.badge, 40) || undefined,
    active: req.body?.active !== false,
  };
  store.moneyTopUpPackages.push(pkg);
  logActivity(actor, 'create_wallet_package', 'wallet_package', `Created package "${pkg.name}"`, pkg.id);
  saveStore();
  res.status(201).json({ pkg, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/wallet/packages/:id', attachUser, requirePermission('manage_payments'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const pkg = store.moneyTopUpPackages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Package not found' });
    return;
  }
  if (typeof req.body?.active === 'boolean') pkg.active = req.body.active;
  logActivity(actor, 'update_wallet_package', 'wallet_package', `Updated package "${pkg.name}"`, pkg.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/wallet/packages/:id', attachUser, requirePermission('manage_payments'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.moneyTopUpPackages = store.moneyTopUpPackages.filter((p) => p.id !== req.params.id);
  logActivity(actor, 'delete_wallet_package', 'wallet_package', `Deleted package ${req.params.id}`, req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.put('/api/admin/wallet/qr', attachUser, requirePermission('manage_payments'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const qrImg = typeof req.body?.qrImageUrl === 'string' ? req.body.qrImageUrl.trim() : '';
  if (qrImg && !isSafeHttpOrImageUrl(qrImg, true)) {
    res.status(400).json({ error: 'Invalid Wallet QR image URL.' });
    return;
  }
  store.walletQrConfig = {
    label: sanitizeText(req.body?.label, 100) || store.walletQrConfig.label,
    providerName: sanitizeText(req.body?.providerName, 100),
    accountName: sanitizeText(req.body?.accountName, 120),
    accountNumber: sanitizeText(req.body?.accountNumber, 120),
    qrImageUrl: qrImg,
    instructions: sanitizeText(req.body?.instructions, 500),
  };
  logActivity(actor, 'update_wallet_qr', 'settings', 'Updated Money Wallet QR settings');
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.put('/api/admin/coins/economy', attachUser, requirePermission('manage_coins'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.coinEconomy = {
    coinsPerUsd: Math.max(1, Math.floor(Number(req.body?.coinsPerUsd) || 100)),
    defaultEpisodeCoinPrice: Math.max(0, Math.floor(Number(req.body?.defaultEpisodeCoinPrice) || 30)),
    defaultMovieCoinPrice: Math.max(0, Math.floor(Number(req.body?.defaultMovieCoinPrice) || 40)),
    rewards: Array.isArray(req.body?.rewards) ? req.body.rewards : store.coinEconomy.rewards,
  };
  logActivity(actor, 'update_coin_economy', 'settings', 'Updated Gold Coin economy pricing & rewards');
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.put('/api/admin/referrals/config', attachUser, requirePermission('manage_coins'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const enabled = req.body?.enabled !== false;
  const referrerRewardCoins = Math.max(0, Math.floor(Number(req.body?.referrerRewardCoins) || 0));
  const refereeBonusCoins = Math.max(0, Math.floor(Number(req.body?.refereeBonusCoins) || 0));
  const rawMax = req.body?.maxReferralsPerUser;
  const maxReferralsPerUser =
    rawMax === null || rawMax === '' || rawMax === undefined || Number(rawMax) <= 0
      ? null
      : Math.floor(Number(rawMax));

  store.referralConfig = {
    enabled,
    referrerRewardCoins,
    refereeBonusCoins,
    maxReferralsPerUser,
  };
  logActivity(
    actor,
    'update_referral_config',
    'settings',
    `Updated Invite Friends rewards: +${referrerRewardCoins} coins/friend, bonus +${refereeBonusCoins}, limit=${maxReferralsPerUser === null ? 'Unlimited' : maxReferralsPerUser}`
  );
  saveStore();
  res.json({ referralConfig: store.referralConfig, bootstrap: buildBootstrapPayload(actor) });
});

// -----------------------------------------------------------------------------
// Admin: Ads Manager, Sponsor Manager, Support Config, Broadcast & Roles
// -----------------------------------------------------------------------------
app.post('/api/admin/ads', attachUser, requirePermission('manage_ads'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const name = sanitizeText(req.body?.name, 120);
  const destinationUrl = String(req.body?.destinationUrl || '').trim();
  const backupUrl = String(req.body?.backupUrl || '').trim();
  const thumbnailUrl = String(req.body?.thumbnailUrl || '').trim();
  const mediaUrl = String(req.body?.mediaUrl || '').trim();
  if (!name || !destinationUrl || !isSafeHttpOrImageUrl(destinationUrl)) {
    res.status(400).json({ error: 'Valid ad name and destination URL are required.' });
    return;
  }
  const ad: AdCampaign = {
    id: `ad-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name,
    placement: req.body?.placement || 'home',
    customPlacementKey: sanitizeText(req.body?.customPlacementKey, 60) || undefined,
    thumbnailUrl: isSafeHttpOrImageUrl(thumbnailUrl) ? thumbnailUrl : '',
    mediaUrl: mediaUrl && isSafeHttpOrImageUrl(mediaUrl) ? mediaUrl : undefined,
    destinationUrl,
    backupUrl: backupUrl && isSafeHttpOrImageUrl(backupUrl) ? backupUrl : undefined,
    durationSeconds: Math.max(3, Math.floor(Number(req.body?.durationSeconds) || 10)),
    skipDelaySeconds: Math.max(0, Math.floor(Number(req.body?.skipDelaySeconds) || 5)),
    frequencyCapPerDay: Math.max(1, Math.floor(Number(req.body?.frequencyCapPerDay) || 5)),
    startAt: req.body?.startAt || undefined,
    endAt: req.body?.endAt || undefined,
    active: req.body?.active !== false,
    impressions: 0,
    clicks: 0,
    createdAt: new Date().toISOString(),
  };
  store.ads.unshift(ad);
  logActivity(actor, 'create_ad', 'ad_campaign', `Created ad "${ad.name}" (${ad.placement})`, ad.id);
  saveStore();
  res.status(201).json({ ad, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/ads/:id', attachUser, requirePermission('manage_ads'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const ad = store.ads.find((a) => a.id === req.params.id);
  if (!ad) {
    res.status(404).json({ error: 'Ad not found' });
    return;
  }
  if (typeof req.body?.active === 'boolean') ad.active = req.body.active;
  logActivity(actor, 'update_ad', 'ad_campaign', `Updated ad "${ad.name}" (active=${ad.active})`, ad.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/ads/:id', attachUser, requirePermission('manage_ads'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.ads = store.ads.filter((a) => a.id !== req.params.id);
  logActivity(actor, 'delete_ad', 'ad_campaign', `Deleted ad ${req.params.id}`, req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/sponsors', attachUser, requirePermission('manage_sponsors'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const name = sanitizeText(req.body?.name, 120);
  const destinationUrl = String(req.body?.destinationUrl || '').trim();
  const backupUrl = String(req.body?.backupUrl || '').trim();
  const logoUrl = String(req.body?.logoUrl || '').trim();
  const thumbnailUrl = String(req.body?.thumbnailUrl || '').trim();
  if (!name || !destinationUrl || !isSafeHttpOrImageUrl(destinationUrl)) {
    res.status(400).json({ error: 'Valid sponsor name and destination URL are required.' });
    return;
  }
  const sp: SponsorItem = {
    id: `sp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name,
    tagline: sanitizeText(req.body?.tagline, 200),
    logoUrl: isSafeHttpOrImageUrl(logoUrl) ? logoUrl : '',
    thumbnailUrl: isSafeHttpOrImageUrl(thumbnailUrl) ? thumbnailUrl : '',
    destinationUrl,
    backupUrl: backupUrl && isSafeHttpOrImageUrl(backupUrl) ? backupUrl : undefined,
    placements: Array.isArray(req.body?.placements) ? req.body.placements : ['home'],
    targetVideoIds: Array.isArray(req.body?.targetVideoIds) ? req.body.targetVideoIds : [],
    startAt: req.body?.startAt || undefined,
    endAt: req.body?.endAt || undefined,
    active: req.body?.active !== false,
    impressions: 0,
    clicks: 0,
    createdAt: new Date().toISOString(),
  };
  store.sponsors.unshift(sp);
  logActivity(actor, 'create_sponsor', 'sponsor', `Created sponsor "${sp.name}"`, sp.id);
  saveStore();
  res.status(201).json({ sponsor: sp, bootstrap: buildBootstrapPayload(actor) });
});

app.patch('/api/admin/sponsors/:id', attachUser, requirePermission('manage_sponsors'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const sp = store.sponsors.find((s) => s.id === req.params.id);
  if (!sp) {
    res.status(404).json({ error: 'Sponsor not found' });
    return;
  }
  if (typeof req.body?.active === 'boolean') sp.active = req.body.active;
  logActivity(actor, 'update_sponsor', 'sponsor', `Updated sponsor "${sp.name}" (active=${sp.active})`, sp.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.delete('/api/admin/sponsors/:id', attachUser, requirePermission('manage_sponsors'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  store.sponsors = store.sponsors.filter((s) => s.id !== req.params.id);
  logActivity(actor, 'delete_sponsor', 'sponsor', `Deleted sponsor ${req.params.id}`, req.params.id);
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.put('/api/admin/support', attachUser, requirePermission('manage_support'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const qr = typeof req.body?.supportQrImageUrl === 'string' ? req.body.supportQrImageUrl.trim() : '';
  if (qr && !isSafeHttpOrImageUrl(qr, true)) {
    res.status(400).json({ error: 'Invalid Support QR image.' });
    return;
  }
  store.supportConfig = {
    headline: sanitizeText(req.body?.headline, 120) || store.supportConfig.headline,
    hoursText: sanitizeText(req.body?.hoursText, 120),
    email: sanitizeText(req.body?.email, 120),
    telegramUrl: isSafeHttpOrImageUrl(String(req.body?.telegramUrl || ''))
      ? String(req.body?.telegramUrl || '').trim()
      : '',
    whatsappUrl: isSafeHttpOrImageUrl(String(req.body?.whatsappUrl || ''))
      ? String(req.body?.whatsappUrl || '').trim()
      : '',
    helpCenterUrl: isSafeHttpOrImageUrl(String(req.body?.helpCenterUrl || ''))
      ? String(req.body?.helpCenterUrl || '').trim()
      : '',
    supportQrLabel: sanitizeText(req.body?.supportQrLabel, 80),
    supportQrImageUrl: qr,
  };
  logActivity(actor, 'update_support_config', 'settings', 'Updated Support Desk contact links & QR');
  saveStore();
  res.json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/notifications/broadcast', attachUser, requireAnyAdmin, (req: AuthedRequest, res) => {
  const actor = req.user!;
  const title = sanitizeText(req.body?.title, 120);
  const message = sanitizeText(req.body?.message, 500);
  const category =
    req.body?.category === 'sponsor'
      ? 'sponsor'
      : req.body?.category === 'episode'
      ? 'episode'
      : 'system';
  if (!title || !message) {
    res.status(400).json({ error: 'Title and message are required.' });
    return;
  }
  pushNotification({ userId: null, category, title, message, targetPage: 'home' });
  logActivity(actor, 'broadcast_notification', 'notification', `Broadcast "${title}" (${category})`);
  saveStore();
  res.status(201).json({ bootstrap: buildBootstrapPayload(actor) });
});

app.post('/api/admin/roles/assign', attachUser, requirePermission('manage_roles'), (req: AuthedRequest, res) => {
  const actor = req.user!;
  const identifier = sanitizeText(req.body?.identifier, 120).toLowerCase();
  const role = sanitizeText(req.body?.role, 40) as UserRole;
  const validRoles: string[] = ['viewer', ...ADMIN_ROLES];
  if (!identifier || !validRoles.includes(role)) {
    res.status(400).json({ error: 'Valid user ID/email and role are required.' });
    return;
  }
  const target = store.users.find(
    (u) => u.email.toLowerCase() === identifier || u.id.toLowerCase() === identifier
  );
  if (!target) {
    res.status(404).json({ error: 'No registered user found matching that ID or email.' });
    return;
  }
  if (target.id === actor.id && role !== 'super_admin') {
    res.status(400).json({ error: 'You cannot demote your own Super Admin account.' });
    return;
  }
  const perms = Array.isArray(req.body?.permissions)
    ? (req.body.permissions as AdminPermission[])
    : undefined;
  target.role = role;
  target.permissions = resolveEffectivePermissions(role, perms);
  logActivity(
    actor,
    'assign_role',
    'user',
    `Assigned role "${role}" (${target.permissions.length} perms) to ${target.email}`,
    target.id
  );
  saveStore();
  res.json({ user: stripUserSecrets(target), bootstrap: buildBootstrapPayload(actor) });
});

// -----------------------------------------------------------------------------
// Super Admin: Full Platform Backup Export, Restore & Cloud Sync Retry
// -----------------------------------------------------------------------------
app.post('/api/admin/cloud/sync', attachUser, requireAuth, async (req: AuthedRequest, res) => {
  const actor = req.user!;
  if (actor.role !== 'super_admin') {
    res.status(403).json({ error: 'Only Super Admin can trigger cloud database sync.' });
    return;
  }
  await Promise.all([ensureStoreHydrated(true), refreshGoogleOAuthStatus(true)]);
  if (supabaseServer && cloudDbStatus === 'connected') {
    cloudWriteDirty = true;
    await flushPendingCloudSave();
  }
  res.json({
    ok: cloudDbStatus === 'connected',
    systemStatus: getSystemStatus(),
    bootstrap: buildBootstrapPayload(actor),
  });
});

app.get('/api/admin/backup/export', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const actor = req.user!;
  if (actor.role !== 'super_admin') {
    res.status(403).json({ error: 'Only Super Admin can export full platform backups.' });
    return;
  }
  logActivity(actor, 'export_backup', 'system', 'Exported full platform JSON backup');
  saveStore();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="movieplay-backup-${new Date().toISOString().slice(0, 10)}.json"`
  );
  res.json({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: store,
  });
});

app.post('/api/admin/backup/restore', attachUser, requireAuth, (req: AuthedRequest, res) => {
  const actor = req.user!;
  if (actor.role !== 'super_admin') {
    res.status(403).json({ error: 'Only Super Admin can restore full platform backups.' });
    return;
  }
  const incoming =
    req.body && typeof req.body === 'object' && 'data' in req.body
      ? (req.body.data as Partial<StoreData>)
      : (req.body as Partial<StoreData>);

  if (
    !incoming ||
    typeof incoming !== 'object' ||
    !Array.isArray(incoming.videos) ||
    !Array.isArray(incoming.categories) ||
    !Array.isArray(incoming.users)
  ) {
    res.status(400).json({
      error: 'Invalid backup file. Expected a Movie Play Drama HD JSON backup containing videos, categories, and users.',
    });
    return;
  }

  // Keep current Super Admin account so restore can never lock out the active admin
  const activeAdminSnapshot = structuredClone(actor);
  normalizeLoadedStore(incoming);
  if (!store.users.some((u) => u.id === activeAdminSnapshot.id || u.email === activeAdminSnapshot.email)) {
    store.users.push(activeAdminSnapshot);
  }
  const refreshedActor =
    store.users.find((u) => u.id === activeAdminSnapshot.id || u.email === activeAdminSnapshot.email) ||
    activeAdminSnapshot;
  refreshedActor.role = 'super_admin';
  refreshedActor.permissions = resolveEffectivePermissions('super_admin');

  logActivity(
    refreshedActor,
    'restore_backup',
    'system',
    `Restored platform backup (${store.videos.length} videos, ${store.users.length} users)`
  );
  saveStore();

  const token = signSessionToken(refreshedActor.id);
  setSessionCookie(req, res, token);
  res.json({
    ok: true,
    token,
    videosCount: store.videos.length,
    usersCount: store.users.length,
    bootstrap: buildBootstrapPayload(refreshedActor),
  });
});

// -----------------------------------------------------------------------------
// Admin: Real Analytics (Daily / Weekly / Monthly) & Formula-Safe CSV Export
// -----------------------------------------------------------------------------
function getBucketKey(iso: string, granularity: 'daily' | 'weekly' | 'monthly'): string {
  const d = new Date(iso);
  if (granularity === 'monthly') return iso.slice(0, 7);
  if (granularity === 'weekly') {
    const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  return iso.slice(0, 10);
}

function buildAnalytics(granularity: 'daily' | 'weekly' | 'monthly') {
  const map = new Map<string, AnalyticsBucketRow & { visitorSet: Set<string> }>();
  const globalVisitors = new Set<string>();
  const summary = {
    uniqueVisitors: 0,
    videoViews: 0,
    adImpressions: 0,
    adClicks: 0,
    sponsorClicks: 0,
    vipActivations: 0,
    paymentsApproved: 0,
    revenueCents: 0,
    coinsRewarded: 0,
    coinsSpent: 0,
    storageErrors: 0,
  };

  for (const evt of store.analyticsEvents) {
    const key = getBucketKey(evt.createdAt, granularity);
    let row = map.get(key);
    if (!row) {
      row = {
        bucket: key,
        visitors: 0,
        videoViews: 0,
        adImpressions: 0,
        adClicks: 0,
        sponsorClicks: 0,
        vipActivations: 0,
        paymentsApproved: 0,
        revenueCents: 0,
        coinsRewarded: 0,
        coinsSpent: 0,
        storageErrors: 0,
        visitorSet: new Set<string>(),
      };
      map.set(key, row);
    }

    switch (evt.eventType) {
      case 'visitor':
        if (evt.visitorId) {
          row.visitorSet.add(evt.visitorId);
          globalVisitors.add(evt.visitorId);
        }
        break;
      case 'video_view':
        row.videoViews += 1;
        summary.videoViews += 1;
        break;
      case 'ad_impression':
        row.adImpressions += 1;
        summary.adImpressions += 1;
        break;
      case 'ad_click':
        row.adClicks += 1;
        summary.adClicks += 1;
        break;
      case 'sponsor_click':
        row.sponsorClicks += 1;
        summary.sponsorClicks += 1;
        break;
      case 'vip_activated':
        row.vipActivations += 1;
        summary.vipActivations += 1;
        break;
      case 'payment_approved':
        row.paymentsApproved += 1;
        row.revenueCents += evt.amountNumeric || 0;
        summary.paymentsApproved += 1;
        summary.revenueCents += evt.amountNumeric || 0;
        break;
      case 'coin_reward':
        row.coinsRewarded += evt.amountNumeric || 0;
        summary.coinsRewarded += evt.amountNumeric || 0;
        break;
      case 'coin_spend':
        row.coinsSpent += evt.amountNumeric || 0;
        summary.coinsSpent += evt.amountNumeric || 0;
        break;
      case 'storage_error':
        row.storageErrors += 1;
        summary.storageErrors += 1;
        break;
    }
  }

  summary.uniqueVisitors = globalVisitors.size;
  const buckets: AnalyticsBucketRow[] = Array.from(map.values())
    .sort((a, b) => b.bucket.localeCompare(a.bucket))
    .map(({ visitorSet, ...rest }) => ({ ...rest, visitors: visitorSet.size }));

  return { granularity, summary, buckets };
}

app.get('/api/admin/analytics', attachUser, requirePermission('view_analytics'), (req, res) => {
  const g =
    req.query.granularity === 'weekly'
      ? 'weekly'
      : req.query.granularity === 'monthly'
      ? 'monthly'
      : 'daily';
  res.json(buildAnalytics(g));
});

app.get('/api/admin/analytics/export', attachUser, requirePermission('view_analytics'), (req, res) => {
  const g =
    req.query.granularity === 'weekly'
      ? 'weekly'
      : req.query.granularity === 'monthly'
      ? 'monthly'
      : 'daily';
  const { buckets } = buildAnalytics(g);
  const headers = [
    'Period',
    'Unique Visitors',
    'Video Views',
    'Ad Impressions',
    'Ad Clicks',
    'Sponsor Clicks',
    'VIP Activations',
    'Payments Approved',
    'Revenue USD',
    'Coins Rewarded',
    'Coins Spent',
    'Storage Errors',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...buckets.map((b) =>
      [
        b.bucket,
        b.visitors,
        b.videoViews,
        b.adImpressions,
        b.adClicks,
        b.sponsorClicks,
        b.vipActivations,
        b.paymentsApproved,
        (b.revenueCents / 100).toFixed(2),
        b.coinsRewarded,
        b.coinsSpent,
        b.storageErrors,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="movieplay-analytics-${g}.csv"`);
  res.send(lines.join('\n'));
});

// -----------------------------------------------------------------------------
// Vite Dev Middleware or Static Dist Serving
// -----------------------------------------------------------------------------
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Movie Play Drama HD] Server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}

export { app };
export default app;

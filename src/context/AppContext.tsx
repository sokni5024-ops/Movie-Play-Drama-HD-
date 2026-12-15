import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdCampaign,
  AdminActivityLog,
  AdminPermission,
  AppNotification,
  AppPage,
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
  RouteParams,
  RouteState,
  ServerSystemStatus,
  SourceProvider,
  SponsorItem,
  SupportConfig,
  ToastMessage,
  UserAccount,
  UserRole,
  VideoDraft,
  VideoItem,
  VideoSource,
  VipPlan,
  WatchHistoryItem,
} from '../types';
import {
  DEFAULT_COIN_ECONOMY,
  DEFAULT_MONEY_TOPUP_PACKAGES,
  DEFAULT_REFERRAL_CONFIG,
  DEFAULT_SUPPORT_CONFIG,
  DEFAULT_VIP_PLANS,
  DEFAULT_VIP_QR_CONFIG,
  DEFAULT_WALLET_QR_CONFIG,
  SEED_CATEGORIES,
  SEED_VIDEOS,
} from '../data/seedData';
import {
  getSupabaseClient,
  initRuntimeSupabase,
  isSupabaseConfigured,
  isSupabaseReady,
  signInWithSupabaseEmail,
  signInWithSupabaseGoogle,
  signOutSupabase,
  signUpWithSupabaseEmail,
} from '../lib/supabase';
import { apiRequest, generateIdempotencyKey, setAuthToken } from '../lib/api';
import { hasPermission, isAdminRole } from '../utils/rbac';

interface BootstrapPayload {
  systemStatus: ServerSystemStatus;
  currentUser: UserAccount | null;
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
  coinRewardClaims: Record<string, string>;
  ads: AdCampaign[];
  sponsors: SponsorItem[];
  notifications: AppNotification[];
  playbackErrors: PlaybackErrorLog[];
  activityLogs: AdminActivityLog[];
  users: UserAccount[];
}

interface AppContextValue {
  systemStatus: ServerSystemStatus;
  isSupabaseConnected: boolean;
  authLoading: boolean;
  refreshState: () => Promise<void>;

  categories: Category[];
  videos: VideoItem[];
  publishedVideos: VideoItem[];
  trashedVideos: VideoItem[];
  drafts: VideoDraft[];
  users: UserAccount[];
  currentUser: UserAccount | null;
  history: WatchHistoryItem[];
  playlists: Playlist[];
  vipPlans: VipPlan[];
  moneyTopUpPackages: MoneyTopUpPackage[];
  coinEconomy: CoinEconomyConfig;
  referralConfig: ReferralConfig;
  referralRecords: ReferralRecord[];
  pendingReferralCode: string;
  setPendingReferralCode: (code: string) => void;
  vipQrConfig: QrPaymentConfig;
  walletQrConfig: QrPaymentConfig;
  supportConfig: SupportConfig;
  paymentRequests: PaymentRequest[];
  moneyTransactions: MoneyWalletTransaction[];
  coinTransactions: CoinWalletTransaction[];
  coinRewardClaims: Record<string, string>;
  ads: AdCampaign[];
  sponsors: SponsorItem[];
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  comments: CommentItem[];
  playbackErrors: PlaybackErrorLog[];
  activityLogs: AdminActivityLog[];

  isAnyAdmin: boolean;
  can: (permission: AdminPermission) => boolean;

  route: RouteState;
  navigate: (page: AppPage, params?: RouteParams) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  playlistModalVideoId: string | null;
  openPlaylistModal: (videoId: string) => void;
  closePlaylistModal: () => void;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (
    name: string,
    email: string,
    password: string,
    referralCode?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  bootstrapSuperAdmin: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updates: { name?: string; bio?: string }) => Promise<void>;

  toggleLike: (videoId: string) => Promise<void>;
  addComment: (videoId: string, text: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  recordHistory: (videoId: string, progressSeconds: number, durationSeconds: number, episodeId?: string) => void;
  clearHistory: () => Promise<void>;
  removeHistoryItem: (id: string) => Promise<void>;
  createPlaylist: (name: string, description: string, initialVideoId?: string) => Promise<Playlist | null>;
  renamePlaylist: (id: string, name: string, description: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  toggleVideoInPlaylist: (playlistId: string, videoId: string) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  broadcastNotification: (input: { title: string; message: string; category: 'system' | 'sponsor' | 'episode' }) => Promise<boolean>;

  isContentUnlocked: (videoId: string, episodeId?: string) => boolean;
  submitQrPayment: (input: {
    type: 'vip' | 'wallet_topup';
    targetId: string;
    referenceCode: string;
    receiptImageUrl: string;
    payerNote: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  purchaseVipWithMoneyWallet: (planId: string) => Promise<{ ok: boolean; error?: string }>;
  convertMoneyToCoins: (amountCents: number) => Promise<{ ok: boolean; error?: string }>;
  claimCoinReward: (rewardKey: string) => Promise<{ ok: boolean; error?: string }>;
  unlockContentWithCoins: (targetId: string, titleLabel: string, coinPrice: number) => Promise<boolean>;

  trackVideoView: (videoId: string) => void;
  trackAdImpression: (adId: string) => void;
  trackAdClick: (adId: string) => void;
  trackSponsorImpression: (sponsorId: string) => void;
  trackSponsorClick: (sponsorId: string) => void;
  recordPlaybackError: (input: {
    videoId: string;
    episodeId?: string;
    sourceId: string;
    sourceLabel: string;
    provider: SourceProvider;
    errorCode: string;
    errorMessage: string;
  }) => void;

  reviewPaymentRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    reviewNote: string
  ) => Promise<boolean>;
  addVideo: (video: Partial<VideoItem>) => Promise<VideoItem | null>;
  updateVideo: (id: string, updates: Partial<VideoItem>) => Promise<boolean>;
  toggleVideoPublished: (id: string) => Promise<void>;
  trashVideo: (id: string) => Promise<void>;
  restoreVideo: (id: string) => Promise<void>;
  deleteVideoPermanently: (id: string) => Promise<void>;
  saveVideoDraft: (draft: { id?: string; targetVideoId?: string | null; payload: Record<string, unknown> }) => Promise<VideoDraft | null>;
  deleteVideoDraft: (draftId: string) => Promise<void>;
  addCategory: (name: string, description: string) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<void>;
  addSeasonToDrama: (videoId: string, title: string) => Promise<void>;
  addEpisodeToDrama: (videoId: string, seasonNumber: number, ep: Omit<Episode, 'id'>) => Promise<boolean>;
  deleteEpisodeFromDrama: (videoId: string, episodeId: string) => Promise<void>;
  addVideoSource: (
    videoId: string,
    source: Omit<VideoSource, 'id' | 'errorCount'>,
    episodeId?: string
  ) => Promise<boolean>;
  updateVideoSource: (
    videoId: string,
    sourceId: string,
    updates: Partial<VideoSource> & { resetErrors?: boolean },
    episodeId?: string
  ) => Promise<void>;
  deleteVideoSource: (videoId: string, sourceId: string, episodeId?: string) => Promise<void>;
  clearPlaybackErrors: () => Promise<void>;
  createVipPlan: (plan: Partial<VipPlan>) => Promise<boolean>;
  updateVipPlan: (id: string, updates: Partial<VipPlan>) => Promise<boolean>;
  deleteVipPlan: (id: string) => Promise<void>;
  updateVipQrConfig: (cfg: Partial<QrPaymentConfig>) => Promise<boolean>;
  createWalletPackage: (pkg: Partial<MoneyTopUpPackage>) => Promise<boolean>;
  updateWalletPackage: (id: string, updates: Partial<MoneyTopUpPackage>) => Promise<boolean>;
  deleteWalletPackage: (id: string) => Promise<void>;
  updateWalletQrConfig: (cfg: Partial<QrPaymentConfig>) => Promise<boolean>;
  updateCoinEconomy: (cfg: CoinEconomyConfig) => Promise<boolean>;
  updateReferralConfig: (cfg: ReferralConfig) => Promise<boolean>;
  createAdCampaign: (ad: Partial<AdCampaign>) => Promise<boolean>;
  updateAdCampaign: (id: string, updates: Partial<AdCampaign>) => Promise<boolean>;
  deleteAdCampaign: (id: string) => Promise<void>;
  createSponsor: (sponsor: Partial<SponsorItem>) => Promise<boolean>;
  updateSponsor: (id: string, updates: Partial<SponsorItem>) => Promise<boolean>;
  deleteSponsor: (id: string) => Promise<void>;
  updateSupportConfig: (cfg: Partial<SupportConfig>) => Promise<boolean>;
  assignUserRole: (
    identifier: string,
    role: UserRole,
    permissions?: AdminPermission[]
  ) => Promise<{ ok: boolean; error?: string }>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [systemStatus, setSystemStatus] = useState<ServerSystemStatus>({
    mode: isSupabaseConfigured ? 'supabase' : 'local_server',
    supabaseConfigured: isSupabaseConfigured,
    supabaseServerKeyConfigured: false,
    serverTimeUtc: new Date().toISOString(),
    needsAdminBootstrap: false,
    envAdminConfigured: false,
  });
  const [authLoading, setAuthLoading] = useState(true);

  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [videos, setVideos] = useState<VideoItem[]>(SEED_VIDEOS);
  const [drafts, setDrafts] = useState<VideoDraft[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [vipPlans, setVipPlans] = useState<VipPlan[]>(DEFAULT_VIP_PLANS);
  const [moneyTopUpPackages, setMoneyTopUpPackages] = useState<MoneyTopUpPackage[]>(DEFAULT_MONEY_TOPUP_PACKAGES);
  const [coinEconomy, setCoinEconomy] = useState<CoinEconomyConfig>(DEFAULT_COIN_ECONOMY);
  const [referralConfig, setReferralConfig] = useState<ReferralConfig>(DEFAULT_REFERRAL_CONFIG);
  const [referralRecords, setReferralRecords] = useState<ReferralRecord[]>([]);
  const [pendingReferralCode, setPendingReferralCodeState] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = (params.get('ref') || '').trim().toUpperCase();
      if (fromUrl) {
        sessionStorage.setItem('mpdh_ref_code', fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem('mpdh_ref_code') || '';
    } catch {
      return '';
    }
  });
  const [vipQrConfig, setVipQrConfig] = useState<QrPaymentConfig>(DEFAULT_VIP_QR_CONFIG);
  const [walletQrConfig, setWalletQrConfig] = useState<QrPaymentConfig>(DEFAULT_WALLET_QR_CONFIG);
  const [supportConfig, setSupportConfig] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [moneyTransactions, setMoneyTransactions] = useState<MoneyWalletTransaction[]>([]);
  const [coinTransactions, setCoinTransactions] = useState<CoinWalletTransaction[]>([]);
  const [coinRewardClaims, setCoinRewardClaims] = useState<Record<string, string>>({});
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [playbackErrors, setPlaybackErrors] = useState<PlaybackErrorLog[]>([]);
  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);

  const [route, setRoute] = useState<RouteState>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('ref')) {
        return { page: 'register', params: {} };
      }
    } catch {
      // ignore
    }
    return { page: 'home', params: {} };
  });
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [playlistModalVideoId, setPlaylistModalVideoId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const lastHistoryPushRef = useRef<number>(0);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setPendingReferralCode = useCallback((code: string) => {
    const clean = code.trim().toUpperCase();
    setPendingReferralCodeState(clean);
    try {
      if (clean) sessionStorage.setItem('mpdh_ref_code', clean);
      else sessionStorage.removeItem('mpdh_ref_code');
    } catch {
      // ignore
    }
  }, []);

  const supabaseSubAttachedRef = useRef(false);
  const authSourceRef = useRef<'local' | 'supabase' | null>(null);

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    if (data.systemStatus.publicSupabaseUrl && data.systemStatus.publicSupabaseAnonKey) {
      initRuntimeSupabase(
        data.systemStatus.publicSupabaseUrl,
        data.systemStatus.publicSupabaseAnonKey
      );
    }
    if (data.currentUser) {
      authSourceRef.current =
        data.currentUser.authProvider === 'local_server' ? 'local' : 'supabase';
    }
    setSystemStatus(data.systemStatus);
    setCurrentUser(data.currentUser);
    setCategories(data.categories);
    setVideos(data.videos);
    setDrafts(data.drafts);
    setComments(data.comments);
    setHistory(data.history);
    setPlaylists(data.playlists);
    setVipPlans(data.vipPlans);
    setMoneyTopUpPackages(data.moneyTopUpPackages);
    setCoinEconomy(data.coinEconomy);
    if (data.referralConfig) setReferralConfig(data.referralConfig);
    if (Array.isArray(data.referralRecords)) setReferralRecords(data.referralRecords);
    setVipQrConfig(data.vipQrConfig);
    setWalletQrConfig(data.walletQrConfig);
    setSupportConfig(data.supportConfig);
    setPaymentRequests(data.paymentRequests);
    setMoneyTransactions(data.moneyTransactions);
    setCoinTransactions(data.coinTransactions);
    setCoinRewardClaims(data.coinRewardClaims || {});
    setAds(data.ads);
    setSponsors(data.sponsors);
    setNotifications(data.notifications);
    setPlaybackErrors(data.playbackErrors);
    setActivityLogs(data.activityLogs);
    setUsers(data.users);
  }, []);

  const refreshState = useCallback(async () => {
    const res = await apiRequest<BootstrapPayload>('/api/bootstrap');
    if (res.ok && res.data) {
      applyBootstrap(res.data);
    }
  }, [applyBootstrap]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    const attachSupabaseListener = () => {
      const sb = getSupabaseClient();
      if (!sb || supabaseSubAttachedRef.current) return;
      supabaseSubAttachedRef.current = true;
      const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
        if (session?.access_token) {
          // Never let an idle INITIAL_SESSION override an already-active local admin session
          if (event === 'INITIAL_SESSION' && authSourceRef.current === 'local') {
            return;
          }
          authSourceRef.current = 'supabase';
          setAuthToken(session.access_token);
          refreshState();
          return;
        }
        // Only clear token on explicit Supabase SIGNED_OUT when the active session was Supabase
        if (event === 'SIGNED_OUT' && authSourceRef.current === 'supabase') {
          authSourceRef.current = null;
          setAuthToken(null);
          refreshState();
        }
      });
      unsubscribe = () => {
        supabaseSubAttachedRef.current = false;
        sub.subscription.unsubscribe();
      };
    };

    (async () => {
      try {
        const sbBefore = getSupabaseClient();
        if (sbBefore) {
          const { data } = await sbBefore.auth.getSession();
          if (data.session?.access_token && authSourceRef.current !== 'local') {
            authSourceRef.current = 'supabase';
            setAuthToken(data.session.access_token);
          }
          attachSupabaseListener();
        }
        await refreshState();
        const sbAfter = getSupabaseClient();
        if (sbAfter && !sbBefore) {
          const { data } = await sbAfter.auth.getSession();
          if (data.session?.access_token && authSourceRef.current !== 'local') {
            authSourceRef.current = 'supabase';
            setAuthToken(data.session.access_token);
            await refreshState();
          }
          attachSupabaseListener();
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [refreshState]);

  const navigate = useCallback((page: AppPage, params: RouteParams = {}) => {
    setRoute({ page, params });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const publishedVideos = useMemo(
    () => videos.filter((v) => v.isPublished && !v.deletedAt),
    [videos]
  );

  const trashedVideos = useMemo(() => videos.filter((v) => Boolean(v.deletedAt)), [videos]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const isAnyAdmin = useMemo(() => isAdminRole(currentUser?.role), [currentUser?.role]);
  const can = useCallback(
    (perm: AdminPermission) => hasPermission(currentUser, perm),
    [currentUser]
  );

  // Auth Actions
  const login = useCallback(
    async (email: string, password: string) => {
      const sb = getSupabaseClient();
      if (sb) {
        const sbRes = await signInWithSupabaseEmail(email, password);
        if (!sbRes.error) {
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) {
            authSourceRef.current = 'supabase';
            setAuthToken(data.session.access_token);
          }
          await refreshState();
          showToast('Signed in via Supabase');
          return { ok: true };
        }
      }
      const res = await apiRequest<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Invalid credentials' };
      authSourceRef.current = 'local';
      setAuthToken(res.data.token);
      if (sb) {
        sb.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      applyBootstrap(res.data.bootstrap);
      showToast('Welcome back!');
      return { ok: true };
    },
    [applyBootstrap, refreshState, showToast]
  );

  const register = useCallback(
    async (name: string, email: string, password: string, referralCode?: string) => {
      const sb = getSupabaseClient();
      if (sb) {
        const sbRes = await signUpWithSupabaseEmail(name, email, password);
        if (!sbRes.error) {
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) {
            authSourceRef.current = 'supabase';
            setAuthToken(data.session.access_token);
          }
          await refreshState();
          showToast('Account created');
          return { ok: true };
        }
        return { ok: false, error: sbRes.error };
      }
      const cleanRef = (referralCode || '').trim().toUpperCase();
      const res = await apiRequest<{ token: string; bootstrap: BootstrapPayload }>('/api/auth/register', {
        method: 'POST',
        body: { name, email, password, referralCode: cleanRef || undefined },
      });
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Registration failed' };
      authSourceRef.current = 'local';
      setAuthToken(res.data.token);
      applyBootstrap(res.data.bootstrap);
      setPendingReferralCode('');
      if (window.location.search.includes('ref=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      showToast('Account created');
      return { ok: true };
    },
    [applyBootstrap, refreshState, setPendingReferralCode, showToast]
  );

  const bootstrapSuperAdmin = useCallback(
    async (name: string, email: string, password: string) => {
      const sb = getSupabaseClient();
      const res = await apiRequest<{ token: string; bootstrap: BootstrapPayload }>(
        '/api/auth/bootstrap-admin',
        { method: 'POST', body: { name, email, password } }
      );
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Super Admin setup failed' };
      }
      authSourceRef.current = 'local';
      setAuthToken(res.data.token);
      if (sb) {
        sb.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      applyBootstrap(res.data.bootstrap);
      showToast('Super Admin initialized and signed in');
      return { ok: true };
    },
    [applyBootstrap, showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    if (!isSupabaseReady()) {
      const statusRes = await apiRequest<ServerSystemStatus>('/api/system/status');
      if (
        statusRes.ok &&
        statusRes.data?.publicSupabaseUrl &&
        statusRes.data?.publicSupabaseAnonKey
      ) {
        initRuntimeSupabase(
          statusRes.data.publicSupabaseUrl,
          statusRes.data.publicSupabaseAnonKey
        );
      }
    }
    if (!isSupabaseReady()) {
      return {
        ok: false,
        error: 'Google OAuth requires VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY with Google provider enabled.',
      };
    }
    const res = await signInWithSupabaseGoogle();
    return { ok: !res.error, error: res.error };
  }, []);

  const logout = useCallback(async () => {
    authSourceRef.current = null;
    if (isSupabaseReady()) await signOutSupabase();
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    await refreshState();
    showToast('Signed out', 'info');
    navigate('home');
  }, [navigate, refreshState, showToast]);

  const updateProfile = useCallback(
    async (updates: { name?: string; bio?: string }) => {
      const res = await apiRequest<{ user: UserAccount }>('/api/profile', {
        method: 'PATCH',
        body: updates,
      });
      if (res.ok && res.data) {
        setCurrentUser(res.data.user);
        showToast('Profile updated');
      } else {
        showToast(res.error || 'Unable to update profile', 'error');
      }
    },
    [showToast]
  );

  // Viewer Interactions
  const toggleLike = useCallback(
    async (videoId: string) => {
      if (!currentUser) {
        showToast('Sign in to like videos', 'warning');
        navigate('login');
        return;
      }
      const res = await apiRequest<{ liked: boolean; likes: number; likedIds: string[] }>(
        `/api/videos/${videoId}/like`,
        { method: 'POST' }
      );
      if (res.ok && res.data) {
        const d = res.data;
        setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, likes: d.likes } : v)));
        setCurrentUser((prev) => (prev ? { ...prev, likedIds: d.likedIds } : null));
      }
    },
    [currentUser, navigate, showToast]
  );

  const addComment = useCallback(
    async (videoId: string, text: string) => {
      if (!currentUser) {
        showToast('Sign in to post a comment', 'warning');
        navigate('login');
        return;
      }
      const res = await apiRequest<{ comment: CommentItem }>(`/api/videos/${videoId}/comments`, {
        method: 'POST',
        body: { text },
      });
      if (res.ok && res.data) {
        setComments((prev) => [res.data!.comment, ...prev]);
        showToast('Comment posted');
      } else {
        showToast(res.error || 'Could not post comment', 'error');
      }
    },
    [currentUser, navigate, showToast]
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      const res = await apiRequest(`/api/comments/${commentId}`, { method: 'DELETE' });
      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
        showToast('Comment removed', 'info');
      } else {
        showToast(res.error || 'Could not delete comment', 'error');
      }
    },
    [showToast]
  );

  const recordHistory = useCallback(
    (videoId: string, progressSeconds: number, durationSeconds: number, episodeId?: string) => {
      if (!currentUser) return;
      const now = Date.now();
      if (now - lastHistoryPushRef.current < 4000) return;
      lastHistoryPushRef.current = now;
      apiRequest<{ history: WatchHistoryItem[] }>('/api/history', {
        method: 'POST',
        body: { videoId, episodeId, progressSeconds, durationSeconds },
      }).then((res) => {
        if (res.ok && res.data) setHistory(res.data.history);
      });
    },
    [currentUser]
  );

  const removeHistoryItem = useCallback(async (id: string) => {
    const res = await apiRequest(`/api/history/${id}`, { method: 'DELETE' });
    if (res.ok) setHistory((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const clearHistory = useCallback(async () => {
    const res = await apiRequest('/api/history', { method: 'DELETE' });
    if (res.ok) {
      setHistory([]);
      showToast('Watch history cleared', 'info');
    }
  }, [showToast]);

  const createPlaylist = useCallback(
    async (name: string, description: string, initialVideoId?: string) => {
      if (!currentUser) {
        showToast('Sign in to create playlists', 'warning');
        navigate('login');
        return null;
      }
      const res = await apiRequest<{ playlist: Playlist }>('/api/playlists', {
        method: 'POST',
        body: { name, description, initialVideoId },
      });
      if (res.ok && res.data) {
        setPlaylists((prev) => [...prev, res.data!.playlist]);
        showToast(`Created playlist "${name}"`);
        return res.data.playlist;
      }
      showToast(res.error || 'Failed to create playlist', 'error');
      return null;
    },
    [currentUser, navigate, showToast]
  );

  const renamePlaylist = useCallback(
    async (id: string, name: string, description: string) => {
      const res = await apiRequest<{ playlist: Playlist }>(`/api/playlists/${id}`, {
        method: 'PATCH',
        body: { name, description },
      });
      if (res.ok && res.data) {
        const updated = res.data.playlist;
        setPlaylists((prev) => prev.map((p) => (p.id === id ? updated : p)));
        showToast('Playlist updated');
      } else {
        showToast(res.error || 'Could not update playlist', 'error');
      }
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    async (id: string) => {
      const res = await apiRequest(`/api/playlists/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPlaylists((prev) => prev.filter((p) => p.id !== id));
        showToast('Playlist deleted', 'info');
      }
    },
    [showToast]
  );

  const toggleVideoInPlaylist = useCallback(
    async (playlistId: string, videoId: string) => {
      const res = await apiRequest<{ added: boolean; playlist: Playlist }>(
        `/api/playlists/${playlistId}/toggle`,
        { method: 'POST', body: { videoId } }
      );
      if (res.ok && res.data) {
        const updated = res.data.playlist;
        setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
        showToast(res.data.added ? `Saved to ${updated.name}` : `Removed from ${updated.name}`, 'info');
      }
    },
    [showToast]
  );

  // Notifications
  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
  }, []);

  const clearNotifications = useCallback(async () => {
    await apiRequest('/api/notifications', { method: 'DELETE' });
    await refreshState();
  }, [refreshState]);

  const broadcastNotification = useCallback(
    async (input: { title: string; message: string; category: 'system' | 'sponsor' | 'episode' }) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        '/api/admin/notifications/broadcast',
        { method: 'POST', body: input }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Announcement broadcasted');
        return true;
      }
      showToast(res.error || 'Broadcast failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  // VIP, Money Wallet & Gold Coins
  const isContentUnlocked = useCallback(
    (videoId: string, episodeId?: string) => {
      if (currentUser?.isVip) return true;
      if (!currentUser) return false;
      const target = episodeId || videoId;
      return currentUser.unlockedIds.includes(target) || currentUser.unlockedIds.includes(videoId);
    },
    [currentUser]
  );

  const submitQrPayment = useCallback(
    async (input: {
      type: 'vip' | 'wallet_topup';
      targetId: string;
      referenceCode: string;
      receiptImageUrl: string;
      payerNote: string;
    }) => {
      if (!currentUser) {
        navigate('login');
        return { ok: false, error: 'Sign in required' };
      }
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/payments/submit', {
        method: 'POST',
        body: input,
        idempotencyKey: generateIdempotencyKey('pay'),
      });
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Submission failed' };
      applyBootstrap(res.data.bootstrap);
      showToast('Payment receipt submitted for admin verification');
      return { ok: true };
    },
    [applyBootstrap, currentUser, navigate, showToast]
  );

  const purchaseVipWithMoneyWallet = useCallback(
    async (planId: string) => {
      if (!currentUser) {
        navigate('login');
        return { ok: false, error: 'Sign in required' };
      }
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/vip/purchase-with-wallet', {
        method: 'POST',
        body: { planId },
        idempotencyKey: generateIdempotencyKey('vipwallet'),
      });
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Purchase failed' };
      applyBootstrap(res.data.bootstrap);
      showToast('VIP plan activated from Money Wallet');
      return { ok: true };
    },
    [applyBootstrap, currentUser, navigate, showToast]
  );

  const convertMoneyToCoins = useCallback(
    async (amountCents: number) => {
      const res = await apiRequest<{ coinsEarned: number; bootstrap: BootstrapPayload }>(
        '/api/wallet/convert-to-coins',
        {
          method: 'POST',
          body: { amountCents },
          idempotencyKey: generateIdempotencyKey('conv'),
        }
      );
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Conversion failed' };
      applyBootstrap(res.data.bootstrap);
      showToast(`Converted into +${res.data.coinsEarned} Gold Coins`);
      return { ok: true };
    },
    [applyBootstrap, showToast]
  );

  const claimCoinReward = useCallback(
    async (rewardKey: string) => {
      const res = await apiRequest<{ amount: number; bootstrap: BootstrapPayload }>(
        '/api/coins/claim-reward',
        { method: 'POST', body: { rewardKey } }
      );
      if (!res.ok || !res.data) return { ok: false, error: res.error || 'Reward unavailable' };
      applyBootstrap(res.data.bootstrap);
      showToast(`+${res.data.amount} Gold Coins credited`);
      return { ok: true };
    },
    [applyBootstrap, showToast]
  );

  const unlockContentWithCoins = useCallback(
    async (targetId: string, titleLabel: string, _coinPrice: number) => {
      if (!currentUser) {
        showToast('Sign in to unlock with Gold Coins', 'warning');
        navigate('login');
        return false;
      }
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/coins/unlock', {
        method: 'POST',
        body: { targetId },
      });
      if (!res.ok || !res.data) {
        showToast(res.error || 'Unlock failed', 'error');
        return false;
      }
      applyBootstrap(res.data.bootstrap);
      showToast(`Unlocked ${titleLabel}`);
      return true;
    },
    [applyBootstrap, currentUser, navigate, showToast]
  );

  // Real Tracking
  const trackVideoView = useCallback((videoId: string) => {
    apiRequest<{ views: number }>('/api/track/view', {
      method: 'POST',
      body: { videoId },
    }).then((res) => {
      if (res.ok && res.data) {
        const nextViews = res.data.views;
        setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, views: nextViews } : v)));
      }
    });
  }, []);

  const trackAdImpression = useCallback((adId: string) => {
    apiRequest('/api/track/ad', { method: 'POST', body: { adId, event: 'impression' } });
  }, []);

  const trackAdClick = useCallback((adId: string) => {
    apiRequest('/api/track/ad', { method: 'POST', body: { adId, event: 'click' } });
  }, []);

  const trackSponsorImpression = useCallback((sponsorId: string) => {
    apiRequest('/api/track/sponsor', { method: 'POST', body: { sponsorId, event: 'impression' } });
  }, []);

  const trackSponsorClick = useCallback((sponsorId: string) => {
    apiRequest('/api/track/sponsor', { method: 'POST', body: { sponsorId, event: 'click' } });
  }, []);

  const recordPlaybackError = useCallback(
    (input: {
      videoId: string;
      episodeId?: string;
      sourceId: string;
      sourceLabel: string;
      provider: SourceProvider;
      errorCode: string;
      errorMessage: string;
    }) => {
      apiRequest('/api/track/playback-error', { method: 'POST', body: input });
    },
    []
  );

  // Admin Operations
  const reviewPaymentRequest = useCallback(
    async (requestId: string, decision: 'approved' | 'rejected', reviewNote: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/payments/${requestId}/review`,
        { method: 'POST', body: { decision, reviewNote } }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast(`Payment ${decision}`);
        return true;
      }
      showToast(res.error || 'Payment review failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const addVideo = useCallback(
    async (video: Partial<VideoItem>) => {
      const res = await apiRequest<{ video: VideoItem; bootstrap: BootstrapPayload }>(
        '/api/admin/videos',
        { method: 'POST', body: video }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast(`Created "${res.data.video.title}"`);
        return res.data.video;
      }
      showToast(res.error || 'Failed to create video', 'error');
      return null;
    },
    [applyBootstrap, showToast]
  );

  const updateVideo = useCallback(
    async (id: string, updates: Partial<VideoItem>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/videos/${id}`, {
        method: 'PATCH',
        body: updates,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Video updated');
        return true;
      }
      showToast(res.error || 'Update failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const toggleVideoPublished = useCallback(
    async (id: string) => {
      const target = videos.find((v) => v.id === id);
      if (!target) return;
      await updateVideo(id, { isPublished: !target.isPublished });
    },
    [updateVideo, videos]
  );

  const trashVideo = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/videos/${id}/trash`, {
        method: 'POST',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Moved to Recycle Bin', 'info');
      } else {
        showToast(res.error || 'Action failed', 'error');
      }
    },
    [applyBootstrap, showToast]
  );

  const restoreVideo = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/videos/${id}/restore`, {
        method: 'POST',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Restored from Recycle Bin');
      }
    },
    [applyBootstrap, showToast]
  );

  const deleteVideoPermanently = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/videos/${id}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Permanently deleted', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const saveVideoDraft = useCallback(
    async (draft: { id?: string; targetVideoId?: string | null; payload: Record<string, unknown> }) => {
      const res = await apiRequest<{ draft: VideoDraft; bootstrap: BootstrapPayload }>(
        '/api/admin/drafts',
        { method: 'POST', body: draft }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        return res.data.draft;
      }
      return null;
    },
    [applyBootstrap]
  );

  const deleteVideoDraft = useCallback(
    async (draftId: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/drafts/${draftId}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) applyBootstrap(res.data.bootstrap);
    },
    [applyBootstrap]
  );

  const addCategory = useCallback(
    async (name: string, description: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/categories', {
        method: 'POST',
        body: { name, description },
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast(`Category "${name}" added`);
        return true;
      }
      showToast(res.error || 'Failed to add category', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/categories/${id}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Category removed', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const addSeasonToDrama = useCallback(
    async (videoId: string, title: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/videos/${videoId}/seasons`,
        { method: 'POST', body: { title } }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Season added');
      }
    },
    [applyBootstrap, showToast]
  );

  const addEpisodeToDrama = useCallback(
    async (videoId: string, seasonNumber: number, ep: Omit<Episode, 'id'>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/videos/${videoId}/episodes`,
        { method: 'POST', body: { ...ep, seasonNumber } }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast(`Added episode "${ep.title}"`);
        return true;
      }
      showToast(res.error || 'Failed to add episode', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteEpisodeFromDrama = useCallback(
    async (videoId: string, episodeId: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/videos/${videoId}/episodes/${episodeId}`,
        { method: 'DELETE' }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Episode removed', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const addVideoSource = useCallback(
    async (videoId: string, source: Omit<VideoSource, 'id' | 'errorCount'>, episodeId?: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/storage/sources', {
        method: 'POST',
        body: { ...source, videoId, episodeId },
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Storage link registered');
        return true;
      }
      showToast(res.error || 'Failed to add link', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateVideoSource = useCallback(
    async (
      videoId: string,
      sourceId: string,
      updates: Partial<VideoSource> & { resetErrors?: boolean },
      episodeId?: string
    ) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/storage/sources/${sourceId}`,
        { method: 'PATCH', body: { ...updates, videoId, episodeId } }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Source updated');
      }
    },
    [applyBootstrap, showToast]
  );

  const deleteVideoSource = useCallback(
    async (videoId: string, sourceId: string, episodeId?: string) => {
      const qs = new URLSearchParams({ videoId, ...(episodeId ? { episodeId } : {}) }).toString();
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/storage/sources/${sourceId}?${qs}`,
        { method: 'DELETE' }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Source deleted', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const clearPlaybackErrors = useCallback(async () => {
    const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/storage/errors', {
      method: 'DELETE',
    });
    if (res.ok && res.data) {
      applyBootstrap(res.data.bootstrap);
      showToast('Playback errors cleared', 'info');
    }
  }, [applyBootstrap, showToast]);

  const createVipPlan = useCallback(
    async (plan: Partial<VipPlan>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/vip/plans', {
        method: 'POST',
        body: plan,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('VIP plan created');
        return true;
      }
      showToast(res.error || 'Failed to create VIP plan', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateVipPlan = useCallback(
    async (id: string, updates: Partial<VipPlan>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/vip/plans/${id}`, {
        method: 'PATCH',
        body: updates,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('VIP plan updated');
        return true;
      }
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteVipPlan = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/vip/plans/${id}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('VIP plan deleted', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const updateVipQrConfig = useCallback(
    async (cfg: Partial<QrPaymentConfig>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/vip/qr', {
        method: 'PUT',
        body: cfg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('VIP QR configuration saved');
        return true;
      }
      showToast(res.error || 'Save failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const createWalletPackage = useCallback(
    async (pkg: Partial<MoneyTopUpPackage>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/wallet/packages', {
        method: 'POST',
        body: pkg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Money top-up package added');
        return true;
      }
      showToast(res.error || 'Failed to add package', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateWalletPackage = useCallback(
    async (id: string, updates: Partial<MoneyTopUpPackage>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/wallet/packages/${id}`,
        { method: 'PATCH', body: updates }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Package updated');
        return true;
      }
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteWalletPackage = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(
        `/api/admin/wallet/packages/${id}`,
        { method: 'DELETE' }
      );
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Package deleted', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const updateWalletQrConfig = useCallback(
    async (cfg: Partial<QrPaymentConfig>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/wallet/qr', {
        method: 'PUT',
        body: cfg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Money Wallet QR saved');
        return true;
      }
      showToast(res.error || 'Save failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateCoinEconomy = useCallback(
    async (cfg: CoinEconomyConfig) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/coins/economy', {
        method: 'PUT',
        body: cfg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Gold Coin economy updated');
        return true;
      }
      showToast(res.error || 'Save failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateReferralConfig = useCallback(
    async (cfg: ReferralConfig) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/referrals/config', {
        method: 'PUT',
        body: cfg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Invite Friends referral settings saved');
        return true;
      }
      showToast(res.error || 'Save failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const createAdCampaign = useCallback(
    async (ad: Partial<AdCampaign>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/ads', {
        method: 'POST',
        body: ad,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Ad campaign created');
        return true;
      }
      showToast(res.error || 'Failed to create ad', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateAdCampaign = useCallback(
    async (id: string, updates: Partial<AdCampaign>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/ads/${id}`, {
        method: 'PATCH',
        body: updates,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Ad updated');
        return true;
      }
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteAdCampaign = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/ads/${id}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Ad deleted', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const createSponsor = useCallback(
    async (sponsor: Partial<SponsorItem>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/sponsors', {
        method: 'POST',
        body: sponsor,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Sponsor added');
        return true;
      }
      showToast(res.error || 'Failed to add sponsor', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const updateSponsor = useCallback(
    async (id: string, updates: Partial<SponsorItem>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/sponsors/${id}`, {
        method: 'PATCH',
        body: updates,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Sponsor updated');
        return true;
      }
      return false;
    },
    [applyBootstrap, showToast]
  );

  const deleteSponsor = useCallback(
    async (id: string) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>(`/api/admin/sponsors/${id}`, {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Sponsor removed', 'info');
      }
    },
    [applyBootstrap, showToast]
  );

  const updateSupportConfig = useCallback(
    async (cfg: Partial<SupportConfig>) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/support', {
        method: 'PUT',
        body: cfg,
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Support settings saved');
        return true;
      }
      showToast(res.error || 'Save failed', 'error');
      return false;
    },
    [applyBootstrap, showToast]
  );

  const assignUserRole = useCallback(
    async (identifier: string, role: UserRole, permissions?: AdminPermission[]) => {
      const res = await apiRequest<{ bootstrap: BootstrapPayload }>('/api/admin/roles/assign', {
        method: 'POST',
        body: { identifier, role, permissions },
      });
      if (res.ok && res.data) {
        applyBootstrap(res.data.bootstrap);
        showToast('Role & permissions updated');
        return { ok: true };
      }
      showToast(res.error || 'Role update failed', 'error');
      return { ok: false, error: res.error };
    },
    [applyBootstrap, showToast]
  );

  const value: AppContextValue = {
    systemStatus,
    isSupabaseConnected: systemStatus.supabaseConfigured || isSupabaseReady(),
    authLoading,
    refreshState,
    categories,
    videos,
    publishedVideos,
    trashedVideos,
    drafts,
    users,
    currentUser,
    history,
    playlists,
    vipPlans,
    moneyTopUpPackages,
    coinEconomy,
    referralConfig,
    referralRecords,
    pendingReferralCode,
    setPendingReferralCode,
    vipQrConfig,
    walletQrConfig,
    supportConfig,
    paymentRequests,
    moneyTransactions,
    coinTransactions,
    coinRewardClaims,
    ads,
    sponsors,
    notifications,
    unreadNotificationsCount,
    comments,
    playbackErrors,
    activityLogs,
    isAnyAdmin,
    can,
    route,
    navigate,
    globalSearchQuery,
    setGlobalSearchQuery,
    sidebarCollapsed,
    setSidebarCollapsed,
    playlistModalVideoId,
    openPlaylistModal: (videoId) => setPlaylistModalVideoId(videoId),
    closePlaylistModal: () => setPlaylistModalVideoId(null),
    toasts,
    showToast,
    dismissToast,
    login,
    register,
    bootstrapSuperAdmin,
    loginWithGoogle,
    logout,
    updateProfile,
    toggleLike,
    addComment,
    deleteComment,
    recordHistory,
    clearHistory,
    removeHistoryItem,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    toggleVideoInPlaylist,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    broadcastNotification,
    isContentUnlocked,
    submitQrPayment,
    purchaseVipWithMoneyWallet,
    convertMoneyToCoins,
    claimCoinReward,
    unlockContentWithCoins,
    trackVideoView,
    trackAdImpression,
    trackAdClick,
    trackSponsorImpression,
    trackSponsorClick,
    recordPlaybackError,
    reviewPaymentRequest,
    addVideo,
    updateVideo,
    toggleVideoPublished,
    trashVideo,
    restoreVideo,
    deleteVideoPermanently,
    saveVideoDraft,
    deleteVideoDraft,
    addCategory,
    deleteCategory,
    addSeasonToDrama,
    addEpisodeToDrama,
    deleteEpisodeFromDrama,
    addVideoSource,
    updateVideoSource,
    deleteVideoSource,
    clearPlaybackErrors,
    createVipPlan,
    updateVipPlan,
    deleteVipPlan,
    updateVipQrConfig,
    createWalletPackage,
    updateWalletPackage,
    deleteWalletPackage,
    updateWalletQrConfig,
    updateCoinEconomy,
    updateReferralConfig,
    createAdCampaign,
    updateAdCampaign,
    deleteAdCampaign,
    createSponsor,
    updateSponsor,
    deleteSponsor,
    updateSupportConfig,
    assignUserRole,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

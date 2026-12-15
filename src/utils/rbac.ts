import type { AdminPermission, AdminRole, UserAccount, UserRole } from '../types/index.ts';

export const ADMIN_ROLES: AdminRole[] = [
  'super_admin',
  'video_manager',
  'moderator',
  'payment_manager',
  'vip_manager',
  'ads_manager',
  'sponsor_manager',
  'storage_manager',
  'support',
  'analytics_viewer',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  viewer: 'Viewer',
  super_admin: 'Super Admin',
  video_manager: 'Video Manager',
  moderator: 'Moderator',
  payment_manager: 'Payment Manager',
  vip_manager: 'VIP Manager',
  ads_manager: 'Ads Manager',
  sponsor_manager: 'Sponsor Manager',
  storage_manager: 'Storage Manager',
  support: 'Support',
  analytics_viewer: 'Analytics Viewer',
};

export const PERMISSION_LABELS: Record<AdminPermission, string> = {
  manage_videos: 'Manage Videos, Drafts, Crop & Recycle Bin',
  publish_videos: 'Publish / Unpublish Public Videos',
  manage_categories: 'Manage Categories & Genres',
  manage_storage: 'Manage Storage Links & Playback Errors',
  manage_comments: 'Moderate & Remove User Comments',
  manage_payments: 'Approve / Reject QR Payments & Money Wallet',
  manage_vip: 'Manage VIP Plans, VIP QR & VIP Requests',
  manage_coins: 'Manage Gold Coin Economy & Rewards',
  manage_ads: 'Manage Ad Campaigns & Placements',
  manage_sponsors: 'Manage Sponsors & Partner Targets',
  manage_support: 'Configure Support Links & Support QR',
  manage_roles: 'Assign Admin Roles & Granular Permissions',
  view_analytics: 'View Real Analytics & Export CSV',
  view_audit_logs: 'View Immutable Admin Activity Logs',
};

const ALL_PERMISSIONS: AdminPermission[] = [
  'manage_videos',
  'publish_videos',
  'manage_categories',
  'manage_storage',
  'manage_comments',
  'manage_payments',
  'manage_vip',
  'manage_coins',
  'manage_ads',
  'manage_sponsors',
  'manage_support',
  'manage_roles',
  'view_analytics',
  'view_audit_logs',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, AdminPermission[]> = {
  viewer: [],
  super_admin: [...ALL_PERMISSIONS],
  video_manager: ['manage_videos', 'publish_videos', 'manage_categories', 'view_analytics'],
  moderator: ['manage_comments', 'view_audit_logs'],
  payment_manager: ['manage_payments', 'manage_coins', 'view_analytics', 'view_audit_logs'],
  vip_manager: ['manage_vip', 'manage_payments', 'view_analytics'],
  ads_manager: ['manage_ads', 'view_analytics'],
  sponsor_manager: ['manage_sponsors', 'view_analytics'],
  storage_manager: ['manage_storage', 'view_analytics'],
  support: ['manage_support', 'manage_comments'],
  analytics_viewer: ['view_analytics', 'view_audit_logs'],
};

export function isAdminRole(role?: UserRole | null): boolean {
  return Boolean(role && role !== 'viewer' && (ADMIN_ROLES as string[]).includes(role));
}

export function resolveEffectivePermissions(
  role: UserRole,
  explicit?: AdminPermission[]
): AdminPermission[] {
  if (role === 'viewer') return [];
  if (role === 'super_admin') return [...ALL_PERMISSIONS];
  if (explicit && explicit.length > 0) return Array.from(new Set(explicit));
  return [...(ROLE_DEFAULT_PERMISSIONS[role] || [])];
}

export function hasPermission(
  user: Pick<UserAccount, 'role' | 'permissions'> | null | undefined,
  permission: AdminPermission
): boolean {
  if (!user || user.role === 'viewer') return false;
  if (user.role === 'super_admin') return true;
  const effective = resolveEffectivePermissions(user.role, user.permissions);
  return effective.includes(permission);
}

export function formatCurrencyCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}$${(Math.abs(safe) / 100).toFixed(2)}`;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

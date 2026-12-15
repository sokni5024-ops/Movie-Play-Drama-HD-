import React, { useState } from 'react';
import { Shield, Headphones, BellRing, MessageSquareOff, Trash2, Check, Upload, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AdminPermission, UserRole } from '../../types';
import {
  ADMIN_ROLES,
  PERMISSION_LABELS,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
} from '../../utils/rbac';
import { QrCodeImage, imageFileToDataUrl } from '../QrCodeImage';

type GovSubTab = 'roles' | 'support' | 'broadcast' | 'moderation';

export function AdminGovernancePanel() {
  const {
    can,
    users,
    comments,
    videos,
    supportConfig,
    assignUserRole,
    updateSupportConfig,
    broadcastNotification,
    deleteComment,
  } = useApp();

  const initialTab: GovSubTab = can('manage_roles')
    ? 'roles'
    : can('manage_support')
    ? 'support'
    : 'moderation';
  const [subTab, setSubTab] = useState<GovSubTab>(initialTab);

  // Role Assignment State
  const [identifier, setIdentifier] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('video_manager');
  const [customPerms, setCustomPerms] = useState<AdminPermission[]>(
    ROLE_DEFAULT_PERMISSIONS.video_manager
  );
  const [roleFeedback, setRoleFeedback] = useState<string>('');

  // Support Config State
  const [supportDraft, setSupportDraft] = useState(supportConfig);

  // Broadcast State
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcCategory, setBcCategory] = useState<'system' | 'sponsor' | 'episode'>('system');

  const allPerms = Object.keys(PERMISSION_LABELS) as AdminPermission[];

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setCustomPerms([...(ROLE_DEFAULT_PERMISSIONS[role] || [])]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {can('manage_roles') && (
          <button
            type="button"
            onClick={() => setSubTab('roles')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'roles'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Admin Roles & Permissions
          </button>
        )}
        {can('manage_support') && (
          <button
            type="button"
            onClick={() => {
              setSupportDraft(supportConfig);
              setSubTab('support');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'support'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Headphones className="h-3.5 w-3.5" />
            Support Links & QR
          </button>
        )}
        {(can('manage_roles') || can('manage_support') || can('manage_sponsors')) && (
          <button
            type="button"
            onClick={() => setSubTab('broadcast')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'broadcast'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            Broadcast Announcement
          </button>
        )}
        {can('manage_comments') && (
          <button
            type="button"
            onClick={() => setSubTab('moderation')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              subTab === 'moderation'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <MessageSquareOff className="h-3.5 w-3.5" />
            Comment Moderation ({comments.length})
          </button>
        )}
      </div>

      {/* ROLES & GRANULAR PERMISSIONS */}
      {subTab === 'roles' && can('manage_roles') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!identifier.trim()) return;
              setRoleFeedback('');
              const res = await assignUserRole(
                identifier.trim(),
                selectedRole,
                selectedRole === 'viewer' ? [] : customPerms
              );
              if (res.ok) {
                setRoleFeedback(`Assigned ${ROLE_LABELS[selectedRole]} to ${identifier.trim()}`);
                setIdentifier('');
              } else {
                setRoleFeedback(res.error || 'Failed to update role');
              }
            }}
            className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-4 h-fit"
          >
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Assign Role by Authorized User ID or Email
              </h3>
              <p className="text-xs text-[#8E8EA6]">
                Supports all 10 specialized admin roles plus granular per-permission overrides.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#B5B5C7]">User Email or User ID *</label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="staff@example.com or usr-..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#B5B5C7]">Role</label>
              <select
                value={selectedRole}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
              >
                <option value="viewer">Viewer (Standard User — No Admin Access)</option>
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            {selectedRole !== 'viewer' && (
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#B5B5C7]">
                  Granular Permissions ({customPerms.length} selected)
                </label>
                <div className="grid gap-1.5 sm:grid-cols-2 max-h-60 overflow-y-auto rounded-lg border border-[#252538] bg-[#161622] p-3">
                  {allPerms.map((perm) => {
                    const checked = selectedRole === 'super_admin' || customPerms.includes(perm);
                    return (
                      <label
                        key={perm}
                        className="flex items-start gap-2 text-[11px] text-[#D6D6E3] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          disabled={selectedRole === 'super_admin'}
                          checked={checked}
                          onChange={(e) =>
                            setCustomPerms((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, perm]))
                                : prev.filter((p) => p !== perm)
                            )
                          }
                          className="mt-0.5 accent-[#E11D48]"
                        />
                        <span>{PERMISSION_LABELS[perm]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {roleFeedback && <p className="text-xs text-amber-300">{roleFeedback}</p>}

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              <Check className="h-3.5 w-3.5" /> Apply Role & Permissions
            </button>
          </form>

          {/* Directory of Registered Users */}
          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">
              Registered Accounts ({users.length})
            </h3>
            <div className="max-h-[460px] overflow-y-auto space-y-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#242436] bg-[#171722] p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{u.name}</p>
                    <p className="text-[11px] text-[#8E8EA6] truncate">
                      {u.email} · <span className="font-mono">{u.id}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        u.role === 'viewer'
                          ? 'bg-zinc-700/50 text-zinc-300'
                          : 'bg-[#E11D48]/20 text-rose-300'
                      }`}
                    >
                      {ROLE_LABELS[u.role]}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifier(u.email);
                        setSelectedRole(u.role);
                        setCustomPerms(
                          u.permissions.length > 0
                            ? [...u.permissions]
                            : [...(ROLE_DEFAULT_PERMISSIONS[u.role] || [])]
                        );
                      }}
                      className="rounded border border-[#2D2D44] px-2 py-1 text-[11px] text-[#C6C6D8] hover:text-white"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUPPORT LINKS & QR */}
      {subTab === 'support' && can('manage_support') && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateSupportConfig(supportDraft);
          }}
          className="max-w-2xl rounded-xl border border-[#222232] bg-[#12121A] p-5 space-y-3"
        >
          <h3 className="font-display text-sm font-bold text-white">
            Support Contact Links & Support QR Configuration
          </h3>
          <input
            value={supportDraft.headline}
            onChange={(e) => setSupportDraft({ ...supportDraft, headline: e.target.value })}
            placeholder="Support Desk Headline"
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={supportDraft.hoursText}
              onChange={(e) => setSupportDraft({ ...supportDraft, hoursText: e.target.value })}
              placeholder="Support Hours (e.g. Daily 09:00–22:00 UTC)"
              className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              type="email"
              value={supportDraft.email}
              onChange={(e) => setSupportDraft({ ...supportDraft, email: e.target.value })}
              placeholder="Support Email"
              className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            value={supportDraft.telegramUrl}
            onChange={(e) => setSupportDraft({ ...supportDraft, telegramUrl: e.target.value })}
            placeholder="Telegram Support URL (https://t.me/...)"
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <input
            value={supportDraft.whatsappUrl}
            onChange={(e) => setSupportDraft({ ...supportDraft, whatsappUrl: e.target.value })}
            placeholder="WhatsApp Support URL (https://wa.me/...)"
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <input
            value={supportDraft.helpCenterUrl}
            onChange={(e) => setSupportDraft({ ...supportDraft, helpCenterUrl: e.target.value })}
            placeholder="Help Center / FAQ URL"
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Support QR Caption
              </label>
              <input
                value={supportDraft.supportQrLabel}
                onChange={(e) => setSupportDraft({ ...supportDraft, supportQrLabel: e.target.value })}
                placeholder="Support QR Caption"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#B8B8CC]">
                Support QR Image (Upload or Link)
              </label>
              <div className="flex items-center gap-2">
                <input
                  value={
                    supportDraft.supportQrImageUrl.startsWith('data:image/')
                      ? ''
                      : supportDraft.supportQrImageUrl
                  }
                  onChange={(e) =>
                    setSupportDraft({ ...supportDraft, supportQrImageUrl: e.target.value })
                  }
                  placeholder={
                    supportDraft.supportQrImageUrl.startsWith('data:image/')
                      ? 'Uploaded QR image ready'
                      : 'Support QR Image URL or Drive link'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const { dataUrl } = await imageFileToDataUrl(file);
                      if (dataUrl) {
                        setSupportDraft((prev) => ({ ...prev, supportQrImageUrl: dataUrl }));
                      }
                    }}
                    className="sr-only"
                  />
                </label>
                {supportDraft.supportQrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setSupportDraft({ ...supportDraft, supportQrImageUrl: '' })}
                    className="rounded-lg border border-[#2C2C40] bg-[#181824] px-2 py-2 text-xs text-[#A6A6BA] hover:text-rose-400"
                    title="Remove QR image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
          {supportDraft.supportQrImageUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-[#242436] bg-[#0E0E15] p-3">
              <QrCodeImage
                src={supportDraft.supportQrImageUrl}
                alt="Support QR Preview"
                sizeClassName="h-24 w-24"
                accent="rose"
                allowZoom={true}
                caption={supportDraft.supportQrLabel || 'Support QR'}
              />
              <p className="text-xs text-[#A6A6BA]">
                Live Support QR preview — click Save Support Settings to apply.
              </p>
            </div>
          )}
          <button
            type="submit"
            className="rounded-lg bg-[#E11D48] px-5 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            Save Support Settings
          </button>
        </form>
      )}

      {/* BROADCAST NOTIFICATION */}
      {subTab === 'broadcast' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bcTitle.trim() || !bcMessage.trim()) return;
            const ok = await broadcastNotification({
              title: bcTitle.trim(),
              message: bcMessage.trim(),
              category: bcCategory,
            });
            if (ok) {
              setBcTitle('');
              setBcMessage('');
            }
          }}
          className="max-w-xl rounded-xl border border-[#222232] bg-[#12121A] p-5 space-y-3"
        >
          <h3 className="font-display text-sm font-bold text-white">Send Global Notification</h3>
          <select
            value={bcCategory}
            onChange={(e) => setBcCategory(e.target.value as 'system' | 'sponsor' | 'episode')}
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          >
            <option value="system">System Announcement</option>
            <option value="sponsor">Sponsor Promotion</option>
            <option value="episode">New Video / Episode Alert</option>
          </select>
          <input
            required
            value={bcTitle}
            onChange={(e) => setBcTitle(e.target.value)}
            placeholder="Notification Title *"
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <textarea
            required
            rows={3}
            value={bcMessage}
            onChange={(e) => setBcMessage(e.target.value)}
            placeholder="Announcement details..."
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            Broadcast Now
          </button>
        </form>
      )}

      {/* COMMENT MODERATION */}
      {subTab === 'moderation' && can('manage_comments') && (
        <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-white">Comment Moderation Queue</h3>
          {comments.length === 0 ? (
            <p className="text-xs text-[#8E8EA6]">No viewer comments posted yet.</p>
          ) : (
            <div className="space-y-2">
              {comments.map((c) => {
                const videoTitle = videos.find((v) => v.id === c.videoId)?.title || c.videoId;
                return (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#242436] bg-[#171722] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {c.authorName}{' '}
                        <span className="font-normal text-[#8E8EA6]">on {videoTitle}</span>
                      </p>
                      <p className="mt-1 text-[#D6D6E3]">{c.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteComment(c.id)}
                      className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

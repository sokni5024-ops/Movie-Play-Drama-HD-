import React, { useState } from 'react';
import { ListVideo, Plus, Trash2, Play, X, Edit2, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { MediaPoster } from '../components/MediaPoster';
import { AccessBadge } from '../components/AccessBadge';
import { formatDuration } from '../data/seedData';

export function PlaylistsPage() {
  const {
    playlists,
    videos,
    navigate,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    toggleVideoInPlaylist,
    isContentUnlocked,
  } = useApp();
  const { t } = useLanguage();

  const [selectedId, setSelectedId] = useState<string>(playlists[0]?.id || '');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const activePlaylist = playlists.find((p) => p.id === selectedId) || playlists[0];

  const playlistVideos = activePlaylist
    ? activePlaylist.videoIds
        .map((vid) => videos.find((v) => v.id === vid))
        .filter((v): v is NonNullable<typeof v> => Boolean(v))
    : [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setShowNewForm(false);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    renamePlaylist(editingId, editName, editDesc);
    setEditingId(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#222232] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#E11D48]">
            <ListVideo className="h-4 w-4" />
            <span>{t('playlists.personalCollections')}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">{t('nav.playlists')}</h1>
          <p className="mt-1 text-sm text-[#9898B0]">{t('playlists.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t('playlists.newPlaylist')}</span>
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-2xl border border-[#2B2B3F] bg-[#14141E] p-4 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t('playlists.namePlaceholder')}
            className="h-10 rounded-xl border border-[#2E2E44] bg-[#0D0D14] px-3.5 text-sm text-white placeholder-[#73738B] focus:border-[#E11D48] focus:outline-none"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={t('playlists.descPlaceholder')}
            className="h-10 rounded-xl border border-[#2E2E44] bg-[#0D0D14] px-3.5 text-sm text-white placeholder-[#73738B] focus:border-[#E11D48] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 h-10 rounded-xl bg-[#E11D48] text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              {t('playlists.createPlaylist')}
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="h-10 rounded-xl border border-[#2E2E44] px-3 text-xs font-medium text-[#A1A1B5] hover:text-white"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          {playlists.map((pl) => {
            const active = activePlaylist?.id === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedId(pl.id)}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#E11D48] bg-[#E11D48]/10 text-white'
                    : 'border-[#242434] bg-[#13131C] text-[#D4D4E0] hover:border-[#34344B]'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold truncate">{pl.name}</p>
                  <p className="mt-0.5 text-xs text-[#8F8FA6] tabular-nums">
                    {pl.videoIds.length}{' '}
                    {pl.videoIds.length === 1 ? t('common.titleSingular') : t('common.titlePlural')}
                  </p>
                </div>
                <ListVideo
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#E11D48]' : 'text-[#76768E]'}`}
                />
              </button>
            );
          })}
        </div>

        {activePlaylist ? (
          <div className="rounded-2xl border border-[#242434] bg-[#13131C] p-5">
            {editingId === activePlaylist.id ? (
              <form
                onSubmit={handleSaveRename}
                className="mb-5 space-y-3 border-b border-[#222232] pb-5"
              >
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#2F2F45] bg-[#0D0D14] px-3 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
                <input
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#2F2F45] bg-[#0D0D14] px-3 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg px-3 py-1.5 text-xs text-[#A1A1B5] hover:text-white"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#E11D48] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> {t('common.save')}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-3 border-b border-[#222232] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {activePlaylist.name}
                  </h2>
                  <p className="mt-1 text-sm text-[#9898B0]">{activePlaylist.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {playlistVideos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const first = playlistVideos[0];
                        navigate(
                          first.type === 'short' ? 'shorts' : 'watch',
                          first.type === 'short' ? { shortId: first.id } : { videoId: first.id }
                        );
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-semibold text-white hover:bg-[#BE123C]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{t('playlists.playAll')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(activePlaylist.id);
                      setEditName(activePlaylist.name);
                      setEditDesc(activePlaylist.description);
                    }}
                    aria-label={t('playlists.editPlaylist')}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2C2C42] bg-[#1A1A26] text-[#C6C6D6] hover:text-white"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  {!activePlaylist.isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        deletePlaylist(activePlaylist.id);
                        setSelectedId(playlists.find((p) => p.id !== activePlaylist.id)?.id || '');
                      }}
                      aria-label={t('playlists.deletePlaylist')}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {playlistVideos.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-[#9898B0]">{t('playlists.emptyTitle')}</p>
                <p className="mt-1 text-xs text-[#787890]">{t('playlists.emptyDesc')}</p>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="mt-4 rounded-xl bg-[#1D1D2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#272739]"
                >
                  {t('playlists.browseCatalog')}
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {playlistVideos.map((v, idx) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-3 rounded-xl border border-[#222232] bg-[#171722] p-2.5 hover:border-[#34344B] transition-colors"
                  >
                    <span className="w-6 text-center font-mono text-xs text-[#7E7E94] tabular-nums">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          v.type === 'short' ? 'shorts' : 'watch',
                          v.type === 'short' ? { shortId: v.id } : { videoId: v.id }
                        )
                      }
                      className="relative w-32 shrink-0 overflow-hidden rounded-lg bg-black"
                    >
                      <MediaPoster
                        src={v.thumbnailUrl}
                        alt={v.title}
                        title={v.title}
                        gradient={v.posterGradient}
                      />
                      <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[10px] text-white tabular-nums">
                        {formatDuration(v.durationSeconds)}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            v.type === 'short' ? 'shorts' : 'watch',
                            v.type === 'short' ? { shortId: v.id } : { videoId: v.id }
                          )
                        }
                        className="text-left font-display text-sm font-bold text-white hover:text-[#E11D48] line-clamp-1"
                      >
                        {v.title}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9898B0]">
                        <AccessBadge isVip={v.isVip} unlocked={v.isVip && isContentUnlocked(v.id)} />
                        <span>{v.studioName}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleVideoInPlaylist(activePlaylist.id, v.id)}
                      aria-label={t('common.remove')}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#8F8FA6] hover:bg-[#232334] hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

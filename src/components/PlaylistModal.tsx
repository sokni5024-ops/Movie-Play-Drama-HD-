import React, { useState } from 'react';
import { X, Plus, Check, ListVideo } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

export function PlaylistModal() {
  const {
    playlistModalVideoId,
    closePlaylistModal,
    playlists,
    videos,
    toggleVideoInPlaylist,
    createPlaylist,
  } = useApp();
  const { t } = useLanguage();

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  if (!playlistModalVideoId) return null;

  const video = videos.find((v) => v.id === playlistModalVideoId);
  if (!video) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName, newDesc, video.id);
    setNewName('');
    setNewDesc('');
    setCreating(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={closePlaylistModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#2B2B3D] bg-[#14141C] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#242433] pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-white">
              {t('playlists.modalTitle')}
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#9E9EB3]">{video.title}</p>
          </div>
          <button
            type="button"
            onClick={closePlaylistModal}
            aria-label={t('common.close')}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9E9EB3] hover:bg-[#1E1E2B] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
          {playlists.map((pl) => {
            const included = pl.videoIds.includes(video.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => toggleVideoInPlaylist(pl.id, video.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  included
                    ? 'border-[#E11D48]/60 bg-[#E11D48]/10 text-white'
                    : 'border-[#252536] bg-[#1A1A24] text-[#D4D4E0] hover:border-[#36364F]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      included
                        ? 'border-[#E11D48] bg-[#E11D48] text-white'
                        : 'border-[#45455E] bg-transparent'
                    }`}
                  >
                    {included && <Check className="h-3.5 w-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{pl.name}</p>
                    <p className="text-xs text-[#8C8CA3] tabular-nums">
                      {pl.videoIds.length}{' '}
                      {pl.videoIds.length === 1 ? t('common.titleSingular') : t('common.titlePlural')}
                    </p>
                  </div>
                </div>
                <ListVideo className="h-4 w-4 shrink-0 text-[#7E7E94]" />
              </button>
            );
          })}
        </div>

        <div className="mt-4 border-t border-[#242433] pt-4">
          {!creating ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#2E2E42] bg-[#1B1B26] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#232333] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#E11D48]" />
              <span>{t('playlists.createNew')}</span>
            </button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#B5B5C7]">
                  {t('playlists.playlistNameLabel')}
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('playlists.namePlaceholder')}
                  autoFocus
                  className="mt-1 w-full rounded-lg border border-[#2F2F45] bg-[#0F0F16] px-3 py-2 text-sm text-white placeholder-[#6D6D85] focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B5B5C7]">
                  {t('playlists.descriptionOptional')}
                </label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder={t('playlists.notePlaceholder')}
                  className="mt-1 w-full rounded-lg border border-[#2F2F45] bg-[#0F0F16] px-3 py-2 text-sm text-white placeholder-[#6D6D85] focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#A1A1B5] hover:bg-[#1E1E2B] hover:text-white"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors"
                >
                  {t('playlists.createAndSave')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

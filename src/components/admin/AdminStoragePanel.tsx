import React, { useMemo, useState } from 'react';
import {
  HardDrive,
  Plus,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SourceProvider, SourceRole, SourceStatus } from '../../types';

export function AdminStoragePanel() {
  const {
    videos,
    playbackErrors,
    addVideoSource,
    updateVideoSource,
    deleteVideoSource,
    clearPlaybackErrors,
  } = useApp();

  const activeVideos = useMemo(() => videos.filter((v) => !v.deletedAt), [videos]);
  const [selectedVideoId, setSelectedVideoId] = useState<string>(activeVideos[0]?.id || '');
  const selectedVideo = activeVideos.find((v) => v.id === selectedVideoId) || activeVideos[0] || null;
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>('');

  const episodes = useMemo(
    () => (selectedVideo?.seasons || []).flatMap((s) => s.episodes),
    [selectedVideo]
  );

  const activeSources = useMemo(() => {
    if (!selectedVideo) return [];
    if (selectedEpisodeId) {
      const ep = episodes.find((e) => e.id === selectedEpisodeId);
      return ep?.sources || [];
    }
    return selectedVideo.sources || [];
  }, [selectedVideo, selectedEpisodeId, episodes]);

  const [label, setLabel] = useState('');
  const [provider, setProvider] = useState<SourceProvider>('google_drive');
  const [role, setRole] = useState<SourceRole>('primary');
  const [url, setUrl] = useState('');
  const [priority, setPriority] = useState(1);
  const [notes, setNotes] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVideo || !url.trim()) return;
    const ok = await addVideoSource(
      selectedVideo.id,
      {
        label: label.trim() || `${provider.toUpperCase()} Source`,
        provider,
        role,
        url: url.trim(),
        priority: Math.max(1, Number(priority) || 1),
        status: 'active',
        notes: notes.trim() || undefined,
      },
      selectedEpisodeId || undefined
    );
    if (ok) {
      setLabel('');
      setUrl('');
      setNotes('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Manual-Link Architecture Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs text-sky-200">
        <Info className="h-4 w-4 shrink-0 text-sky-400 mt-0.5" />
        <p>
          <strong>Authorized Manual Links Only:</strong> Google Drive, TeraBox, Direct MP4, HLS (.m3u8), and
          Official Embed links are registered manually by authorized admins. The player attempts sources in
          priority order and records real playback errors without fabricated storage quotas or unauthorized
          account rotation.
        </p>
      </div>

      {/* Target Video / Episode Selector */}
      <div className="grid gap-3 rounded-xl border border-[#222232] bg-[#12121A] p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#B5B5C7]">Select Video</label>
          <select
            value={selectedVideo?.id || ''}
            onChange={(e) => {
              setSelectedVideoId(e.target.value);
              setSelectedEpisodeId('');
            }}
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
          >
            {activeVideos.map((v) => (
              <option key={v.id} value={v.id}>
                [{v.type.toUpperCase()}] {v.title}
              </option>
            ))}
          </select>
        </div>

        {episodes.length > 0 && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#B5B5C7]">
              Target Scope (Main Video or Episode)
            </label>
            <select
              value={selectedEpisodeId}
              onChange={(e) => setSelectedEpisodeId(e.target.value)}
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
            >
              <option value="">Main Title / Trailer Sources</option>
              {episodes.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  Ep {ep.episodeNumber}: {ep.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Register Primary or Backup Link */}
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[#E11D48]" />
            <h3 className="font-display text-sm font-bold text-white">Register Primary / Backup Link</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as SourceProvider)}
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              >
                <option value="google_drive">Google Drive (Official Preview)</option>
                <option value="terabox">TeraBox (Authorized Share/Embed)</option>
                <option value="direct">Direct Video (MP4 / WebM)</option>
                <option value="hls">HLS Stream (.m3u8)</option>
                <option value="embed">Official Iframe Embed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Link Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as SourceRole)}
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              >
                <option value="primary">Primary Source</option>
                <option value="backup">Backup Fallback</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs text-[#9E9EB3]">Source Label</label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. GDrive 1080p Mirror 1"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9E9EB3]">Priority (1 = first)</label>
              <input
                type="number"
                min={1}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9E9EB3]">Authorized URL *</label>
            <input
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/... or https://..."
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
          </div>

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional admin notes (codec, resolution, region)..."
            className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
          />

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            <Plus className="h-3.5 w-3.5" /> Save Storage Link
          </button>
        </form>

        {/* Registered Sources List */}
        <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-white">
            Configured Sources ({activeSources.length})
          </h3>
          {activeSources.length === 0 ? (
            <p className="text-xs text-[#8E8EA6]">
              No manual storage links configured for this selection yet.
            </p>
          ) : (
            <div className="space-y-2">
              {[...activeSources]
                .sort((a, b) => a.priority - b.priority)
                .map((src) => (
                  <div
                    key={src.id}
                    className="rounded-xl border border-[#252538] bg-[#171722] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#252538] px-1.5 py-0.5 font-mono text-[10px] text-white">
                          P{src.priority}
                        </span>
                        <span className="text-xs font-semibold text-white">{src.label}</span>
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                          {src.provider.replace('_', ' ')}
                        </span>
                        {src.role && (
                          <span className="rounded bg-zinc-700/50 px-1.5 py-0.5 text-[10px] uppercase text-zinc-300">
                            {src.role}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-rose-300">
                        Errors: {src.errorCount}
                      </span>
                    </div>

                    <p className="truncate font-mono text-[11px] text-[#8E8EA6]">{src.url}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <select
                        value={src.status}
                        onChange={(e) =>
                          selectedVideo &&
                          updateVideoSource(
                            selectedVideo.id,
                            src.id,
                            { status: e.target.value as SourceStatus },
                            selectedEpisodeId || undefined
                          )
                        }
                        className="rounded border border-[#2D2D42] bg-[#12121A] px-2 py-1 text-[11px] text-white"
                      >
                        <option value="active">Active</option>
                        <option value="degraded">Degraded</option>
                        <option value="disabled">Disabled</option>
                        <option value="broken">Broken</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          selectedVideo &&
                          updateVideoSource(
                            selectedVideo.id,
                            src.id,
                            { status: 'active', resetErrors: true },
                            selectedEpisodeId || undefined
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#2D2D42] px-2 py-1 text-[11px] text-[#C6C6D8] hover:text-white"
                      >
                        <RefreshCw className="h-3 w-3" /> Reset Errors
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          selectedVideo &&
                          deleteVideoSource(selectedVideo.id, src.id, selectedEpisodeId || undefined)
                        }
                        className="ml-auto inline-flex items-center gap-1 rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Real Recorded Playback Errors */}
      <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-bold text-white">
              Recorded Playback Error Logs ({playbackErrors.length})
            </h3>
          </div>
          {playbackErrors.length > 0 && (
            <button
              type="button"
              onClick={clearPlaybackErrors}
              className="rounded-lg border border-[#2D2D42] px-3 py-1.5 text-xs text-[#C6C6D8] hover:text-white"
            >
              Clear Logs
            </button>
          )}
        </div>

        {playbackErrors.length === 0 ? (
          <p className="text-xs text-[#8E8EA6]">No playback errors recorded.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-2">
            {playbackErrors.map((err) => (
              <div
                key={err.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {err.videoTitle}
                    {err.episodeTitle ? ` · ${err.episodeTitle}` : ''} — {err.sourceLabel}
                  </p>
                  <p className="text-[11px] text-rose-300">
                    [{err.errorCode}] {err.errorMessage}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#8E8EA6]">
                  {new Date(err.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

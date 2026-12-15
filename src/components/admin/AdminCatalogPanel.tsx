import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  RotateCcw,
  Eye,
  EyeOff,
  Save,
  Film,
  Layers,
  FolderPlus,
  FileText,
  Crop,
  Check,
  X,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ContentType, ThumbnailAspect, ThumbnailCrop, VideoItem } from '../../types';
import { MediaPoster } from '../MediaPoster';
import { POSTER_GRADIENTS, formatDuration } from '../../data/seedData';
import { isGoogleDriveUrl } from '../../utils/mediaSources';

function resizeThumbnailFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size > 8_000_000) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl.length <= 1_800_000 ? dataUrl : null);
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl.length <= 1_800_000 ? dataUrl : null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        resolve(compressed.length <= 1_800_000 ? compressed : null);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

type CatalogSubTab = 'videos' | 'drafts' | 'recycle' | 'seasons' | 'categories';

interface VideoFormState {
  title: string;
  type: ContentType;
  categoryId: string;
  description: string;
  thumbnailUrl: string;
  backdropUrl: string;
  posterGradient: string;
  videoUrl: string;
  durationSeconds: number;
  releaseDate: string;
  studioName: string;
  castText: string;
  tagsText: string;
  isVip: boolean;
  coinPrice: number;
  isFeatured: boolean;
  isPublished: boolean;
  thumbnailCrop: ThumbnailCrop;
}

const DEFAULT_CROP: ThumbnailCrop = { aspect: '16:9', focalX: 50, focalY: 50, zoom: 1 };

export function AdminCatalogPanel() {
  const {
    videos,
    trashedVideos,
    drafts,
    categories,
    can,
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
    coinEconomy,
    showToast,
  } = useApp();

  const [subTab, setSubTab] = useState<CatalogSubTab>('videos');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(undefined);
  const [formOpen, setFormOpen] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [thumbStatus, setThumbStatus] = useState<'idle' | 'loaded' | 'error'>('idle');

  const activeVideos = useMemo(() => videos.filter((v) => !v.deletedAt), [videos]);
  const dramas = useMemo(() => activeVideos.filter((v) => v.type === 'drama'), [activeVideos]);

  const createEmptyForm = (): VideoFormState => ({
    title: '',
    type: 'movie',
    categoryId: categories[0]?.id || '',
    description: '',
    thumbnailUrl: '',
    backdropUrl: '',
    posterGradient: POSTER_GRADIENTS[0],
    videoUrl: '',
    durationSeconds: 5400,
    releaseDate: new Date().toISOString().slice(0, 10),
    studioName: 'Movie Play Originals',
    castText: '',
    tagsText: '',
    isVip: false,
    coinPrice: coinEconomy.defaultMovieCoinPrice,
    isFeatured: false,
    isPublished: can('publish_videos'),
    thumbnailCrop: { ...DEFAULT_CROP },
  });

  const [form, setForm] = useState<VideoFormState>(createEmptyForm);
  const formDirtyRef = useRef(false);

  // Debounced auto-save to server drafts every 4s while form is open and has a title
  useEffect(() => {
    if (!formOpen || !form.title.trim() || !formDirtyRef.current) return;
    setAutoSaveStatus('Saving draft...');
    const timer = window.setTimeout(async () => {
      const saved = await saveVideoDraft({
        id: activeDraftId,
        targetVideoId: editingId,
        payload: { ...form },
      });
      if (saved) {
        setActiveDraftId(saved.id);
        setAutoSaveStatus(`Auto-saved at ${new Date(saved.updatedAt).toLocaleTimeString()}`);
        formDirtyRef.current = false;
      } else {
        setAutoSaveStatus('');
      }
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [form, formOpen, activeDraftId, editingId, saveVideoDraft]);

  const updateField = <K extends keyof VideoFormState>(key: K, value: VideoFormState[K]) => {
    formDirtyRef.current = true;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openCreateForm = () => {
    setEditingId(null);
    setActiveDraftId(undefined);
    setForm(createEmptyForm());
    setAutoSaveStatus('');
    formDirtyRef.current = false;
    setFormOpen(true);
  };

  const openEditForm = (v: VideoItem) => {
    setEditingId(v.id);
    setActiveDraftId(undefined);
    setForm({
      title: v.title,
      type: v.type,
      categoryId: v.categoryId,
      description: v.description,
      thumbnailUrl: v.thumbnailUrl,
      backdropUrl: v.backdropUrl || '',
      posterGradient: v.posterGradient || POSTER_GRADIENTS[0],
      videoUrl: v.videoUrl,
      durationSeconds: v.durationSeconds,
      releaseDate: v.releaseDate,
      studioName: v.studioName,
      castText: v.cast.join(', '),
      tagsText: v.tags.join(', '),
      isVip: v.isVip,
      coinPrice: v.coinPrice,
      isFeatured: v.isFeatured,
      isPublished: v.isPublished,
      thumbnailCrop: v.thumbnailCrop || { ...DEFAULT_CROP },
    });
    setAutoSaveStatus('');
    formDirtyRef.current = false;
    setFormOpen(true);
  };

  const resumeDraft = (draftId: string) => {
    const d = drafts.find((x) => x.id === draftId);
    if (!d) return;
    const p = d.payload as Partial<VideoFormState>;
    setEditingId(d.targetVideoId || null);
    setActiveDraftId(d.id);
    setForm({
      ...createEmptyForm(),
      ...p,
      thumbnailCrop: p.thumbnailCrop || { ...DEFAULT_CROP },
    });
    setAutoSaveStatus(`Resumed draft (${new Date(d.updatedAt).toLocaleString()})`);
    formDirtyRef.current = false;
    setSubTab('videos');
    setFormOpen(true);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload: Partial<VideoItem> = {
      title: form.title.trim(),
      type: form.type,
      categoryId: form.categoryId || categories[0]?.id || '',
      description: form.description.trim(),
      thumbnailUrl: form.thumbnailUrl.trim(),
      backdropUrl: form.backdropUrl.trim() || undefined,
      posterGradient: form.posterGradient,
      thumbnailCrop: form.thumbnailCrop,
      videoUrl: form.videoUrl.trim(),
      durationSeconds: Math.max(10, Number(form.durationSeconds) || 60),
      releaseDate: form.releaseDate || new Date().toISOString().slice(0, 10),
      studioName: form.studioName.trim() || 'Movie Play Originals',
      cast: form.castText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: form.tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isVip: form.isVip,
      coinPrice: Math.max(0, Number(form.coinPrice) || 0),
      isFeatured: form.isFeatured,
      isPublished: can('publish_videos') ? form.isPublished : false,
    };

    const ok = editingId ? await updateVideo(editingId, payload) : Boolean(await addVideo(payload));
    if (ok) {
      if (activeDraftId) {
        await deleteVideoDraft(activeDraftId);
      }
      setFormOpen(false);
      setEditingId(null);
      setActiveDraftId(undefined);
      formDirtyRef.current = false;
    }
  };

  // Seasons & Episodes state
  const [selectedDramaId, setSelectedDramaId] = useState<string>(dramas[0]?.id || '');
  const selectedDrama = dramas.find((d) => d.id === selectedDramaId) || dramas[0] || null;
  const [newSeasonTitle, setNewSeasonTitle] = useState('');
  const [epSeasonNumber, setEpSeasonNumber] = useState(1);
  const [epTitle, setEpTitle] = useState('');
  const [epSynopsis, setEpSynopsis] = useState('');
  const [epDuration, setEpDuration] = useState(2700);
  const [epThumbUrl, setEpThumbUrl] = useState('');
  const [epVideoUrl, setEpVideoUrl] = useState('');
  const [epIsVip, setEpIsVip] = useState(true);
  const [epCoinPrice, setEpCoinPrice] = useState(coinEconomy.defaultEpisodeCoinPrice);

  // Category state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const filteredVideos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return activeVideos;
    return activeVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.studioName.toLowerCase().includes(q) ||
        v.type.includes(q)
    );
  }, [activeVideos, searchTerm]);

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'videos', label: `Catalog (${activeVideos.length})`, icon: Film },
            { id: 'drafts', label: `Drafts (${drafts.length})`, icon: FileText },
            { id: 'recycle', label: `Recycle Bin (${trashedVideos.length})`, icon: Trash2 },
            { id: 'seasons', label: `Seasons & Episodes`, icon: Layers },
            ...(can('manage_categories')
              ? [{ id: 'categories', label: `Categories (${categories.length})`, icon: FolderPlus }]
              : []),
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as CatalogSubTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  subTab === t.id
                    ? 'bg-[#E11D48] text-white'
                    : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {subTab === 'videos' && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            <Plus className="h-4 w-4" /> Add Video
          </button>
        )}
      </div>

      {/* Video Create/Edit Modal-Style Card with Thumbnail Crop & Auto-Save */}
      {formOpen && subTab === 'videos' && (
        <form
          onSubmit={handleSaveVideo}
          className="rounded-2xl border border-[#2B2B3F] bg-[#13131C] p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222233] pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                {editingId ? 'Edit Catalog Title' : 'Add New Movie, Drama, or Short'}
              </h3>
              <p className="text-xs text-[#8E8EA6]">
                Paste authorized playback URLs (direct MP4, HLS .m3u8, Google Drive, TeraBox, or official embed).
              </p>
            </div>
            <div className="flex items-center gap-3">
              {autoSaveStatus && (
                <span className="text-[11px] text-emerald-300">{autoSaveStatus}</span>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (!form.title.trim()) return;
                  const saved = await saveVideoDraft({
                    id: activeDraftId,
                    targetVideoId: editingId,
                    payload: { ...form },
                  });
                  if (saved) {
                    setActiveDraftId(saved.id);
                    setAutoSaveStatus(`Saved draft at ${new Date(saved.updatedAt).toLocaleTimeString()}`);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2D2D42] bg-[#1A1A26] px-3 py-1.5 text-xs font-medium text-[#D6D6E4] hover:text-white"
              >
                <Save className="h-3.5 w-3.5" /> Save Draft
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-[#8E8EA6] hover:bg-[#1E1E2B] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g. Crimson Horizon"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Content Type</label>
                <select
                  value={form.type}
                  onChange={(e) => {
                    const nextType = e.target.value as ContentType;
                    updateField('type', nextType);
                    if (nextType === 'short') {
                      updateField('thumbnailCrop', { ...form.thumbnailCrop, aspect: '9:16' });
                    }
                  }}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                >
                  <option value="movie">Movie</option>
                  <option value="drama">Drama Series</option>
                  <option value="short">Short (Vertical)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => updateField('categoryId', e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Synopsis and plot highlights..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">
                Primary Video URL (MP4 / HLS / Drive / TeraBox / Embed)
              </label>
              <input
                value={form.videoUrl}
                onChange={(e) => updateField('videoUrl', e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">
                Thumbnail Image URL (Direct Image / Google Drive / Upload)
              </label>
              <div className="flex items-center gap-2">
                <input
                  value={form.thumbnailUrl}
                  onChange={(e) => {
                    setThumbStatus('idle');
                    updateField('thumbnailUrl', e.target.value);
                  }}
                  placeholder="https://... or Google Drive link"
                  className="flex-1 min-w-0 rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
                <label className="inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2E2E44] bg-[#1A1A26] px-3 text-xs font-semibold text-white hover:bg-[#242436]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const dataUrl = await resizeThumbnailFile(file);
                      if (!dataUrl) {
                        showToast('Please select a valid image under 8MB.', 'error');
                        return;
                      }
                      setThumbStatus('idle');
                      updateField('thumbnailUrl', dataUrl);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              {form.thumbnailUrl.trim() && thumbStatus === 'error' && (
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-amber-300 leading-snug">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    {isGoogleDriveUrl(form.thumbnailUrl)
                      ? 'Google Drive image could not load. Set Drive sharing to "Anyone with the link" (Viewer), or use the Upload button.'
                      : 'Image link failed to load. Check the URL or use the Upload button.'}
                  </span>
                </p>
              )}
              {form.thumbnailUrl.trim() && thumbStatus === 'loaded' && isGoogleDriveUrl(form.thumbnailUrl) && (
                <p className="mt-1 text-[11px] text-emerald-400">
                  Google Drive link connected and converted for display.
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Duration (sec)</label>
                <input
                  type="number"
                  min={10}
                  value={form.durationSeconds}
                  onChange={(e) => updateField('durationSeconds', Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Release Date</label>
                <input
                  type="date"
                  value={form.releaseDate}
                  onChange={(e) => updateField('releaseDate', e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Coin Price</label>
                <input
                  type="number"
                  min={0}
                  value={form.coinPrice}
                  onChange={(e) => updateField('coinPrice', Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Studio</label>
                <input
                  value={form.studioName}
                  onChange={(e) => updateField('studioName', e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B5B5C7]">Tags (comma separated)</label>
                <input
                  value={form.tagsText}
                  onChange={(e) => updateField('tagsText', e.target.value)}
                  placeholder="action, thriller, 4k"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Thumbnail Crop Studio (16:9, 9:16, 1:1, 4:3) */}
          <div className="rounded-xl border border-[#242436] bg-[#101018] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white">
              <Crop className="h-4 w-4 text-[#E11D48]" />
              Thumbnail Crop & Focal Framing
            </div>
            <div className="grid gap-4 md:grid-cols-[240px_1fr] items-start">
              <div className="mx-auto w-full max-w-[220px]">
                <MediaPoster
                  src={form.thumbnailUrl}
                  alt={form.title || 'Preview'}
                  title={form.title || 'Preview'}
                  gradient={form.posterGradient}
                  aspect={form.thumbnailCrop.aspect}
                  crop={form.thumbnailCrop}
                  onLoadStateChange={setThumbStatus}
                  className="border border-[#2A2A3D]"
                />
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs text-[#A5A5BA]">Aspect Ratio Preset</label>
                  <div className="flex flex-wrap gap-2">
                    {(['16:9', '9:16', '1:1', '4:3'] as ThumbnailAspect[]).map((asp) => (
                      <button
                        key={asp}
                        type="button"
                        onClick={() =>
                          updateField('thumbnailCrop', { ...form.thumbnailCrop, aspect: asp })
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          form.thumbnailCrop.aspect === asp
                            ? 'bg-[#E11D48] text-white'
                            : 'border border-[#2A2A3D] bg-[#171722] text-[#B5B5C7] hover:text-white'
                        }`}
                      >
                        {asp}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 flex justify-between text-[11px] text-[#9E9EB3]">
                      <span>Focal X</span>
                      <span className="font-mono">{form.thumbnailCrop.focalX}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={form.thumbnailCrop.focalX}
                      onChange={(e) =>
                        updateField('thumbnailCrop', {
                          ...form.thumbnailCrop,
                          focalX: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#E11D48]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex justify-between text-[11px] text-[#9E9EB3]">
                      <span>Focal Y</span>
                      <span className="font-mono">{form.thumbnailCrop.focalY}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={form.thumbnailCrop.focalY}
                      onChange={(e) =>
                        updateField('thumbnailCrop', {
                          ...form.thumbnailCrop,
                          focalY: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#E11D48]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex justify-between text-[11px] text-[#9E9EB3]">
                      <span>Zoom</span>
                      <span className="font-mono">{form.thumbnailCrop.zoom.toFixed(2)}x</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.05}
                      value={form.thumbnailCrop.zoom}
                      onChange={(e) =>
                        updateField('thumbnailCrop', {
                          ...form.thumbnailCrop,
                          zoom: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#E11D48]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-xs text-[#D6D6E3] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isVip}
                onChange={(e) => updateField('isVip', e.target.checked)}
                className="h-4 w-4 accent-[#F59E0B]"
              />
              VIP Access Required
            </label>
            <label className="flex items-center gap-2 text-xs text-[#D6D6E3] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => updateField('isFeatured', e.target.checked)}
                className="h-4 w-4 accent-[#E11D48]"
              />
              Feature on Home Hero
            </label>
            <label
              className={`flex items-center gap-2 text-xs ${
                can('publish_videos') ? 'text-[#D6D6E3] cursor-pointer' : 'text-[#6D6D84]'
              }`}
            >
              <input
                type="checkbox"
                disabled={!can('publish_videos')}
                checked={form.isPublished}
                onChange={(e) => updateField('isPublished', e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              Published Publicly {!can('publish_videos') && '(requires publish_videos permission)'}
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-[#2C2C40] px-4 py-2 text-xs font-medium text-[#B5B5C7] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-5 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              <Check className="h-4 w-4" />
              {editingId ? 'Save Changes' : 'Create Video'}
            </button>
          </div>
        </form>
      )}

      {/* TAB: ACTIVE CATALOG */}
      {subTab === 'videos' && (
        <div className="space-y-3">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter titles by name, type, or studio..."
            className="w-full max-w-sm rounded-lg border border-[#262638] bg-[#14141D] px-3 py-2 text-sm text-white placeholder-[#77778F] focus:border-[#E11D48] focus:outline-none"
          />

          <div className="overflow-x-auto rounded-xl border border-[#222232] bg-[#12121A]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222232] bg-[#161622] text-[#9A9AB2]">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Access</th>
                  <th className="px-4 py-3">Crop</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Views</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E2C]">
                {filteredVideos.map((v) => (
                  <tr key={v.id} className="hover:bg-[#181824]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-16 shrink-0">
                          <MediaPoster
                            src={v.thumbnailUrl}
                            alt={v.title}
                            title={v.title}
                            gradient={v.posterGradient}
                            aspect="16:9"
                            crop={v.thumbnailCrop}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate max-w-[220px]">{v.title}</p>
                          <p className="text-[11px] text-[#8E8EA6]">
                            {v.studioName} · {formatDuration(v.durationSeconds)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-[#C6C6D8]">{v.type}</td>
                    <td className="px-4 py-3">
                      {v.isVip ? (
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                          VIP · {v.coinPrice}c
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
                          Free
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#A6A6BD]">
                      {v.thumbnailCrop?.aspect || '16:9'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 font-semibold ${
                          v.isPublished
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-700/40 text-zinc-300'
                        }`}
                      >
                        {v.isPublished ? 'Published' : 'Unpublished'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#C6C6D8]">
                      {v.views.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {can('publish_videos') && (
                          <button
                            type="button"
                            onClick={() => toggleVideoPublished(v.id)}
                            title={v.isPublished ? 'Unpublish' : 'Publish'}
                            className="rounded-lg border border-[#2B2B3F] p-1.5 text-[#C6C6D8] hover:bg-[#232336] hover:text-white"
                          >
                            {v.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(v)}
                          title="Edit"
                          className="rounded-lg border border-[#2B2B3F] p-1.5 text-[#C6C6D8] hover:bg-[#232336] hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => trashVideo(v.id)}
                          title="Move to Recycle Bin"
                          className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: DRAFTS */}
      {subTab === 'drafts' && (
        <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-white">Auto-Saved & Manual Drafts</h3>
          {drafts.length === 0 ? (
            <p className="text-xs text-[#8E8EA6]">
              No drafts saved yet. Start creating or editing a video and changes auto-save every 4 seconds.
            </p>
          ) : (
            <div className="space-y-2">
              {drafts.map((d) => {
                const title = String(d.payload.title || 'Untitled Draft');
                const type = String(d.payload.type || 'movie');
                return (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#242436] bg-[#171722] p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{title}</p>
                      <p className="text-xs text-[#8E8EA6]">
                        Type: {type} · Updated {new Date(d.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => resumeDraft(d.id)}
                        className="rounded-lg bg-[#E11D48] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                      >
                        Resume Editing
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteVideoDraft(d.id)}
                        className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: RECYCLE BIN */}
      {subTab === 'recycle' && (
        <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-white">Recycle Bin</h3>
          {trashedVideos.length === 0 ? (
            <p className="text-xs text-[#8E8EA6]">Recycle Bin is empty.</p>
          ) : (
            <div className="space-y-2">
              {trashedVideos.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252538] bg-[#171722] p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{v.title}</p>
                    <p className="text-xs text-[#8E8EA6]">
                      Deleted {v.deletedAt ? new Date(v.deletedAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => restoreVideo(v.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteVideoPermanently(v.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: SEASONS & EPISODES */}
      {subTab === 'seasons' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#222232] bg-[#12121A] p-4">
            <label className="text-xs font-semibold text-[#B5B5C7]">Select Drama Series:</label>
            <select
              value={selectedDrama?.id || ''}
              onChange={(e) => setSelectedDramaId(e.target.value)}
              className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
            >
              {dramas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>

            {selectedDrama && (
              <div className="flex items-center gap-2 ml-auto">
                <input
                  value={newSeasonTitle}
                  onChange={(e) => setNewSeasonTitle(e.target.value)}
                  placeholder="New season title..."
                  className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await addSeasonToDrama(
                      selectedDrama.id,
                      newSeasonTitle.trim() || `Season ${(selectedDrama.seasons?.length || 0) + 1}`
                    );
                    setNewSeasonTitle('');
                  }}
                  className="rounded-lg bg-[#E11D48] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                >
                  + Add Season
                </button>
              </div>
            )}
          </div>

          {selectedDrama && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Add Episode Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!epTitle.trim()) return;
                  const seasonObj = (selectedDrama.seasons || []).find(
                    (s) => s.seasonNumber === epSeasonNumber
                  );
                  const nextNum = (seasonObj?.episodes.length || 0) + 1;
                  const ok = await addEpisodeToDrama(selectedDrama.id, epSeasonNumber, {
                    episodeNumber: nextNum,
                    title: epTitle.trim(),
                    synopsis: epSynopsis.trim(),
                    durationSeconds: Math.max(30, Number(epDuration) || 2400),
                    thumbnailUrl: epThumbUrl.trim() || selectedDrama.thumbnailUrl,
                    videoUrl: epVideoUrl.trim(),
                    isVip: epIsVip,
                    coinPrice: Math.max(0, Number(epCoinPrice) || 0),
                    releaseDate: new Date().toISOString().slice(0, 10),
                    sources: [],
                  });
                  if (ok) {
                    setEpTitle('');
                    setEpSynopsis('');
                    setEpVideoUrl('');
                  }
                }}
                className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3"
              >
                <h4 className="font-display text-sm font-bold text-white">Add Episode</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#9E9EB3]">Season</label>
                    <select
                      value={epSeasonNumber}
                      onChange={(e) => setEpSeasonNumber(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                    >
                      {(selectedDrama.seasons || [{ seasonNumber: 1, title: 'Season 1', episodes: [] }]).map(
                        (s) => (
                          <option key={s.seasonNumber} value={s.seasonNumber}>
                            Season {s.seasonNumber}: {s.title}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#9E9EB3]">Duration (sec)</label>
                    <input
                      type="number"
                      value={epDuration}
                      onChange={(e) => setEpDuration(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <input
                  required
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  placeholder="Episode title *"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={epSynopsis}
                  onChange={(e) => setEpSynopsis(e.target.value)}
                  placeholder="Episode synopsis"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <input
                  value={epVideoUrl}
                  onChange={(e) => setEpVideoUrl(e.target.value)}
                  placeholder="Episode Video URL (MP4 / HLS / Drive / TeraBox / Embed)"
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                />
                <div className="flex items-center gap-2">
                  <input
                    value={epThumbUrl}
                    onChange={(e) => setEpThumbUrl(e.target.value)}
                    placeholder="Custom thumbnail URL / Google Drive link (optional)"
                    className="flex-1 min-w-0 rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
                  />
                  <label className="inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#2E2E44] bg-[#1A1A26] px-2.5 text-[11px] font-semibold text-white hover:bg-[#242436]">
                    <Upload className="h-3 w-3" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const dataUrl = await resizeThumbnailFile(file);
                        if (!dataUrl) {
                          showToast('Please select a valid image under 8MB.', 'error');
                          return;
                        }
                        setEpThumbUrl(dataUrl);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-[#D6D6E3]">
                    <input
                      type="checkbox"
                      checked={epIsVip}
                      onChange={(e) => setEpIsVip(e.target.checked)}
                      className="accent-[#F59E0B]"
                    />
                    VIP Locked Episode
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#9E9EB3]">Coin Price:</span>
                    <input
                      type="number"
                      min={0}
                      value={epCoinPrice}
                      onChange={(e) => setEpCoinPrice(Number(e.target.value))}
                      className="w-24 rounded-lg border border-[#2C2C40] bg-[#181824] px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
                >
                  Save Episode
                </button>
              </form>

              {/* Episode List */}
              <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
                <h4 className="font-display text-sm font-bold text-white">Existing Seasons & Episodes</h4>
                {(selectedDrama.seasons || []).map((s) => (
                  <div key={s.seasonNumber} className="space-y-1.5">
                    <p className="text-xs font-semibold text-amber-300">
                      Season {s.seasonNumber} — {s.title} ({s.episodes.length} eps)
                    </p>
                    {s.episodes.map((ep) => (
                      <div
                        key={ep.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#222234] bg-[#171722] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate">
                            E{ep.episodeNumber}: {ep.title}
                          </p>
                          <p className="text-[11px] text-[#8E8EA6]">
                            {ep.isVip ? `VIP · ${ep.coinPrice} coins` : 'Free'} ·{' '}
                            {formatDuration(ep.durationSeconds)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteEpisodeFromDrama(selectedDrama.id, ep.id)}
                          className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: CATEGORIES */}
      {subTab === 'categories' && can('manage_categories') && (
        <div className="grid gap-5 md:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              const ok = await addCategory(catName.trim(), catDesc.trim());
              if (ok) {
                setCatName('');
                setCatDesc('');
              }
            }}
            className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3"
          >
            <h4 className="font-display text-sm font-bold text-white">Add Genre Category</h4>
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name (e.g. Historical Romance)"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
            />
            <textarea
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description..."
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              Add Category
            </button>
          </form>

          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-white">Existing Categories</h4>
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border border-[#222234] bg-[#171722] px-3 py-2"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{c.name}</p>
                  <p className="text-[11px] text-[#8E8EA6]">{c.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCategory(c.id)}
                  className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

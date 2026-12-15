import React, { useState } from 'react';
import { Megaphone, Handshake, Plus, Trash2, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AdPlacement, SponsorPlacement } from '../../types';

const AD_PLACEMENTS: { value: AdPlacement; label: string }[] = [
  { value: 'home', label: 'Home Banner' },
  { value: 'video_page', label: 'Video Page' },
  { value: 'pre_roll', label: 'Pre-Roll Video Ad' },
  { value: 'mid_roll', label: 'Mid-Roll Video Ad' },
  { value: 'post_roll', label: 'Post-Roll Video Ad' },
  { value: 'shorts', label: 'Shorts Feed' },
  { value: 'custom', label: 'Custom Placement' },
];

const SPONSOR_PLACEMENTS: SponsorPlacement[] = ['home', 'video_page', 'shorts', 'custom'];

export function AdminGrowthPanel() {
  const {
    can,
    ads,
    sponsors,
    videos,
    createAdCampaign,
    updateAdCampaign,
    deleteAdCampaign,
    createSponsor,
    updateSponsor,
    deleteSponsor,
  } = useApp();

  const [subTab, setSubTab] = useState<'ads' | 'sponsors'>(can('manage_ads') ? 'ads' : 'sponsors');

  // Ad Form State
  const [adName, setAdName] = useState('');
  const [adPlacement, setAdPlacement] = useState<AdPlacement>('home');
  const [adCustomKey, setAdCustomKey] = useState('');
  const [adThumb, setAdThumb] = useState('');
  const [adMediaUrl, setAdMediaUrl] = useState('');
  const [adDestUrl, setAdDestUrl] = useState('');
  const [adBackupUrl, setAdBackupUrl] = useState('');
  const [adDuration, setAdDuration] = useState(15);
  const [adSkipDelay, setAdSkipDelay] = useState(5);
  const [adFreqCap, setAdFreqCap] = useState(5);
  const [adStartAt, setAdStartAt] = useState('');
  const [adEndAt, setAdEndAt] = useState('');

  // Sponsor Form State
  const [spName, setSpName] = useState('');
  const [spTagline, setSpTagline] = useState('');
  const [spLogo, setSpLogo] = useState('');
  const [spThumb, setSpThumb] = useState('');
  const [spDest, setSpDest] = useState('');
  const [spBackup, setSpBackup] = useState('');
  const [spPlacements, setSpPlacements] = useState<SponsorPlacement[]>(['home', 'video_page']);
  const [spTargetVideoIds, setSpTargetVideoIds] = useState<string[]>([]);
  const [spStartAt, setSpStartAt] = useState('');
  const [spEndAt, setSpEndAt] = useState('');

  const activeVideos = videos.filter((v) => !v.deletedAt);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {can('manage_ads') && (
          <button
            type="button"
            onClick={() => setSubTab('ads')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'ads'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            Ads Manager ({ads.length})
          </button>
        )}
        {can('manage_sponsors') && (
          <button
            type="button"
            onClick={() => setSubTab('sponsors')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'sponsors'
                ? 'bg-[#E11D48] text-white'
                : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
            }`}
          >
            <Handshake className="h-3.5 w-3.5" />
            Sponsor Manager ({sponsors.length})
          </button>
        )}
      </div>

      {/* ADS MANAGER */}
      {subTab === 'ads' && can('manage_ads') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!adName.trim() || !adDestUrl.trim()) return;
              const ok = await createAdCampaign({
                name: adName.trim(),
                placement: adPlacement,
                customPlacementKey: adPlacement === 'custom' ? adCustomKey.trim() || undefined : undefined,
                thumbnailUrl: adThumb.trim(),
                mediaUrl: adMediaUrl.trim() || undefined,
                destinationUrl: adDestUrl.trim(),
                backupUrl: adBackupUrl.trim() || undefined,
                durationSeconds: Math.max(3, Number(adDuration) || 15),
                skipDelaySeconds: Math.max(0, Number(adSkipDelay) || 5),
                frequencyCapPerDay: Math.max(1, Number(adFreqCap) || 5),
                startAt: adStartAt || undefined,
                endAt: adEndAt || undefined,
                active: true,
              });
              if (ok) {
                setAdName('');
                setAdThumb('');
                setAdMediaUrl('');
                setAdDestUrl('');
                setAdBackupUrl('');
              }
            }}
            className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-white">Create Authorized Ad Campaign</h3>
            <p className="text-[11px] text-[#8E8EA6]">
              Impressions and clicks start at 0 and are incremented strictly from verified viewer events.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={adName}
                onChange={(e) => setAdName(e.target.value)}
                placeholder="Campaign Name *"
                className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
              <select
                value={adPlacement}
                onChange={(e) => setAdPlacement(e.target.value as AdPlacement)}
                className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              >
                {AD_PLACEMENTS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {adPlacement === 'custom' && (
              <input
                value={adCustomKey}
                onChange={(e) => setAdCustomKey(e.target.value)}
                placeholder="Custom placement key (e.g. category_top)"
                className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            )}

            <input
              required
              value={adDestUrl}
              onChange={(e) => setAdDestUrl(e.target.value)}
              placeholder="Destination URL (https://...) *"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              value={adBackupUrl}
              onChange={(e) => setAdBackupUrl(e.target.value)}
              placeholder="Backup Destination URL (optional)"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              value={adThumb}
              onChange={(e) => setAdThumb(e.target.value)}
              placeholder="Banner / Poster Thumbnail URL"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              value={adMediaUrl}
              onChange={(e) => setAdMediaUrl(e.target.value)}
              placeholder="Optional Video Creative URL (MP4 for pre/mid/post-roll)"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Duration (s)</label>
                <input
                  type="number"
                  min={3}
                  value={adDuration}
                  onChange={(e) => setAdDuration(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Skip Delay (s)</label>
                <input
                  type="number"
                  min={0}
                  value={adSkipDelay}
                  onChange={(e) => setAdSkipDelay(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Freq Cap / Day</label>
                <input
                  type="number"
                  min={1}
                  value={adFreqCap}
                  onChange={(e) => setAdFreqCap(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Schedule Start</label>
                <input
                  type="datetime-local"
                  value={adStartAt}
                  onChange={(e) => setAdStartAt(e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Schedule End</label>
                <input
                  type="datetime-local"
                  value={adEndAt}
                  onChange={(e) => setAdEndAt(e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
            >
              <Plus className="h-3.5 w-3.5" /> Create Ad Campaign
            </button>
          </form>

          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">Active & Scheduled Ads</h3>
            {ads.length === 0 ? (
              <p className="text-xs text-[#8E8EA6]">No ad campaigns configured.</p>
            ) : (
              <div className="space-y-2.5">
                {ads.map((ad) => {
                  const ctr = ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(1) : '0.0';
                  return (
                    <div
                      key={ad.id}
                      className="rounded-xl border border-[#252538] bg-[#171722] p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-white">{ad.name}</p>
                          <p className="text-[11px] text-[#8E8EA6]">
                            Placement: <span className="text-amber-300">{ad.placement}</span> ·{' '}
                            {ad.durationSeconds}s (skip {ad.skipDelaySeconds}s) · Cap {ad.frequencyCapPerDay}/day
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateAdCampaign(ad.id, { active: !ad.active })}
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              ad.active
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-zinc-700/50 text-zinc-400'
                            }`}
                          >
                            {ad.active ? 'Live' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAdCampaign(ad.id)}
                            className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222234] pt-2 text-[11px]">
                        <span className="font-mono text-[#C6C6D8]">
                          Impressions: {ad.impressions} · Clicks: {ad.clicks} · CTR: {ctr}%
                        </span>
                        <a
                          href={ad.destinationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                        >
                          Target <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPONSOR MANAGER */}
      {subTab === 'sponsors' && can('manage_sponsors') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!spName.trim() || !spDest.trim()) return;
              const ok = await createSponsor({
                name: spName.trim(),
                tagline: spTagline.trim(),
                logoUrl: spLogo.trim(),
                thumbnailUrl: spThumb.trim(),
                destinationUrl: spDest.trim(),
                backupUrl: spBackup.trim() || undefined,
                placements: spPlacements.length > 0 ? spPlacements : ['home'],
                targetVideoIds: spTargetVideoIds,
                startAt: spStartAt || undefined,
                endAt: spEndAt || undefined,
                active: true,
              });
              if (ok) {
                setSpName('');
                setSpTagline('');
                setSpLogo('');
                setSpThumb('');
                setSpDest('');
                setSpBackup('');
                setSpTargetVideoIds([]);
              }
            }}
            className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-white">Add Official Sponsor</h3>
            <input
              required
              value={spName}
              onChange={(e) => setSpName(e.target.value)}
              placeholder="Sponsor Brand Name *"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              value={spTagline}
              onChange={(e) => setSpTagline(e.target.value)}
              placeholder="Sponsor Tagline / Offer"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={spLogo}
                onChange={(e) => setSpLogo(e.target.value)}
                placeholder="Logo Image URL"
                className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
              <input
                value={spThumb}
                onChange={(e) => setSpThumb(e.target.value)}
                placeholder="Promo Thumbnail URL"
                className="rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              required
              value={spDest}
              onChange={(e) => setSpDest(e.target.value)}
              placeholder="Sponsor Destination URL (https://...) *"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />
            <input
              value={spBackup}
              onChange={(e) => setSpBackup(e.target.value)}
              placeholder="Backup URL (optional)"
              className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-3 py-2 text-xs text-white"
            />

            <div>
              <label className="mb-1.5 block text-[11px] text-[#9E9EB3]">Placements</label>
              <div className="flex flex-wrap gap-2">
                {SPONSOR_PLACEMENTS.map((pl) => {
                  const selected = spPlacements.includes(pl);
                  return (
                    <button
                      key={pl}
                      type="button"
                      onClick={() =>
                        setSpPlacements((prev) =>
                          selected ? prev.filter((x) => x !== pl) : [...prev, pl]
                        )
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                        selected
                          ? 'bg-amber-500 text-[#0B0B0F]'
                          : 'border border-[#2C2C40] bg-[#181824] text-[#B5B5C7]'
                      }`}
                    >
                      {pl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#9E9EB3]">
                Target Specific Videos (leave empty for all videos)
              </label>
              <div className="max-h-28 overflow-y-auto rounded-lg border border-[#262638] bg-[#161622] p-2 space-y-1">
                {activeVideos.map((v) => (
                  <label key={v.id} className="flex items-center gap-2 text-xs text-[#D6D6E3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={spTargetVideoIds.includes(v.id)}
                      onChange={(e) =>
                        setSpTargetVideoIds((prev) =>
                          e.target.checked ? [...prev, v.id] : prev.filter((x) => x !== v.id)
                        )
                      }
                      className="accent-amber-500"
                    />
                    <span className="truncate">{v.title}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">Start Schedule</label>
                <input
                  type="datetime-local"
                  value={spStartAt}
                  onChange={(e) => setSpStartAt(e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#9E9EB3]">End Schedule</label>
                <input
                  type="datetime-local"
                  value={spEndAt}
                  onChange={(e) => setSpEndAt(e.target.value)}
                  className="w-full rounded-lg border border-[#2C2C40] bg-[#181824] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-[#0B0B0F] hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" /> Save Sponsor
            </button>
          </form>

          <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">Configured Sponsors</h3>
            {sponsors.length === 0 ? (
              <p className="text-xs text-[#8E8EA6]">No sponsors configured yet.</p>
            ) : (
              <div className="space-y-2.5">
                {sponsors.map((sp) => (
                  <div
                    key={sp.id}
                    className="rounded-xl border border-[#252538] bg-[#171722] p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-white">{sp.name}</p>
                        <p className="text-[11px] text-[#9E9EB3]">{sp.tagline}</p>
                        <p className="text-[11px] text-[#7A7A92] mt-0.5">
                          Placements: {sp.placements.join(', ')} · Targets:{' '}
                          {sp.targetVideoIds.length > 0 ? `${sp.targetVideoIds.length} videos` : 'Global'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateSponsor(sp.id, { active: !sp.active })}
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            sp.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-zinc-700/50 text-zinc-400'
                          }`}
                        >
                          {sp.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSponsor(sp.id)}
                          className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between border-t border-[#222234] pt-2 text-[11px] font-mono text-[#C6C6D8]">
                      <span>Impressions: {sp.impressions} · Clicks: {sp.clicks}</span>
                      <a
                        href={sp.destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 hover:underline"
                      >
                        Visit
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

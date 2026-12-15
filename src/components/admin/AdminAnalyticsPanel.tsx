import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, RefreshCw, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AnalyticsBucketRow } from '../../types';
import { apiRequest, downloadAuthenticatedCsv } from '../../lib/api';
import { formatCurrencyCents, ROLE_LABELS } from '../../utils/rbac';

interface AnalyticsResponse {
  granularity: 'daily' | 'weekly' | 'monthly';
  summary: {
    uniqueVisitors: number;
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
  };
  buckets: AnalyticsBucketRow[];
}

export function AdminAnalyticsPanel() {
  const { can, activityLogs, showToast } = useApp();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!can('view_analytics')) return;
    setLoading(true);
    const res = await apiRequest<AnalyticsResponse>(
      `/api/admin/analytics?granularity=${granularity}`
    );
    if (res.ok && res.data) {
      setData(res.data);
    }
    setLoading(false);
  }, [can, granularity]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    const res = await downloadAuthenticatedCsv(
      `/api/admin/analytics/export?granularity=${granularity}`,
      `movieplay-analytics-${granularity}.csv`
    );
    if (res.ok) {
      showToast(`Exported ${granularity} analytics CSV`);
    } else {
      showToast(res.error || 'CSV export failed', 'error');
    }
  };

  const summary = data?.summary;
  const buckets = data?.buckets || [];
  const maxViews = Math.max(1, ...buckets.map((b) => b.videoViews));

  return (
    <div className="space-y-6">
      {can('view_analytics') && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#E11D48]" />
              <h2 className="font-display text-base font-bold text-white">
                Real-Time Server Analytics
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                    granularity === g
                      ? 'bg-[#E11D48] text-white'
                      : 'border border-[#262638] bg-[#14141D] text-[#B5B5C7] hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
              <button
                type="button"
                onClick={loadAnalytics}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2C2C40] bg-[#161622] px-3 py-1.5 text-xs text-[#C6C6D8] hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Unique Visitors" value={(summary?.uniqueVisitors ?? 0).toLocaleString()} />
            <StatCard label="Real Video Views" value={(summary?.videoViews ?? 0).toLocaleString()} />
            <StatCard
              label="Approved Revenue"
              value={formatCurrencyCents(summary?.revenueCents ?? 0)}
              accent="text-emerald-300"
            />
            <StatCard
              label="VIP Activations"
              value={(summary?.vipActivations ?? 0).toLocaleString()}
              accent="text-amber-300"
            />
            <StatCard
              label="Ad Impressions / Clicks"
              value={`${summary?.adImpressions ?? 0} / ${summary?.adClicks ?? 0}`}
            />
            <StatCard
              label="Sponsor Clicks"
              value={(summary?.sponsorClicks ?? 0).toLocaleString()}
            />
            <StatCard
              label="Coins Rewarded / Spent"
              value={`+${summary?.coinsRewarded ?? 0} / -${summary?.coinsSpent ?? 0}`}
              accent="text-amber-300"
            />
            <StatCard
              label="Storage Playback Errors"
              value={(summary?.storageErrors ?? 0).toLocaleString()}
              accent={(summary?.storageErrors ?? 0) > 0 ? 'text-rose-400' : 'text-white'}
            />
          </div>

          {/* Bucket Breakdown Table */}
          <div className="rounded-xl border border-[#222232] bg-[#12121A] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222232] bg-[#161622] text-[#9A9AB2]">
                <tr>
                  <th className="px-4 py-3">Period ({granularity})</th>
                  <th className="px-4 py-3">Visitors</th>
                  <th className="px-4 py-3">Views</th>
                  <th className="px-4 py-3">Ads (Imp/Clk)</th>
                  <th className="px-4 py-3">VIP / Pay</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3">Coins (+/-)</th>
                  <th className="px-4 py-3">Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E2C]">
                {buckets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-[#8E8EA6]">
                      No live telemetry events recorded yet. Metrics appear here strictly from real user actions.
                    </td>
                  </tr>
                ) : (
                  buckets.map((row) => (
                    <tr key={row.bucket} className="hover:bg-[#181824] font-mono tabular-nums">
                      <td className="px-4 py-2.5 text-white font-semibold">{row.bucket}</td>
                      <td className="px-4 py-2.5 text-[#C6C6D8]">{row.visitors}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-white w-8">{row.videoViews}</span>
                          <div className="h-1.5 w-20 rounded-full bg-[#222234] overflow-hidden">
                            <div
                              className="h-full bg-[#E11D48]"
                              style={{ width: `${Math.min(100, Math.round((row.videoViews / maxViews) * 100))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-[#C6C6D8]">
                        {row.adImpressions} / {row.adClicks}
                      </td>
                      <td className="px-4 py-2.5 text-amber-300">
                        {row.vipActivations} / {row.paymentsApproved}
                      </td>
                      <td className="px-4 py-2.5 text-emerald-300">
                        {formatCurrencyCents(row.revenueCents)}
                      </td>
                      <td className="px-4 py-2.5 text-[#C6C6D8]">
                        +{row.coinsRewarded} / -{row.coinsSpent}
                      </td>
                      <td className="px-4 py-2.5 text-rose-300">{row.storageErrors}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Immutable Admin Activity Audit Logs */}
      {can('view_audit_logs') && (
        <div className="rounded-xl border border-[#222232] bg-[#12121A] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-bold text-white">
              Immutable Admin Activity Logs ({activityLogs.length})
            </h3>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-[#8E8EA6]">No admin actions recorded yet.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#232334] bg-[#171722] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{log.actorName}</span>{' '}
                    <span className="rounded bg-[#252538] px-1.5 py-0.5 text-[10px] text-[#C6C6D8]">
                      {ROLE_LABELS[log.actorRole]}
                    </span>{' '}
                    <span className="text-[#D6D6E3]">{log.summary}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#8E8EA6]">
                    {log.action} · {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-[#232334] bg-[#13131C] p-4">
      <p className="text-[11px] font-medium text-[#8E8EA6]">{label}</p>
      <p className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { Compass, Film } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { VideoCard } from '../components/VideoCard';
import {
  NAV_CATEGORIES,
  findNavCategoryBySlugOrId,
  matchesNavCategory,
} from '../utils/categories';

export function CategoryPage() {
  const { categories, publishedVideos: videos, route, navigate } = useApp();
  const { t } = useLanguage();

  const activeNavCategory = findNavCategoryBySlugOrId(route.params.categorySlug);
  const [formatFilter, setFormatFilter] = useState<'all' | 'drama' | 'movie'>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'vip'>('all');
  const [sortBy, setSortBy] = useState<'views' | 'rating' | 'year'>('views');

  const filtered = useMemo(() => {
    const list = videos.filter((v) => {
      if (v.type === 'short') return false;
      if (!matchesNavCategory(v, activeNavCategory.key, categories)) return false;
      if (formatFilter !== 'all' && v.type !== formatFilter) return false;
      if (accessFilter === 'free' && v.isVip) return false;
      if (accessFilter === 'vip' && !v.isVip) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'year') return b.releaseYear - a.releaseYear;
      return b.views - a.views;
    });
  }, [videos, activeNavCategory.key, categories, formatFilter, accessFilter, sortBy]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* Category Selector Tabs (EXACTLY 5 Canonical Categories) */}
      <div
        role="tablist"
        aria-label={t('nav.categories')}
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {NAV_CATEGORIES.map((cat) => {
          const isActive = activeNavCategory.key === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => navigate('category', { categorySlug: cat.slug })}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-[#0B0B0F]'
                  : 'bg-[#181822] text-[#C2C2D4] hover:bg-[#232333] hover:text-white'
              }`}
            >
              {t(cat.translationKey)}
            </button>
          );
        })}
      </div>

      {/* Category Banner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#242434] bg-[#13131C] p-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#E11D48]">
            <Compass className="h-4 w-4" />
            <span>{t('category.explorer')}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
            {t(activeNavCategory.translationKey)}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#9E9EB3]">
            {t(activeNavCategory.descriptionKey)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-[#2A2A3D] bg-[#0F0F16] p-1">
            {(['all', 'drama', 'movie'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  formatFilter === fmt
                    ? 'bg-[#252536] text-white'
                    : 'text-[#8F8FA6] hover:text-white'
                }`}
              >
                {fmt === 'all'
                  ? t('common.all')
                  : fmt === 'drama'
                  ? t('common.dramas')
                  : t('common.movies')}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[#2A2A3D] bg-[#0F0F16] p-1">
            {(['all', 'free', 'vip'] as const).map((acc) => (
              <button
                key={acc}
                type="button"
                onClick={() => setAccessFilter(acc)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  accessFilter === acc
                    ? acc === 'vip'
                      ? 'bg-[#F59E0B] text-[#0B0B0F]'
                      : 'bg-[#252536] text-white'
                    : 'text-[#8F8FA6] hover:text-white'
                }`}
              >
                {acc === 'all' ? t('common.all') : acc === 'free' ? t('common.free') : t('common.vip')}
              </button>
            ))}
          </div>

          <select
            aria-label={t('category.sortAria')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'views' | 'rating' | 'year')}
            className="h-9 rounded-lg border border-[#2A2A3D] bg-[#0F0F16] px-3 text-xs font-medium text-[#E2E2EC] focus:border-[#E11D48] focus:outline-none"
          >
            <option value="views">{t('category.sortPopular')}</option>
            <option value="rating">{t('category.sortRating')}</option>
            <option value="year">{t('category.sortYear')}</option>
          </select>
        </div>
      </div>

      {/* Category Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242434] bg-[#13131B] px-6 py-16 text-center">
          <Film className="h-8 w-8 text-[#6E6E85]" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            {t('category.emptyTitle')}
          </h2>
          <p className="mt-1 text-sm text-[#8F8FA6]">{t('category.emptyDesc')}</p>
          <button
            type="button"
            onClick={() => {
              setFormatFilter('all');
              setAccessFilter('all');
              navigate('category', { categorySlug: 'all' });
            }}
            className="mt-4 rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
          >
            {t('category.showAllTitles')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}

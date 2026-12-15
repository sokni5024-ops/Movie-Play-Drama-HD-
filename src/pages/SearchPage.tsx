import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { VideoCard } from '../components/VideoCard';
import { ContentType } from '../types';
import { NAV_CATEGORIES, matchesNavCategory, type NavCategoryKey } from '../utils/categories';

export function SearchPage() {
  const { publishedVideos: videos, categories, route, globalSearchQuery, setGlobalSearchQuery } =
    useApp();
  const { t, getCategoryName } = useLanguage();

  const [query, setQuery] = useState(route.params.query ?? globalSearchQuery ?? '');
  const [typeFilter, setTypeFilter] = useState<'all' | ContentType>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'vip'>('all');
  const [categoryFilter, setCategoryFilter] = useState<NavCategoryKey>('all');
  const [sortBy, setSortBy] = useState<'trending' | 'newest' | 'rating'>('trending');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = videos.filter((v) => {
      if (typeFilter !== 'all' && v.type !== typeFilter) return false;
      if (accessFilter === 'free' && v.isVip) return false;
      if (accessFilter === 'vip' && !v.isVip) return false;
      if (categoryFilter !== 'all' && !matchesNavCategory(v, categoryFilter, categories)) {
        return false;
      }
      if (!q) return true;

      const catObj = categories.find((c) => c.id === v.categoryId);
      const catName = catObj?.name.toLowerCase() || '';
      const localizedCatName = catObj ? getCategoryName(catObj).toLowerCase() : '';
      return (
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.studioName.toLowerCase().includes(q) ||
        catName.includes(q) ||
        localizedCatName.includes(q) ||
        v.cast.some((actor) => actor.toLowerCase().includes(q)) ||
        v.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        return b.releaseYear - a.releaseYear || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'rating') return b.rating - a.rating;
      return b.views - a.views;
    });
  }, [videos, categories, query, typeFilter, accessFilter, categoryFilter, sortBy, getCategoryName]);

  const handleReset = () => {
    setQuery('');
    setGlobalSearchQuery('');
    setTypeFilter('all');
    setAccessFilter('all');
    setCategoryFilter('all');
    setSortBy('trending');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div className="border-b border-[#222232] pb-5">
        <h1 className="font-display text-2xl font-bold text-white">{t('search.heading')}</h1>
        <p className="mt-1 text-sm text-[#9898B0]">{t('search.subtitle')}</p>

        {/* Search Input + Filters */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E94]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setGlobalSearchQuery(e.target.value);
              }}
              placeholder={t('search.inputPlaceholder')}
              className="h-11 w-full rounded-xl border border-[#2B2B3F] bg-[#14141C] pl-10 pr-4 text-sm text-white placeholder-[#787890] focus:border-[#E11D48] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('search.filterTypeAria')}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | ContentType)}
              className="h-11 rounded-xl border border-[#2B2B3F] bg-[#14141C] px-3 text-xs font-medium text-[#E2E2EC] focus:border-[#E11D48] focus:outline-none"
            >
              <option value="all">{t('search.allFormats')}</option>
              <option value="drama">{t('search.dramaSeries')}</option>
              <option value="movie">{t('search.hdMovies')}</option>
              <option value="short">{t('common.shorts')}</option>
            </select>

            <select
              aria-label={t('search.filterCategoryAria')}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as NavCategoryKey)}
              className="h-11 rounded-xl border border-[#2B2B3F] bg-[#14141C] px-3 text-xs font-medium text-[#E2E2EC] focus:border-[#E11D48] focus:outline-none"
            >
              {NAV_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.key === 'all' ? t('search.allCategories') : t(c.translationKey)}
                </option>
              ))}
            </select>

            <select
              aria-label={t('search.filterAccessAria')}
              value={accessFilter}
              onChange={(e) => setAccessFilter(e.target.value as 'all' | 'free' | 'vip')}
              className="h-11 rounded-xl border border-[#2B2B3F] bg-[#14141C] px-3 text-xs font-medium text-[#E2E2EC] focus:border-[#E11D48] focus:outline-none"
            >
              <option value="all">{t('search.freeAndVip')}</option>
              <option value="free">{t('search.freeOnly')}</option>
              <option value="vip">{t('search.vipOnly')}</option>
            </select>

            <select
              aria-label={t('search.sortAria')}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'trending' | 'newest' | 'rating')}
              className="h-11 rounded-xl border border-[#2B2B3F] bg-[#14141C] px-3 text-xs font-medium text-[#E2E2EC] focus:border-[#E11D48] focus:outline-none"
            >
              <option value="trending">{t('search.mostViewed')}</option>
              <option value="rating">{t('search.highestRated')}</option>
              <option value="newest">{t('search.newestReleases')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#9898B0]">
        <div className="flex items-center gap-2 tabular-nums">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#E11D48]" />
          <span>
            {t('search.showingPrefix')} <strong className="text-white">{results.length}</strong>{' '}
            {results.length === 1 ? t('search.resultSingular') : t('search.resultPlural')}
            {query.trim() ? ` ${t('search.forQuery', { query: query.trim() })}` : ''}
          </span>
        </div>
        {(query || typeFilter !== 'all' || accessFilter !== 'all' || categoryFilter !== 'all') && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 font-medium text-[#E11D48] hover:text-rose-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('search.clearFilters')}</span>
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242434] bg-[#13131B] px-6 py-16 text-center">
          <Search className="h-8 w-8 text-[#6E6E85]" />
          <h2 className="mt-3 font-display text-lg font-semibold text-white">
            {t('search.noMatchesTitle')}
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#8F8FA6]">{t('search.noMatchesDesc')}</p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-5 rounded-xl bg-[#E11D48] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE123C]"
          >
            {t('search.resetSearchFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}

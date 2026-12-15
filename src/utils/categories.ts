import type { Category, VideoItem } from '../types';

export type NavCategoryKey =
  | 'all'
  | 'chinese-series'
  | 'ai-movies'
  | 'chinese-movies-completed'
  | 'manhwa-manga';

export interface NavCategoryDef {
  key: NavCategoryKey;
  id: string;
  slug: string;
  englishName: string;
  translationKey:
    | 'cat.allTitles'
    | 'cat.chineseSeries'
    | 'cat.aiMovies'
    | 'cat.chineseMoviesCompleted'
    | 'cat.manhwaManga';
  descriptionKey:
    | 'cat.allTitlesDesc'
    | 'cat.chineseSeriesDesc'
    | 'cat.aiMoviesDesc'
    | 'cat.chineseMoviesCompletedDesc'
    | 'cat.manhwaMangaDesc';
}

export const NAV_CATEGORIES: readonly NavCategoryDef[] = [
  {
    key: 'all',
    id: 'all',
    slug: 'all',
    englishName: 'All Titles',
    translationKey: 'cat.allTitles',
    descriptionKey: 'cat.allTitlesDesc',
  },
  {
    key: 'chinese-series',
    id: 'cat-chinese-series',
    slug: 'chinese-series',
    englishName: 'Chinese Series',
    translationKey: 'cat.chineseSeries',
    descriptionKey: 'cat.chineseSeriesDesc',
  },
  {
    key: 'ai-movies',
    id: 'cat-ai-movies',
    slug: 'ai-movies',
    englishName: 'AI Movies',
    translationKey: 'cat.aiMovies',
    descriptionKey: 'cat.aiMoviesDesc',
  },
  {
    key: 'chinese-movies-completed',
    id: 'cat-chinese-movies-completed',
    slug: 'chinese-movies-completed',
    englishName: 'Chinese Movies (Completed)',
    translationKey: 'cat.chineseMoviesCompleted',
    descriptionKey: 'cat.chineseMoviesCompletedDesc',
  },
  {
    key: 'manhwa-manga',
    id: 'cat-manhwa-manga',
    slug: 'manhwa-manga',
    englishName: 'Manhwa & Manga',
    translationKey: 'cat.manhwaManga',
    descriptionKey: 'cat.manhwaMangaDesc',
  },
] as const;

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function findNavCategoryBySlugOrId(value?: string): NavCategoryDef {
  if (!value || value === 'all') return NAV_CATEGORIES[0];
  const norm = normalize(value);
  return (
    NAV_CATEGORIES.find(
      (c) =>
        c.key === norm ||
        c.slug === norm ||
        normalize(c.id) === norm ||
        normalize(c.englishName) === norm
    ) || NAV_CATEGORIES[0]
  );
}

/**
 * Matches a database VideoItem against one of the 5 canonical category buttons
 * using real category records from the database (matching by id, slug, or name).
 */
export function matchesNavCategory(
  video: VideoItem,
  navKey: NavCategoryKey,
  dbCategories: Category[]
): boolean {
  if (navKey === 'all') return true;
  const def = NAV_CATEGORIES.find((c) => c.key === navKey);
  if (!def) return true;

  const targetNormSlug = normalize(def.slug);
  const targetNormName = normalize(def.englishName);

  // Direct categoryId match
  if (
    video.categoryId === def.id ||
    normalize(video.categoryId) === targetNormSlug ||
    normalize(video.categoryId) === normalize(def.id)
  ) {
    return true;
  }

  // Match via live DB category record (id -> slug / name)
  const dbCat = dbCategories.find((c) => c.id === video.categoryId);
  if (dbCat) {
    const catSlugNorm = normalize(dbCat.slug);
    const catNameNorm = normalize(dbCat.name);
    if (
      catSlugNorm === targetNormSlug ||
      catNameNorm === targetNormName ||
      catNameNorm === targetNormSlug
    ) {
      return true;
    }
  }

  return false;
}

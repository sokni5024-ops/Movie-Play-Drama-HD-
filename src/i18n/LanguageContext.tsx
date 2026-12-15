import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { en, type TranslationKey } from './en';
import { km } from './km';
import type { Category, UserRole } from '../types';
import { NAV_CATEGORIES } from '../utils/categories';

export type WebsiteLanguage = 'en' | 'km';

const LANGUAGE_STORAGE_KEY = 'mpdh_language';

const DICTIONARIES: Record<WebsiteLanguage, Record<TranslationKey, string>> = {
  en,
  km,
};

function readInitialLanguage(): WebsiteLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'km' || saved === 'en') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

interface LanguageContextValue {
  language: WebsiteLanguage;
  setLanguage: (lang: WebsiteLanguage) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  getCategoryName: (categoryOrSlugOrId: Category | string | undefined) => string;
  getRoleLabel: (role: UserRole) => string;
  formatViews: (views: number) => string;
  formatRelativeDate: (iso: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<WebsiteLanguage>(() => readInitialLanguage());

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const setLanguage = useCallback((lang: WebsiteLanguage) => {
    setLanguageState(lang === 'km' ? 'km' : 'en');
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'en' ? 'km' : 'en'));
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      const dict = DICTIONARIES[language] || DICTIONARIES.en;
      let text = dict[key] ?? DICTIONARIES.en[key] ?? key;
      if (params) {
        for (const [paramKey, paramValue] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue));
        }
      }
      return text;
    },
    [language]
  );

  const getCategoryName = useCallback(
    (categoryOrSlugOrId: Category | string | undefined): string => {
      if (!categoryOrSlugOrId) return t('cat.allTitles');
      const rawSlug =
        typeof categoryOrSlugOrId === 'string' ? categoryOrSlugOrId : categoryOrSlugOrId.slug;
      const rawId =
        typeof categoryOrSlugOrId === 'string' ? categoryOrSlugOrId : categoryOrSlugOrId.id;
      const rawName =
        typeof categoryOrSlugOrId === 'string' ? categoryOrSlugOrId : categoryOrSlugOrId.name;

      const norm = (s: string) =>
        s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      const matched = NAV_CATEGORIES.find(
        (c) =>
          c.key === norm(rawSlug) ||
          c.slug === norm(rawSlug) ||
          norm(c.id) === norm(rawId) ||
          norm(c.englishName) === norm(rawName)
      );
      if (matched) {
        return t(matched.translationKey);
      }
      return rawName;
    },
    [t]
  );

  const getRoleLabel = useCallback(
    (role: UserRole): string => {
      const key = `role.${role}` as TranslationKey;
      return t(key);
    },
    [t]
  );

  const formatViews = useCallback(
    (views: number): string => {
      const suffix = t('common.views');
      if (views >= 1_000_000) {
        return `${(views / 1_000_000).toFixed(1)}M ${suffix}`;
      }
      if (views >= 1_000) {
        return `${(views / 1_000).toFixed(1)}K ${suffix}`;
      }
      return `${views} ${suffix}`;
    },
    [t]
  );

  const formatRelativeDate = useCallback(
    (iso: string): string => {
      const diffMs = Date.now() - new Date(iso).getTime();
      const diffMin = Math.max(1, Math.floor(diffMs / 60000));
      if (diffMin < 60) return t('time.minutesAgo', { n: diffMin });
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return t('time.hoursAgo', { n: diffHr });
      const diffDay = Math.floor(diffHr / 24);
      if (diffDay < 30) return t('time.daysAgo', { n: diffDay });
      return new Date(iso).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    },
    [language, t]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
      getCategoryName,
      getRoleLabel,
      formatViews,
      formatRelativeDate,
    }),
    [
      language,
      setLanguage,
      toggleLanguage,
      t,
      getCategoryName,
      getRoleLabel,
      formatViews,
      formatRelativeDate,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

import React, { useState } from 'react';
import {
  Menu,
  Search,
  Bell,
  Crown,
  Wallet,
  Home,
  Clapperboard,
  Compass,
  History,
  ListVideo,
  User,
  ShieldCheck,
  X,
  LogOut,
  LogIn,
  Play,
  Coins,
  Headphones,
  DollarSign,
  UserPlus,
  Globe,
  Check,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage, type WebsiteLanguage } from '../i18n/LanguageContext';
import { AppPage } from '../types';
import { formatCurrencyCents } from '../utils/rbac';
import { NAV_CATEGORIES } from '../utils/categories';

const SIDEBAR_CATEGORIES = NAV_CATEGORIES.filter((c) => c.key !== 'all');

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    navigate,
    currentUser,
    isAnyAdmin,
    systemStatus,
    unreadNotificationsCount,
    globalSearchQuery,
    setGlobalSearchQuery,
    sidebarCollapsed,
    setSidebarCollapsed,
    logout,
  } = useApp();

  const { language, setLanguage, t, getRoleLabel } = useLanguage();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('search', { query: globalSearchQuery.trim() });
    setMobileSearchOpen(false);
  };

  const navAndClose = (page: AppPage, params?: Parameters<typeof navigate>[1]) => {
    navigate(page, params);
    setMobileDrawerOpen(false);
    setAccountMenuOpen(false);
    setLangMenuOpen(false);
  };

  const handleSelectLanguage = (nextLang: WebsiteLanguage) => {
    setLanguage(nextLang);
    setLangMenuOpen(false);
  };

  const isActive = (page: AppPage) => route.page === page;
  const showAdminEntry = isAnyAdmin || systemStatus.needsAdminBootstrap;

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F6]">
      {/* Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-[52px] lg:h-14 border-b border-[#222230] bg-[#0B0B0F]/95 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5">
          {/* Zone 1: Menu toggle + Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) {
                  setSidebarCollapsed((prev) => !prev);
                } else {
                  setMobileDrawerOpen(true);
                }
              }}
              aria-label={t('nav.toggleMenu')}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C6C6D6] hover:bg-[#191924] hover:text-white transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => navAndClose('home')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] rounded-lg px-1 py-1"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E11D48] text-white shadow-sm">
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
              </span>
              <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white">
                Movie Play Drama <span className="text-[#E11D48]">HD</span>
              </span>
            </button>
          </div>

          {/* Zone 2: Center Search Bar (Desktop & Tablet) */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-xl items-center"
          >
            <div className="relative flex w-full items-center">
              <input
                type="search"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                aria-label={t('nav.searchAria')}
                className="h-9 w-full rounded-l-full border border-[#2A2A3B] bg-[#14141C] pl-4 pr-9 text-sm text-white placeholder-[#7A7A92] focus:border-[#E11D48] focus:outline-none"
              />
              {globalSearchQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalSearchQuery('')}
                  aria-label={t('nav.clearSearch')}
                  className="absolute right-2.5 text-[#8E8EA6] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              aria-label={t('nav.submitSearch')}
              className="flex h-9 items-center justify-center rounded-r-full border border-l-0 border-[#2A2A3B] bg-[#1C1C27] px-4 text-[#C6C6D6] hover:bg-[#252536] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Zone 3: Right Utility Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Mobile search trigger */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label={t('nav.openSearch')}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg text-[#C6C6D6] hover:bg-[#191924] hover:text-white"
            >
              <Search className="h-5 w-5" />
            </button>

            {/* Bilingual Language Selector (English / ភាសាខ្មែរ) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangMenuOpen((v) => !v);
                  setAccountMenuOpen(false);
                }}
                aria-label={t('lang.switchAria')}
                aria-expanded={langMenuOpen}
                aria-haspopup="listbox"
                data-testid="language-selector-btn"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2B2B3D] bg-[#15151E] px-2.5 text-xs font-semibold text-[#E2E2EE] hover:border-[#3D3D56] hover:bg-[#1C1C28] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Globe className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />
                <span className="sm:hidden">{language === 'km' ? 'ខ្មែរ' : 'EN'}</span>
                <span className="hidden sm:inline">
                  {language === 'km' ? t('lang.khmer') : t('lang.english')}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#8E8EA6] transition-transform ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {langMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLangMenuOpen(false)}
                  />
                  <div
                    role="listbox"
                    aria-label={t('lang.switchAria')}
                    className="absolute right-0 top-11 z-50 w-44 rounded-xl border border-[#2B2B3E] bg-[#14141D] p-1.5 shadow-2xl"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={language === 'en'}
                      data-testid="lang-option-en"
                      onClick={() => handleSelectLanguage('en')}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        language === 'en'
                          ? 'bg-[#222233] text-white'
                          : 'text-[#C2C2D4] hover:bg-[#1B1B28] hover:text-white'
                      }`}
                    >
                      <span>English</span>
                      {language === 'en' && <Check className="h-3.5 w-3.5 text-[#E11D48]" />}
                    </button>
                    <button
                      type="button"
                      role="option"
                      aria-selected={language === 'km'}
                      data-testid="lang-option-km"
                      onClick={() => handleSelectLanguage('km')}
                      className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        language === 'km'
                          ? 'bg-[#222233] text-white'
                          : 'text-[#C2C2D4] hover:bg-[#1B1B28] hover:text-white'
                      }`}
                    >
                      <span>ភាសាខ្មែរ</span>
                      {language === 'km' && <Check className="h-3.5 w-3.5 text-[#E11D48]" />}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Dual Money Wallet + Gold Coins Balance Button */}
            {currentUser && (
              <button
                type="button"
                onClick={() => navAndClose('wallet')}
                title={t('nav.walletTooltip')}
                className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#2B2B3D] bg-[#15151E] px-2.5 py-1.5 text-xs font-medium hover:border-[#3D3D56] hover:bg-[#1C1C28] transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono">
                    {formatCurrencyCents(currentUser.moneyBalanceCents).replace(/^\$/, '')}
                  </span>
                </span>
                <span className="h-3 w-px bg-[#2D2D42]" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Coins className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span className="font-mono">{currentUser.coinBalance.toLocaleString()}</span>
                </span>
              </button>
            )}

            {/* VIP Quick Action */}
            <button
              type="button"
              onClick={() => navAndClose('vip')}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                currentUser?.isVip
                  ? 'border border-amber-400/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-[#F59E0B] text-[#0B0B0F] hover:bg-[#D97706]'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>{currentUser?.isVip ? t('nav.vipActive') : t('nav.goVip')}</span>
            </button>

            {/* Admin Studio Quick Action (for authorized admins or first-run setup) */}
            {showAdminEntry && (
              <button
                type="button"
                onClick={() => navAndClose(isAnyAdmin ? 'admin' : 'login')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive('admin')
                    ? 'bg-[#E11D48] text-white'
                    : 'border border-[#E11D48]/45 bg-[#E11D48]/15 text-rose-200 hover:bg-[#E11D48]/25'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {isAnyAdmin ? t('nav.adminStudio') : t('nav.adminSetup')}
                </span>
                <span className="md:hidden">Admin</span>
              </button>
            )}

            {/* Notifications */}
            <button
              type="button"
              onClick={() => navAndClose('notifications')}
              aria-label={t('nav.notificationsAria', { count: unreadNotificationsCount })}
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#C6C6D6] hover:bg-[#191924] hover:text-white transition-colors"
            >
              <Bell className="h-5 w-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D48] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Account Avatar / Sign In */}
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen((v) => !v);
                    setLangMenuOpen(false);
                  }}
                  aria-label={t('nav.accountMenu')}
                  className="flex h-9 items-center gap-2 rounded-full border border-[#2E2E42] bg-[#181822] pl-1 pr-2.5 text-xs font-medium text-white hover:border-[#43435E] transition-colors"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E11D48] font-display text-xs font-bold text-white">
                    {currentUser.avatarInitials}
                  </span>
                  <span className="hidden xl:inline max-w-[96px] truncate">{currentUser.name}</span>
                </button>

                {accountMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-11 z-50 w-68 rounded-xl border border-[#2B2B3E] bg-[#14141D] p-2 shadow-2xl">
                      <div className="border-b border-[#242434] px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display text-sm font-semibold text-white truncate">
                            {currentUser.name}
                          </p>
                          <span className="rounded bg-[#222233] px-1.5 py-0.5 text-[10px] font-semibold text-[#C6C6D8]">
                            {getRoleLabel(currentUser.role)}
                          </span>
                        </div>
                        <p className="text-xs text-[#8E8EA6] truncate">{currentUser.email}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#B5B5C7]">
                          <span className="font-mono text-emerald-300 tabular-nums">
                            {formatCurrencyCents(currentUser.moneyBalanceCents)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-amber-300 tabular-nums">
                            {currentUser.coinBalance.toLocaleString()} {t('common.coinsLower')}
                          </span>
                        </div>
                      </div>

                      <div className="py-1.5 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => navAndClose('profile')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#D6D6E3] hover:bg-[#1E1E2B] hover:text-white"
                        >
                          <User className="h-4 w-4 text-[#9E9EB3]" />
                          <span>{t('nav.profileAccount')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navAndClose('wallet')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#D6D6E3] hover:bg-[#1E1E2B] hover:text-white"
                        >
                          <Wallet className="h-4 w-4 text-emerald-400" />
                          <span>{t('nav.moneyCoinWallets')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navAndClose('referrals')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#D6D6E3] hover:bg-[#1E1E2B] hover:text-white"
                        >
                          <UserPlus className="h-4 w-4 text-amber-400" />
                          <span>{t('nav.inviteFriendsCoins')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navAndClose('support')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#D6D6E3] hover:bg-[#1E1E2B] hover:text-white"
                        >
                          <Headphones className="h-4 w-4 text-sky-400" />
                          <span>{t('nav.supportDesk')}</span>
                        </button>
                        {showAdminEntry && (
                          <button
                            type="button"
                            onClick={() => navAndClose('admin')}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#D6D6E3] hover:bg-[#1E1E2B] hover:text-white"
                          >
                            <ShieldCheck className="h-4 w-4 text-[#E11D48]" />
                            <span>{isAnyAdmin ? t('nav.adminStudio') : t('nav.adminSetup')}</span>
                          </button>
                        )}
                      </div>

                      <div className="border-t border-[#242434] pt-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setAccountMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>{t('common.signOut')}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navAndClose('login')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E11D48] px-3 sm:px-3.5 text-xs font-semibold text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t('common.signIn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Expandable Search Overlay */}
        {mobileSearchOpen && (
          <div className="md:hidden border-b border-[#252536] bg-[#111118] px-3 py-2.5">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <input
                type="search"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder={t('nav.searchMobilePlaceholder')}
                autoFocus
                className="h-10 flex-1 rounded-lg border border-[#2D2D42] bg-[#181824] px-3.5 text-sm text-white placeholder-[#7B7B94] focus:border-[#E11D48] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#E11D48] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                {t('common.search')}
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Main Layout Container */}
      <div className="flex min-h-[calc(100vh-56px)]">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex shrink-0 flex-col border-r border-[#1F1F2C] bg-[#0E0E14] sticky top-14 h-[calc(100vh-56px)] overflow-y-auto transition-[width] duration-200 ${
            sidebarCollapsed ? 'w-[74px] px-2' : 'w-60 px-3'
          } py-4`}
        >
          {/* Primary Nav */}
          <nav className="space-y-1" aria-label={t('nav.home')}>
            <SidebarItem
              icon={Home}
              label={t('nav.home')}
              active={isActive('home')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('home')}
            />
            <SidebarItem
              icon={Clapperboard}
              label={t('nav.shorts')}
              active={isActive('shorts')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('shorts')}
            />
            <SidebarItem
              icon={Compass}
              label={t('nav.categories')}
              active={isActive('category')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('category', { categorySlug: 'all' })}
            />
          </nav>

          {/* Library */}
          <div className="my-4 border-t border-[#1F1F2D]" />
          {!sidebarCollapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold text-[#76768E]">
              {t('nav.library')}
            </p>
          )}
          <nav className="space-y-1" aria-label={t('nav.library')}>
            <SidebarItem
              icon={History}
              label={t('nav.watchHistory')}
              active={isActive('history')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('history')}
            />
            <SidebarItem
              icon={ListVideo}
              label={t('nav.playlists')}
              active={isActive('playlists')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('playlists')}
            />
            <SidebarItem
              icon={User}
              label={t('nav.profile')}
              active={isActive('profile')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('profile')}
            />
          </nav>

          {/* Membership & Support */}
          <div className="my-4 border-t border-[#1F1F2D]" />
          {!sidebarCollapsed && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold text-[#76768E]">
              {t('nav.membership')}
            </p>
          )}
          <nav className="space-y-1" aria-label={t('nav.membership')}>
            <SidebarItem
              icon={Crown}
              label={t('nav.vipMembership')}
              active={isActive('vip')}
              collapsed={sidebarCollapsed}
              accentGold
              onClick={() => navAndClose('vip')}
            />
            <SidebarItem
              icon={Wallet}
              label={t('nav.moneyAndCoins')}
              active={isActive('wallet')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('wallet')}
            />
            <SidebarItem
              icon={UserPlus}
              label={t('nav.inviteFriends')}
              active={isActive('referrals')}
              collapsed={sidebarCollapsed}
              accentGold
              onClick={() => navAndClose('referrals')}
            />
            <SidebarItem
              icon={Bell}
              label={t('nav.notifications')}
              active={isActive('notifications')}
              collapsed={sidebarCollapsed}
              badgeCount={unreadNotificationsCount}
              onClick={() => navAndClose('notifications')}
            />
            <SidebarItem
              icon={Headphones}
              label={t('nav.supportDesk')}
              active={isActive('support')}
              collapsed={sidebarCollapsed}
              onClick={() => navAndClose('support')}
            />
          </nav>

          {/* RBAC-Gated Admin Studio Entry (kept above categories for immediate visibility) */}
          {showAdminEntry && (
            <div className="mt-3">
              <div className="mb-2 border-t border-[#1F1F2D]" />
              <SidebarItem
                icon={ShieldCheck}
                label={isAnyAdmin ? t('nav.adminStudio') : t('nav.adminSetup')}
                active={isActive('admin')}
                collapsed={sidebarCollapsed}
                onClick={() => navAndClose(isAnyAdmin ? 'admin' : 'login')}
              />
            </div>
          )}

          {/* Browse Categories Quick Links (Synced with canonical categories) */}
          {!sidebarCollapsed && (
            <>
              <div className="my-4 border-t border-[#1F1F2D]" />
              <p className="mb-1.5 px-3 text-[11px] font-semibold text-[#76768E]">
                {t('nav.genres')}
              </p>
              <div className="space-y-0.5">
                {SIDEBAR_CATEGORIES.map((cat) => {
                  const activeCat =
                    route.page === 'category' && route.params.categorySlug === cat.slug;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => navAndClose('category', { categorySlug: cat.slug })}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        activeCat
                          ? 'bg-[#1D1D2A] text-white'
                          : 'text-[#9E9EB3] hover:bg-[#161621] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{t(cat.translationKey)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-[#242434] bg-[#0F0F16] p-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#222230] pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E11D48] text-white">
                    <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                  </span>
                  <span className="font-display text-sm font-bold text-white">
                    Movie Play Drama HD
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label={t('nav.closeMenu')}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A1A1B5] hover:bg-[#1D1D2B] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Mobile Drawer Quick Language Switcher */}
              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#242436] bg-[#14141E] p-2">
                <span className="inline-flex items-center gap-1.5 pl-1.5 text-xs font-semibold text-[#B5B5C7]">
                  <Globe className="h-3.5 w-3.5 text-[#E11D48]" />
                  <span>{t('lang.label')}</span>
                </span>
                <div className="inline-flex rounded-lg bg-[#0C0C12] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('en')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      language === 'en'
                        ? 'bg-white text-[#0B0B0F]'
                        : 'text-[#9E9EB3] hover:text-white'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('km')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      language === 'km'
                        ? 'bg-white text-[#0B0B0F]'
                        : 'text-[#9E9EB3] hover:text-white'
                    }`}
                  >
                    ភាសាខ្មែរ
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-1">
                <SidebarItem
                  icon={Home}
                  label={t('nav.home')}
                  active={isActive('home')}
                  onClick={() => navAndClose('home')}
                />
                <SidebarItem
                  icon={Clapperboard}
                  label={t('nav.shorts')}
                  active={isActive('shorts')}
                  onClick={() => navAndClose('shorts')}
                />
                <SidebarItem
                  icon={Compass}
                  label={t('nav.categories')}
                  active={isActive('category')}
                  onClick={() => navAndClose('category', { categorySlug: 'all' })}
                />
                <SidebarItem
                  icon={History}
                  label={t('nav.watchHistory')}
                  active={isActive('history')}
                  onClick={() => navAndClose('history')}
                />
                <SidebarItem
                  icon={ListVideo}
                  label={t('nav.playlists')}
                  active={isActive('playlists')}
                  onClick={() => navAndClose('playlists')}
                />
                <SidebarItem
                  icon={User}
                  label={t('nav.profile')}
                  active={isActive('profile')}
                  onClick={() => navAndClose('profile')}
                />
              </div>

              <div className="my-4 border-t border-[#222230]" />
              <div className="space-y-1">
                <SidebarItem
                  icon={Crown}
                  label={t('nav.vipMembership')}
                  active={isActive('vip')}
                  accentGold
                  onClick={() => navAndClose('vip')}
                />
                <SidebarItem
                  icon={Wallet}
                  label={t('nav.moneyAndCoins')}
                  active={isActive('wallet')}
                  onClick={() => navAndClose('wallet')}
                />
                <SidebarItem
                  icon={UserPlus}
                  label={t('nav.inviteFriends')}
                  active={isActive('referrals')}
                  accentGold
                  onClick={() => navAndClose('referrals')}
                />
                <SidebarItem
                  icon={Bell}
                  label={t('nav.notifications')}
                  active={isActive('notifications')}
                  badgeCount={unreadNotificationsCount}
                  onClick={() => navAndClose('notifications')}
                />
                <SidebarItem
                  icon={Headphones}
                  label={t('nav.supportDesk')}
                  active={isActive('support')}
                  onClick={() => navAndClose('support')}
                />
                {showAdminEntry && (
                  <SidebarItem
                    icon={ShieldCheck}
                    label={isAnyAdmin ? t('nav.adminStudio') : t('nav.adminSetup')}
                    active={isActive('admin')}
                    onClick={() => navAndClose(isAnyAdmin ? 'admin' : 'login')}
                  />
                )}
              </div>

              <div className="my-4 border-t border-[#222230]" />
              <p className="mb-1.5 px-3 text-[11px] font-semibold text-[#76768E]">
                {t('nav.genres')}
              </p>
              <div className="space-y-0.5">
                {SIDEBAR_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => navAndClose('category', { categorySlug: cat.slug })}
                    className="flex w-full items-center rounded-lg px-3 py-2.5 text-sm text-[#A6A6BA] hover:bg-[#1B1B28] hover:text-white"
                  >
                    {t(cat.translationKey)}
                  </button>
                ))}
              </div>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 pb-20 lg:pb-10">{children}</main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label={t('nav.home')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-[#222232] bg-[#0D0D14]/95 backdrop-blur-md"
      >
        <div className="grid h-full grid-cols-5 items-center">
          <MobileTab
            icon={Home}
            label={t('nav.home')}
            active={isActive('home')}
            onClick={() => navAndClose('home')}
          />
          <MobileTab
            icon={Clapperboard}
            label={t('nav.shorts')}
            active={isActive('shorts')}
            onClick={() => navAndClose('shorts')}
          />
          <MobileTab
            icon={Compass}
            label={t('nav.browse')}
            active={isActive('category') || isActive('search')}
            onClick={() => navAndClose('category', { categorySlug: 'all' })}
          />
          <MobileTab
            icon={ListVideo}
            label={t('nav.library')}
            active={isActive('playlists') || isActive('history')}
            onClick={() => navAndClose('playlists')}
          />
          <MobileTab
            icon={Crown}
            label={t('common.vip')}
            active={isActive('vip') || isActive('wallet') || isActive('profile')}
            accentGold
            onClick={() => navAndClose('vip')}
          />
        </div>
      </nav>
    </div>
  );
}

interface SidebarItemProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  collapsed?: boolean;
  accentGold?: boolean;
  badgeCount?: number;
  onClick: () => void;
}

function SidebarItem({
  icon: Icon,
  label,
  active,
  collapsed,
  accentGold,
  badgeCount,
  onClick,
}: SidebarItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
        collapsed ? 'justify-center px-0' : ''
      } ${
        active
          ? 'bg-[#1D1D2A] text-white'
          : 'text-[#A7A7BC] hover:bg-[#151520] hover:text-white'
      }`}
    >
      <Icon
        className={`h-[18px] w-[18px] shrink-0 ${
          active
            ? accentGold
              ? 'text-[#F59E0B]'
              : 'text-[#E11D48]'
            : accentGold
            ? 'text-amber-400/80 group-hover:text-amber-400'
            : 'text-[#8F8FA8] group-hover:text-white'
        }`}
      />
      {!collapsed && <span className="truncate flex-1 text-left">{label}</span>}
      {!collapsed && typeof badgeCount === 'number' && badgeCount > 0 && (
        <span className="rounded-full bg-[#E11D48] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
          {badgeCount}
        </span>
      )}
    </button>
  );
}

interface MobileTabProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  accentGold?: boolean;
  onClick: () => void;
}

function MobileTab({ icon: Icon, label, active, accentGold, onClick }: MobileTabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
        active
          ? accentGold
            ? 'text-[#F59E0B]'
            : 'text-[#E11D48]'
          : 'text-[#8E8EA6] hover:text-white'
      }`}
    >
      <Icon className="h-5 w-5" />
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </button>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LayoutShell } from './components/LayoutShell';
import { PlaylistModal } from './components/PlaylistModal';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { ShortsPage } from './pages/ShortsPage';
import { WatchPage } from './pages/WatchPage';
import { SearchPage } from './pages/SearchPage';
import { CategoryPage } from './pages/CategoryPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { ProfilePage } from './pages/ProfilePage';
import { HistoryPage } from './pages/HistoryPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { VipPage } from './pages/VipPage';
import { WalletPage } from './pages/WalletPage';
import { AdminPage } from './pages/AdminPage';
import { SupportPage } from './pages/SupportPage';
import { InviteFriendsPage } from './pages/InviteFriendsPage';

import { LanguageProvider } from './i18n/LanguageContext';

function AppRouter() {
  const { route } = useApp();

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'shorts':
        return <ShortsPage />;
      case 'watch':
        return <WatchPage />;
      case 'search':
        return <SearchPage />;
      case 'category':
        return <CategoryPage />;
      case 'login':
        return <LoginPage />;
      case 'register':
        return <RegisterPage />;
      case 'profile':
        return <ProfilePage />;
      case 'history':
        return <HistoryPage />;
      case 'playlists':
        return <PlaylistsPage />;
      case 'notifications':
        return <NotificationsPage />;
      case 'vip':
        return <VipPage />;
      case 'wallet':
        return <WalletPage />;
      case 'referrals':
        return <InviteFriendsPage />;
      case 'admin':
        return <AdminPage />;
      case 'support':
        return <SupportPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <LayoutShell>
      {renderPage()}
      <PlaylistModal />
      <ToastContainer />
    </LayoutShell>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </LanguageProvider>
  );
}

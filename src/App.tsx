import React, { useEffect, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Layout from './components/layout/Layout';
import { ScrollRestoration } from './components/layout/ScrollRestoration';
import { UploadProvider } from './contexts/UploadContext';
import { ThemeProvider } from './contexts/ThemeContext';
import UploadProgressPopup from './components/UploadProgressPopup';
import { HelmetProvider } from 'react-helmet-async';
import BackHandler from './components/capacitor/BackHandler';
import { supabase } from './lib/supabase';

import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from "@capacitor/status-bar";
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { UpdateModal } from './components/modals/UpdateModal';
import { UpdateProvider } from './contexts/UpdateContext';
import { BagProvider } from './contexts/BagContext';
import { PageTransition, PageTransitionTracker } from './components/transitions/PageTransition';
const HomeCatalogRoute = React.lazy(() => import('./pages/HomeCatalogRoute'));
const Bag = React.lazy(() => import('./pages/Bag'));
const FontDetails = React.lazy(() => import('./pages/FontDetails'));
const Auth = React.lazy(() => import('./pages/Auth'));
const Profile = React.lazy(() => import('./pages/Profile'));
// const UserProfile = React.lazy(() => import('./pages/UserProfile'));
const Upload = React.lazy(() => import('./pages/Upload'));
const Members = React.lazy(() => import('./pages/Members'));
const MemberDetails = React.lazy(() => import('./pages/MemberDetails'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
const FontPairing = React.lazy(() => import('./pages/FontPairing'));
const Cli = React.lazy(() => import('./pages/Cli'));
const DesignerFonts = React.lazy(() => import('./pages/DesignerFonts'));
const TermsOfService = React.lazy(() => import('./pages/legal/TermsOfService'));
const PrivacyPolicy = React.lazy(() => import('./pages/legal/PrivacyPolicy'));
const DmcaPolicy = React.lazy(() => import('./pages/legal/DmcaPolicy'));
const CookiePolicy = React.lazy(() => import('./pages/legal/SiteCookies'));
const NotFound = React.lazy(() => import('./pages/NotFound'));
const Onboarding = React.lazy(() => import('./pages/Onboarding'));
const UserBoards = React.lazy(() => import('./pages/boards/UserBoards'));
const UserFavourites = React.lazy(() => import('./pages/UserFavourites'));
const BoardDetail = React.lazy(() => import('./pages/boards/BoardDetail'));
const BoardShare = React.lazy(() => import('./pages/boards/BoardShare'));
const CuratedBoards = React.lazy(() => import('./pages/boards/CuratedBoards'));
const CuratedBoardDetail = React.lazy(() => import('./pages/boards/CuratedBoardDetail'));
const DocsLayout = React.lazy(() => import('./components/layout/DocsLayout').then(m => ({ default: m.DocsLayout })));
const DocRenderer = React.lazy(() => import('./pages/docs/DocRenderer'));
const Moods = React.lazy(() => import('./pages/Moods'));
const MoodDetail = React.lazy(() => import('./pages/MoodDetail'));
const FontPlayground = React.lazy(() => import('./pages/FontPlayground'));
const TypeSwap = React.lazy(() => import('./pages/TypeSwap'));
const OAuthConsent = React.lazy(() => import('./pages/OAuthConsent'));
const ConnectedApps = React.lazy(() => import('./pages/ConnectedApps'));
const Support = React.lazy(() => import('./pages/Support'));
const Changelog = React.lazy(() => import('./pages/Changelog'));
const About = React.lazy(() => import('./pages/About'));
import CookieConsent from './components/layout/CookieConsent';
import { useAuth } from './contexts/AuthContext';
import { useLenis } from './hooks/useLenis';

/**
 * OnboardingGuard — intercepts navigation for users who haven't completed onboarding.
 * Exempt routes: /onboarding, /auth, /board-share/*, /docs/*
 */
function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { needsOnboarding, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const exempt = [
    '/onboarding',
    '/auth',
    '/oauth/consent',
    '/docs',
    '/moods',
    '/playground',
    '/type-swap',
  ];
  const isExempt = exempt.some(p => location.pathname.startsWith(p)) ||
    location.pathname.startsWith('/board-share/');

  useEffect(() => {
    if (!loading && needsOnboarding && !isExempt) {
      navigate(`/onboarding?returnTo=${encodeURIComponent(location.pathname)}`, { replace: true });
    }
  }, [needsOnboarding, loading, isExempt, navigate, location.pathname]);

  return <>{children}</>;
}

function RedirectUserProfileToBoards() {
  const { username } = useParams<{ username: string }>();
  return <Navigate to={`/${username}/boards`} replace />;
}

function AppContent() {
  useLenis();

  useEffect(() => {
    const init = async () => {
      await SplashScreen.hide();
      await StatusBar.hide();
    };

    init();

    // Listen for deep links
    const handleUrlOpen = CapApp.addListener('appUrlOpen', async (data: any) => {
      console.log('App opened with URL:', data.url);

      if (data.url.includes('nobadfonts://auth')) {
        // Extract tokens from the URL hash
        // The URL looks like: nobadfonts://auth#access_token=...&refresh_token=...
        const url = new URL(data.url.replace('#', '?'));
        const accessToken = url.searchParams.get('access_token');
        const refreshToken = url.searchParams.get('refresh_token');

        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Error setting session:', error);
          } else {
            console.log('Session set successfully from deep link');
          }
        }

        // Close the in-app browser
        await Browser.close();
      }
    });

    return () => {
      handleUrlOpen.then(h => h.remove());
    };
  }, []);

  return (
    <>
      <PageTransition>
        {({ displayLocation }) => (
          <>
            <ScrollRestoration location={displayLocation} />
            <BackHandler />
            <OnboardingGuard>
              <Suspense fallback={
                <div className="fixed inset-0 flex items-center justify-center bg-background z-50">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-foreground/10"></div>
                </div>
              }>
                <PageTransitionTracker />
                <Routes
                  location={displayLocation}
                  key={
                    displayLocation.pathname === '/' || displayLocation.pathname === '/fonts'
                      ? 'home-fonts-shell'
                      : displayLocation.pathname
                  }
                >
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/oauth/consent" element={<OAuthConsent />} />
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route path="/board-share/:shareToken" element={<BoardShare />} />
                  <Route path="/fonts/:id" element={<FontDetails />} />
                  {/* Documentation Platform */}
                  <Route path="/docs" element={<DocsLayout />}>
                    <Route index element={<DocRenderer defaultSlug="introduction" />} />
                    <Route path="*" element={<DocRenderer />} />
                  </Route>
                  <Route path="/" element={<Layout />}>
                    <Route index element={<HomeCatalogRoute />} />
                    <Route path="fonts" element={<HomeCatalogRoute />} />
                    <Route path="pairing" element={<FontPairing />} />
                    <Route path="boards" element={<CuratedBoards />} />
                    <Route path="boards/:slug" element={<CuratedBoardDetail />} />
                    <Route path="upload" element={<Upload />} />
                    {/* Own profile routes */}
                    <Route path="@me" element={<Profile />} />
                    <Route path="@me/boards" element={<UserBoards />} />
                    <Route path="@me/favourites" element={<UserFavourites />} />
                    <Route path="@me/board/:boardSlug" element={<BoardDetail />} />
                    <Route path="settings/connected-apps" element={<ConnectedApps />} />
                    <Route path="members" element={<Members />} />
                    <Route path="members/:id" element={<MemberDetails />} />
                    <Route path="designers/:designerName" element={<DesignerFonts />} />
                    <Route path="admin" element={<AdminDashboard />} />
                    <Route path="cli" element={<Cli />} />
                    <Route path="legal/terms" element={<TermsOfService />} />
                    <Route path="legal/privacy" element={<PrivacyPolicy />} />
                    <Route path="legal/dmca" element={<DmcaPolicy />} />
                    <Route path="legal/cookies" element={<CookiePolicy />} />
                    <Route path="support" element={<Support />} />
                    <Route path="changelog" element={<Changelog />} />
                    <Route path="about" element={<About />} />
                    <Route path="bag" element={<Bag />} />
                    {/* Moods / Worlds */}
                    <Route path="moods" element={<Moods />} />
                    <Route path="moods/:slug" element={<MoodDetail />} />
                    {/* Font tools */}
                    <Route path="playground" element={<FontPlayground />} />
                    <Route path="type-swap" element={<TypeSwap />} />
                    {/* Other user's profile & boards (temporary redirect from /:username to /:username/boards) */}
                    <Route path=":username" element={<RedirectUserProfileToBoards />} />
                    {/* <Route path=":username" element={<UserProfile />} /> */}
                    <Route path=":username/boards" element={<UserBoards />} />
                    <Route path=":username/favourites" element={<UserFavourites />} />
                    <Route path=":username/board/:boardSlug" element={<BoardDetail />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </OnboardingGuard>
          </>
        )}
      </PageTransition>
      <UploadProgressPopup />
      <UpdateModal />
      <CookieConsent />
    </>
  );
}

function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <UploadProvider>
          <UpdateProvider>
            <BagProvider>
              <AppContent />
            </BagProvider>
          </UpdateProvider>
        </UploadProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;

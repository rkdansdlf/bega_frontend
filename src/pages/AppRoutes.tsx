import { lazy } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';

import { loadPredictionPage } from './lazyRouteLoaders';
import RootEntryRoute from './RootEntryRoute';

const initialPathname = typeof window === 'undefined' ? '' : window.location.pathname;
const shouldPreloadInitialHomeRoute = /^\/home\/?$/.test(initialPathname);
const shouldPreloadInitialPredictionRoute = /^\/prediction(?:\/matches\/[^/]+)?\/?$/.test(initialPathname);
const shouldPreloadInitialCheerRoute = /^\/cheer(?:\/write)?\/?$/.test(initialPathname);
const shouldPreloadInitialMateRoute = /^\/mate\/?$/.test(initialPathname);
const shouldPreloadInitialPublicLayoutRoute = shouldPreloadInitialHomeRoute || shouldPreloadInitialPredictionRoute || shouldPreloadInitialCheerRoute || shouldPreloadInitialMateRoute;
const shouldPreloadInitialAppQueryProviderRoute = shouldPreloadInitialCheerRoute;
const preloadModuleSilently = (loader: () => Promise<unknown>): void => {
  void loader().catch(() => {});
};

const createPreloadedRouteLoader = <T,>(
  shouldPreload: boolean,
  loader: () => Promise<T>,
): (() => Promise<T>) => {
  let preloadedPromise: Promise<T> | null = null;
  if (shouldPreload) {
    preloadedPromise = loader();
    preloadedPromise.catch(() => {
      preloadedPromise = null;
    });
  }

  return () => preloadedPromise ?? loader();
};

const loadInitialLayout = createPreloadedRouteLoader(
  shouldPreloadInitialPublicLayoutRoute,
  () => import('../components/layout/Layout'),
);
const loadInitialAppQueryProvider = createPreloadedRouteLoader(
  shouldPreloadInitialAppQueryProviderRoute,
  () => import('../components/layout/AppQueryProvider'),
);
const loadInitialHome = createPreloadedRouteLoader(
  shouldPreloadInitialHomeRoute,
  () => import('../components/home/Home'),
);
const loadInitialPrediction = createPreloadedRouteLoader(
  shouldPreloadInitialPredictionRoute,
  loadPredictionPage,
);
const loadInitialCheer = createPreloadedRouteLoader(
  shouldPreloadInitialCheerRoute,
  () => import('../components/cheer/Cheer'),
);
const loadInitialMate = createPreloadedRouteLoader(
  shouldPreloadInitialMateRoute,
  () => import('./MatePage'),
);

if (shouldPreloadInitialHomeRoute) {
  preloadModuleSilently(() => import('../components/home/HomeMatchPanel'));
}

if (shouldPreloadInitialCheerRoute) {
  preloadModuleSilently(() => import('../components/cheer/CheerRuntime'));
  preloadModuleSilently(() => import('../components/cheer/CheerComposerRuntime'));
}

const Layout = lazy(loadInitialLayout);
const AppQueryProvider = lazy(loadInitialAppQueryProvider);
const ProtectedRoute = lazy(() => import('./ProtectedRoute'));
const AdminRoute = lazy(() => import('./AdminRoute'));
const Home = lazy(loadInitialHome);
const OffSeasonHomePage = lazy(() => import('./OffSeasonHomePage'));
const OffSeasonListPage = lazy(() => import('./OffSeasonListPage'));
const PublicOnlyAuthRoute = lazy(() => import('./PublicOnlyAuthRoute'));
const Login = lazy(() => import('../components/auth/Login'));
const SignUp = lazy(() => import('../components/auth/SignUp'));
const PasswordReset = lazy(() => import('../components/auth/PasswordReset'));
const PasswordResetConfirm = lazy(() => import('../components/auth/PasswordResetConfirm'));
const RecoveryEntry = lazy(() => import('./RecoveryEntry'));
const StadiumGuide = lazy(() => import('../components/stadium/StadiumGuide'));
const Prediction = lazy(loadInitialPrediction);
const Cheer = lazy(loadInitialCheer);
const CheerBookmarksPage = lazy(() => import('./CheerBookmarksPage'));
const CheerDetailPage = lazy(() => import('./CheerDetailPage'));
const CheerEditPage = lazy(() => import('./CheerEditPage'));
const MatePage = lazy(loadInitialMate);
const MateCreatePage = lazy(() => import('./MateCreatePage'));
const MateDetail = lazy(() => import('../components/mate/MateDetail'));
const MateApplyPage = lazy(() => import('./MateApplyPage'));
const MateCheckInPage = lazy(() => import('./MateCheckInPage'));
const MateChatPage = lazy(() => import('./MateChatPage'));
const MateManagePage = lazy(() => import('./MateManagePage'));
const MyPage = lazy(() => import('./MyPage'));
const DirectMessagePage = lazy(() => import('./DirectMessagePage'));
const DmInboxPage = lazy(() => import('./DmInboxPage'));
const UserProfilePage = lazy(() => import('../components/profile/UserProfilePage'));
const AdminPagePage = lazy(() => import('./AdminPagePage'));
const RankingPredictionSharePage = lazy(() => import('./RankingPredictionSharePage'));
const NoticePage = lazy(() => import('./NoticePage'));
const TermsOfService = lazy(() => import('./TermsOfService'));
const PrivacyPolicy = lazy(() => import('./PrivacyPolicy'));
const OAuthCallback = lazy(() => import('../components/auth/OAuthCallback'));
const OAuthEmailChallengeConfirm = lazy(() => import('../components/auth/OAuthEmailChallengeConfirm'));
const EmailVerificationConfirm = lazy(() => import('../components/auth/EmailVerificationConfirm'));
const TestError = lazy(() => import('./TestError'));
const ModuleFederationDesignSystemProbe = import.meta.env.DEV || import.meta.env.VITE_MF_DESIGN_SYSTEM_ENTRY
  ? lazy(() => import('../components/moduleFederation/ModuleFederationDesignSystemProbe'))
  : null;
const GwangjuSeatMapEditor = import.meta.env.DEV
  ? lazy(() => import('../components/stadiums/gwangju/GwangjuSeatMapEditor'))
  : null;
const SajikSeatMapEditor = import.meta.env.DEV
  ? lazy(() => import('../components/stadiums/sajik/SajikSeatMapEditor'))
  : null;
const NotFound = lazy(() => import('./NotFound'));
const LeaderboardPage = lazy(() => import('./LeaderboardPage'));

function LegacyMyPageProfileRedirect() {
  const { handle = '' } = useParams<{ handle: string }>();
  const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;

  return <Navigate to={`/profile/${normalizedHandle}`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyAuthRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/password/reset" element={<PasswordReset />} />
        <Route path="/password/reset/confirm" element={<PasswordResetConfirm />} />
      </Route>
      <Route path="/account/deletion/recovery" element={<RecoveryEntry />} />
      <Route path="/oauth/callback" element={<OAuthCallback />} />
      <Route path="/oauth/email/confirm" element={<OAuthEmailChallengeConfirm />} />
      <Route path="/signup/verify-email" element={<EmailVerificationConfirm />} />

      <Route path="/" element={<RootEntryRoute />} />

      <Route element={<Layout authenticated={false} />}>
        <Route path="/home" element={<Home />} />
        <Route path="/prediction" element={<Prediction />} />
        <Route path="/prediction/matches/:gameId" element={<Prediction />} />
        <Route path="/mate" element={<MatePage />} />
      </Route>

      <Route element={<AppQueryProvider />}>
        <Route element={<Layout authenticated={false} />}>
          <Route path="/offseason" element={<OffSeasonHomePage />} />
          <Route path="/offseason/list" element={<OffSeasonListPage />} />
          <Route path="/cheer" element={<Cheer />} />
          <Route path="/cheer/write" element={<Cheer openComposerOnMount />} />
          <Route path="/cheer/:postId" element={<CheerDetailPage />} />
          <Route path="/profile/:handle" element={<UserProfilePage />} />
          <Route path="/mypage/:handle" element={<LegacyMyPageProfileRedirect />} />
          <Route path="/predictions/ranking/share/:shareId/:seasonYear" element={<RankingPredictionSharePage />} />
          <Route path="/notice" element={<NoticePage />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/stadium" element={<StadiumGuide />} />
          <Route path="/stadium/:stadiumId" element={<StadiumGuide />} />
        </Route>

        <Route element={<Layout authenticated={true} />}>
          <Route element={<ProtectedRoute />}>
            <Route path="/mate/:id" element={<MateDetail />} />
            <Route path="/cheer/bookmarks" element={<CheerBookmarksPage />} />
            <Route path="/cheer/edit/:postId" element={<CheerEditPage />} />
            <Route path="/mate/create" element={<MateCreatePage />} />
            <Route path="/mate/:id/apply" element={<MateApplyPage />} />
            <Route path="/mate/:id/checkin" element={<MateCheckInPage />} />
            <Route path="/mate/:id/chat" element={<MateChatPage />} />
            <Route path="/mate/:id/manage" element={<MateManagePage />} />
            <Route path="/mypage" element={<MyPage />} />
            <Route path="/messages" element={<DmInboxPage />} />
            <Route path="/messages/:handle" element={<DirectMessagePage />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminPagePage />} />
          </Route>
        </Route>
      </Route>

      {import.meta.env.DEV && <Route path="/test/error" element={<TestError />} />}
      {import.meta.env.DEV && SajikSeatMapEditor && (
        <Route path="/internal/sajik-seatmap-editor" element={<SajikSeatMapEditor />} />
      )}
      {import.meta.env.DEV && GwangjuSeatMapEditor && (
        <Route path="/internal/gwangju-seatmap-editor" element={<GwangjuSeatMapEditor />} />
      )}
      {ModuleFederationDesignSystemProbe && (
        <Route path="/internal/module-federation-design-system" element={<ModuleFederationDesignSystemProbe />} />
      )}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

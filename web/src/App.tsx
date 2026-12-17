import { Component, ErrorInfo, ReactNode, Suspense, lazy, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { isAdminRole, isPartnerRole } from '@invitehub/shared';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminProtectedRoute } from './components/AdminProtectedRoute';
import { PartnerProtectedRoute } from './components/PartnerProtectedRoute';
import {
  getLoadedTemplateGalleryComponent,
  loadTemplateGalleryChunk,
} from './lib/preloadRoutes';
import { getCachedPublicThemesSnapshot, loadPublicThemes } from './lib/publicThemesCache';

if (typeof window !== 'undefined' && window.location.pathname === '/templates') {
  void loadTemplateGalleryChunk().catch(() => {});
  const snap = getCachedPublicThemesSnapshot();
  if (!snap || snap.isStale) {
    void loadPublicThemes({ forceRefresh: Boolean(snap) }).catch(() => {});
  }
}
import {
  REFERRAL_PROMO_EVENT,
  ReferralPromoChangeDetail,
  captureReferralPromoFromSearch,
  getSavedReferralPromo,
  isPromoCarryRoute,
  mergePromoIntoSearch,
} from './utils/referralPromo';

/** Retry lazy chunk import once by forcing a fresh HTML reload if a deployment invalidated old hashed bundles. */
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  chunkKey: string
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      sessionStorage.removeItem(`chunk_retry_${chunkKey}`);
      return mod;
    } catch (err) {
      const flag = `chunk_retry_${chunkKey}`;
      if (!sessionStorage.getItem(flag)) {
        sessionStorage.setItem(flag, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

const Home = lazyWithRetry(() => import('./pages/Home'), 'Home');
const About = lazyWithRetry(() => import('./pages/About'), 'About');
const Contact = lazyWithRetry(() => import('./pages/Contact'), 'Contact');
const LazyTemplateGallery = lazy(loadTemplateGalleryChunk);
function TemplateGalleryRoute() {
  const Loaded = getLoadedTemplateGalleryComponent();
  return Loaded ? <Loaded /> : <LazyTemplateGallery />;
}
const TemplatePreview = lazyWithRetry(() => import('./pages/TemplatePreview'), 'TemplatePreview');
const Login = lazyWithRetry(() => import('./pages/Login'), 'Login');
const Signup = lazyWithRetry(() => import('./pages/Signup'), 'Signup');
const ForgotPassword = lazyWithRetry(() => import('./pages/ForgotPassword'), 'ForgotPassword');
const ResetPassword = lazyWithRetry(() => import('./pages/ResetPassword'), 'ResetPassword');
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'), 'Dashboard');
const CreateInvitation = lazyWithRetry(() => import('./pages/CreateInvitation'), 'CreateInvitation');
const InvitationEditor = lazyWithRetry(() => import('./pages/InvitationEditor'), 'InvitationEditor');
const InvitationManagement = lazyWithRetry(() => import('./pages/InvitationManagement'), 'InvitationManagement');
const AdminLogin = lazyWithRetry(() => import('./pages/admin/Login'), 'AdminLogin');
const AdminDashboard = lazyWithRetry(() => import('./pages/admin/Dashboard'), 'AdminDashboard');
const TemplateStudio = lazyWithRetry(() => import('./pages/admin/TemplateStudio'), 'TemplateStudio');
const PartnerLogin = lazyWithRetry(() => import('./pages/partner/Login'), 'PartnerLogin');
const PartnerDashboard = lazyWithRetry(
  () => import('./pages/partner/Dashboard'),
  'PartnerDashboard'
);
const PublicInvitationView = lazyWithRetry(() => import('./pages/PublicInvitationView'), 'PublicInvitationView');

function PromoCaptureListener() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const latestLocationRef = useRef(location);
  latestLocationRef.current = location;

  const isPrivilegedAccount = isPartnerRole(user?.role) || isAdminRole(user?.role);

  useEffect(() => {
    const onPromoChange = (event: Event) => {
      const detail = (event as CustomEvent<ReferralPromoChangeDetail>).detail;
      const current = latestLocationRef.current;
      if (detail?.action === 'clear') {
        const next = mergePromoIntoSearch(current.search, null);
        if (next.changed) {
          navigate({ pathname: current.pathname, search: next.search, hash: current.hash }, { replace: true });
        }
        return;
      }
      if (detail?.action === 'save' && detail.code && isPromoCarryRoute(current.pathname) && !isPrivilegedAccount) {
        const next = mergePromoIntoSearch(current.search, detail.code);
        if (next.changed) {
          navigate({ pathname: current.pathname, search: next.search, hash: current.hash }, { replace: true });
        }
      }
    };

    window.addEventListener(REFERRAL_PROMO_EVENT, onPromoChange);
    return () => window.removeEventListener(REFERRAL_PROMO_EVENT, onPromoChange);
  }, [navigate, isPrivilegedAccount]);

  useEffect(() => {
    const captured = captureReferralPromoFromSearch(location.search);
    if (!isPromoCarryRoute(location.pathname) || isPrivilegedAccount) {
      return;
    }

    const promoToCarry = captured || getSavedReferralPromo();
    if (!promoToCarry) {
      return;
    }

    const next = mergePromoIntoSearch(location.search, promoToCarry);
    if (next.changed) {
      navigate(
        { pathname: location.pathname, search: next.search, hash: location.hash },
        { replace: true }
      );
    }
  }, [location.pathname, location.search, location.hash, isPrivilegedAccount, navigate]);

  return null;
}

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route load error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-[#0F2D56] p-4">
          <div className="text-center space-y-4 max-w-sm bg-white p-8 rounded-2xl border border-[#D4AF37]/35 shadow-lg">
            <h2 className="text-lg font-serif font-bold text-[#0F2D56]">Page Update Available</h2>
            <p className="text-xs text-[#354A6A]">
              A newer version of The Invite Studio was just deployed. Reload to continue seamlessly.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-gradient-to-r from-[#DFBA52] to-[#B58E24] text-[#0F2D56] font-bold rounded-full text-xs hover:brightness-105 transition"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-[#0F2D56]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs tracking-[0.22em] uppercase text-[#0F2D56]/70">Loading Studio...</p>
      </div>
    </div>
  );
}

declare global {
  interface Window {
    __PAGE_DATA__?: any;
  }
}

function App() {
  useEffect(() => {
    const onPreloadError = () => {
      if (!sessionStorage.getItem('vite_preload_reloaded')) {
        sessionStorage.setItem('vite_preload_reloaded', '1');
        window.location.reload();
      }
    };
    window.addEventListener('vite:preloadError', onPreloadError);
    return () => window.removeEventListener('vite:preloadError', onPreloadError);
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <PromoCaptureListener />
        <RouteErrorBoundary>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/templates" element={<TemplateGalleryRoute />} />
          <Route path="/templates/:slug" element={<TemplatePreview />} />
          <Route path="/templates/:slug/preview" element={<TemplatePreview />} />
          <Route path="/templates/:slug/use" element={<TemplatePreview />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invitations/new"
            element={
              <ProtectedRoute>
                <CreateInvitation />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invitations/:id/edit"
            element={
              <ProtectedRoute>
                <InvitationEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invitations/:id"
            element={
              <ProtectedRoute>
                <InvitationEditor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invitations/:id/manage"
            element={
              <ProtectedRoute>
                <InvitationManagement />
              </ProtectedRoute>
            }
          />
          <Route path="/i/new" element={<Navigate to="/invitations/new" replace />} />
          <Route path="/i/:slug" element={<PublicInvitationView />} />
          <Route path="/invites/:slug" element={<PublicInvitationView />} />
          <Route path="/partner/login" element={<PartnerLogin />} />
          <Route
            path="/partner/dashboard"
            element={
              <PartnerProtectedRoute>
                <PartnerDashboard />
              </PartnerProtectedRoute>
            }
          />
          <Route path="/partner" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="/partner/*" element={<Navigate to="/partner/dashboard" replace />} />
          {/* Safe legacy redirects */}
          <Route path="/influencer/login" element={<Navigate to="/partner/login" replace />} />
          <Route path="/influencer/dashboard" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="/influencer" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="/influencer/*" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="/admin/influencers" element={<Navigate to="/admin/partners" replace />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin/studio"
            element={
              <AdminProtectedRoute>
                <TemplateStudio />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/studio/:id"
            element={
              <AdminProtectedRoute>
                <TemplateStudio />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <AdminProtectedRoute>
                <AdminDashboard />
              </AdminProtectedRoute>
            }
          />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-300 mb-4">404</h1>
        <p className="text-xl text-gray-600 mb-8">Page not found</p>
        <a href="/" className="btn btn-primary">
          Go Home
        </a>
      </div>
    </div>
  );
}

export default App;

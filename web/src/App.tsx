import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminProtectedRoute } from './components/AdminProtectedRoute';

const Home = lazy(() => import('./pages/Home'));
const TemplateGallery = lazy(() => import('./pages/TemplateGallery'));
const TemplatePreview = lazy(() => import('./pages/TemplatePreview'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CreateInvitation = lazy(() => import('./pages/CreateInvitation'));
const InvitationEditor = lazy(() => import('./pages/InvitationEditor'));
const InvitationManagement = lazy(() => import('./pages/InvitationManagement'));
const AdminLogin = lazy(() => import('./pages/admin/Login'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const TemplateStudio = lazy(() => import('./pages/admin/TemplateStudio'));
const PublicInvitationView = lazy(() => import('./pages/PublicInvitationView'));

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-200">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs tracking-widest uppercase text-amber-200/80">Loading...</p>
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
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/templates" element={<TemplateGallery />} />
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

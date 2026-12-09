import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { isAdminRole, isInfluencerRole } from '@invitehub/shared';
import { useAuth } from '../contexts/AuthContext';

interface InfluencerProtectedRouteProps {
  children: React.ReactNode;
}

export const InfluencerProtectedRoute: React.FC<InfluencerProtectedRouteProps> = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-[#0F2D56]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F2D56]/60">
            Verifying Partner Session…
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/influencer/login" replace />;
  }

  if (!isInfluencerRole(user.role)) {
    const redirectPath = isAdminRole(user.role) ? '/admin/dashboard' : '/dashboard';
    const redirectLabel = isAdminRole(user.role) ? 'Admin Console' : 'Customer Dashboard';
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md w-full rounded-3xl border border-[#D4AF37]/30 bg-[#FFFDF9] p-8 shadow-[0_24px_64px_-24px_rgba(15,45,86,0.18)]">
          <div className="w-12 h-12 rounded-2xl bg-[#0F2D56] text-[#D4AF37] flex items-center justify-center mx-auto mb-4 font-serif text-xl font-bold">
            IS
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#B58E24] mb-1">
            Role Restricted Area
          </p>
          <h1 className="font-serif text-2xl font-bold text-[#0F2D56] mb-2">
            Influencer Partner Access Only
          </h1>
          <p className="text-sm text-[#4A5A75] leading-relaxed mb-6">
            This portal is reserved exclusively for approved Invite Studio influencer partners.
            Your current account (<span className="font-semibold text-[#0F2D56]">{user.role}</span>)
            cannot access partner commissions or payout tools.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to={redirectPath}
              className="px-5 py-2.5 rounded-xl bg-[#0F2D56] text-[#FAF9F6] text-xs font-bold hover:bg-[#193d70] transition-colors"
            >
              Go to {redirectLabel}
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl border border-[#0F2D56]/20 text-[#0F2D56] text-xs font-bold hover:border-[#D4AF37] transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};


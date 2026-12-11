import { Navigate, useLocation } from 'react-router-dom';
import { isPartnerRole } from '@invitehub/shared';
import { useAuth } from '../contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-[#0F2D56]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-[#D4AF37] border-t-transparent mx-auto mb-3"></div>
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F2D56]/60">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Dedicated Partners cannot access normal customer/host routes
  if (isPartnerRole(user?.role)) {
    return <Navigate to="/partner/dashboard" replace />;
  }

  return <>{children}</>;
};

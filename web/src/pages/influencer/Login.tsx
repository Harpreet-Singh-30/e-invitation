import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isAdminRole, isInfluencerRole } from '@invitehub/shared';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import AuthLayout from '../../components/AuthLayout';

export default function InfluencerLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { user, isAuthenticated, login, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user && isInfluencerRole(user.role)) {
      navigate('/influencer/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your partner email and password.');
      return;
    }

    setLoading(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      if (!isInfluencerRole(loggedInUser.role)) {
        await logout();
        if (isAdminRole(loggedInUser.role)) {
          setError('Administrator accounts should sign in via /admin/login.');
        } else {
          setError('This portal is exclusively for Creator Partners. Please use customer Sign In.');
        }
        return;
      }
      navigate('/influencer/dashboard', { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Sign in failed. Please check your partner credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      badge="Creator Partner Portal"
      title="Influencer Partner Sign In"
      subtitle="Track your referral promo code sales, commission earnings, and GPay / UPI payouts"
    >
      <div className="space-y-4 sm:space-y-5">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#D4AF37]/30 bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#354A6A]">
          <Sparkles className="w-4 h-4 text-[#B58E24] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Partner accounts and unique promo codes are issued directly by The Invite Studio Admin
            team.
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="partner-email" className="block text-sm font-medium text-[#0F2D56] mb-1.5">
              Partner Email
            </label>
            <input
              id="partner-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
              placeholder="creator@example.com"
              disabled={loading}
              autoFocus
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="partner-password" className="block text-sm font-medium text-[#0F2D56]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-[#B58E24] hover:text-[#0F2D56]"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="partner-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-12 py-2.5 sm:pl-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
                placeholder="••••••••"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#4A5B78] hover:text-[#0F2D56]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-[#0F2D56] to-[#1A3D6E] text-[#F3E5AB] border border-[#D4AF37]/60 py-3 px-4 rounded-xl font-bold text-sm sm:text-base hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In to Partner Portal'}
          </button>
        </form>
      </div>

      <div className="mt-6 pt-5 border-t border-[#D4AF37]/20 text-center space-y-2">
        <p className="text-xs text-[#64748B]">
          Looking to create an invitation?{' '}
          <Link to="/login" className="text-[#B58E24] hover:text-[#0F2D56] font-semibold">
            Customer Sign In
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}


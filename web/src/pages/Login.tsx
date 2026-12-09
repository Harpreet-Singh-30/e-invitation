import { useState, useEffect, FormEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { isAdminRole, isInfluencerRole } from '@invitehub/shared';
import { useAuth, type User } from '../contexts/AuthContext';
import GoogleSignInButton from '../components/GoogleSignInButton';
import AuthLayout from '../components/AuthLayout';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Inline OTP completion if user tries logging into an unverified signup
  const [verifyOtpMode, setVerifyOtpMode] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const { user, isAuthenticated, login, verifySignupOtp, resendSignupOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated && user) {
      if (isInfluencerRole(user.role)) {
        navigate('/influencer/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const navigateAfterAuth = (loggedInUser?: User | null) => {
    if (loggedInUser && isInfluencerRole(loggedInUser.role)) {
      navigate('/influencer/dashboard', { replace: true });
      return;
    }
    if (loggedInUser && isAdminRole(loggedInUser.role) && from.startsWith('/admin')) {
      navigate(from, { replace: true });
      return;
    }
    const hasPreselectedTemplate = sessionStorage.getItem('selectedTemplate');
    const target = from === '/' && hasPreselectedTemplate ? '/invitations/new' : from;
    navigate(target, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const signedInUser = await login(email, password);
      navigateAfterAuth(signedInUser);
    } catch (err: any) {
      console.error('Login error:', err);
      const data = err.response?.data;
      if (data?.requiresOtpVerification) {
        setVerifyOtpMode(true);
        setOtpNotice(
          data.message || 'Please verify your email address with your 6-digit OTP to continue.'
        );
        return;
      }
      setError(data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanedOtp = otp.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Enter the 6-digit OTP code from your email.');
      return;
    }

    setLoading(true);
    try {
      const verifiedUser = await verifySignupOtp(email.trim().toLowerCase(), cleanedOtp);
      navigateAfterAuth(verifiedUser);
    } catch (err: any) {
      setError(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setError('');
    try {
      const res = await resendSignupOtp(email.trim().toLowerCase());
      setOtpNotice(res.message || 'New OTP code sent to your inbox.');
      setDevOtp(res._devOtp || '');
      setResendCooldown(30);
    } catch (err: any) {
      const retryAfter = err.response?.data?.retryAfterSeconds;
      if (typeof retryAfter === 'number' && retryAfter > 0) {
        setResendCooldown(retryAfter);
      }
      setError(err.response?.data?.message || 'Could not resend OTP right now.');
    }
  };

  return (
    <AuthLayout
      badge={verifyOtpMode ? 'Email Verification' : 'Host Portal'}
      title={verifyOtpMode ? 'Verify Your Email' : 'Welcome Back'}
      subtitle={
        verifyOtpMode
          ? 'Complete OTP verification to unlock your account'
          : 'Sign in to manage your digital invitations & RSVPs'
      }
    >
      {verifyOtpMode ? (
        <form onSubmit={handleVerifyOtp} className="space-y-4 sm:space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
              {error}
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-3 rounded-xl text-xs sm:text-sm">
            <p className="leading-relaxed">{otpNotice}</p>
            <p className="text-xs font-mono mt-1 break-all">{email.trim().toLowerCase()}</p>
          </div>

          {devOtp && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-2">
              <span>
                Dev OTP: <strong className="font-mono text-sm">{devOtp}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtp(devOtp)}
                className="px-2.5 py-1 bg-amber-200 rounded-lg font-semibold shrink-0"
              >
                Fill
              </button>
            </div>
          )}

          <div>
            <label htmlFor="login-otp" className="block text-sm font-medium text-slate-700 mb-1.5">
              6-Digit Verification OTP
            </label>
            <input
              id="login-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full px-3 py-3 border border-[#D4AF37]/45 rounded-xl text-center text-xl sm:text-2xl font-mono tracking-[0.3em] sm:tracking-[0.45em] pl-[0.3em] sm:pl-[0.45em] text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
              placeholder="000000"
              disabled={loading}
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full bg-gradient-to-r from-[#0F2D56] to-[#1A3D6E] text-[#F3E5AB] border border-[#D4AF37]/60 py-3 px-4 rounded-xl font-bold text-sm sm:text-base hover:brightness-110 transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Verify & Sign In'}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setVerifyOtpMode(false);
                setError('');
              }}
              className="text-slate-500 hover:text-slate-800"
            >
              ← Back to password login
            </button>
            <button
              type="button"
              disabled={resendCooldown > 0}
              onClick={handleResendOtp}
              className="text-[#B58E24] hover:text-[#0F2D56] font-semibold disabled:opacity-50"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
              {error}
            </div>
          )}

          <GoogleSignInButton
            mode="signin_with"
            dividerLabel="or sign in with email"
            disabled={loading}
            onSuccess={(googleUser) => navigateAfterAuth(googleUser)}
            onError={(msg) => setError(msg)}
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
                placeholder="you@gmail.com"
                disabled={loading}
                autoFocus
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-[#0F2D56]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#B58E24] hover:text-[#0F2D56] whitespace-nowrap"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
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
              className="w-full bg-gradient-to-r from-[#0F2D56] to-[#1A3D6E] text-[#F3E5AB] border border-[#D4AF37]/60 py-3 px-4 rounded-xl font-bold text-sm sm:text-base hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>
      )}

      <div className="mt-6 pt-5 border-t border-[#D4AF37]/20 text-center space-y-2">
        <p className="text-sm text-[#4A5B78]">
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="text-[#B58E24] hover:text-[#0F2D56] font-semibold">
            Sign up
          </Link>
        </p>
        <p className="text-xs text-[#64748B]">
          Creator / Influencer Partner?{' '}
          <Link to="/influencer/login" className="text-[#0F2D56] hover:text-[#B58E24] font-semibold underline underline-offset-2">
            Sign in to Influencer Portal
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

import { useState, useEffect, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import GoogleSignInButton from '../components/GoogleSignInButton';
import AuthLayout from '../components/AuthLayout';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: 6-digit OTP verification state
  const [otpStep, setOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { signup, verifySignupOtp, resendSignupOtp } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const navigateAfterAuth = () => {
    const hasPreselectedTemplate = sessionStorage.getItem('selectedTemplate');
    if (hasPreselectedTemplate) {
      navigate('/invitations/new', { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || !email || !password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }
    if (name.length < 2) {
      setError('Name must be at least 2 characters');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password must contain at least one uppercase letter');
      return;
    }
    if (!/[a-z]/.test(password)) {
      setError('Password must contain at least one lowercase letter');
      return;
    }
    if (!/[0-9]/.test(password)) {
      setError('Password must contain at least one number');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const result = await signup(email, password, name);
      if (result.requiresOtpVerification) {
        setPendingEmail(result.email || email.trim().toLowerCase());
        setOtpInfo(
          result.message || `We sent a 6-digit verification code to ${email.trim().toLowerCase()}.`
        );
        setDevOtp(result._devOtp || '');
        setOtp('');
        setResendCooldown(30);
        setOtpStep(true);
        return;
      }
      navigateAfterAuth();
    } catch (err: any) {
      console.error('Signup error:', err);
      const message =
        err.response?.data?.message ||
        err.response?.data?.details?.[0]?.message ||
        (typeof err.response?.data?.error === 'string' ? err.response?.data?.error : null) ||
        'Signup failed. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanedOtp = otp.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Please enter the 6-digit OTP code from your email.');
      return;
    }

    setLoading(true);
    try {
      await verifySignupOtp(pendingEmail, cleanedOtp);
      navigateAfterAuth();
    } catch (err: any) {
      const message =
        err.response?.data?.message || 'Verification failed. Please check your OTP and try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingEmail || resendCooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      const res = await resendSignupOtp(pendingEmail);
      setOtpInfo(res.message || `Sent a new OTP to ${pendingEmail}`);
      setDevOtp(res._devOtp || '');
      setResendCooldown(30);
    } catch (err: any) {
      const retryAfter = err.response?.data?.retryAfterSeconds;
      if (typeof retryAfter === 'number' && retryAfter > 0) {
        setResendCooldown(retryAfter);
      }
      setError(err.response?.data?.message || 'Unable to resend OTP right now.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      badge={otpStep ? 'Email Verification' : 'Get Started Free'}
      title={otpStep ? 'Verify Your Email' : 'Create Your Account'}
      subtitle={
        otpStep
          ? 'Enter the 6-digit code sent to your inbox'
          : 'Craft unforgettable digital invitations in minutes'
      }
    >
      {otpStep ? (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-4 sm:space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
              {error}
            </div>
          )}

          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-3 rounded-xl text-xs sm:text-sm">
            <p className="font-medium leading-relaxed">{otpInfo}</p>
            <p className="text-xs text-emerald-700 mt-1 break-all">
              Account: <span className="font-mono font-semibold">{pendingEmail}</span>
            </p>
          </div>

          {devOtp && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2">
              <div className="text-xs text-amber-900 min-w-0">
                <span className="font-semibold block">Dev Mode OTP (local SMTP unset):</span>
                <span className="font-mono font-bold text-base tracking-widest">{devOtp}</span>
              </div>
              <button
                type="button"
                onClick={() => setOtp(devOtp)}
                className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-950 rounded-lg text-xs font-semibold shrink-0"
              >
                Fill OTP
              </button>
            </div>
          )}

          <div>
            <label htmlFor="otp-code" className="block text-sm font-medium text-slate-700 mb-1.5">
              6-Digit Verification OTP
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full px-3 py-3 border border-[#D4AF37]/45 rounded-xl text-center text-xl sm:text-2xl font-mono tracking-[0.3em] sm:tracking-[0.45em] pl-[0.3em] sm:pl-[0.45em] text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
              placeholder="000000"
              disabled={loading}
              autoFocus
            />
            <p className="mt-1.5 text-xs text-slate-500 text-center">
              Check your Gmail Primary inbox or Spam folder. Expires in 10 minutes.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full bg-gradient-to-r from-[#0F2D56] to-[#1A3D6E] text-[#F3E5AB] border border-[#D4AF37]/60 py-3 px-4 rounded-xl font-bold text-sm sm:text-base hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Verifying OTP...' : 'Verify & Activate Account'}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setOtpStep(false);
                setError('');
                setDevOtp('');
              }}
              className="text-slate-500 hover:text-slate-800 font-medium"
            >
              ← Change email
            </button>
            <button
              type="button"
              disabled={resendCooldown > 0 || resending}
              onClick={handleResendOtp}
              className="text-[#B58E24] hover:text-[#0F2D56] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resending
                ? 'Sending...'
                : resendCooldown > 0
                ? `Resend OTP in ${resendCooldown}s`
                : 'Resend OTP'}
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
            mode="signup_with"
            dividerLabel="or verify with Email OTP"
            disabled={loading}
            onSuccess={() => navigateAfterAuth()}
            onError={(msg) => setError(msg)}
          />

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5 sm:space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
                placeholder="John Doe"
                disabled={loading}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#0F2D56] mb-1.5">
                Email Address (Gmail recommended)
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
                placeholder="you@gmail.com"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#0F2D56] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-3.5 pr-11 py-2.5 sm:pl-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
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
              <p className="mt-1 text-xs text-[#4A5B78]">
                Min 8 chars with uppercase, lowercase, and a number
              </p>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-[#0F2D56] mb-1.5"
              >
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base text-[#0F2D56] border border-[#D4AF37]/45 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] transition bg-white"
                placeholder="••••••••"
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#0F2D56] to-[#1A3D6E] text-[#F3E5AB] border border-[#D4AF37]/60 py-3 px-4 rounded-xl font-bold text-sm sm:text-base hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending verification OTP...' : 'Continue & Send Verification OTP'}
            </button>
          </form>
        </div>
      )}

      <div className="mt-6 pt-5 border-t border-[#D4AF37]/20 text-center">
        <p className="text-sm text-[#4A5B78]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#B58E24] hover:text-[#0F2D56] font-semibold">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

import { useState, FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import AuthLayout from '../components/AuthLayout';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Password reset token is missing from the link.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password must contain at least one uppercase letter.');
      return;
    }
    if (!/[a-z]/.test(password)) {
      setError('Password must contain at least one lowercase letter.');
      return;
    }
    if (!/[0-9]/.test(password)) {
      setError('Password must contain at least one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/auth/reset-password', { token, password });
      setSuccessMessage(
        response.data?.message || 'Password updated successfully. You can now sign in.'
      );
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        'Reset link is invalid or expired. Please request a new password reset link.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      badge="Account Recovery"
      title="Set New Password"
      subtitle="Choose a strong password to regain access to your account"
    >
      {!token ? (
        <div className="space-y-4 text-center">
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
            This password reset link is incomplete or invalid.
          </div>
          <Link
            to="/forgot-password"
            className="inline-block w-full bg-rose-600 hover:bg-rose-700 text-white py-3 px-4 rounded-xl font-semibold text-sm transition"
          >
            Request a New Reset Link
          </Link>
        </div>
      ) : successMessage ? (
        <div className="space-y-5 text-center">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl">
            ✓
          </div>
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm leading-relaxed">
            {successMessage}
          </div>
          <Link
            to="/login"
            className="inline-block w-full bg-gradient-to-r from-rose-600 to-rose-700 text-white py-3 px-4 rounded-xl font-semibold text-sm sm:text-base hover:from-rose-700 hover:to-rose-800 transition shadow-sm"
          >
            Sign In with New Password →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm space-y-1">
              <p>{error}</p>
              <Link
                to="/forgot-password"
                className="inline-block text-xs font-semibold underline text-rose-700"
              >
                Request a fresh reset link →
              </Link>
            </div>
          )}

          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-slate-700 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3.5 pr-12 py-2.5 sm:pl-4 sm:py-3 text-sm sm:text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition bg-white"
                placeholder="••••••••"
                disabled={loading}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Min 8 chars with uppercase, lowercase, and a number
            </p>
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition bg-white"
              placeholder="••••••••"
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-rose-600 to-rose-700 text-white py-3 px-4 rounded-xl font-semibold text-sm sm:text-base hover:from-rose-700 hover:to-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

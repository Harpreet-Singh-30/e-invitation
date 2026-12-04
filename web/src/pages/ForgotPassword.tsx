import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import AuthLayout from '../components/AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [devResetUrl, setDevResetUrl] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSentMessage('');
    setDevResetUrl('');

    const trimmed = email.trim();
    if (!trimmed || !/\S+@\S+\.\S+/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/auth/forgot-password', { email: trimmed });
      setSentMessage(
        response.data?.message ||
          'If an account exists with this email, a password reset link has been sent.'
      );
      if (response.data?._devResetUrl) {
        setDevResetUrl(response.data._devResetUrl);
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        'Unable to process password reset right now. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      badge="Account Recovery"
      title="Forgot Password"
      subtitle="Enter your email and we will send a single-use reset link to your inbox"
    >
      {sentMessage ? (
        <div className="space-y-4 sm:space-y-5 text-center">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl">
            ✉️
          </div>
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-3 rounded-xl text-xs sm:text-sm leading-relaxed">
            {sentMessage}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Check your Gmail inbox (and Spam folder if not visible within a minute). Reset links
            expire after 30 minutes and work once.
          </p>

          {devResetUrl && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-left space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                Dev Mode Mail Preview (SMTP not configured locally)
              </p>
              <a
                href={devResetUrl}
                className="block text-xs font-mono text-rose-700 underline break-all"
              >
                {devResetUrl}
              </a>
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setSentMessage('');
                setDevResetUrl('');
              }}
              className="text-sm text-rose-600 hover:text-rose-700 font-semibold"
            >
              Send to a different email
            </button>
            <Link to="/login" className="text-sm text-slate-600 hover:text-slate-900 font-medium">
              ← Back to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700 mb-1.5">
              Email Address
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition bg-white"
              placeholder="you@gmail.com"
              disabled={loading}
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-rose-600 to-rose-700 text-white py-3 px-4 rounded-xl font-semibold text-sm sm:text-base hover:from-rose-700 hover:to-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'Sending reset link...' : 'Send Password Reset Link'}
          </button>

          <div className="text-center pt-1">
            <Link to="/login" className="text-sm text-rose-600 hover:text-rose-700 font-semibold">
              ← Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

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
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-purple-50 flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">Forgot Password</h1>
          <p className="text-gray-600 text-sm sm:text-base">
            Enter your account email and we will send a password reset link to your inbox
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {sentMessage ? (
            <div className="space-y-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl">
                ✉️
              </div>
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm">
                {sentMessage}
              </div>
              <p className="text-xs text-gray-500">
                Check your Gmail inbox (and Spam folder if not visible within a minute). Reset links
                expire after 30 minutes and work once.
              </p>

              {devResetUrl && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-left space-y-1.5">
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
                  className="text-sm text-rose-600 hover:text-rose-700 font-medium"
                >
                  Send to a different email
                </button>
                <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900 font-medium">
                  ← Back to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent transition"
                  placeholder="you@gmail.com"
                  disabled={loading}
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-rose-500 to-rose-600 text-white py-3 px-4 rounded-lg font-medium hover:from-rose-600 hover:to-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 transition disabled:opacity-50"
              >
                {loading ? 'Sending reset link...' : 'Send Password Reset Link'}
              </button>

              <div className="text-center pt-1">
                <Link to="/login" className="text-sm text-rose-600 hover:text-rose-700 font-medium">
                  ← Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}


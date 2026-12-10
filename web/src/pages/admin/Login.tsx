import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { isAdminRole } from '@invitehub/shared';
import { useAuth } from '../../contexts/AuthContext';
import AuthLayout from '../../components/AuthLayout';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { login, logout } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const authenticatedUser = await login(formData.email, formData.password);

      if (!isAdminRole(authenticatedUser?.role)) {
        await logout();
        setError('Access denied: This account does not have administrator privileges.');
        return;
      }

      navigate('/admin/dashboard');
    } catch (err: any) {
      console.error('Admin login failed:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Invalid email or password. Please verify admin credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      badge="Admin Console"
      title="Executive Sign In"
      subtitle="Sign in with an authorized administrator account"
    >
      {error && (
        <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="admin-email"
            className="block text-xs font-semibold uppercase tracking-wider text-[#4A5B78] mb-1.5"
          >
            Admin Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D4AF37]/40 rounded-xl text-[#0F2D56] text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-transparent transition"
              placeholder="you@company.com"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-xs font-semibold uppercase tracking-wider text-[#4A5B78] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full pl-10 pr-11 py-2.5 bg-white border border-[#D4AF37]/40 rounded-xl text-[#0F2D56] text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-transparent transition"
              placeholder="••••••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5B78] hover:text-[#0F2D56] p-1 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-sm tracking-wide shadow-[0_8px_22px_-6px_rgba(212,175,55,0.45)] hover:brightness-105 active:scale-[0.99] transition-all border border-[#F3E5AB] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          {loading ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#0F2D56] border-t-transparent" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Authenticate Admin</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-[#D4AF37]/20 text-center">
        <Link
          to="/dashboard"
          className="text-xs font-semibold text-[#4A5B78] hover:text-[#0F2D56] transition inline-flex items-center justify-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#B58E24]" />
          <span>Return to Host Dashboard</span>
        </Link>
      </div>
    </AuthLayout>
  );
}

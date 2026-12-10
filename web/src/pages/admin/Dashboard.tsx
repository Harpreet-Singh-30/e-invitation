import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { isAdminRole, formatMinorCurrency } from '@invitehub/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import TemplateImportModal from '../../components/admin/TemplateImportModal';
import ConfirmModal from '../../components/ConfirmModal';

const AdminFinancePanel = lazy(() => import('../../components/admin/AdminFinancePanel'));
const AdminCampaignsPanel = lazy(() => import('../../components/admin/AdminCampaignsPanel'));
const AdminInfluencersPanel = lazy(() => import('../../components/admin/AdminInfluencersPanel'));
const AdminCmsPanel = lazy(() => import('../../components/admin/AdminCmsPanel'));
const AdminSettingsPanel = lazy(() => import('../../components/admin/AdminSettingsPanel'));
const AdminCategoryDetailPanel = lazy(() => import('../../components/admin/AdminCategoryDetailPanel'));

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const initialCatMatch = location.pathname.match(/^\/admin\/categories\/([^/]+)/);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(
    initialCatMatch ? decodeURIComponent(initialCatMatch[1]) : null
  );
  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'users'
    | 'invitations'
    | 'themes'
    | 'finance'
    | 'campaigns'
    | 'influencers'
    | 'cms'
    | 'settings'
    | 'category'
  >(initialCatMatch ? 'category' : 'overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [invitationsList, setInvitationsList] = useState<any[]>([]);
  const [themesList, setThemesList] = useState<any[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [pricingDraft, setPricingDraft] = useState<{
    themeId: string;
    name: string;
    basePriceMinor: string;
    promoDiscountType: 'NONE' | 'PERCENTAGE' | 'FIXED_AMOUNT' | 'OVERRIDE_PRICE';
    promoDiscountValue: string;
    isCouponEligible: boolean;
  } | null>(null);

  // Filters & Search
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [rolesList, setRolesList] = useState<Array<{ key: string; name: string; isStaffRole: boolean }>>([]);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [createUserSubmitting, setCreateUserSubmitting] = useState(false);
  const [createUserError, setCreateUserError] = useState<string | null>(null);
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    roleKey: 'HOST',
    status: 'ACTIVE' as 'ACTIVE' | 'SUSPENDED',
    markEmailVerified: true,
    reason: '',
  });

  const [invitationSearch, setInvitationSearch] = useState('');
  const [invitationCategoryFilter, setInvitationCategoryFilter] = useState('all');
  const [invitationStatusFilter, setInvitationStatusFilter] = useState('all');

  const [themeCategoryFilter, setThemeCategoryFilter] = useState('all');
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [themeSearch, setThemeSearch] = useState('');

  // Notification toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    const match = location.pathname.match(/^\/admin\/categories\/([^/]+)/);
    if (match) {
      const slug = decodeURIComponent(match[1]);
      setSelectedCategorySlug(slug);
      setActiveTab('category');
    } else if (activeTab === 'category') {
      setSelectedCategorySlug(null);
      setActiveTab('overview');
    }
  }, [location.pathname]);

  useEffect(() => {
    loadDashboardData();
  }, [activeTab]);

  const openCategoryWorkspace = (slug: string) => {
    setSelectedCategorySlug(slug);
    setActiveTab('category');
    navigate(`/admin/categories/${encodeURIComponent(slug)}`);
  };

  const selectTab = (
    tab:
      | 'overview'
      | 'users'
      | 'invitations'
      | 'themes'
      | 'finance'
      | 'campaigns'
      | 'influencers'
      | 'cms'
      | 'settings'
  ) => {
    setSelectedCategorySlug(null);
    setActiveTab(tab);
    if (location.pathname !== '/admin/dashboard') {
      navigate('/admin/dashboard');
    }
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      if (activeTab === 'overview') {
        const res = await api.get('/api/admin/stats');
        setStats(res.data.stats);
      } else if (activeTab === 'users') {
        await fetchUsers();
      } else if (activeTab === 'invitations') {
        await fetchInvitations();
      } else if (activeTab === 'themes') {
        await fetchThemes();
      }
    } catch (err: any) {
      console.error('Failed to load admin data:', err);
      if (err.response?.status === 401) {
        navigate('/admin/login');
      } else if (err.response?.status === 403) {
        showToast(err.response?.data?.message || 'Permission denied for this admin tab');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveThemePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingDraft) return;
    try {
      await api.put(`/api/admin/themes/${pricingDraft.themeId}/pricing`, {
        currency: 'INR',
        basePriceMinor: Number(pricingDraft.basePriceMinor),
        promoDiscountType: pricingDraft.promoDiscountType,
        promoDiscountValue: Number(pricingDraft.promoDiscountValue || 0),
        isCouponEligible: pricingDraft.isCouponEligible,
      });
      showToast(`Pricing updated for "${pricingDraft.name}"`);
      setPricingDraft(null);
      fetchThemes();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save theme pricing');
    }
  };

  const fetchUsers = async (roleOverride?: string, statusOverride?: string) => {
    const params: Record<string, string> = {};
    const activeRole = roleOverride ?? userRoleFilter;
    const activeStatus = statusOverride ?? userStatusFilter;
    if (userSearch) params.search = userSearch;
    if (activeRole !== 'all') params.role = activeRole;
    if (activeStatus !== 'all') params.status = activeStatus;
    const [usersRes, rolesRes] = await Promise.all([
      api.get('/api/admin/users', { params }),
      rolesList.length === 0 ? api.get('/api/admin/roles').catch(() => ({ data: { roles: [] } })) : Promise.resolve(null),
    ]);
    setUsersList(usersRes.data.users);
    if (rolesRes?.data?.roles) {
      setRolesList(rolesRes.data.roles);
    }
  };

  const fetchInvitations = async (categoryOverride?: string) => {
    const params: Record<string, string> = {};
    const activeCat = categoryOverride ?? invitationCategoryFilter;
    if (invitationSearch) params.search = invitationSearch;
    if (activeCat !== 'all') params.category = activeCat;
    if (invitationStatusFilter !== 'all') params.status = invitationStatusFilter;
    const res = await api.get('/api/admin/invitations', { params });
    setInvitationsList(res.data.invitations);
  };

  const fetchThemes = async (categoryOverride?: string) => {
    const params: Record<string, string> = {};
    const activeCategory = categoryOverride ?? themeCategoryFilter;
    if (activeCategory !== 'all') params.category = activeCategory;
    if (themeSearch) params.search = themeSearch;
    const res = await api.get('/api/admin/themes', { params });
    setThemesList(res.data.themes);
  };

  const handleChangeUserRole = async (targetUser: any, roleKey: string) => {
    try {
      await api.put(`/api/admin/users/${targetUser.id}`, { roleKey });
      showToast(`User ${targetUser.email} role updated to ${roleKey}`);
      fetchUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update user role');
    }
  };

  const handleChangeUserStatus = async (targetUser: any, nextStatus: string) => {
    try {
      await api.put(`/api/admin/users/${targetUser.id}`, { status: nextStatus });
      showToast(`Account ${targetUser.email} status set to ${nextStatus}`);
      fetchUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update account status');
    }
  };

  const handleGenerateTempPassword = () => {
    const suffix = Math.random().toString(36).slice(-6).toUpperCase();
    setNewUserForm((prev) => ({ ...prev, password: `Invite#${suffix}9a` }));
    setShowNewUserPassword(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateUserError(null);
    setCreateUserSubmitting(true);
    try {
      await api.post('/api/admin/users', {
        name: newUserForm.name.trim(),
        email: newUserForm.email.trim(),
        phone: newUserForm.phone.trim() || null,
        password: newUserForm.password,
        roleKey: newUserForm.roleKey,
        status: newUserForm.status,
        markEmailVerified: newUserForm.markEmailVerified,
        reason: newUserForm.reason.trim() || undefined,
      });
      showToast(`User ${newUserForm.email.trim()} created (${newUserForm.roleKey})`);
      setCreateUserModalOpen(false);
      setNewUserForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        roleKey: 'HOST',
        status: 'ACTIVE',
        markEmailVerified: true,
        reason: '',
      });
      setShowNewUserPassword(false);
      void fetchUsers();
    } catch (err: any) {
      setCreateUserError(
        err.response?.data?.message || err.message || 'Failed to create user'
      );
    } finally {
      setCreateUserSubmitting(false);
    }
  };

  const handleToggleInvitationStatus = async (invitationId: string, field: 'isPublished' | 'isLive', currentVal: boolean) => {
    try {
      await api.put(`/api/admin/invitations/${invitationId}/toggle-status`, {
        field,
        value: !currentVal,
      });
      showToast(`Invitation status updated`);
      fetchInvitations();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update invitation status');
    }
  };

  const handleDeleteInvitation = (invitationId: string, title: string) => {
    setConfirmAction({
      title: 'Delete Invitation',
      message: `Are you sure you want to permanently delete invitation "${title}"?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await api.delete(`/api/admin/invitations/${invitationId}`);
          showToast(`Invitation deleted`);
          fetchInvitations();
        } catch (err: any) {
          showToast(err.response?.data?.message || 'Failed to delete invitation');
        }
      },
    });
  };

  const handleToggleThemeActive = async (themeId: string, currentVal: boolean) => {
    try {
      await api.put(`/api/admin/themes/${themeId}/toggle-active`, {
        isActive: !currentVal,
      });
      showToast(`Theme status updated`);
      fetchThemes();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update theme status');
    }
  };

  const handleExportTheme = async (theme: any) => {
    try {
      const res = await api.get(`/api/admin/themes/${theme.id}/export`);
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `template-${theme.slug}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported "${theme.name}" manifest`);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const handleDeleteTheme = (themeId: string, themeName: string) => {
    setConfirmAction({
      title: 'Delete Template',
      message: `Are you sure you want to delete template "${themeName}"?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await api.delete(`/api/admin/themes/${themeId}`);
          showToast(`Deleted template "${themeName}"`);
          fetchThemes();
        } catch (err: any) {
          console.error('Delete failed:', err);
          showToast(err.response?.data?.message || 'Failed to delete template');
        }
      },
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-amber-500 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 md:h-screen md:sticky md:top-0 bg-slate-900 border-r border-slate-800 p-6 flex flex-col justify-between shrink-0">
        <div className="flex-1 overflow-y-auto min-h-0">
          {/* Brand */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-xl shadow-lg">
              🛡️
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white tracking-wide">The Invite Studio</h1>
              <p className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">Admin Console</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            <button
              onClick={() => selectTab('overview')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'overview'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>📊</span>
              <span>Overview &amp; Stats</span>
            </button>

            <button
              onClick={() => selectTab('users')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'users'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>👥</span>
              <span>Users Management</span>
            </button>

            <button
              onClick={() => selectTab('invitations')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'invitations'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>💌</span>
              <span>Invitations &amp; Sites</span>
            </button>

            <button
              onClick={() => selectTab('themes')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'themes'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>🎨</span>
              <span>Themes &amp; Catalog</span>
            </button>

            <button
              onClick={() => selectTab('finance')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'finance'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>💰</span>
              <span>Finance &amp; Audit</span>
            </button>

            <button
              onClick={() => selectTab('campaigns')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'campaigns'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>🏷️</span>
              <span>Campaigns &amp; Coupons</span>
            </button>

            <button
              onClick={() => selectTab('influencers')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'influencers'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>🤝</span>
              <span>Influencers &amp; Payouts</span>
            </button>

            <button
              onClick={() => selectTab('cms')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'cms'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>🧩</span>
              <span>CMS &amp; Taxonomies</span>
            </button>

            <button
              onClick={() => selectTab('settings')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${activeTab === 'settings'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span>⚙️</span>
              <span>Platform Settings</span>
            </button>
          </nav>
        </div>

        {/* Footer / User Profile & Logout */}
        <div className="pt-4 border-t border-slate-800 mt-4 shrink-0">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-400">
              {user?.name ? user.name[0].toUpperCase() : 'A'}
            </div>
            <div className="truncate flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.name || 'Master Admin'}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Link
              to="/dashboard"
              className="block w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium text-center transition"
            >
              🌐 Public Host Site
            </Link>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-bold text-center transition cursor-pointer"
            >
              🚪 Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto max-h-screen">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">
              {activeTab === 'overview' && 'Executive Overview & Platform KPIs'}
              {activeTab === 'users' && 'User Accounts & Access Control'}
              {activeTab === 'invitations' && 'Celebration Invitations & Live Sites'}
              {activeTab === 'themes' && 'Theme Catalog & Template Library'}
              {activeTab === 'finance' && 'Finance Ledger, Refunds & Audit Logs'}
              {activeTab === 'campaigns' && 'Promotional Campaigns & Coupon Codes'}
              {activeTab === 'influencers' && 'Influencer Partners, Referrals & GPay Payouts'}
              {activeTab === 'cms' && 'CMS Content Types & Taxonomies'}
              {activeTab === 'settings' && 'Platform Commercial & Safety Settings'}
              {activeTab === 'category' && `Category Workspace — ${(selectedCategorySlug || '').replace('_', ' ')}`}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live operational metrics and system configurations
            </p>
          </div>

          <button
            onClick={loadDashboardData}
            className="px-3.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 rounded-lg text-xs text-slate-300 flex items-center gap-1.5 transition"
          >
            <span>🔄 Refresh</span>
          </button>
        </div>

        {loading ? (
          <div className="py-24 text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-amber-400 border-t-transparent mx-auto mb-3" />
            <p className="text-xs text-slate-400">Loading system data...</p>
          </div>
        ) : (
          <>
            {/* VIEW 1: OVERVIEW & STATS */}
            {activeTab === 'overview' && stats && (
              <div className="space-y-8">
                {/* Metric Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => selectTab('users')}
                    className="text-left bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-5 shadow-xl transition cursor-pointer group"
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Users</span>
                      <span className="text-xl">👥</span>
                    </div>
                    <p className="text-3xl font-black text-white">{stats.totalUsers}</p>
                    <p className="text-[11px] text-emerald-400 mt-1 flex items-center justify-between">
                      <span>Registered host accounts</span>
                      <span className="opacity-0 group-hover:opacity-100 transition">Manage →</span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInvitationCategoryFilter('all');
                      selectTab('invitations');
                    }}
                    className="text-left bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-5 shadow-xl transition cursor-pointer group"
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Invitations</span>
                      <span className="text-xl">💌</span>
                    </div>
                    <p className="text-3xl font-black text-white">{stats.totalInvitations}</p>
                    <p className="text-[11px] text-amber-400 mt-1 flex items-center justify-between">
                      <span>{stats.publishedInvitations} Published • {stats.liveInvitations} Live</span>
                      <span className="opacity-0 group-hover:opacity-100 transition">Moderate →</span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setThemeCategoryFilter('all');
                      selectTab('themes');
                    }}
                    className="text-left bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/40 rounded-2xl p-5 shadow-xl transition cursor-pointer group"
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Active Themes</span>
                      <span className="text-xl">🎨</span>
                    </div>
                    <p className="text-3xl font-black text-white">{stats.totalThemes}</p>
                    <p className="text-[11px] text-cyan-400 mt-1 flex items-center justify-between">
                      <span>Across {(stats.categoryDistribution || []).length || 9} occasion categories</span>
                      <span className="opacity-0 group-hover:opacity-100 transition">Catalog →</span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('cms')}
                    className="text-left bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-fuchsia-500/40 rounded-2xl p-5 shadow-xl transition cursor-pointer group"
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Categories</span>
                      <span className="text-xl">✨</span>
                    </div>
                    <p className="text-3xl font-black text-white">{(stats.categoryDistribution || []).length || 9}</p>
                    <p className="text-[11px] text-fuchsia-400 mt-1 flex items-center justify-between">
                      <span>Weddings, Birthdays, etc.</span>
                      <span className="opacity-0 group-hover:opacity-100 transition">CMS →</span>
                    </p>
                  </button>
                </div>

                {/* Occasion Distribution Progress Bars (Clickable Drilldowns) */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                      Invitations Distribution by Category
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Click any category to inspect invitations, templates &amp; revenue
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(stats.categoryDistribution || []).map((item: any) => (
                      <button
                        type="button"
                        key={item.category}
                        onClick={() => openCategoryWorkspace(item.category)}
                        className="text-left p-3.5 bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/50 rounded-xl transition cursor-pointer group"
                      >
                        <div className="flex justify-between items-center text-xs font-semibold mb-2">
                          <span className="capitalize text-slate-200 group-hover:text-amber-300 transition flex items-center gap-1.5">
                            <span>{item.name || item.category.replace('_', ' ')}</span>
                            <span className="opacity-0 group-hover:opacity-100 text-[10px] text-amber-400 transition">→</span>
                          </span>
                          <span className="text-amber-400 font-mono font-bold">{item.count}</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-amber-500 to-rose-500 h-2 rounded-full transition-all duration-300"
                            style={{
                              width:
                                item.count > 0
                                  ? `${Math.min(100, Math.max(8, (item.count / (stats.totalInvitations || 1)) * 100))}%`
                                  : '0%',
                            }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Activity: Users & Invitations Split */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Recent Users */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Recent Users</h3>
                      <button onClick={() => selectTab('users')} className="text-xs text-amber-400 hover:underline">
                        View All →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-800">
                      {(stats.recentUsers || []).map((u: any) => (
                        <div key={u.id} className="py-3 flex justify-between items-center text-xs">
                          <div>
                            <p className="font-bold text-white">{u.name}</p>
                            <p className="text-slate-400 font-mono text-[11px]">{u.email}</p>
                          </div>
                          <div className="text-right">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                              {(u.role || 'HOST').toUpperCase()}
                            </span>
                            <p className="text-[10px] text-slate-500 mt-1">{new Date(u.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Invitations */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Recent Invitations</h3>
                      <button onClick={() => selectTab('invitations')} className="text-xs text-amber-400 hover:underline">
                        View All →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-800">
                      {(stats.recentInvitations || []).map((inv: any) => (
                        <div key={inv.id} className="py-3 flex justify-between items-center text-xs">
                          <div>
                            <p className="font-bold text-white">{inv.title}</p>
                            <p className="text-slate-400 text-[11px]">{inv.user?.name || inv.ownerName} • <span className="text-amber-400 capitalize">{(inv.eventType || inv.category || 'other').replace('_', ' ')}</span></p>
                          </div>
                          <div className="text-right">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inv.isPublished ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                              }`}>
                              {inv.isPublished ? 'PUBLISHED' : 'DRAFT'}
                            </span>
                            <p className="text-[10px] text-slate-500 mt-1">{new Date(inv.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 2: USERS MANAGEMENT */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                {/* Search & Filter Bar */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <div className="w-full sm:w-72">
                    <input
                      type="text"
                      placeholder="Search users by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div className="flex gap-3 w-full sm:w-auto">
                    <select
                      value={userRoleFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUserRoleFilter(val);
                        fetchUsers(val, undefined);
                      }}
                      className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-300 focus:outline-none"
                    >
                      <option value="all">All Roles</option>
                      <option value="host">Host Only</option>
                      <option value="admin">All Staff Admins</option>
                      {rolesList.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.name} ({r.key})
                        </option>
                      ))}
                    </select>

                    <select
                      value={userStatusFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUserStatusFilter(val);
                        fetchUsers(undefined, val);
                      }}
                      className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-300 focus:outline-none"
                    >
                      <option value="all">All Statuses</option>
                      <option value="ACTIVE">Active</option>
                      <option value="SUSPENDED">Suspended</option>
                    </select>

                    <button
                      onClick={() => fetchUsers()}
                      className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-400 transition cursor-pointer"
                    >
                      Filter
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCreateUserError(null);
                        setCreateUserModalOpen(true);
                      }}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition cursor-pointer whitespace-nowrap"
                    >
                      + Add User
                    </button>
                  </div>
                </div>

                {/* Users Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                        <tr>
                          <th className="py-3.5 px-4 font-semibold">User Details</th>
                          <th className="py-3.5 px-4 font-semibold">RBAC Role</th>
                          <th className="py-3.5 px-4 font-semibold">Account Status</th>
                          <th className="py-3.5 px-4 font-semibold">Invitations</th>
                          <th className="py-3.5 px-4 font-semibold">Created At</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-slate-200">
                        {usersList.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-800/40 transition">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-white flex items-center gap-2">
                                <span>{u.name}</span>
                                {u.emailVerifiedAt ? (
                                  <span className="text-[10px] font-semibold text-emerald-400" title="Email verified">
                                    ✓
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold text-amber-400" title="Email unverified">
                                    • Unverified
                                  </span>
                                )}
                              </p>
                              <p className="text-slate-400 font-mono text-[11px]">{u.email}</p>
                              {u.phone && (
                                <p className="text-slate-500 font-mono text-[10px]">{u.phone}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                value={u.role || 'HOST'}
                                onChange={(e) => handleChangeUserRole(u, e.target.value)}
                                disabled={u.id === user?.id}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border focus:outline-none disabled:opacity-60 ${isAdminRole(u.role)
                                  ? 'bg-purple-500/20 text-purple-200 border-purple-500/40'
                                  : 'bg-slate-950 border-slate-700 text-slate-200'
                                  }`}
                              >
                                {(rolesList.length > 0
                                  ? rolesList
                                  : [
                                    { key: 'HOST', name: 'Event Host' },
                                    { key: 'SUPER_ADMIN', name: 'Super Admin' },
                                    { key: 'CATALOG_ADMIN', name: 'Catalog Admin' },
                                    { key: 'FINANCE_OPS', name: 'Finance Ops' },
                                    { key: 'SUPPORT_OPS', name: 'Support Ops' },
                                    { key: 'CMS_EDITOR', name: 'CMS Editor' },
                                  ]
                                ).map((r) => (
                                  <option key={r.key} value={r.key} className="bg-slate-950 text-slate-200">
                                    {r.key}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${u.status === 'ACTIVE'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  }`}
                              >
                                {u.status || 'ACTIVE'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-bold text-amber-400">
                              {u.invitationCount ?? u._count?.invitations ?? 0}
                            </td>
                            <td className="py-3.5 px-4 text-slate-400">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() =>
                                  handleChangeUserStatus(u, u.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED')
                                }
                                disabled={u.id === user?.id}
                                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer disabled:opacity-40"
                              >
                                {u.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 3: INVITATIONS & SITES */}
            {activeTab === 'invitations' && (
              <div className="space-y-6">
                {/* Search & Filter Bar */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <div className="w-full sm:w-72">
                    <input
                      type="text"
                      placeholder="Search title, slug, or host..."
                      value={invitationSearch}
                      onChange={(e) => setInvitationSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchInvitations()}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div className="flex gap-3 w-full sm:w-auto flex-wrap">
                    <select
                      value={invitationCategoryFilter}
                      onChange={(e) => setInvitationCategoryFilter(e.target.value)}
                      className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-300 focus:outline-none capitalize"
                    >
                      <option value="all">All Categories</option>
                      <option value="wedding">Wedding</option>
                      <option value="birthday">Birthday</option>
                      <option value="anniversary">Anniversary</option>
                      <option value="baby_shower">Baby Shower</option>
                      <option value="housewarming">Housewarming</option>
                      <option value="party">Party</option>
                      <option value="religious">Religious</option>
                      <option value="family_celebration">Family Celebration</option>
                      <option value="other">Other</option>
                    </select>

                    <select
                      value={invitationStatusFilter}
                      onChange={(e) => setInvitationStatusFilter(e.target.value)}
                      className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-300 focus:outline-none"
                    >
                      <option value="all">All Statuses</option>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="live">Live</option>
                    </select>

                    <button
                      onClick={() => fetchInvitations()}
                      className="px-4 py-2 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-amber-400 transition"
                    >
                      Filter
                    </button>
                  </div>
                </div>

                {/* Invitations Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                        <tr>
                          <th className="py-3.5 px-4 font-semibold">Invitation &amp; Slug</th>
                          <th className="py-3.5 px-4 font-semibold">Category</th>
                          <th className="py-3.5 px-4 font-semibold">Host Account</th>
                          <th className="py-3.5 px-4 font-semibold">Theme</th>
                          <th className="py-3.5 px-4 font-semibold">Status</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-slate-200">
                        {invitationsList.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-800/40 transition">
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-white">{inv.title}</p>
                              <p className="text-slate-400 font-mono text-[11px]">/{inv.slug}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold capitalize bg-slate-800 text-amber-300 border border-slate-700">
                                {(inv.eventType || inv.category || 'other').replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-white font-medium">{inv.user?.name}</p>
                              <p className="text-slate-400 font-mono text-[10px]">{inv.user?.email}</p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-300">
                              {inv.theme?.name || 'Default Theme'}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inv.isPublished ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                                  }`}>
                                  {inv.isPublished ? 'PUBLISHED' : 'DRAFT'}
                                </span>
                                {inv.isLive && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300">
                                    LIVE
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right space-x-2">
                              <button
                                onClick={() => handleToggleInvitationStatus(inv.id, 'isPublished', inv.isPublished)}
                                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-lg text-[10px] font-medium transition cursor-pointer"
                              >
                                {inv.isPublished ? 'Unpublish' : 'Publish'}
                              </button>
                              <Link
                                to={`/i/${inv.slug}?preview=admin`}
                                target="_blank"
                                className="inline-block px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded-lg text-[10px] font-medium transition"
                              >
                                Preview ↗
                              </Link>
                              <button
                                onClick={() => handleDeleteInvitation(inv.id, inv.title)}
                                className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 rounded-lg text-[10px] font-medium transition cursor-pointer"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 4: THEMES & CATALOG */}
            {activeTab === 'themes' && (
              <div className="space-y-6">
                {/* Header Action Bar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-white">Theme Catalog &amp; Template Library</h2>
                    <p className="text-xs text-slate-400">Manage, export, and build product templates with real-time live preview &amp; AI</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/admin/studio"
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 via-amber-400 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-bold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>✨</span>
                      <span>Open AI Template Studio</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setIsImportModalOpen(true)}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>📥</span>
                      <span>Import JSON</span>
                    </button>
                  </div>
                </div>

                {/* Search & Category Filter */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <div className="w-full sm:w-72">
                    <input
                      type="text"
                      placeholder="Search themes by name or slug..."
                      value={themeSearch}
                      onChange={(e) => setThemeSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchThemes()}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
                    {['all', 'wedding', 'birthday', 'anniversary', 'baby_shower', 'housewarming', 'party', 'religious', 'family_celebration', 'other'].map((cat) => (
                      <button
                        key={cat}
                        onClick={() => {
                          setThemeCategoryFilter(cat);
                          fetchThemes(cat);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize whitespace-nowrap transition ${themeCategoryFilter === cat
                          ? 'bg-amber-500 text-slate-950 shadow-md'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                          }`}
                      >
                        {cat.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Themes Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {themesList.map((t) => (
                    <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            {t.category.replace('_', ' ')}
                          </span>
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${t.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                            }`}>
                            {t.isActive ? 'ACTIVE' : 'DISABLED'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-white mb-1">{t.name}</h4>
                        <p className="text-[11px] font-mono text-slate-400 mb-2">slug: {t.slug}</p>
                        <p className="text-xs text-slate-400 line-clamp-2 mb-4">{t.description || 'Premium interactive invitation theme'}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          <strong className="text-amber-300 font-mono">
                            {formatMinorCurrency(t.priceAmount ?? 0, 'INR')}
                          </strong>{' '}
                          • <strong className="text-white">{t._count?.invitations || 0}</strong> invites
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            title="Edit Pricing & Promo"
                            onClick={() => {
                              const inrP = (t.pricing || []).find((p: any) => p.currency === 'INR');
                              setPricingDraft({
                                themeId: t.id,
                                name: t.name,
                                basePriceMinor: String(inrP?.basePriceMinor ?? t.priceAmount ?? 49900),
                                promoDiscountType: inrP?.promoDiscountType ?? 'NONE',
                                promoDiscountValue: String(inrP?.promoDiscountValue ?? 0),
                                isCouponEligible: inrP?.isCouponEligible ?? true,
                              });
                            }}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs rounded-lg transition cursor-pointer"
                          >
                            ₹
                          </button>
                          <Link
                            to={`/admin/studio/${t.id}`}
                            title="Edit in Template Studio"
                            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold rounded-lg transition flex items-center gap-1"
                          >
                            <span>✏️</span>
                            <span>Studio</span>
                          </Link>
                          <button
                            title="Export JSON Manifest"
                            onClick={() => handleExportTheme(t)}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
                          >
                            💾
                          </button>
                          <Link
                            to={`/templates/${t.slug}/preview`}
                            target="_blank"
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition"
                          >
                            Preview
                          </Link>
                          <button
                            onClick={() => handleToggleThemeActive(t.id, t.isActive)}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${t.isActive
                              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                              }`}
                          >
                            {t.isActive ? 'Disable' : 'Enable'}
                          </button>
                          {(!t._count || t._count.invitations === 0) && (
                            <button
                              title="Delete Template"
                              onClick={() => handleDeleteTheme(t.id, t.name)}
                              className="px-2 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs rounded-lg transition cursor-pointer"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Loading module...</div>}>
              {activeTab === 'category' && selectedCategorySlug && (
                <AdminCategoryDetailPanel
                  categorySlug={selectedCategorySlug}
                  onBack={() => selectTab('overview')}
                  onNotify={showToast}
                  onOpenInvitations={(slug) => {
                    setInvitationCategoryFilter(slug);
                    selectTab('invitations');
                  }}
                  onOpenThemes={(slug) => {
                    setThemeCategoryFilter(slug);
                    selectTab('themes');
                  }}
                  onOpenCms={() => selectTab('cms')}
                />
              )}
              {activeTab === 'finance' && <AdminFinancePanel onNotify={showToast} />}
              {activeTab === 'campaigns' && <AdminCampaignsPanel onNotify={showToast} />}
              {activeTab === 'influencers' && <AdminInfluencersPanel onNotify={showToast} />}
              {activeTab === 'cms' && <AdminCmsPanel onNotify={showToast} />}
              {activeTab === 'settings' && <AdminSettingsPanel onNotify={showToast} />}
            </Suspense>
          </>
        )}
      </main>

      {/* Theme Pricing & Promo Modal */}
      {pricingDraft && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveThemePricing}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-base font-bold text-white">Pricing &amp; Promo — {pricingDraft.name}</h3>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Base Price INR (Paise — e.g. 49900 = ₹499)
              </label>
              <input
                type="number"
                required
                min={0}
                value={pricingDraft.basePriceMinor}
                onChange={(e) => setPricingDraft({ ...pricingDraft, basePriceMinor: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Template Promo Type</label>
              <select
                value={pricingDraft.promoDiscountType}
                onChange={(e) => setPricingDraft({ ...pricingDraft, promoDiscountType: e.target.value as any })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              >
                <option value="NONE">NONE</option>
                <option value="PERCENTAGE">PERCENTAGE (bps)</option>
                <option value="FIXED_AMOUNT">FIXED_AMOUNT (paise)</option>
                <option value="OVERRIDE_PRICE">OVERRIDE_PRICE (paise)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Promo Value</label>
              <input
                type="number"
                min={0}
                value={pricingDraft.promoDiscountValue}
                onChange={(e) => setPricingDraft({ ...pricingDraft, promoDiscountValue: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={pricingDraft.isCouponEligible}
                onChange={(e) => setPricingDraft({ ...pricingDraft, isCouponEligible: e.target.checked })}
              />
              Coupon Eligible
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPricingDraft(null)}
                className="px-3 py-1.5 bg-slate-800 rounded-lg text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
              >
                Save Pricing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User Modal */}
      {createUserModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Add New Platform User</h3>
                <p className="text-[11px] text-slate-400">
                  Provision a Host or granular Staff Admin account (`users.manage`)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {createUserError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300">
                {createUserError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  placeholder="e.g. Priya Sharma"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Phone Number</label>
                <input
                  type="tel"
                  maxLength={32}
                  placeholder="+91-9876543210"
                  value={newUserForm.phone}
                  onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="user@example.com"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] text-slate-400">
                  Initial Password * (min 8 chars, upper + lower + number)
                </label>
                <button
                  type="button"
                  onClick={handleGenerateTempPassword}
                  className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  Generate Strong
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type={showNewUserPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  placeholder="StrongPass123!"
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowNewUserPassword((v) => !v)}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] cursor-pointer"
                >
                  {showNewUserPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">RBAC Role *</label>
                <select
                  value={newUserForm.roleKey}
                  onChange={(e) => setNewUserForm({ ...newUserForm, roleKey: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                >
                  {(rolesList.length > 0
                    ? rolesList
                    : [
                      { key: 'HOST', name: 'Event Host' },
                      { key: 'SUPER_ADMIN', name: 'Super Administrator' },
                      { key: 'CATALOG_ADMIN', name: 'Catalog & Template Admin' },
                      { key: 'FINANCE_OPS', name: 'Finance & Refunds Ops' },
                      { key: 'SUPPORT_OPS', name: 'Customer Support Ops' },
                      { key: 'CMS_EDITOR', name: 'CMS Schema Editor' },
                    ]
                  ).map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name} ({r.key})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Account Status</label>
                <select
                  value={newUserForm.status}
                  onChange={(e) =>
                    setNewUserForm({ ...newUserForm, status: e.target.value as 'ACTIVE' | 'SUSPENDED' })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Audit Note / Reason</label>
              <input
                type="text"
                maxLength={500}
                placeholder="Optional note recorded in AuditLog"
                value={newUserForm.reason}
                onChange={(e) => setNewUserForm({ ...newUserForm, reason: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newUserForm.markEmailVerified}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, markEmailVerified: e.target.checked })
                }
              />
              Mark email as verified immediately
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createUserSubmitting}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-60"
              >
                {createUserSubmitting ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Template Import Modal */}
      <TemplateImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={(count) => {
          showToast(`Successfully imported ${count} template(s)!`);
          fetchThemes();
        }}
      />

      <ConfirmModal
        open={confirmAction !== null}
        title={confirmAction?.title || 'Confirm Action'}
        message={confirmAction?.message || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        variant="danger"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const fn = confirmAction?.onConfirm;
          setConfirmAction(null);
          fn?.();
        }}
      />
    </div>
  );
}

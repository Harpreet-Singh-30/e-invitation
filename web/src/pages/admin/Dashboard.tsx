import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Blocks,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Handshake,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { isAdminRole, isPartnerRole, formatMinorCurrency } from '@invitehub/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import BrandLogo from '../../components/BrandLogo';
import TemplateImportModal from '../../components/admin/TemplateImportModal';
import ConfirmModal from '../../components/ConfirmModal';
import AdminAnalyticsOverview, {
  type AdminStatsDto,
} from '../../components/admin/AdminAnalyticsOverview';

const AdminFinancePanel = lazy(() => import('../../components/admin/AdminFinancePanel'));
const AdminCampaignsPanel = lazy(() => import('../../components/admin/AdminCampaignsPanel'));
const AdminPartnersPanel = lazy(() => import('../../components/admin/AdminPartnersPanel'));
const AdminCmsPanel = lazy(() => import('../../components/admin/AdminCmsPanel'));
const AdminSettingsPanel = lazy(() => import('../../components/admin/AdminSettingsPanel'));
const AdminCategoryDetailPanel = lazy(() => import('../../components/admin/AdminCategoryDetailPanel'));

type AdminTab =
  | 'overview'
  | 'users'
  | 'invitations'
  | 'themes'
  | 'finance'
  | 'campaigns'
  | 'partners'
  | 'cms'
  | 'settings'
  | 'category';

const SIDEBAR_ITEMS: Array<{
  id: Exclude<AdminTab, 'category'>;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview & Earnings', icon: LayoutDashboard },
  { id: 'users', label: 'Users Management', icon: Users },
  { id: 'invitations', label: 'Invitations & Sites', icon: Mail },
  { id: 'themes', label: 'Themes & Catalog', icon: Palette },
  { id: 'finance', label: 'Finance & Audit', icon: Wallet },
  { id: 'campaigns', label: 'Campaigns & Coupons', icon: Tag },
  { id: 'partners', label: 'Partners & Payouts', icon: Handshake },
  { id: 'cms', label: 'CMS & Taxonomies', icon: Blocks },
  { id: 'settings', label: 'Platform Settings', icon: Settings },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const initialCatMatch = location.pathname.match(/^\/admin\/categories\/([^/]+)/);
  const initialPartnersMatch = /^\/admin\/partners\/?$/.test(location.pathname);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(
    initialCatMatch ? decodeURIComponent(initialCatMatch[1]) : null
  );
  const [activeTab, setActiveTab] = useState<AdminTab>(
    initialCatMatch ? 'category' : initialPartnersMatch ? 'partners' : 'overview'
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AdminStatsDto | null>(null);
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
  const [rolesList, setRolesList] = useState<
    Array<{ key: string; name: string; isStaffRole: boolean }>
  >([]);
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

  // Stable toast notification callback (prevents infinite child effect re-renders)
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
    }, 3200);
  }, []);

  useEffect(() => {
    const match = location.pathname.match(/^\/admin\/categories\/([^/]+)/);
    if (match) {
      const slug = decodeURIComponent(match[1]);
      setSelectedCategorySlug(slug);
      setActiveTab('category');
    } else if (/^\/admin\/partners\/?$/.test(location.pathname)) {
      setSelectedCategorySlug(null);
      setActiveTab('partners');
    } else if (activeTab === 'category') {
      setSelectedCategorySlug(null);
      setActiveTab('overview');
    }
  }, [location.pathname]);

  useEffect(() => {
    void loadDashboardData();
  }, [activeTab]);

  const openCategoryWorkspace = (slug: string) => {
    setSelectedCategorySlug(slug);
    setActiveTab('category');
    setMobileNavOpen(false);
    navigate(`/admin/categories/${encodeURIComponent(slug)}`);
  };

  const selectTab = (tab: Exclude<AdminTab, 'category'>) => {
    setSelectedCategorySlug(null);
    setActiveTab(tab);
    setMobileNavOpen(false);
    const targetPath = tab === 'partners' ? '/admin/partners' : '/admin/dashboard';
    if (location.pathname !== targetPath) {
      navigate(targetPath);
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
      } else if (err.response?.data?.message) {
        showToast(err.response.data.message);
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
      void fetchThemes();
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
      rolesList.length === 0
        ? api.get('/api/admin/roles').catch(() => ({ data: { roles: [] } }))
        : Promise.resolve(null),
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
      void fetchUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update user role');
    }
  };

  const handleChangeUserStatus = async (targetUser: any, nextStatus: string) => {
    try {
      await api.put(`/api/admin/users/${targetUser.id}`, { status: nextStatus });
      showToast(`Account ${targetUser.email} status set to ${nextStatus}`);
      void fetchUsers();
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

  const handleToggleInvitationStatus = async (
    invitationId: string,
    field: 'isPublished' | 'isLive',
    currentVal: boolean
  ) => {
    try {
      await api.put(`/api/admin/invitations/${invitationId}/toggle-status`, {
        field,
        value: !currentVal,
      });
      showToast('Invitation status updated');
      void fetchInvitations();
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
          showToast('Invitation deleted');
          void fetchInvitations();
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
      showToast('Theme status updated');
      void fetchThemes();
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
          void fetchThemes();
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

  const tabHeading: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Executive Overview & Earnings',
      subtitle: 'Live daily, monthly & cumulative earnings telemetry alongside platform health',
    },
    users: {
      title: 'User Accounts & Access Control',
      subtitle: 'Manage host accounts, staff RBAC roles, and verification status',
    },
    invitations: {
      title: 'Celebration Invitations & Live Sites',
      subtitle: 'Monitor published invitations, themes, and moderation status',
    },
    themes: {
      title: 'Theme Catalog & Template Library',
      subtitle: 'Configure pricing, promos, imports, and the AI Template Studio',
    },
    finance: {
      title: 'Finance Ledger, Refunds & Audit Logs',
      subtitle: 'Orders, quarantined late captures, refund settlements, and audit trail',
    },
    campaigns: {
      title: 'Promotional Campaigns & Coupon Codes',
      subtitle: 'Manage seasonal promotions, coupon limits, and stacking rules',
    },
    partners: {
      title: 'Partner Program, Referrals & GPay Payouts',
      subtitle: 'Manage partner accounts, promo codes, referral commissions, and UPI withdrawal requests',
    },
    cms: {
      title: 'CMS Content Types & Taxonomies',
      subtitle: 'Configure occasion schemas, custom fields, and catalog terms',
    },
    settings: {
      title: 'Platform Commercial & Safety Settings',
      subtitle: 'WhatsApp concierge line, GST configuration, quotas, and checkout TTL',
    },
    category: {
      title: `Category Workspace — ${(selectedCategorySlug || '').replace('_', ' ')}`,
      subtitle: 'Category-level invitations, templates, and schema operations',
    },
  };

  return (
    <div className="min-h-screen tis-ivory-bg text-[#0F2D56] flex flex-col md:flex-row font-sans antialiased">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-6 right-6 z-50 bg-[#0F2D56] text-[#FAF9F6] border border-[#D4AF37] font-semibold text-xs px-4 py-3 rounded-2xl shadow-[0_14px_34px_rgba(15,45,86,0.28)] flex items-center gap-2.5"
          >
            <span className="w-5 h-5 rounded-full bg-[#D4AF37] text-[#0F2D56] flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Header Bar */}
      <header className="md:hidden sticky top-0 z-30 bg-[#0B1E3D] text-[#FAF9F6] border-b border-[#D4AF37]/30 px-4 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open admin menu"
            className="p-2 rounded-xl text-[#F3E5AB] hover:bg-white/10 border border-[#D4AF37]/30 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo to="/admin/dashboard" variant="compact" theme="dark" showTagline={false} />
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F3E5AB] text-[10px] font-bold uppercase tracking-wider shrink-0">
          <ShieldCheck className="w-3 h-3 text-[#D4AF37]" />
          <span>Admin</span>
        </span>
      </header>

      {/* Midnight Navy Sticky Executive Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 fixed md:sticky top-0 left-0 z-40 md:z-20 h-screen w-72 md:w-64 lg:w-[272px] shrink-0 bg-gradient-to-b from-[#0A1B38] via-[#0F2D56] to-[#0B2041] text-[#FAF9F6] border-r border-[#D4AF37]/30 shadow-[6px_0_30px_rgba(10,27,56,0.16)] transition-transform duration-300 ease-in-out flex flex-col overflow-hidden`}
      >
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-white/10 shrink-0 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <BrandLogo
              to="/admin/dashboard"
              variant="compact"
              theme="dark"
              showTagline={false}
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[10px] uppercase tracking-widest text-[#F3E5AB] font-bold">
              <ShieldCheck className="w-3 h-3 text-[#D4AF37]" />
              <span>Admin Console</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close admin menu"
            className="md:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Admin Navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold transition cursor-pointer ${
                  isActive ? 'text-[#0F2D56]' : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="adminSidebarActive"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#F3E5AB] via-[#DFBA52] to-[#D4AF37] shadow-[0_6px_18px_-6px_rgba(212,175,55,0.6)]"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#0F2D56]' : 'text-[#D4AF37]'
                  }`}
                />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sticky Profile & Logout Footer */}
        <div className="shrink-0 mt-auto p-4 border-t border-white/10 bg-[#08152B]/75">
          <div className="flex items-center gap-3 mb-3 px-2 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#DFBA52] to-[#B58E24] flex items-center justify-center text-xs font-serif font-bold text-[#0F2D56] shrink-0 shadow-xs">
              {user?.name ? user.name[0].toUpperCase() : 'A'}
            </div>
            <div className="truncate flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.name || 'Master Admin'}</p>
              <p className="text-[10px] text-[#CBD5E1]/80 truncate">{user?.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/dashboard"
              className="py-2 px-2.5 bg-white/10 hover:bg-white/15 text-[#FAF9F6] border border-white/15 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Host Site</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="py-2 px-2.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/25 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-[#0A1B38]/60 backdrop-blur-[2px] z-30 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-9 py-6 sm:py-8">
          {/* Top Page Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-7 pb-5 border-b border-[#D4AF37]/30">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#F7CBD3]/30 border border-[#D4AF37]/40 text-[#0F2D56] text-[10px] font-bold uppercase tracking-wider mb-2">
                <Sparkles className="w-3 h-3 text-[#B58E24]" />
                <span>The Invite Studio · Executive Console</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F2D56] tracking-tight capitalize">
                {tabHeading[activeTab].title}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5B78] mt-1">
                {tabHeading[activeTab].subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboardData()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FFFDF9] hover:bg-white border border-[#D4AF37]/45 hover:border-[#D4AF37] rounded-full text-xs font-semibold text-[#0F2D56] shadow-2xs transition cursor-pointer disabled:opacity-60 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#B58E24] ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab + (selectedCategorySlug || '')}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {loading && (activeTab === 'overview' || activeTab === 'users' || activeTab === 'invitations' || activeTab === 'themes') ? (
                <div className="py-24 text-center">
                  <div className="animate-spin rounded-full h-10 w-10 border-2 border-[#D4AF37] border-t-transparent mx-auto mb-3.5" />
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#4A5B78]">
                    Loading live telemetry…
                  </p>
                </div>
              ) : (
                <>
                  {/* VIEW 1: OVERVIEW & EARNINGS */}
                  {activeTab === 'overview' && stats && (
                    <AdminAnalyticsOverview
                      stats={stats}
                      onSelectTab={(t) => selectTab(t)}
                      onOpenCategory={openCategoryWorkspace}
                    />
                  )}

                  {/* VIEW 2: USERS MANAGEMENT */}
                  {activeTab === 'users' && (
                    <div className="space-y-6">
                      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_10px_28px_rgba(15,45,86,0.05)] flex flex-col lg:flex-row gap-3 items-center justify-between">
                        <div className="relative w-full lg:w-80">
                          <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search users by name or email..."
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void fetchUsers()}
                            className="w-full pl-10 pr-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] placeholder-[#4A5B78]/70 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2.5 w-full lg:w-auto justify-end">
                          <select
                            value={userRoleFilter}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserRoleFilter(val);
                              void fetchUsers(val, undefined);
                            }}
                            className="px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none"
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
                              void fetchUsers(undefined, val);
                            }}
                            className="px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none"
                          >
                            <option value="all">All Statuses</option>
                            <option value="ACTIVE">Active</option>
                            <option value="SUSPENDED">Suspended</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => void fetchUsers()}
                            className="px-4 py-2 bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] font-semibold rounded-full text-xs transition cursor-pointer"
                          >
                            Filter
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCreateUserError(null);
                              setCreateUserModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-xs hover:brightness-105 transition cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Add User</span>
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase tracking-wider text-[10px] border-b border-[#D4AF37]/25">
                              <tr>
                                <th className="py-3.5 px-4 font-bold">User Details</th>
                                <th className="py-3.5 px-4 font-bold">RBAC Role</th>
                                <th className="py-3.5 px-4 font-bold">Account Status</th>
                                <th className="py-3.5 px-4 font-bold">Invitations</th>
                                <th className="py-3.5 px-4 font-bold">Created At</th>
                                <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#D4AF37]/15 text-[#0F2D56]">
                              {usersList.map((u) => (
                                <tr key={u.id} className="hover:bg-[#FAF9F6]/70 transition">
                                  <td className="py-3.5 px-4">
                                    <p className="font-bold text-[#0F2D56] flex items-center gap-2">
                                      <span>{u.name}</span>
                                      {u.emailVerifiedAt ? (
                                        <span
                                          className="text-[10px] font-semibold text-emerald-700"
                                          title="Email verified"
                                        >
                                          ✓
                                        </span>
                                      ) : (
                                        <span
                                          className="text-[10px] font-semibold text-[#B58E24]"
                                          title="Email unverified"
                                        >
                                          • Unverified
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-[#4A5B78] font-mono text-[11px]">{u.email}</p>
                                    {u.phone && (
                                      <p className="text-[#4A5B78]/80 font-mono text-[10px]">
                                        {u.phone}
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    {isPartnerRole(u.role) ? (
                                      <button
                                        type="button"
                                        onClick={() => selectTab('partners')}
                                        title="Manage partner details and promo code in Partners & Payouts"
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F3E5AB]/55 text-[#8A6410] border border-[#D4AF37]/45 hover:brightness-95 cursor-pointer"
                                      >
                                        <Handshake className="w-3 h-3" />
                                        <span>PARTNER</span>
                                      </button>
                                    ) : (
                                      <select
                                        value={u.role || 'HOST'}
                                        onChange={(e) => handleChangeUserRole(u, e.target.value)}
                                        disabled={u.id === user?.id}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border focus:outline-none disabled:opacity-60 ${
                                          isAdminRole(u.role)
                                            ? 'bg-[#0F2D56] text-[#F3E5AB] border-[#D4AF37]/50'
                                            : 'bg-[#FAF9F6] border-[#D4AF37]/35 text-[#0F2D56]'
                                        }`}
                                      >
                                        {(rolesList.length > 0
                                          ? rolesList.filter((r) => !isPartnerRole(r.key))
                                          : [
                                              { key: 'HOST', name: 'Event Host' },
                                              { key: 'SUPER_ADMIN', name: 'Super Admin' },
                                              { key: 'CATALOG_ADMIN', name: 'Catalog Admin' },
                                              { key: 'FINANCE_OPS', name: 'Finance Ops' },
                                              { key: 'SUPPORT_OPS', name: 'Support Ops' },
                                              { key: 'CMS_EDITOR', name: 'CMS Editor' },
                                            ]
                                        ).map((r) => (
                                          <option key={r.key} value={r.key}>
                                            {r.key}
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                        u.status === 'ACTIVE'
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-rose-50 text-rose-700 border-rose-200'
                                      }`}
                                    >
                                      {u.status || 'ACTIVE'}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 font-mono font-bold text-[#B58E24] tabular-nums">
                                    {u.invitationCount ?? u._count?.invitations ?? 0}
                                  </td>
                                  <td className="py-3.5 px-4 text-[#4A5B78]">
                                    {new Date(u.createdAt).toLocaleDateString()}
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleChangeUserStatus(
                                          u,
                                          u.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED'
                                        )
                                      }
                                      disabled={u.id === user?.id}
                                      className="px-3 py-1 bg-white hover:bg-[#FAF9F6] text-[#0F2D56] border border-[#D4AF37]/40 rounded-full text-[11px] font-semibold transition cursor-pointer disabled:opacity-40"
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
                      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_10px_28px_rgba(15,45,86,0.05)] flex flex-col lg:flex-row gap-3 items-center justify-between">
                        <div className="relative w-full lg:w-80">
                          <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search title, slug, or host..."
                            value={invitationSearch}
                            onChange={(e) => setInvitationSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void fetchInvitations()}
                            className="w-full pl-10 pr-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] placeholder-[#4A5B78]/70 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                          />
                        </div>

                        <div className="flex gap-2.5 w-full lg:w-auto flex-wrap justify-end">
                          <select
                            value={invitationCategoryFilter}
                            onChange={(e) => setInvitationCategoryFilter(e.target.value)}
                            className="px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none capitalize"
                          >
                            <option value="all">All Categories</option>
                            <option value="wedding">Wedding</option>
                            <option value="engagement">Engagement</option>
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
                            className="px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none"
                          >
                            <option value="all">All Statuses</option>
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="live">Live</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => void fetchInvitations()}
                            className="px-4 py-2 bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] font-semibold rounded-full text-xs transition cursor-pointer"
                          >
                            Filter
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase tracking-wider text-[10px] border-b border-[#D4AF37]/25">
                              <tr>
                                <th className="py-3.5 px-4 font-bold">Invitation &amp; Slug</th>
                                <th className="py-3.5 px-4 font-bold">Category</th>
                                <th className="py-3.5 px-4 font-bold">Host Account</th>
                                <th className="py-3.5 px-4 font-bold">Theme</th>
                                <th className="py-3.5 px-4 font-bold">Status</th>
                                <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#D4AF37]/15 text-[#0F2D56]">
                              {invitationsList.map((inv) => (
                                <tr key={inv.id} className="hover:bg-[#FAF9F6]/70 transition">
                                  <td className="py-3.5 px-4">
                                    <p className="font-bold text-[#0F2D56]">{inv.title}</p>
                                    <p className="text-[#4A5B78] font-mono text-[11px]">
                                      /{inv.slug}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize bg-[#F7CBD3]/25 text-[#0F2D56] border border-[#D4AF37]/35">
                                      {(inv.eventType || inv.category || 'other').replace('_', ' ')}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <p className="text-[#0F2D56] font-semibold">{inv.user?.name}</p>
                                    <p className="text-[#4A5B78] font-mono text-[10px]">
                                      {inv.user?.email}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4 text-[#4A5B78]">
                                    {inv.theme?.name || 'Default Theme'}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                          inv.isPublished
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-[#F3E5AB]/45 text-[#8A6410] border-[#D4AF37]/45'
                                        }`}
                                      >
                                        {inv.isPublished ? 'PUBLISHED' : 'DRAFT'}
                                      </span>
                                      {inv.isLive && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0F2D56] text-[#F3E5AB]">
                                          LIVE
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleToggleInvitationStatus(
                                            inv.id,
                                            'isPublished',
                                            inv.isPublished
                                          )
                                        }
                                        className="px-2.5 py-1 bg-white hover:bg-[#FAF9F6] text-[#0F2D56] border border-[#D4AF37]/40 rounded-full text-[10px] font-semibold transition cursor-pointer"
                                      >
                                        {inv.isPublished ? 'Unpublish' : 'Publish'}
                                      </button>
                                      <Link
                                        to={`/i/${inv.slug}?preview=admin`}
                                        target="_blank"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] rounded-full text-[10px] font-semibold transition"
                                      >
                                        <span>Preview</span>
                                        <ExternalLink className="w-3 h-3 text-[#D4AF37]" />
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteInvitation(inv.id, inv.title)}
                                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-full text-[10px] font-semibold transition cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                    </div>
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
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-[#4A5B78]">
                          <CheckCircle2 className="w-4 h-4 text-[#B58E24]" />
                          <span>
                            Showing <strong className="text-[#0F2D56]">{themesList.length}</strong>{' '}
                            themes
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <Link
                            to="/admin/studio"
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm hover:brightness-105 transition"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Open AI Template Studio</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => setIsImportModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FFFDF9] hover:bg-white text-[#0F2D56] border border-[#D4AF37]/45 font-semibold rounded-full text-xs transition cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#B58E24]" />
                            <span>Import JSON</span>
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-[0_10px_28px_rgba(15,45,86,0.05)] flex flex-col lg:flex-row gap-4 items-center justify-between">
                        <div className="relative w-full lg:w-72">
                          <Search className="w-4 h-4 text-[#B58E24] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Search themes by name or slug..."
                            value={themeSearch}
                            onChange={(e) => setThemeSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void fetchThemes()}
                            className="w-full pl-10 pr-3.5 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] placeholder-[#4A5B78]/70 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                          />
                        </div>

                        <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
                          {[
                            'all',
                            'wedding',
                            'engagement',
                            'birthday',
                            'anniversary',
                            'baby_shower',
                            'housewarming',
                            'party',
                            'religious',
                            'family_celebration',
                            'other',
                          ].map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setThemeCategoryFilter(cat);
                                void fetchThemes(cat);
                              }}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition cursor-pointer ${
                                themeCategoryFilter === cat
                                  ? 'bg-[#0F2D56] text-[#F3E5AB] shadow-xs'
                                  : 'bg-[#FAF9F6] text-[#4A5B78] hover:text-[#0F2D56] border border-[#D4AF37]/30'
                              }`}
                            >
                              {cat.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {themesList.map((t) => (
                          <div
                            key={t.id}
                            className="bg-[#FFFDF9] border border-[#D4AF37]/35 hover:border-[#D4AF37]/70 rounded-2xl p-5 shadow-[0_10px_28px_rgba(15,45,86,0.06)] flex flex-col justify-between transition"
                          >
                            <div>
                              <div className="flex justify-between items-center mb-2.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F2D56] bg-[#F7CBD3]/30 px-2.5 py-0.5 rounded-full border border-[#D4AF37]/35">
                                  {t.category.replace('_', ' ')}
                                </span>
                                <span
                                  className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                                    t.isActive
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {t.isActive ? 'ACTIVE' : 'DISABLED'}
                                </span>
                              </div>
                              <h4 className="font-serif text-base font-bold text-[#0F2D56] mb-1">
                                {t.name}
                              </h4>
                              <p className="text-[11px] font-mono text-[#4A5B78] mb-2">
                                slug: {t.slug}
                              </p>
                              <p className="text-xs text-[#4A5B78] line-clamp-2 mb-4">
                                {t.description || 'Premium interactive invitation theme'}
                              </p>
                            </div>

                            <div className="pt-3 border-t border-[#D4AF37]/20 flex items-center justify-between gap-2">
                              <span className="text-xs text-[#4A5B78]">
                                <strong className="text-[#0F2D56] font-mono">
                                  {formatMinorCurrency(t.priceAmount ?? 0, 'INR')}
                                </strong>{' '}
                                · <strong className="text-[#B58E24]">{t._count?.invitations || 0}</strong>
                              </span>
                              <div className="flex items-center gap-1 flex-wrap justify-end">
                                <button
                                  type="button"
                                  title="Edit Pricing & Promo"
                                  onClick={() => {
                                    const inrP = (t.pricing || []).find(
                                      (p: any) => p.currency === 'INR'
                                    );
                                    setPricingDraft({
                                      themeId: t.id,
                                      name: t.name,
                                      basePriceMinor: String(
                                        inrP?.basePriceMinor ?? t.priceAmount ?? 49900
                                      ),
                                      promoDiscountType: inrP?.promoDiscountType ?? 'NONE',
                                      promoDiscountValue: String(
                                        inrP?.promoDiscountValue ?? 0
                                      ),
                                      isCouponEligible: inrP?.isCouponEligible ?? true,
                                    });
                                  }}
                                  className="p-1.5 bg-[#FAF9F6] hover:bg-[#F3E5AB]/40 text-[#9C7314] border border-[#D4AF37]/40 rounded-lg transition cursor-pointer"
                                >
                                  <IndianRupee className="w-3.5 h-3.5" />
                                </button>
                                <Link
                                  to={`/admin/studio/${t.id}`}
                                  title="Edit in Template Studio"
                                  className="px-2.5 py-1 bg-[#F3E5AB]/50 hover:bg-[#F3E5AB] text-[#0F2D56] border border-[#D4AF37]/45 text-[11px] font-semibold rounded-lg transition inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Studio</span>
                                </Link>
                                <button
                                  type="button"
                                  title="Export JSON Manifest"
                                  onClick={() => void handleExportTheme(t)}
                                  className="p-1.5 bg-[#FAF9F6] hover:bg-white text-[#4A5B78] border border-[#D4AF37]/30 rounded-lg transition cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <Link
                                  to={`/templates/${t.slug}/preview`}
                                  target="_blank"
                                  className="px-2.5 py-1 bg-[#0F2D56] hover:bg-[#1E4276] text-[#FAF9F6] text-[11px] font-semibold rounded-lg transition"
                                >
                                  Preview
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleThemeActive(t.id, t.isActive)}
                                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer border ${
                                    t.isActive
                                      ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  }`}
                                >
                                  {t.isActive ? 'Disable' : 'Enable'}
                                </button>
                                {(!t._count || t._count.invitations === 0) && (
                                  <button
                                    type="button"
                                    title="Delete Template"
                                    onClick={() => handleDeleteTheme(t.id, t.name)}
                                    className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <Suspense
                    fallback={
                      <div className="py-12 text-center text-xs text-[#4A5B78]">
                        Loading module…
                      </div>
                    }
                  >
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
                    {activeTab === 'partners' && <AdminPartnersPanel onNotify={showToast} />}
                    {activeTab === 'cms' && <AdminCmsPanel onNotify={showToast} />}
                    {activeTab === 'settings' && <AdminSettingsPanel onNotify={showToast} />}
                  </Suspense>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Theme Pricing & Promo Modal */}
      {pricingDraft && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pricing and Promo for ${pricingDraft.name}`}
        >
          <form
            onSubmit={handleSaveThemePricing}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <h3 className="font-serif text-lg font-bold text-[#0F2D56]">
                Pricing &amp; Promo — {pricingDraft.name}
              </h3>
              <button
                type="button"
                onClick={() => setPricingDraft(null)}
                aria-label="Close pricing modal"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#4A5B78] hover:text-[#0F2D56] flex items-center justify-center text-sm transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A5B78] mb-1">
                Base Price INR (Paise — e.g. 49900 = ₹499)
              </label>
              <input
                type="number"
                required
                min={0}
                value={pricingDraft.basePriceMinor}
                onChange={(e) =>
                  setPricingDraft({ ...pricingDraft, basePriceMinor: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A5B78] mb-1">
                Template Promo Type
              </label>
              <select
                value={pricingDraft.promoDiscountType}
                onChange={(e) =>
                  setPricingDraft({ ...pricingDraft, promoDiscountType: e.target.value as any })
                }
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56]"
              >
                <option value="NONE">NONE</option>
                <option value="PERCENTAGE">PERCENTAGE (bps)</option>
                <option value="FIXED_AMOUNT">FIXED_AMOUNT (paise)</option>
                <option value="OVERRIDE_PRICE">OVERRIDE_PRICE (paise)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A5B78] mb-1">
                Promo Value
              </label>
              <input
                type="number"
                min={0}
                value={pricingDraft.promoDiscountValue}
                onChange={(e) =>
                  setPricingDraft({ ...pricingDraft, promoDiscountValue: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#0F2D56] font-medium">
              <input
                type="checkbox"
                checked={pricingDraft.isCouponEligible}
                onChange={(e) =>
                  setPricingDraft({ ...pricingDraft, isCouponEligible: e.target.checked })
                }
              />
              Coupon Eligible
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPricingDraft(null)}
                className="px-4 py-2 bg-white border border-[#D4AF37]/35 rounded-full text-xs font-semibold text-[#4A5B78] hover:text-[#0F2D56] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] cursor-pointer"
              >
                Save Pricing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User Modal */}
      {createUserModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add New Platform User"
        >
          <form
            onSubmit={handleCreateUser}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-lg space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#0F2D56]">
                  Add New Platform User
                </h3>
                <p className="text-[11px] text-[#4A5B78]">
                  Provision a Host or granular Staff Admin account
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#4A5B78] hover:text-[#0F2D56] flex items-center justify-center text-sm transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createUserError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {createUserError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  placeholder="e.g. Priya Sharma"
                  value={newUserForm.name}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  maxLength={32}
                  placeholder="+91-9876543210"
                  value={newUserForm.phone}
                  onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="user@example.com"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#4A5B78]">
                  Initial Password * (min 8 chars, upper + lower + number)
                </label>
                <button
                  type="button"
                  onClick={handleGenerateTempPassword}
                  className="text-[11px] font-semibold text-[#B58E24] hover:underline cursor-pointer"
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
                  className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewUserPassword((v) => !v)}
                  className="px-3 py-2 bg-white border border-[#D4AF37]/35 hover:bg-[#FAF9F6] text-[#0F2D56] rounded-xl text-[11px] font-semibold cursor-pointer"
                >
                  {showNewUserPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                  RBAC Role *
                </label>
                <select
                  value={newUserForm.roleKey}
                  onChange={(e) => setNewUserForm({ ...newUserForm, roleKey: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56]"
                >
                  {(rolesList.length > 0
                    ? rolesList.filter((r) => !isPartnerRole(r.key))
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
                <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                  Account Status
                </label>
                <select
                  value={newUserForm.status}
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      status: e.target.value as 'ACTIVE' | 'SUSPENDED',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56]"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A5B78] mb-1">
                Audit Note / Reason
              </label>
              <input
                type="text"
                maxLength={500}
                placeholder="Optional note recorded in AuditLog"
                value={newUserForm.reason}
                onChange={(e) => setNewUserForm({ ...newUserForm, reason: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#0F2D56] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={newUserForm.markEmailVerified}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, markEmailVerified: e.target.checked })
                }
              />
              Mark email as verified immediately
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#D4AF37]/25">
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="px-4 py-2 bg-white border border-[#D4AF37]/35 hover:bg-[#FAF9F6] text-[#4A5B78] rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createUserSubmitting}
                className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] cursor-pointer disabled:opacity-60"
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
          void fetchThemes();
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

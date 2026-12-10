import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatMinorCurrency } from '@invitehub/shared';
import { api } from '../../lib/api';
import ConfirmModal from '../ConfirmModal';

interface Props {
  categorySlug: string;
  onBack: () => void;
  onNotify: (msg: string) => void;
  onOpenInvitations: (categorySlug: string) => void;
  onOpenThemes: (categorySlug: string) => void;
  onOpenCms: () => void;
}

/** Category-level executive & operational workspace (KPIs, moderation, templates, and schema fields). */
export default function AdminCategoryDetailPanel({
  categorySlug,
  onBack,
  onNotify,
  onOpenInvitations,
  onOpenThemes,
  onOpenCms,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<any | null>(null);

  const loadCategoryDetail = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get(`/api/admin/categories/${encodeURIComponent(categorySlug)}`);
      setData(res.data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to load category workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCategoryDetail();
  }, [categorySlug]);

  const handleToggleCategoryActive = async () => {
    if (!data?.category) return;
    try {
      await api.put(`/api/admin/cms/content-types/${data.category.id}`, {
        isActive: !data.category.isActive,
      });
      onNotify(
        `Category "${data.category.name}" ${!data.category.isActive ? 'activated' : 'disabled'}`
      );
      void loadCategoryDetail();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Permission required to update category status');
    }
  };

  const handleToggleInvitationStatus = async (inv: any, nextStatus: string) => {
    try {
      await api.put(`/api/admin/invitations/${inv.id}/toggle-status`, {
        status: nextStatus,
        reason:
          nextStatus === 'TAKEN_DOWN_BY_ADMIN'
            ? `Taken down from ${data.category.name} workspace`
            : undefined,
      });
      onNotify(`Invitation "${inv.title}" updated to ${nextStatus}`);
      void loadCategoryDetail();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to update invitation status');
    }
  };

  const handleArchiveInvitation = (inv: any) => {
    setArchiveTarget(inv);
  };

  const confirmArchiveInvitation = async () => {
    if (!archiveTarget) return;
    const target = archiveTarget;
    setArchiveTarget(null);
    try {
      await api.delete(`/api/admin/invitations/${target.id}`);
      onNotify(`Archived "${target.title}"`);
      void loadCategoryDetail();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to archive invitation');
    }
  };

  const handleToggleThemeActive = async (theme: any) => {
    try {
      await api.put(`/api/admin/themes/${theme.id}/toggle-active`);
      onNotify(`Updated availability for "${theme.name}"`);
      void loadCategoryDetail();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to toggle theme availability');
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center bg-[#FFFDF9] border border-[#D4AF37]/30 rounded-2xl">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-[#D4AF37] border-t-transparent mx-auto mb-3" />
        <p className="text-xs text-[#4A5B78]">Loading {categorySlug} operations...</p>
      </div>
    );
  }

  if (errorMsg || !data?.category) {
    return (
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="px-4 py-1.5 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-full text-xs text-[#0F2D56] font-semibold cursor-pointer"
        >
          ← Back to Overview
        </button>
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
          {errorMsg || 'Category not found.'}
        </div>
      </div>
    );
  }

  const { category, kpis, invitations, themes } = data;

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Header Controls */}
      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#4A5B78]">
            <button onClick={onBack} className="hover:text-[#B58E24] font-medium transition cursor-pointer">
              Overview
            </button>
            <span>/</span>
            <span className="text-[#B58E24] font-semibold">Category Workspace</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-3xl">{category.icon || '✨'}</span>
            <h2 className="text-2xl font-serif font-bold text-[#0F2D56]">{category.name}</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F3E5AB]/55 border border-[#D4AF37]/40 text-[10px] font-mono text-[#8A6410] font-semibold">
              schema v{category.latestSchemaVersion}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                category.isActive
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {category.isActive ? 'ACTIVE VERTICAL' : 'DISABLED'}
            </span>
          </div>
          <p className="text-xs text-[#4A5B78]">
            {category.description || `Manage invitations, templates, revenue, and schema fields for ${category.name}.`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onOpenInvitations(category.slug)}
            className="px-3.5 py-2 bg-white hover:bg-[#FAF9F6] text-[#0F2D56] border border-[#D4AF37]/40 rounded-full text-xs font-semibold transition cursor-pointer"
          >
            All Invitations ({kpis.totalInvitations}) →
          </button>
          <button
            onClick={() => onOpenThemes(category.slug)}
            className="px-3.5 py-2 bg-white hover:bg-[#FAF9F6] text-[#0F2D56] border border-[#D4AF37]/40 rounded-full text-xs font-semibold transition cursor-pointer"
          >
            All Templates ({kpis.totalThemes}) →
          </button>
          <Link
            to="/admin/studio"
            className="px-4 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] shadow-sm transition"
          >
            + New Template
          </Link>
          <button
            onClick={handleToggleCategoryActive}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer border ${
              category.isActive
                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
            }`}
          >
            {category.isActive ? 'Disable Category' : 'Enable Category'}
          </button>
        </div>
      </div>

      {/* Category KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <p className="text-[11px] uppercase tracking-wider text-[#4A5B78] font-semibold">Invitations</p>
          <p className="text-3xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">{kpis.totalInvitations}</p>
          <p className="text-[11px] text-[#8A6410] font-medium mt-1">
            {kpis.publishedInvitations} Published • {kpis.draftInvitations} Draft
          </p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <p className="text-[11px] uppercase tracking-wider text-[#4A5B78] font-semibold">Guests &amp; RSVPs</p>
          <p className="text-3xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">{kpis.totalRsvps}</p>
          <p className="text-[11px] text-emerald-700 font-medium mt-1">
            Across {kpis.totalGuestParties} guest parties
          </p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <p className="text-[11px] uppercase tracking-wider text-[#4A5B78] font-semibold">Category Revenue</p>
          <p className="text-3xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">
            {formatMinorCurrency(kpis.revenueMinor ?? 0, 'INR')}
          </p>
          <p className="text-[11px] text-[#4A5B78] font-medium mt-1">{kpis.paidOrdersCount} paid orders</p>
        </div>
        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <p className="text-[11px] uppercase tracking-wider text-[#4A5B78] font-semibold">Templates</p>
          <p className="text-3xl font-serif font-bold text-[#0F2D56] mt-1 tabular-nums">{kpis.activeThemes}</p>
          <p className="text-[11px] text-[#B58E24] font-medium mt-1">
            {kpis.totalThemes} total assigned
          </p>
        </div>
      </div>

      {/* Category Invitations Moderation Table */}
      <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
        <div className="px-5 py-4 border-b border-[#D4AF37]/25 flex justify-between items-center bg-[#FAF9F6]/60">
          <h3 className="text-sm font-serif font-bold text-[#0F2D56]">
            {category.name} Invitations ({invitations.length})
          </h3>
          <button
            onClick={() => onOpenInvitations(category.slug)}
            className="text-xs text-[#8A6410] font-semibold hover:underline cursor-pointer"
          >
            Open Full Filter View →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[#4A5B78] uppercase text-[10px] tracking-wider border-b border-[#D4AF37]/25">
              <tr>
                <th className="py-3 px-4">Invitation &amp; Slug</th>
                <th className="py-3 px-4">Host</th>
                <th className="py-3 px-4">Theme</th>
                <th className="py-3 px-4">Guests / RSVPs</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF37]/15">
              {invitations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#4A5B78]">
                    No {category.name} invitations created yet.{' '}
                    <button
                      onClick={() => onOpenThemes(category.slug)}
                      className="text-[#8A6410] hover:underline font-semibold ml-1 cursor-pointer"
                    >
                      Inspect {themes.length} {category.name} templates →
                    </button>
                  </td>
                </tr>
              ) : (
                invitations.map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-[#FAF9F6]/80 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0F2D56]">{inv.title}</p>
                      <p className="text-[10px] font-mono text-[#4A5B78]">/i/{inv.slug}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#0F2D56] font-medium">{inv.owner?.name}</p>
                      <p className="text-[10px] font-mono text-[#4A5B78]">{inv.owner?.email}</p>
                    </td>
                    <td className="py-3 px-4 text-[#4A5B78]">{inv.theme?.name}</td>
                    <td className="py-3 px-4 font-mono text-[#8A6410] font-semibold">
                      {inv.guestCount} / {inv.rsvpCount}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          inv.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : inv.status === 'TAKEN_DOWN_BY_ADMIN'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/35'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {inv.status === 'PUBLISHED' ? (
                        <button
                          onClick={() => handleToggleInvitationStatus(inv, 'TAKEN_DOWN_BY_ADMIN')}
                          className="px-2.5 py-1 bg-[#F3E5AB]/60 hover:bg-[#F3E5AB] text-[#8A6410] border border-[#D4AF37]/45 rounded-full text-[10px] font-bold cursor-pointer"
                        >
                          Take Down
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleInvitationStatus(inv, 'PUBLISHED')}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold cursor-pointer"
                        >
                          Publish
                        </button>
                      )}
                      <Link
                        to={`/i/${inv.slug}?preview=admin`}
                        target="_blank"
                        className="inline-block px-2.5 py-1 bg-[#FAF9F6] hover:bg-[#F3E5AB]/40 text-[#0F2D56] border border-[#D4AF37]/35 rounded-full text-[10px] font-semibold"
                      >
                        Preview ↗
                      </Link>
                      <button
                        onClick={() => handleArchiveInvitation(inv)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-full text-[10px] font-bold cursor-pointer"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Templates + Schema Fields Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-serif font-bold text-[#0F2D56]">
              {category.name} Templates ({themes.length})
            </h3>
            <button
              onClick={() => onOpenThemes(category.slug)}
              className="text-xs text-[#8A6410] font-semibold hover:underline cursor-pointer"
            >
              Open in Catalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {themes.map((t: any) => (
              <div key={t.id} className="p-4 bg-[#FAF9F6] border border-[#D4AF37]/30 rounded-xl flex flex-col justify-between gap-3 hover:border-[#D4AF37]/60 transition-colors">
                <div>
                  <div className="flex justify-between items-center gap-2">
                    <h4 className="font-bold text-[#0F2D56] text-sm">{t.name}</h4>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        t.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {t.isActive ? 'ACTIVE' : 'HIDDEN'}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#4A5B78] mt-0.5">
                    {formatMinorCurrency(t.priceAmount ?? 0, 'INR')} • {t._count?.invitations || 0} invites
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/admin/studio/${t.id}`}
                    className="px-3 py-1 bg-[#F3E5AB]/60 hover:bg-[#F3E5AB] text-[#8A6410] border border-[#D4AF37]/45 rounded-full text-[10px] font-bold"
                  >
                    ✏️ Studio
                  </Link>
                  <button
                    onClick={() => handleToggleThemeActive(t)}
                    className="px-3 py-1 bg-white hover:bg-[#F3E5AB]/30 text-[#0F2D56] border border-[#D4AF37]/35 rounded-full text-[10px] font-semibold cursor-pointer"
                  >
                    {t.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-4 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-serif font-bold text-[#0F2D56]">
              Schema Fields
            </h3>
            <button
              onClick={onOpenCms}
              className="text-xs text-[#8A6410] font-semibold hover:underline cursor-pointer"
            >
              Manage in CMS →
            </button>
          </div>
          <div className="divide-y divide-[#D4AF37]/15">
            {(category.fields || []).map((f: any) => (
              <div key={f.id} className="py-2.5 flex justify-between items-center text-xs gap-2">
                <div>
                  <p className="font-mono font-semibold text-[#0F2D56]">{f.key}</p>
                  <p className="text-[11px] text-[#4A5B78]">{f.label}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-[#D4AF37]/35 text-[10px] font-medium text-[#4A5B78]">
                  {f.fieldType}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={archiveTarget !== null}
        title="Archive Invitation"
        message={archiveTarget ? `Archive invitation "${archiveTarget.title}"?` : 'Archive this invitation?'}
        confirmLabel="Archive"
        variant="danger"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void confirmArchiveInvitation()}
      />
    </div>
  );
}


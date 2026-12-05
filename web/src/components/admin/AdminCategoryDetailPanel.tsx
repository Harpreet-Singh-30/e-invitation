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
      <div className="py-16 text-center">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-amber-400 border-t-transparent mx-auto mb-3" />
        <p className="text-xs text-slate-400">Loading {categorySlug} operations...</p>
      </div>
    );
  }

  if (errorMsg || !data?.category) {
    return (
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          ← Back to Overview
        </button>
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          {errorMsg || 'Category not found.'}
        </div>
      </div>
    );
  }

  const { category, kpis, invitations, themes } = data;

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Header Controls */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <button onClick={onBack} className="hover:text-amber-400 transition cursor-pointer">
              Overview
            </button>
            <span>/</span>
            <span className="text-amber-400 font-semibold">Category Workspace</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-3xl">{category.icon || '✨'}</span>
            <h2 className="text-2xl font-black text-white">{category.name}</h2>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-amber-300">
              schema v{category.latestSchemaVersion}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                category.isActive
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {category.isActive ? 'ACTIVE VERTICAL' : 'DISABLED'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {category.description || `Manage invitations, templates, revenue, and schema fields for ${category.name}.`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onOpenInvitations(category.slug)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            All Invitations ({kpis.totalInvitations}) →
          </button>
          <button
            onClick={() => onOpenThemes(category.slug)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            All Templates ({kpis.totalThemes}) →
          </button>
          <Link
            to="/admin/studio"
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition"
          >
            + New Template
          </Link>
          <button
            onClick={handleToggleCategoryActive}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
              category.isActive
                ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            }`}
          >
            {category.isActive ? 'Disable Category' : 'Enable Category'}
          </button>
        </div>
      </div>

      {/* Category KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Invitations</p>
          <p className="text-3xl font-black text-white mt-1">{kpis.totalInvitations}</p>
          <p className="text-[11px] text-amber-400 mt-1">
            {kpis.publishedInvitations} Published • {kpis.draftInvitations} Draft
          </p>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Guests &amp; RSVPs</p>
          <p className="text-3xl font-black text-white mt-1">{kpis.totalRsvps}</p>
          <p className="text-[11px] text-emerald-400 mt-1">
            Across {kpis.totalGuestParties} guest parties
          </p>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Category Revenue</p>
          <p className="text-3xl font-black text-white mt-1">
            {formatMinorCurrency(kpis.revenueMinor ?? 0, 'INR')}
          </p>
          <p className="text-[11px] text-cyan-400 mt-1">{kpis.paidOrdersCount} paid orders</p>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Templates</p>
          <p className="text-3xl font-black text-white mt-1">{kpis.activeThemes}</p>
          <p className="text-[11px] text-fuchsia-400 mt-1">
            {kpis.totalThemes} total assigned
          </p>
        </div>
      </div>

      {/* Category Invitations Moderation Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800 flex justify-between items-center">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            {category.name} Invitations ({invitations.length})
          </h3>
          <button
            onClick={() => onOpenInvitations(category.slug)}
            className="text-xs text-amber-400 hover:underline cursor-pointer"
          >
            Open Full Filter View →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Invitation &amp; Slug</th>
                <th className="py-3 px-4">Host</th>
                <th className="py-3 px-4">Theme</th>
                <th className="py-3 px-4">Guests / RSVPs</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {invitations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No {category.name} invitations created yet.{' '}
                    <button
                      onClick={() => onOpenThemes(category.slug)}
                      className="text-amber-400 hover:underline font-semibold ml-1 cursor-pointer"
                    >
                      Inspect {themes.length} {category.name} templates →
                    </button>
                  </td>
                </tr>
              ) : (
                invitations.map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <p className="font-bold text-white">{inv.title}</p>
                      <p className="text-[10px] font-mono text-slate-400">/i/{inv.slug}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-200">{inv.owner?.name}</p>
                      <p className="text-[10px] font-mono text-slate-400">{inv.owner?.email}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{inv.theme?.name}</td>
                    <td className="py-3 px-4 font-mono text-amber-300">
                      {inv.guestCount} / {inv.rsvpCount}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          inv.status === 'PUBLISHED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : inv.status === 'TAKEN_DOWN_BY_ADMIN'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5">
                      {inv.status === 'PUBLISHED' ? (
                        <button
                          onClick={() => handleToggleInvitationStatus(inv, 'TAKEN_DOWN_BY_ADMIN')}
                          className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded text-[10px] font-bold cursor-pointer"
                        >
                          Take Down
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleInvitationStatus(inv, 'PUBLISHED')}
                          className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded text-[10px] font-bold cursor-pointer"
                        >
                          Publish
                        </button>
                      )}
                      <Link
                        to={`/i/${inv.slug}?preview=admin`}
                        target="_blank"
                        className="inline-block px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px]"
                      >
                        Preview ↗
                      </Link>
                      <button
                        onClick={() => handleArchiveInvitation(inv)}
                        className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded text-[10px] font-bold cursor-pointer"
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
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              {category.name} Templates ({themes.length})
            </h3>
            <button
              onClick={() => onOpenThemes(category.slug)}
              className="text-xs text-amber-400 hover:underline cursor-pointer"
            >
              Open in Catalog →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {themes.map((t: any) => (
              <div key={t.id} className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex flex-col justify-between gap-3">
                <div>
                  <div className="flex justify-between items-center gap-2">
                    <h4 className="font-bold text-white text-sm">{t.name}</h4>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {t.isActive ? 'ACTIVE' : 'HIDDEN'}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {formatMinorCurrency(t.priceAmount ?? 0, 'INR')} • {t._count?.invitations || 0} invites
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/admin/studio/${t.id}`}
                    className="px-2.5 py-1 bg-amber-500/20 text-amber-300 rounded text-[10px] font-semibold"
                  >
                    ✏️ Studio
                  </Link>
                  <button
                    onClick={() => handleToggleThemeActive(t)}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-semibold cursor-pointer"
                  >
                    {t.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Schema Fields
            </h3>
            <button
              onClick={onOpenCms}
              className="text-xs text-amber-400 hover:underline cursor-pointer"
            >
              Manage in CMS →
            </button>
          </div>
          <div className="divide-y divide-slate-800">
            {(category.fields || []).map((f: any) => (
              <div key={f.id} className="py-2 flex justify-between items-center text-xs">
                <div>
                  <p className="font-mono text-amber-300">{f.key}</p>
                  <p className="text-[11px] text-slate-400">{f.label}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">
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


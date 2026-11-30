import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { isAdminRole } from '@invitehub/shared';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { resolveTemplate, resolveDefaultTemplateForCategory } from '../templates/registry';
import { adaptInvitationToTemplateData } from '../templates/adapter';

interface GateState {
  visibilityMode: string;
  mode?: string;
  uiStrings: Record<string, string>;
  message?: string;
}

export default function PublicInvitationView() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const isAdminUser = isAdminRole(user?.role);
  const explicitAdminPreview = isAdminUser && searchParams.get('preview') === 'admin';
  const previewToken = searchParams.get('previewToken');

  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<any>(null);
  const [serverMeta, setServerMeta] = useState<{
    isPreview: boolean;
    previewWatermark?: string | null;
    uiStrings?: Record<string, string>;
    formChallengeToken?: string | null;
    unlockedHousehold?: any;
  }>({ isPreview: false });
  const [isAdminPreview, setIsAdminPreview] = useState(false);
  const [gateRequired, setGateRequired] = useState<GateState | null>(null);
  const [gateSecret, setGateSecret] = useState('');
  const [gateSubmitting, setGateSubmitting] = useState(false);
  const [gateError, setGateError] = useState('');
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [draftInfo, setDraftInfo] = useState<{ title?: string; eventType?: string } | null>(null);

  const loadPublicInvitation = useCallback(async () => {
    if (!slug) return;
    try {
      setLoading(true);
      setErrorStatus(null);
      setErrorMessage('');
      setGateRequired(null);
      setGateError('');
      setIsAdminPreview(false);

      if (explicitAdminPreview) {
        const adminRes = await api.get(`/api/admin/invitations/${encodeURIComponent(slug)}/preview`, {
          withCredentials: true,
        });
        const payload = adminRes.data;
        setInvitation(payload.invitation);
        setServerMeta({
          isPreview: true,
          previewWatermark: payload.previewWatermark || payload.invitation?.previewWatermark || 'Preview – not published',
          uiStrings: payload.uiStrings,
          formChallengeToken: null,
          unlockedHousehold: null,
        });
        setIsAdminPreview(true);
        return;
      }

      try {
        const params = previewToken ? { previewToken } : undefined;
        const res = await api.get(`/api/public/invitations/${encodeURIComponent(slug)}`, {
          params,
          withCredentials: true,
        });
        const payload = res.data || {};
        setInvitation(payload.invitation);
        setServerMeta({
          isPreview: Boolean(payload.isPreview || payload.sandboxed || payload.invitation?.isPreview),
          previewWatermark: payload.previewWatermark ?? payload.invitation?.previewWatermark ?? null,
          uiStrings: payload.uiStrings,
          formChallengeToken: payload.formChallengeToken ?? null,
          unlockedHousehold: payload.unlockedHousehold ?? null,
        });
      } catch (pubErr: any) {
        const pubStatus = pubErr.response?.status;
        if (pubStatus === 401 && pubErr.response?.data?.error === 'GATE_REQUIRED') {
          const data = pubErr.response.data;
          setErrorStatus(401);
          setGateRequired({
            visibilityMode: data.visibilityMode || 'PASSCODE',
            mode: data.mode,
            uiStrings: data.uiStrings || {},
            message: data.message,
          });
          return;
        }
        if (pubStatus === 403 && isAdminUser) {
          const adminRes = await api.get(`/api/admin/invitations/${encodeURIComponent(slug)}/preview`, {
            withCredentials: true,
          });
          const payload = adminRes.data;
          setInvitation(payload.invitation);
          setServerMeta({
            isPreview: true,
            previewWatermark: payload.previewWatermark || payload.invitation?.previewWatermark || 'Preview – not published',
            uiStrings: payload.uiStrings,
            formChallengeToken: null,
            unlockedHousehold: null,
          });
          setIsAdminPreview(true);
          return;
        }
        throw pubErr;
      }
    } catch (err: any) {
      const status = err.response?.status || 500;
      setErrorStatus(status);

      if (status === 403) {
        setDraftInfo({
          title: err.response?.data?.title,
          eventType: err.response?.data?.eventType,
        });
        setErrorMessage(
          err.response?.data?.message ||
            'This celebration website is currently in draft mode and waiting to be published by the host.'
        );
      } else if (status === 410) {
        setDraftInfo({
          title: err.response?.data?.title || 'Invitation Expired',
        });
        setErrorMessage(
          err.response?.data?.message || 'This celebration website has expired and is no longer active.'
        );
      } else if (status === 404) {
        setErrorMessage('We could not find any celebration website associated with this link.');
      } else {
        setErrorMessage(
          err.response?.data?.message || 'Unable to load this invitation website. Please try again later.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [slug, explicitAdminPreview, previewToken, isAdminUser]);

  useEffect(() => {
    if (!slug || authLoading) return;
    void loadPublicInvitation();
  }, [slug, authLoading, loadPublicInvitation]);

  const handleGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!slug || !gateSecret.trim() || gateSubmitting) return;
    setGateSubmitting(true);
    setGateError('');
    try {
      await api.post(
        `/api/public/invitations/${encodeURIComponent(slug)}/gate/verify`,
        { secret: gateSecret.trim() },
        { withCredentials: true }
      );
      setGateSecret('');
      await loadPublicInvitation();
    } catch (err: any) {
      const fallback = gateRequired?.uiStrings?.['gate.error'] || 'Invalid code or password. Please check your invitation details.';
      setGateError(err.response?.data?.message || fallback);
    } finally {
      setGateSubmitting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white px-4">
        <div className="w-16 h-16 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mb-4" />
        <p className="text-amber-200/80 font-serif tracking-widest uppercase text-xs">
          Opening Celebration...
        </p>
      </div>
    );
  }

  if (errorStatus === 401 && gateRequired) {
    const s = gateRequired.uiStrings || {};
    const isCodeGate = gateRequired.mode === 'code_only' || gateRequired.visibilityMode === 'INVITE_CODE';
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center px-4 text-slate-100 relative overflow-hidden"
        style={{
          background: 'radial-gradient(ellipse at 50% 35%, #5d1829, #481220 65%, #2a0912)',
        }}
      >
        <div className="max-w-md w-full bg-[#2a0912]/90 border border-[#C6A56B]/55 rounded-2xl p-8 shadow-2xl text-center">
          <div className="w-14 h-14 mx-auto rounded-full border border-[#C6A56B] flex items-center justify-center text-2xl mb-4 text-[#C6A56B]">
            ✦
          </div>
          <h1 className="text-2xl font-serif text-[#F8F2E7] mb-2">
            {s['gate.title'] || 'Private Celebration'}
          </h1>
          <p className="text-sm text-[#EDE2D0]/85 mb-6 leading-relaxed">
            {isCodeGate
              ? s['gate.subtitle.code'] || 'Enter your household invitation code to unlock this celebration.'
              : s['gate.subtitle.password'] || 'Enter the invitation password provided by your host.'}
          </p>
          <form onSubmit={handleGateSubmit} className="space-y-4">
            <input
              type={isCodeGate ? 'text' : 'password'}
              value={gateSecret}
              onChange={(e) => setGateSecret(e.target.value)}
              placeholder={
                isCodeGate
                  ? s['gate.placeholder.code'] || 'e.g. KAPOOR-04'
                  : s['gate.placeholder.password'] || 'Enter password'
              }
              aria-label={isCodeGate ? 'Invitation Code' : 'Invitation Password'}
              className="w-full px-4 py-3 rounded-lg bg-[#481220] border border-[#C6A56B]/60 text-[#F8F2E7] placeholder:text-[#EDE2D0]/45 focus:outline-none focus:border-[#C6A56B]"
              autoFocus
              required
            />
            {gateError && (
              <p role="alert" className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2">
                {gateError}
              </p>
            )}
            <button
              type="submit"
              disabled={gateSubmitting}
              className="w-full py-3 px-6 rounded bg-gradient-to-b from-[#d6b87e] to-[#b48f55] text-[#2a0912] font-semibold uppercase tracking-widest text-xs border border-[#C6A56B] hover:brightness-110 transition disabled:opacity-60"
            >
              {gateSubmitting ? 'Verifying...' : s['gate.submit'] || 'Unlock Invitation'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (errorStatus === 403 || errorStatus === 410) {
    const isExpired = errorStatus === 410;
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 font-sans text-slate-100 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[450px] bg-gradient-to-b from-amber-500/15 via-rose-500/10 to-transparent blur-3xl pointer-events-none" />

        <div className="max-w-md w-full bg-slate-900/90 border border-amber-500/30 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center relative z-10">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-3xl mb-4">
            {isExpired ? '🕰️' : '⏳'}
          </div>

          <span className="inline-block px-3 py-1 bg-amber-500/10 border border-amber-400/30 text-amber-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-3">
            {isExpired ? 'Invitation Expired' : 'Draft Invitation'}
          </span>

          <h2 className="text-2xl font-serif font-bold text-white mb-2">
            {draftInfo?.title || 'Celebration Invitation'}
          </h2>

          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            {errorMessage}
          </p>

          {!isExpired && (
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl mb-6 text-left text-xs text-slate-400 space-y-1.5">
              <p className="font-semibold text-slate-300">Are you the host?</p>
              <p>Log in to your account, complete the publication checkout, and make your site instantly live for guests.</p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {!isExpired && (
              <Link
                to="/login"
                className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-rose-600 text-slate-950 font-bold rounded-xl text-xs hover:from-amber-400 hover:to-rose-500 transition shadow-lg"
              >
                Host Login &amp; Publish →
              </Link>
            )}
            <Link
              to="/"
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (errorStatus === 404 || errorStatus === 401 || !invitation) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 font-sans text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center shadow-xl">
          <div className="text-5xl mb-4">🔍</div>
          <h2 className="text-xl font-bold text-white mb-2">Invitation Not Found</h2>
          <p className="text-xs text-slate-400 mb-6">
            {errorMessage || 'The link you clicked might be expired, mistyped, or not yet created.'}
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded-xl text-xs transition"
          >
            Explore Celebrations
          </Link>
        </div>
      </div>
    );
  }

  const occasionType = invitation.occasionType || invitation.eventType || invitation.theme?.category || 'wedding';
  const resolvedIsPreview = Boolean(serverMeta.isPreview || invitation.isPreview);

  const templateData = adaptInvitationToTemplateData({
    id: invitation.id,
    slug: invitation.slug || slug,
    title: invitation.title,
    language: invitation.language || undefined,
    timezone: invitation.timezone || invitation.customFieldsJson?.settings?.timezone || undefined,
    themePresetKey: invitation.themePresetKey || undefined,
    visibilityMode: invitation.visibilityMode || undefined,
    rsvpDeadline: invitation.rsvpDeadline || null,
    groomName: invitation.groomName || undefined,
    brideName: invitation.brideName || undefined,
    tagline: invitation.tagline || undefined,
    welcomeMessage: invitation.welcomeMessage || undefined,
    storyContent: invitation.storyContent || undefined,
    familyInfo: invitation.familyInfo || undefined,
    events: invitation.events || [],
    derivedRsvpEventIds: invitation.derivedRsvpEventIds || undefined,
    occasionType,
    heroImageUrl: invitation.heroImageUrl || undefined,
    musicUrl: invitation.musicUrl || undefined,
    customFieldsJson: invitation.customFieldsJson || undefined,
    guestbookWishes: invitation.guestbookWishes || undefined,
    mediaAssets: invitation.mediaAssets || undefined,
    isPreview: resolvedIsPreview,
    previewWatermark: serverMeta.previewWatermark ?? invitation.previewWatermark ?? null,
    platformBrandName: invitation.platformBrandName || undefined,
    unlockedHousehold: serverMeta.unlockedHousehold ?? invitation.unlockedHousehold ?? null,
    formChallengeToken: serverMeta.formChallengeToken ?? null,
    onRefreshPublicData: loadPublicInvitation,
  });

  const occasionFallback = resolveDefaultTemplateForCategory(invitation.occasionType || invitation.eventType);
  const templateComponentId =
    invitation.theme?.templateComponent ||
    invitation.theme?.slug ||
    invitation.theme?.id ||
    occasionFallback;

  const resolved =
    resolveTemplate(templateComponentId) ||
    resolveTemplate(occasionFallback) ||
    resolveTemplate('imperial-burgundy');
  const TemplateComponent = resolved!.component;

  return (
    <div className="min-h-screen w-full bg-neutral-900">
      {isAdminPreview && (
        <div className="sticky top-0 z-50 bg-slate-950/95 border-b border-amber-500/40 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-100 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black uppercase text-[10px] tracking-wider">
              🛡️ Admin Preview Mode
            </span>
            <span className="text-slate-300">
              Status: <strong className="text-amber-300 font-mono">{invitation.status}</strong>
              {invitation.status !== 'PUBLISHED' && ' • Hidden from public guests'}
            </span>
          </div>
          <Link
            to="/admin/dashboard"
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg font-semibold text-[11px]"
          >
            ← Admin Console
          </Link>
        </div>
      )}
      <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
        <TemplateComponent data={templateData} />
      </Suspense>
    </div>
  );
}

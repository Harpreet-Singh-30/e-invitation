import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  CollaboratorRole,
  EntitlementStatus,
  GuestbookStatus,
  InvitationStatus,
  TemplateAvailability,
  VisibilityMode,
} from '@prisma/client';
import {
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  getOccasionSampleData,
  getOccasionThemePresets,
  getUiStrings,
  isAdminRole,
  SUPPORT_WHATSAPP_SETTING_KEY,
  VISIBILITY_TO_TEMPLATE_MAP,
} from '@invitehub/shared';
import { prisma, withDbRetry } from '../lib/prisma';
import {
  generateFormChallengeToken,
  generateGateCookieToken,
  getCandidateCodeHashes,
  hashGuestToken,
  verifyAccessToken,
  verifyFormChallengeToken,
  verifyGateCookieToken,
  verifyPreviewToken,
} from '../lib/jwt';
import {
  handleGlobalSlugEscalation,
  incrementGlobalSlugFailures,
  PgRateLimitStore,
} from '../lib/pgRateLimitStore';
import {
  formatPublicInvitationView,
  PUBLIC_INVITATION_VIEW_INCLUDE,
} from '../modules/common/adminFormatters';
import {
  getBrandingPolicy,
  isInvitationExpired,
} from '../modules/entitlements/quotaService';
import { recordAuditLog } from '../modules/common/audit';
import { isEmailDeliveryConfigured, sendContactInquiryEmail } from '../lib/mailer';

const router = Router();

const gateAndLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (process.env.NODE_ENV === 'test' && req.header('x-test-enforce-ratelimit') !== '1' ? 100 : 12),
  store: new PgRateLimitStore('gateip:'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}:${req.params.slug || ''}`,
  message: {
    error: 'TOO_MANY_ATTEMPTS',
    message: 'Too many verification attempts from this connection. Please wait a few minutes.',
  },
});

const submissionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: (req) => (process.env.NODE_ENV === 'test' && req.header('x-test-enforce-ratelimit') !== '1' ? 200 : 20),
  store: new PgRateLimitStore('subip:'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `submit:${req.ip}:${req.params.slug || ''}`,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many submissions from this connection. Please try again later.',
  },
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: (req) => (process.env.NODE_ENV === 'test' && req.header('x-test-enforce-ratelimit') !== '1' ? 200 : 15),
  store: new PgRateLimitStore('contactip:'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `contact:${req.ip || 'unknown'}`,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many contact inquiries sent from this connection. Please reach us directly on WhatsApp or try again shortly.',
  },
});

const contactInquirySchema = z.object({
  name: z.string().trim().min(2, 'Please share your full name.').max(100, 'Name must be 100 characters or fewer.'),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  phone: z.string().trim().max(32, 'Phone number is too long.').optional().or(z.literal('')),
  occasion: z.string().trim().min(2, 'Please choose an occasion or inquiry topic.').max(60),
  eventDate: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Please tell us a little more about your celebration or question (at least 10 characters).').max(2000),
  website: z.string().max(200).optional(),
});

const submissionGlobalSlugLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: (req) => (process.env.NODE_ENV === 'test' && req.header('x-test-enforce-ratelimit') !== '1' ? 1000 : 120),
  store: new PgRateLimitStore('subslug:'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `submit-slug:${req.params.slug || ''}`,
  message: {
    error: 'RATE_LIMITED',
    message: 'Too many form submissions for this invitation. Please try again later.',
  },
});

export function gateCookieName(invitationId: string): string {
  const shortHash = crypto.createHash('sha256').update(invitationId).digest('hex').slice(0, 12);
  return `ih_gate_${shortHash}`;
}

function setGateCookie(
  res: Response,
  invitation: { id: string; slug: string; visibilityMode: VisibilityMode },
  guestPartyId?: string | null
) {
  const token = generateGateCookieToken({
    invitationId: invitation.id,
    slug: invitation.slug,
    visibilityMode: invitation.visibilityMode,
    guestPartyId: guestPartyId ?? null,
  });
  res.cookie(gateCookieName(invitation.id), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function readAuthenticatedUser(req: Request) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    return verifyAccessToken(header.slice(7));
  } catch {
    return null;
  }
}

function assertNotPreviewRequest(req: Request, res: Response): boolean {
  if (
    req.query.previewToken ||
    req.body?.previewToken ||
    req.query.preview === '1' ||
    req.query.preview === 'draft' ||
    req.query.preview === 'admin' ||
    req.header('x-invitehub-preview') === '1'
  ) {
    res.status(403).json({
      error: 'PREVIEW_MODE_READONLY',
      sandboxed: true,
      message: 'RSVP lookup, RSVP submission, and guestbook posting are disabled in draft preview mode.',
    });
    return false;
  }
  return true;
}

function checkSpamProtections(
  body: Record<string, any>,
  invitationId: string,
  minElapsedMs = 2000
): string | null {
  if (typeof body?._hp === 'string' && body._hp.trim().length > 0) {
    return 'Spam check failed';
  }
  const check = verifyFormChallengeToken(
    typeof body?._formToken === 'string' ? body._formToken : undefined,
    invitationId,
    minElapsedMs
  );
  if (!check.ok) {
    return check.reason;
  }
  return null;
}

async function resolveActivePublishedWithEntitlement(slug: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { slug },
    include: {
      ...PUBLIC_INVITATION_VIEW_INCLUDE,
      collaborators: { select: { userId: true, role: true } },
    },
  });

  if (!invitation || invitation.deletedAt) {
    return { kind: 'NOT_FOUND' as const };
  }

  return { kind: 'FOUND' as const, invitation };
}

async function hasValidPublishedEntitlement(invitation: {
  id: string;
  publishedThemeId: string | null;
  draftThemeId: string;
}): Promise<boolean> {
  const targetThemeId = invitation.publishedThemeId || invitation.draftThemeId;
  const activeEnt = await prisma.invitationEntitlement.findFirst({
    where: {
      invitationId: invitation.id,
      themeId: targetThemeId,
      status: EntitlementStatus.ACTIVE,
    },
    select: { id: true },
  });
  return Boolean(activeEnt);
}

/**
 * GET /api/public/invitations/:slug
 * Public endpoint to fetch live published invitation (enforces PAID entitlement, expiry, and visibility gate),
 * OR serve private watermarked draft preview for owner/co-hosts/admins or valid signed previewToken.
 */
router.get('/invitations/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const found = await resolveActivePublishedWithEntitlement(slug);
    if (found.kind === 'NOT_FOUND') {
      return res.status(404).json({
        error: 'Not found',
        message: 'The requested invitation website could not be found.',
      });
    }

    const invitation = found.invitation;
    const branding = await getBrandingPolicy(prisma);
    const uiStrings = getUiStrings(invitation.language, branding.brandName);
    const previewTokenParam = typeof req.query.previewToken === 'string' ? req.query.previewToken : null;
    const explicitPreview = req.query.preview === '1' || req.query.preview === 'draft' || req.query.preview === 'admin';

    // 1. Signed preview token OR owner / co-host / admin draft preview
    if (previewTokenParam) {
      try {
        const claims = verifyPreviewToken(previewTokenParam);
        if (claims.invitationId !== invitation.id && claims.slug !== invitation.slug) {
          return res.status(403).json({ error: 'INVALID_PREVIEW_TOKEN', message: 'Preview link does not match this invitation.' });
        }
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.json({
          success: true,
          isPreview: true,
          sandboxed: true,
          previewWatermark: uiStrings['preview.watermark'],
          robots: 'noindex, nofollow',
          uiStrings,
          invitation: formatPublicInvitationView(invitation, {
            preferDraftTheme: true,
            isPreview: true,
            previewWatermark: uiStrings['preview.watermark'],
            unlockedAddresses: true,
            brandName: branding.brandName,
          }),
        });
      } catch (err: any) {
        return res.status(401).json({
          error: err?.message || 'INVALID_PREVIEW_TOKEN',
          message: 'This preview link is invalid or has expired.',
        });
      }
    }

    const caller = readAuthenticatedUser(req);
    const isOwnerOrCoHostOrAdmin = Boolean(
      caller &&
        (invitation.userId === caller.userId ||
          invitation.collaborators.some((c) => c.userId === caller.userId) ||
          isAdminRole(caller.role))
    );

    if (explicitPreview || (invitation.status !== InvitationStatus.PUBLISHED && isOwnerOrCoHostOrAdmin)) {
      if (!isOwnerOrCoHostOrAdmin) {
        return res.status(401).json({
          error: 'PREVIEW_AUTH_REQUIRED',
          message: 'Sign in as the invitation owner or provide a valid preview link.',
        });
      }
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.json({
        success: true,
        isPreview: true,
        sandboxed: true,
        previewWatermark: uiStrings['preview.watermark'],
        robots: 'noindex, nofollow',
        uiStrings,
        invitation: formatPublicInvitationView(invitation, {
          preferDraftTheme: invitation.status !== InvitationStatus.PUBLISHED || explicitPreview,
          isPreview: true,
          previewWatermark: uiStrings['preview.watermark'],
          unlockedAddresses: true,
          brandName: branding.brandName,
        }),
      });
    }

    // 2. Enforce strictly PUBLISHED + valid ACTIVE entitlement + not expired
    if (invitation.status === InvitationStatus.EXPIRED || isInvitationExpired(invitation)) {
      return res.status(410).json({
        error: 'INVITATION_EXPIRED',
        message: uiStrings['expired.subtitle'],
        title: uiStrings['expired.title'],
        endedAt: invitation.expiresAt,
        uiStrings,
      });
    }

    if (invitation.status !== InvitationStatus.PUBLISHED) {
      return res.status(403).json({
        error: 'Unpublished',
        message:
          invitation.status === InvitationStatus.SUSPENDED_UNPAID
            ? 'This celebration website is temporarily suspended pending payment verification or dispute resolution.'
            : 'This celebration website is currently in draft mode and has not yet been published by the host.',
        isPublished: false,
        status: invitation.status,
      });
    }

    const validEntitlement = await hasValidPublishedEntitlement(invitation);
    if (!validEntitlement) {
      return res.status(403).json({
        error: 'ENTITLEMENT_INACTIVE',
        message: 'This celebration website does not have an active paid publication license.',
        isPublished: false,
      });
    }

    // 3. Enforce visibility gate (`password` or `code_only`) before returning ANY private content
    const cookieToken = req.cookies?.[gateCookieName(invitation.id)];
    const gateSession = verifyGateCookieToken(cookieToken);
    const hasValidGateCookie = Boolean(gateSession && gateSession.invitationId === invitation.id);

    if (invitation.visibilityMode !== VisibilityMode.PUBLIC_LINK && !hasValidGateCookie) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(401).json({
        error: 'GATE_REQUIRED',
        visibilityMode: invitation.visibilityMode,
        mode: VISIBILITY_TO_TEMPLATE_MAP[invitation.visibilityMode],
        uiStrings,
        message: 'Verification is required to view this invitation.',
      });
    }

    // Pre-hydrate unlocked household info if cookie identifies a GuestParty (e.g. code_only or prior RSVP lookup)
    let unlockedHousehold: any = null;
    if (gateSession?.guestPartyId) {
      const hh = await prisma.guestParty.findFirst({
        where: { id: gateSession.guestPartyId, invitationId: invitation.id },
        include: {
          members: true,
          allowedEvents: { select: { eventId: true } },
          rsvp: { include: { eventAttendance: true } },
        },
      });
      if (hh) {
        unlockedHousehold = {
          id: hh.id,
          householdName: hh.householdName,
          maxGuests: hh.maxGuests,
          members: hh.members,
          invitedEventIds: hh.allowedEvents.map((ae) => ae.eventId),
          existingRsvp: hh.rsvp,
        };
      }
    }

    return res.json({
      success: true,
      uiStrings,
      formChallengeToken: generateFormChallengeToken(invitation.id),
      unlockedHousehold,
      invitation: formatPublicInvitationView(invitation, {
        unlockedAddresses: Boolean(unlockedHousehold),
        brandName: branding.brandName,
      }),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/public/invitations/:slug/gate/verify
 * Verify invitation passcode (`password`) or household code (`code_only`) and set signed HttpOnly cookie.
 */
router.post(
  '/invitations/:slug/gate/verify',
  gateAndLookupLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const { secret, turnstileToken, challengeProof } = z
      .object({
        secret: z.string().trim().min(1).max(128),
        turnstileToken: z.string().optional(),
        challengeProof: z.string().optional(),
      })
      .parse(req.body ?? {});

    const invitation = await prisma.invitation.findFirst({
      where: { slug, status: InvitationStatus.PUBLISHED, deletedAt: null },
      select: {
        id: true,
        slug: true,
        visibilityMode: true,
        passcodeHash: true,
        expiresAt: true,
        status: true,
        publishedThemeId: true,
        draftThemeId: true,
      },
    });

    if (!invitation || isInvitationExpired(invitation) || !(await hasValidPublishedEntitlement(invitation))) {
      return res.status(404).json({ error: 'Not found', message: 'Active invitation not found.' });
    }

    const escalation = await handleGlobalSlugEscalation({
      slug,
      invitationId: invitation.id,
      turnstileToken: turnstileToken || (req.header('cf-turnstile-response') ?? null),
      challengeProof: challengeProof || (req.header('x-challenge-proof') ?? null),
    });
    if (escalation.escalated && !escalation.passed) {
      return res.status(403).json({
        error: 'CHALLENGE_REQUIRED',
        challengeRequired: true,
        message: 'Security verification challenge required due to high activity on this invitation.',
      });
    }

    if (invitation.visibilityMode === VisibilityMode.PUBLIC_LINK) {
      setGateCookie(res, invitation, null);
      return res.json({ success: true, verified: true });
    }

    if (invitation.visibilityMode === VisibilityMode.PASSCODE_PROTECTED) {
      const ok = invitation.passcodeHash ? await bcrypt.compare(secret, invitation.passcodeHash) : false;
      if (!ok) {
        await incrementGlobalSlugFailures(slug);
        return res.status(401).json({ error: 'INVALID_SECRET', message: 'Invalid passcode.' });
      }
      setGateCookie(res, invitation, null);
      return res.json({ success: true, verified: true });
    }

    // GUEST_TOKEN_ONLY (code_only): verify household code across current & rotated pepper versions
    const { hashes } = getCandidateCodeHashes(invitation.id, secret);
    const tokenHash = hashGuestToken(secret);
    const party = await prisma.guestParty.findFirst({
      where: {
        invitationId: invitation.id,
        OR: [{ inviteCodeHash: { in: hashes } }, { tokenHash }],
      },
      select: { id: true, householdName: true },
    });

    if (!party) {
      await incrementGlobalSlugFailures(slug);
      return res.status(401).json({ error: 'INVALID_CODE', message: 'Invalid household invitation code.' });
    }

    await prisma.guestParty.update({
      where: { id: party.id },
      data: {
        linkOpenedAt: new Date(),
        linkOpenCount: { increment: 1 },
      },
    });

    setGateCookie(res, invitation, party.id);
    return res.json({
      success: true,
      verified: true,
      unlockedHouseholdId: party.id,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/public/invitations/:slug/rsvp/lookup
 * Verify household code at RSVP section, return allowed events + unlock private venue addresses across reloads.
 */
router.post(
  '/invitations/:slug/rsvp/lookup',
  gateAndLookupLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!assertNotPreviewRequest(req, res)) return;
    const { slug } = req.params;
    const { code, turnstileToken, challengeProof } = z
      .object({
        code: z.string().trim().min(1).max(128),
        turnstileToken: z.string().optional(),
        challengeProof: z.string().optional(),
      })
      .parse(req.body ?? {});

    const invitation = await prisma.invitation.findFirst({
      where: { slug, status: InvitationStatus.PUBLISHED, deletedAt: null },
      include: { events: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!invitation || isInvitationExpired(invitation) || !(await hasValidPublishedEntitlement(invitation))) {
      return res.status(404).json({ error: 'Not found', message: 'Invitation not found or inactive.' });
    }

    const escalation = await handleGlobalSlugEscalation({
      slug,
      invitationId: invitation.id,
      turnstileToken: turnstileToken || (req.header('cf-turnstile-response') ?? null),
      challengeProof: challengeProof || (req.header('x-challenge-proof') ?? null),
    });
    if (escalation.escalated && !escalation.passed) {
      return res.status(403).json({
        error: 'CHALLENGE_REQUIRED',
        challengeRequired: true,
        message: 'Security verification challenge required due to high activity on this invitation.',
      });
    }

    const { hashes } = getCandidateCodeHashes(invitation.id, code);
    const tokenHash = hashGuestToken(code);
    const party = await prisma.guestParty.findFirst({
      where: {
        invitationId: invitation.id,
        OR: [{ inviteCodeHash: { in: hashes } }, { tokenHash }],
      },
      include: {
        members: true,
        allowedEvents: { select: { eventId: true } },
        rsvp: { include: { eventAttendance: true } },
      },
    });

    if (!party) {
      await incrementGlobalSlugFailures(slug);
      return res.status(404).json({ error: 'HOUSEHOLD_NOT_FOUND', message: 'No household matches that invitation code.' });
    }

    setGateCookie(res, invitation, party.id);

    const unlockedEvents: Record<string, { venueAddress: string | null; mapLink: string | null }> = {};
    for (const ev of invitation.events) {
      if (ev.showEvent !== false) {
        unlockedEvents[ev.id] = {
          venueAddress: ev.venueAddress,
          mapLink: ev.mapLink,
        };
      }
    }

    return res.json({
      success: true,
      household: {
        id: party.id,
        householdName: party.householdName,
        maxGuests: party.maxGuests,
        members: party.members,
        invitedEventIds: party.allowedEvents.map((ae) => ae.eventId),
        existingRsvp: party.rsvp,
      },
      unlockedEvents,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/public/invitations/:slug/rsvp
 * Submit or update RSVP (disabled in draft preview mode; enforced by PG triggers for party & invitation caps).
 */
router.post(
  '/invitations/:slug/rsvp',
  submissionLimiter,
  submissionGlobalSlugLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!assertNotPreviewRequest(req, res)) return;

    const { slug } = req.params;
    const {
      guestName,
      name,
      email,
      phone,
      attending,
      isAttending,
      attendeeCount,
      partySize,
      mealPreference,
      accommodationNeeded,
      customAnswer,
      dietaryRestrictions,
      wishes,
      message,
      code,
      eventAttendance,
    } = req.body;

    const invitation = await prisma.invitation.findFirst({
      where: {
        slug,
        status: InvitationStatus.PUBLISHED,
        deletedAt: null,
      },
      include: { events: true },
    });

    if (!invitation || isInvitationExpired(invitation) || !(await hasValidPublishedEntitlement(invitation))) {
      return res.status(404).json({ error: 'Invitation not found, expired, or inactive' });
    }

    const spamReason = checkSpamProtections(req.body ?? {}, invitation.id);
    if (spamReason) {
      return res.status(400).json({ error: 'SPAM_REJECTED', message: spamReason });
    }

    const effectiveName = String(guestName || name || 'Honored Guest').trim();
    const effectiveAttending =
      attending === 'attending' || attending === true || isAttending === true || isAttending === 'true';
    const effectiveCount = Math.max(1, Number(attendeeCount || partySize || 1));

    const gateSession = verifyGateCookieToken(req.cookies?.[gateCookieName(invitation.id)]);
    let verifiedPartyId = gateSession?.invitationId === invitation.id ? gateSession.guestPartyId ?? null : null;

    if (!verifiedPartyId && typeof code === 'string' && code.trim()) {
      const { hashes } = getCandidateCodeHashes(invitation.id, code);
      const matched = await prisma.guestParty.findFirst({
        where: {
          invitationId: invitation.id,
          OR: [
            { inviteCodeHash: { in: hashes } },
            { tokenHash: hashGuestToken(code.trim()) },
          ],
        },
        select: { id: true },
      });
      verifiedPartyId = matched?.id ?? null;
    }

    if (invitation.visibilityMode === VisibilityMode.GUEST_TOKEN_ONLY && !verifiedPartyId) {
      return res.status(403).json({
        error: 'HOUSEHOLD_CODE_REQUIRED',
        message: 'A valid household invitation code is required to submit an RSVP.',
      });
    }

    const validEventIds = new Set(invitation.events.map((e) => e.id));
    const perEventRows = Array.isArray(eventAttendance)
      ? eventAttendance.filter((ea: any) => ea && typeof ea.eventId === 'string' && validEventIds.has(ea.eventId))
      : [];

    const result = await prisma.$transaction(async (tx) => {
      let party;
      if (verifiedPartyId) {
        party = await tx.guestParty.findUniqueOrThrow({ where: { id: verifiedPartyId } });
      } else {
        party = await tx.guestParty.create({
          data: {
            invitationId: invitation.id,
            householdName: effectiveName,
            tokenHash: hashGuestToken(crypto.randomUUID()),
            email: email || null,
            phone: phone || null,
            maxGuests: effectiveCount,
            source: 'PUBLIC_RSVP',
          },
        });
      }

      const existingRsvp = await tx.rsvpResponse.findUnique({ where: { guestPartyId: party.id } });
      if (existingRsvp && !invitation.allowGuestRsvpEdit) {
        throw new Error('RSVP_EDITS_LOCKED');
      }

      const finalTotal = effectiveAttending ? Math.min(party.maxGuests, effectiveCount) : 0;
      const rsvpPayload = {
        isAttending: effectiveAttending,
        totalAttendingCount: finalTotal,
        mealPreference: mealPreference ? String(mealPreference).slice(0, 80) : null,
        accommodationNeeded: accommodationNeeded === true || accommodationNeeded === 'yes',
        customAnswer: customAnswer ? String(customAnswer).slice(0, 500) : null,
        dietaryNotes: dietaryRestrictions || null,
        wishesMessage: wishes || message || null,
      };

      const rsvp = existingRsvp
        ? await tx.rsvpResponse.update({
            where: { id: existingRsvp.id },
            data: rsvpPayload,
          })
        : await tx.rsvpResponse.create({
            data: {
              invitationId: invitation.id,
              guestPartyId: party.id,
              ...rsvpPayload,
            },
          });

      if (perEventRows.length > 0) {
        await tx.rsvpEventAttendance.deleteMany({ where: { rsvpId: rsvp.id } });
        for (const item of perEventRows) {
          const itemAttending = Boolean(effectiveAttending && item.isAttending);
          const itemCount = itemAttending
            ? Math.min(finalTotal, Math.max(1, Number(item.attendingCount || finalTotal)))
            : 0;
          await tx.rsvpEventAttendance.create({
            data: {
              rsvpId: rsvp.id,
              eventId: item.eventId,
              invitationId: invitation.id,
              isAttending: itemAttending,
              attendingCount: itemCount,
            },
          });
        }
      }

      return { party, rsvp };
    });

    setGateCookie(res, invitation, result.party.id);

    res.status(201).json({
      success: true,
      message: 'Thank you! Your RSVP has been received.',
      rsvp: {
        guestId: result.party.id,
        guestName: result.party.householdName,
        isAttending: result.rsvp.isAttending,
        attendingCount: result.rsvp.totalAttendingCount,
      },
    });
  } catch (error: any) {
    if (error?.message === 'RSVP_EDITS_LOCKED') {
      return res.status(403).json({ error: 'RSVP_EDITS_LOCKED', message: 'RSVP edits are locked by the host.' });
    }
    next(error);
  }
});

/**
 * POST /api/public/invitations/:slug/guestbook
 * Submit a guestbook wish (blocked in draft preview mode; honors allow_guest_wishes & require_approval).
 */
router.post(
  '/invitations/:slug/guestbook',
  submissionLimiter,
  submissionGlobalSlugLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!assertNotPreviewRequest(req, res)) return;

    const { slug } = req.params;
    const body = z
      .object({
        name: z.string().trim().min(1).max(140),
        relation: z.string().trim().max(100).optional().nullable(),
        message: z.string().trim().min(2).max(1000),
      })
      .parse(req.body ?? {});

    const invitation = await prisma.invitation.findFirst({
      where: { slug, status: InvitationStatus.PUBLISHED, deletedAt: null },
      select: {
        id: true,
        slug: true,
        status: true,
        visibilityMode: true,
        expiresAt: true,
        publishedThemeId: true,
        draftThemeId: true,
        language: true,
        customFieldsJson: true,
      },
    });

    if (!invitation || isInvitationExpired(invitation) || !(await hasValidPublishedEntitlement(invitation))) {
      return res.status(404).json({ error: 'Not found', message: 'Invitation not found or inactive.' });
    }

    const spamReason = checkSpamProtections(req.body ?? {}, invitation.id);
    if (spamReason) {
      return res.status(400).json({ error: 'SPAM_REJECTED', message: spamReason });
    }

    if (invitation.visibilityMode !== VisibilityMode.PUBLIC_LINK) {
      const gateSession = verifyGateCookieToken(req.cookies?.[gateCookieName(invitation.id)]);
      if (!gateSession || gateSession.invitationId !== invitation.id) {
        return res.status(401).json({ error: 'GATE_REQUIRED', message: 'Verify access before posting wishes.' });
      }
    }

    const custom = (invitation.customFieldsJson || {}) as Record<string, any>;
    const guestbookCfg = custom.guestbook || {};
    if (guestbookCfg.allow_guest_wishes === false) {
      return res.status(403).json({ error: 'GUESTBOOK_CLOSED', message: 'Guestbook submissions are disabled by the host.' });
    }

    const ipHash = crypto.createHash('sha256').update(req.ip || 'unknown').digest('hex');
    const dedupCutoff = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await prisma.guestbookWish.findFirst({
      where: {
        invitationId: invitation.id,
        ipHash,
        authorName: body.name,
        message: body.message,
        createdAt: { gte: dedupCutoff },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({
        error: 'DUPLICATE_SUBMISSION',
        message: 'You already submitted this message recently.',
      });
    }

    const requireApproval = guestbookCfg.require_approval !== false;
    const status = requireApproval ? GuestbookStatus.PENDING : GuestbookStatus.APPROVED;
    const gateSession = verifyGateCookieToken(req.cookies?.[gateCookieName(invitation.id)]);

    const wish = await prisma.guestbookWish.create({
      data: {
        invitationId: invitation.id,
        guestPartyId: gateSession?.guestPartyId ?? null,
        authorName: body.name,
        relation: body.relation || null,
        message: body.message,
        status,
        ipHash,
      },
    });

    const branding = await getBrandingPolicy(prisma);
    const uiStrings = getUiStrings(invitation.language, branding.brandName);

    return res.status(201).json({
      success: true,
      wish: {
        id: wish.id,
        name: wish.authorName,
        relation: wish.relation,
        message: wish.message,
        status: wish.status,
        createdAt: wish.createdAt,
      },
      message: requireApproval ? uiStrings['guestbook.pendingNotice'] : uiStrings['guestbook.approvedNotice'],
    });
  } catch (error) {
    next(error);
  }
});

const PUBLIC_THEMES_CACHE = new Map<
  string,
  { expiresAt: number; payload: { success: boolean; themes: any[]; total: number; supportWhatsappNumber: string } }
>();
const PUBLIC_THEMES_TTL_MS = 30_000;

export function clearPublicThemesCache(): void {
  PUBLIC_THEMES_CACHE.clear();
}

/**
 * GET /api/public/themes
 * Returns all public catalog themes with server-authored TemplatePricing metadata.
 * Accepts `?mode=gallery` for lightweight listing without bulky schema/default-sample payloads.
 */
router.get('/themes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { category, currency = 'INR', mode } = req.query;
    const isGalleryMode = mode === 'gallery';
    const cur = String(currency).toUpperCase();
    const cacheKey = `${category ? String(category) : 'all'}:${cur}:${isGalleryMode ? 'gallery' : 'full'}`;
    const cached = PUBLIC_THEMES_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60, stale-while-revalidate=300');
      res.json(cached.payload);
      return;
    }

    const where: any = {
      availability: TemplateAvailability.AVAILABLE,
      deletedAt: null,
    };
    if (category && category !== 'all') {
      where.primaryContentType = { slug: String(category) };
    }

    const [themes, whatsappSetting] = await withDbRetry(() =>
      Promise.all([
        prisma.theme.findMany({
          where,
          orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            previewImageUrl: true,
            isFeatured: true,
            designTokensJson: true,
            typographyJson: true,
            features: !isGalleryMode,
            sampleContentJson: true,
            archetype: {
              select: {
                componentKey: true,
                tokenSchemaJson: !isGalleryMode,
              },
            },
            primaryContentType: { select: { slug: true } },
            pricing: {
              where: { currency: cur, isActive: true },
              select: {
                basePriceMinor: true,
                promoDiscountType: true,
                promoDiscountValue: true,
              },
            },
          },
        }),
        prisma.platformSetting.findUnique({
          where: { key: SUPPORT_WHATSAPP_SETTING_KEY },
          select: { valueJson: true },
        }),
      ])
    );

    const rawWhatsapp =
      typeof whatsappSetting?.valueJson === 'string' && whatsappSetting.valueJson.trim()
        ? whatsappSetting.valueJson.trim()
        : DEFAULT_SUPPORT_WHATSAPP_NUMBER;

    const mappedThemes = themes.map((t) => {
      const pr = t.pricing[0];
      const catSlug = t.primaryContentType?.slug || 'other';
      const existingSample = (t.sampleContentJson && typeof t.sampleContentJson === 'object'
        ? t.sampleContentJson
        : {}) as Record<string, any>;
      const hasCustomSample = Object.keys(existingSample).length > 0;

      if (isGalleryMode) {
        return {
          id: t.id,
          name: t.name,
          slug: t.slug,
          category: catSlug,
          description: t.description,
          templateComponent: t.archetype.componentKey,
          previewImageUrl: t.previewImageUrl,
          priceTier: 'paid',
          priceAmount: pr?.basePriceMinor ?? 0,
          currency: cur,
          promoDiscountType: pr?.promoDiscountType ?? 'NONE',
          promoDiscountValue: pr?.promoDiscountValue ?? 0,
          isFeatured: t.isFeatured,
          defaultColors: t.designTokensJson,
          defaultFonts: t.typographyJson,
          ...(hasCustomSample ? { sampleData: existingSample } : {}),
        };
      }

      const fallbackSample = catSlug !== 'wedding' ? getOccasionSampleData(catSlug, t.slug) : null;
      const mergedSample = hasCustomSample
        ? existingSample
        : fallbackSample
        ? { ...fallbackSample.customFields, events: fallbackSample.events, guestbookWishes: fallbackSample.wishes }
        : existingSample;
      const rawSchema = ((t.archetype.tokenSchemaJson as Record<string, any>) || {});
      const tokenSchema =
        catSlug !== 'wedding'
          ? { ...rawSchema, presets: getOccasionThemePresets(catSlug, t.slug) }
          : rawSchema;
      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        category: catSlug,
        description: t.description,
        templateComponent: t.archetype.componentKey,
        previewImageUrl: t.previewImageUrl,
        priceTier: 'paid',
        priceAmount: pr?.basePriceMinor ?? 0,
        currency: cur,
        promoDiscountType: pr?.promoDiscountType ?? 'NONE',
        promoDiscountValue: pr?.promoDiscountValue ?? 0,
        isFeatured: t.isFeatured,
        defaultColors: t.designTokensJson,
        tokenSchema,
        defaultFonts: t.typographyJson,
        features: t.features,
        sampleData: mergedSample,
      };
    });

    const payload = {
      success: true,
      themes: mappedThemes,
      total: mappedThemes.length,
      supportWhatsappNumber: rawWhatsapp,
    };
    PUBLIC_THEMES_CACHE.set(cacheKey, { expiresAt: Date.now() + PUBLIC_THEMES_TTL_MS, payload });

    res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60, stale-while-revalidate=300');
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/public/site-config
 * Returns live runtime configuration for public browsing pages (support WhatsApp number, etc.).
 * Uses no-store caching so Admin setting updates take effect immediately.
 */
router.get('/site-config', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const whatsappSetting = await withDbRetry(() =>
      prisma.platformSetting.findUnique({
        where: { key: SUPPORT_WHATSAPP_SETTING_KEY },
        select: { valueJson: true },
      })
    );
    const supportWhatsappNumber =
      typeof whatsappSetting?.valueJson === 'string' && whatsappSetting.valueJson.trim()
        ? whatsappSetting.valueJson.trim()
        : DEFAULT_SUPPORT_WHATSAPP_NUMBER;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      supportWhatsappNumber,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/public/contact
 * Persists a validated public concierge contact inquiry to AuditLog and optionally
 * sends an email alert to studio staff when SMTP credentials are configured.
 */
router.post('/contact', contactLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = contactInquirySchema.safeParse(req.body || {});
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: firstIssue?.message || 'Please check the contact form fields.',
        fields: parsed.error.flatten().fieldErrors,
      });
    }

    const whatsappSetting = await withDbRetry(() =>
      prisma.platformSetting.findUnique({
        where: { key: SUPPORT_WHATSAPP_SETTING_KEY },
        select: { valueJson: true },
      })
    );
    const supportWhatsappNumber =
      typeof whatsappSetting?.valueJson === 'string' && whatsappSetting.valueJson.trim()
        ? whatsappSetting.valueJson.trim()
        : DEFAULT_SUPPORT_WHATSAPP_NUMBER;

    const referenceId = `TIS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Honeypot check: silently accept automated bot noise without persisting or emailing
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return res.status(201).json({
        success: true,
        referenceId,
        emailSent: false,
        supportWhatsappNumber,
        message: 'Thank you for contacting The Invite Studio. Our support team has received your message.',
      });
    }

    const cleanName = parsed.data.name;
    const cleanEmail = parsed.data.email.toLowerCase();
    const cleanPhone = parsed.data.phone?.trim() || undefined;
    const cleanOccasion = parsed.data.occasion;
    const cleanEventDate = parsed.data.eventDate?.trim() || undefined;
    const cleanMessage = parsed.data.message;

    await recordAuditLog(prisma, {
      req,
      actorEmailSnapshot: cleanEmail,
      action: 'PUBLIC_CONTACT_INQUIRY',
      resourceType: 'ContactInquiry',
      reason: `${cleanOccasion}${cleanEventDate ? ` · ${cleanEventDate}` : ''}`,
      afterJson: {
        referenceId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone || null,
        occasion: cleanOccasion,
        eventDate: cleanEventDate || null,
        message: cleanMessage,
      },
    });

    let emailSent = false;
    const conciergeRecipient =
      process.env.CONTACT_RECEIVER_EMAIL?.trim() ||
      process.env.SMTP_USER?.trim() ||
      '';

    if (isEmailDeliveryConfigured() && conciergeRecipient) {
      try {
        const result = await sendContactInquiryEmail({
          to: conciergeRecipient,
          referenceId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          occasion: cleanOccasion,
          eventDate: cleanEventDate,
          message: cleanMessage,
        });
        emailSent = result.delivered;
      } catch (mailErr) {
        console.warn('[Contact Inquiry] Concierge email delivery failed gracefully:', mailErr);
      }
    }

    return res.status(201).json({
      success: true,
      referenceId,
      emailSent,
      supportWhatsappNumber,
      message: 'Thank you for reaching out to The Invite Studio. Our studio support team has received your message.',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/public/themes/:slug
 * Returns a specific public theme by slug or id.
 */
router.get('/themes/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);

    const theme = await prisma.theme.findFirst({
      where: {
        OR: [...(uuidLike ? [{ id: slug }] : []), { slug }],
        availability: TemplateAvailability.AVAILABLE,
        deletedAt: null,
      },
      include: {
        archetype: { select: { componentKey: true, tokenSchemaJson: true } },
        primaryContentType: { select: { slug: true, name: true } },
        pricing: { where: { isActive: true } },
      },
    });

    if (!theme) {
      return res.status(404).json({ error: 'Theme not found' });
    }

    const inr = theme.pricing.find((p) => p.currency === 'INR') || theme.pricing[0];
    const catSlug = theme.primaryContentType?.slug || 'other';
    const existingSample = (theme.sampleContentJson && typeof theme.sampleContentJson === 'object'
      ? theme.sampleContentJson
      : {}) as Record<string, any>;
    const fallbackSample = catSlug !== 'wedding' ? getOccasionSampleData(catSlug, theme.slug) : null;
    const mergedSample =
      Object.keys(existingSample).length > 0
        ? existingSample
        : fallbackSample
        ? { ...fallbackSample.customFields, events: fallbackSample.events, guestbookWishes: fallbackSample.wishes }
        : existingSample;
    const rawSchema = ((theme.archetype.tokenSchemaJson as Record<string, any>) || {});
    const tokenSchema =
      catSlug !== 'wedding'
        ? { ...rawSchema, presets: getOccasionThemePresets(catSlug, theme.slug) }
        : rawSchema;

    res.json({
      success: true,
      theme: {
        id: theme.id,
        name: theme.name,
        slug: theme.slug,
        category: catSlug,
        description: theme.description,
        templateComponent: theme.archetype.componentKey,
        previewImageUrl: theme.previewImageUrl,
        priceTier: 'paid',
        priceAmount: inr?.basePriceMinor ?? 0,
        currency: inr?.currency ?? 'INR',
        defaultColors: theme.designTokensJson,
        tokenSchema,
        defaultFonts: theme.typographyJson,
        features: theme.features,
        sampleData: mergedSample,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

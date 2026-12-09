import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { CollaboratorRole, GuestbookStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireHostAccess } from '../middleware/auth';
import {
  decryptHouseholdCode,
  encryptHouseholdCode,
  generateGuestToken,
  getCandidateCodeHashes,
  hashGuestToken,
} from '../lib/jwt';
import { getQuotas } from '../modules/entitlements/quotaService';
import { DomainError } from '../modules/common/errors';

const router = Router();

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Generate a readable 8-character Crockford Base32 household code (`XXXX-XXXX`, 40 bits). */
export function generateHouseholdCode(): string {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += CROCKFORD_ALPHABET[bytes[i] % CROCKFORD_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/** Prevent CSV formula injection in Excel/Google Sheets exports. */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function assertHostAccess(invitationId: string, userId: string, requireEditor = true) {
  const invitation = await prisma.invitation.findFirst({
    where: {
      id: invitationId,
      deletedAt: null,
      OR: [
        { userId },
        {
          collaborators: {
            some: requireEditor
              ? { userId, role: CollaboratorRole.CO_HOST_EDITOR }
              : { userId },
          },
        },
      ],
    },
    include: {
      events: { orderBy: { orderIndex: 'asc' } },
      _count: { select: { guestParties: true } },
    },
  });
  if (!invitation) {
    throw new DomainError(404, 'NOT_FOUND', 'Invitation not found or access denied');
  }
  return invitation;
}

const guestPartyInputSchema = z.object({
  householdName: z.string().trim().min(1).max(160),
  maxGuests: z.number().int().min(1).max(20).default(1),
  email: z.string().trim().email().or(z.literal('')).optional().nullable(),
  phone: z.string().trim().max(32).optional().nullable(),
  customCode: z.string().trim().min(6).max(24).regex(/^[A-Za-z0-9-]+$/).optional().nullable(),
  invitedEventIds: z.array(z.string().uuid()).optional(),
  members: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(140),
        relationship: z.string().trim().max(64).optional().nullable(),
        ageGroup: z.string().trim().max(32).optional().nullable(),
      })
    )
    .max(20)
    .optional(),
});

/** GET /api/host/invitations/:id/guests — List guest households with RSVP status. */
router.get('/:id/guests', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, false);
    const parties = await prisma.guestParty.findMany({
      where: { invitationId: invitation.id },
      orderBy: { createdAt: 'desc' },
      include: {
        members: true,
        allowedEvents: { select: { eventId: true } },
        rsvp: { include: { eventAttendance: true } },
      },
    });
    res.json({
      success: true,
      guests: parties.map((p) => ({
        id: p.id,
        householdName: p.householdName,
        plainCode: decryptHouseholdCode(p.inviteCodeEncrypted),
        maxGuests: p.maxGuests,
        email: p.email,
        phone: p.phone,
        source: p.source,
        members: p.members,
        invitedEventIds: p.allowedEvents.map((ae) => ae.eventId),
        rsvp: p.rsvp,
        createdAt: p.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/** POST /api/host/invitations/:id/guests — Add a household with code & magic link token. */
router.post('/:id/guests', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, true);
    const quotas = await getQuotas(prisma, invitation);
    if (invitation._count.guestParties >= quotas.maxGuestParties) {
      return res.status(422).json({
        error: 'QUOTA_EXCEEDED',
        message: `Maximum ${quotas.maxGuestParties} households allowed per invitation.`,
      });
    }

    const body = guestPartyInputSchema.parse(req.body);
    const plainCode = (body.customCode || generateHouseholdCode()).toUpperCase();
    const rawMagicToken = generateGuestToken();
    const { hashes, keyVersion } = getCandidateCodeHashes(invitation.id, plainCode);
    const codeHash = hashes[0];

    const validEventIds = new Set(invitation.events.map((e) => e.id));
    const eventAccessIds = (body.invitedEventIds || invitation.events.map((e) => e.id)).filter((eid) =>
      validEventIds.has(eid)
    );

    const created = await prisma.guestParty.create({
      data: {
        invitationId: invitation.id,
        householdName: body.householdName,
        tokenHash: hashGuestToken(rawMagicToken),
        inviteCodeHash: codeHash,
        inviteCodeEncrypted: encryptHouseholdCode(plainCode),
        keyVersion,
        maxGuests: body.maxGuests,
        email: body.email || null,
        phone: body.phone || null,
        source: 'HOST_MANUAL',
        ...(body.members?.length
          ? {
              members: {
                create: body.members.slice(0, body.maxGuests).map((m) => ({
                  name: m.name,
                  relationship: m.relationship || null,
                  ageGroup: m.ageGroup || null,
                })),
              },
            }
          : {}),
        ...(eventAccessIds.length
          ? {
              allowedEvents: {
                create: eventAccessIds.map((eventId) => ({
                  eventId,
                })),
              },
            }
          : {}),
      },
      include: { members: true, allowedEvents: true },
    });

    res.status(201).json({
      success: true,
      guest: created,
      plainCode,
      magicLink: `/i/${invitation.slug}?guest=${rawMagicToken}`,
    });
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/host/invitations/:id/guests/:guestId — Remove a household party. */
router.delete('/:id/guests/:guestId', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, true);
    const deleted = await prisma.guestParty.deleteMany({
      where: { id: req.params.guestId, invitationId: invitation.id },
    });
    if (deleted.count === 0) {
      return res.status(404).json({ error: 'GUEST_NOT_FOUND', message: 'Guest party not found' });
    }
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

/** GET /api/host/invitations/:id/rsvps — Owner RSVP dashboard analytics & responses. */
router.get('/:id/rsvps', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, false);
    const [parties, responses] = await Promise.all([
      prisma.guestParty.findMany({
        where: { invitationId: invitation.id },
        include: { rsvp: { include: { eventAttendance: true } }, members: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.rsvpResponse.findMany({
        where: { invitationId: invitation.id },
        include: { eventAttendance: true, guestParty: true },
        orderBy: { respondedAt: 'desc' },
      }),
    ]);

    const attendingHeads = responses
      .filter((r) => r.isAttending)
      .reduce((sum, r) => sum + r.totalAttendingCount, 0);

    res.json({
      success: true,
      summary: {
        totalHouseholds: parties.length,
        respondedHouseholds: responses.length,
        pendingHouseholds: Math.max(0, parties.length - responses.length),
        attendingHouseholds: responses.filter((r) => r.isAttending).length,
        declinedHouseholds: responses.filter((r) => !r.isAttending).length,
        attendingHeads,
        accommodationRequests: responses.filter((r) => r.accommodationNeeded).length,
      },
      responses,
    });
  } catch (error) {
    next(error);
  }
});

/** GET /api/host/invitations/:id/rsvps/export — Safe UTF-8 CSV download of responses. */
router.get('/:id/rsvps/export', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, false);
    const parties = await prisma.guestParty.findMany({
      where: { invitationId: invitation.id },
      include: { rsvp: { include: { eventAttendance: true } } },
      orderBy: { householdName: 'asc' },
    });

    const eventHeaders = invitation.events.map((e) => `${e.name} (Count)`);
    const headerRow = [
      'Household Name',
      'Email',
      'Phone',
      'Max Guests',
      'RSVP Status',
      'Attending Count',
      'Meal Preference',
      'Accommodation Needed',
      'Custom Answer',
      'Dietary Notes',
      'Wishes',
      ...eventHeaders,
    ]
      .map(escapeCsvCell)
      .join(',');

    const dataRows = parties.map((p) => {
      const r = p.rsvp;
      const status = !r ? 'Pending' : r.isAttending ? 'Attending' : 'Declined';
      const eventCells = invitation.events.map((ev) => {
        const ea = r?.eventAttendance.find((a) => a.eventId === ev.id);
        return ea ? (ea.isAttending ? String(ea.attendingCount) : '0 (No)') : '-';
      });
      return [
        p.householdName,
        p.email ?? '',
        p.phone ?? '',
        p.maxGuests,
        status,
        r ? r.totalAttendingCount : 0,
        r?.mealPreference ?? '',
        r ? (r.accommodationNeeded ? 'Yes' : 'No') : '',
        r?.customAnswer ?? '',
        r?.dietaryNotes ?? '',
        r?.wishesMessage ?? '',
        ...eventCells,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = `\uFEFF${[headerRow, ...dataRows].join('\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${invitation.slug}-rsvps.csv"`);
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

/** GET /api/host/invitations/:id/guestbook — Moderation queue for wishes. */
router.get('/:id/guestbook', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, false);
    const wishes = await prisma.guestbookWish.findMany({
      where: { invitationId: invitation.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, wishes });
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/host/invitations/:id/guestbook/:wishId — Approve or reject a wish. */
router.patch('/:id/guestbook/:wishId', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, true);
    const { status } = z.object({ status: z.nativeEnum(GuestbookStatus) }).parse(req.body);
    const existing = await prisma.guestbookWish.findFirst({
      where: { id: req.params.wishId, invitationId: invitation.id },
    });
    if (!existing) {
      return res.status(404).json({ error: 'WISH_NOT_FOUND', message: 'Wish not found' });
    }
    const updated = await prisma.guestbookWish.update({
      where: { id: existing.id },
      data: {
        status,
        moderatedById: req.user!.userId,
        moderatedAt: new Date(),
      },
    });
    res.json({ success: true, wish: updated });
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/host/invitations/:id/guestbook/:wishId — Delete a wish. */
router.delete('/:id/guestbook/:wishId', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await assertHostAccess(req.params.id, req.user!.userId, true);
    const deleted = await prisma.guestbookWish.deleteMany({
      where: { id: req.params.wishId, invitationId: invitation.id },
    });
    if (deleted.count === 0) {
      return res.status(404).json({ error: 'WISH_NOT_FOUND', message: 'Wish not found' });
    }
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;


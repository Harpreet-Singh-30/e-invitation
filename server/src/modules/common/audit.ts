import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import type { DbClient } from './locks';

export interface AuditLogInput {
  req?: Request;
  actorUserId?: string | null;
  actorEmailSnapshot?: string | null;
  actorRoleKey?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  reason?: string | null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Append an immutable `AuditLog` entry inside an active transaction or standalone Prisma call.
 * Safely omits non-UUID `resourceId` values to preserve PostgreSQL UUID column compatibility.
 */
export async function recordAuditLog(db: DbClient, input: AuditLogInput): Promise<void> {
  const actorUserId = input.actorUserId ?? input.req?.user?.userId ?? null;
  const actorEmailSnapshot = input.actorEmailSnapshot ?? input.req?.user?.email ?? null;
  const actorRoleKey = input.actorRoleKey ?? input.req?.user?.role ?? null;
  const validResourceId =
    input.resourceId && UUID_REGEX.test(input.resourceId) ? input.resourceId : null;

  const forwarded = input.req?.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]?.trim()
      : input.req?.ip;

  await db.auditLog.create({
    data: {
      actorUserId,
      actorEmailSnapshot: actorEmailSnapshot ? actorEmailSnapshot.slice(0, 255) : null,
      actorRoleKey: actorRoleKey ? actorRoleKey.slice(0, 64) : null,
      action: input.action.slice(0, 100),
      resourceType: input.resourceType.slice(0, 64),
      resourceId: validResourceId,
      beforeJson:
        input.beforeJson !== undefined ? (input.beforeJson as Prisma.InputJsonValue) : Prisma.JsonNull,
      afterJson:
        input.afterJson !== undefined ? (input.afterJson as Prisma.InputJsonValue) : Prisma.JsonNull,
      reason: input.reason ?? null,
      ipAddress: rawIp ? String(rawIp).slice(0, 64) : null,
      userAgent: input.req?.get('user-agent') ?? null,
    },
  });
}


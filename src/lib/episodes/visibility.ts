import type { Prisma } from "@prisma/client";
import { STRICT_APPROVED_EMAILS } from "@/lib/auth/config";
import { prisma } from "@/lib/db";

const sharedOperatorCache = new Map<string, boolean>();

function isStrictApprovedOperatorEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (STRICT_APPROVED_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

/**
 * Synchronously warm the operator cache when `currentUser()` / `createSession()`
 * resolves an authenticated user from the strict 2-email allowlist.
 */
export function registerSharedOperator(userId: string, email: string | null | undefined): void {
  if (!userId) return;
  if (isStrictApprovedOperatorEmail(email)) {
    sharedOperatorCache.set(userId, true);
  }
}

/**
 * Returns true ONLY for the two strict approved workspace operator emails
 * (`vims2023@gmail.com` and `01day01k@gmail.com`). Synthetic test accounts
 * (`@example.test`, random IDs) return false so multi-user isolation tests keep
 * their exact per-account boundaries.
 */
export async function isSharedWorkspaceOperator(userId: string): Promise<boolean> {
  if (!userId) return false;
  const cached = sharedOperatorCache.get(userId);
  if (cached !== undefined) return cached;
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    const ok = isStrictApprovedOperatorEmail(user?.email);
    sharedOperatorCache.set(userId, ok);
    return ok;
  } catch {
    return false;
  }
}

export function visibleTo(userId: string): { OR?: Array<{ userId: string | null }> } {
  if (sharedOperatorCache.get(userId) === true) {
    return {};
  }
  return { OR: [{ userId }, { userId: null }] } satisfies Prisma.EpisodeWhereInput;
}

/** The row shape the rule needs: anything with a nullable owner. */
export interface OwnedRow {
  userId: string | null;
}

export function canSee<T extends OwnedRow>(row: T | null | undefined, userId: string): row is T {
  if (!row) return false;
  if (sharedOperatorCache.get(userId) === true) return true;
  return row.userId === null || row.userId === userId;
}

export async function strictEpisodeWhere(userId: string): Promise<{ userId?: string }> {
  if (await isSharedWorkspaceOperator(userId)) return {};
  return { userId };
}

export async function strictScheduleWhere(userId: string): Promise<{ userId?: string }> {
  if (await isSharedWorkspaceOperator(userId)) return {};
  return { userId };
}

export async function ownsForPublish(row: OwnedRow, userId: string): Promise<boolean> {
  if (row.userId === userId) return true;
  return isSharedWorkspaceOperator(userId);
}

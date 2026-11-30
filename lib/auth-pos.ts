import { redirect } from "next/navigation";
import { getSession, type SessionUser } from "@/lib/auth";

/** Every role that may use the counter (POS) screens. */
export const POS_ROLES = [
  "DISPENSER",
  "CASHIER",
  "PHARMACIST",
  "ADMIN",
] as const;

export type PosRole = (typeof POS_ROLES)[number];

export type PosSession = SessionUser & { role: PosRole };

export function isPosRole(role: string): role is PosRole {
  return (POS_ROLES as readonly string[]).includes(role);
}

/**
 * Non-redirecting guard for server actions: returns null instead of throwing
 * so an action can answer with a plain error object.
 */
export async function getPosStaff(
  allowed: readonly PosRole[]
): Promise<PosSession | null> {
  const session = await getSession();
  if (!session || !isPosRole(session.role)) return null;
  if (!allowed.includes(session.role)) return null;
  return session as PosSession;
}

/** Page/layout guard: sends signed-out users to login and customers home. */
export async function requirePosStaff(): Promise<PosSession> {
  const session = await getSession();
  if (!session) redirect("/login?redirect=/pos");
  if (!isPosRole(session.role)) redirect("/");
  return session as PosSession;
}

/** Page/layout guard for a specific counter role. */
export async function requireRole(
  allowed: readonly PosRole[]
): Promise<PosSession> {
  const session = await requirePosStaff();
  if (!allowed.includes(session.role)) redirect("/pos");
  return session;
}

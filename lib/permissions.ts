import { redirect } from "next/navigation";
import { getSession, type SessionUser } from "@/lib/auth";
import { can, type Capability } from "@/lib/permissions-shared";

export {
  CAPABILITIES,
  can,
  capabilitiesFor,
  type Capability,
} from "@/lib/permissions-shared";

/** Page guard: redirects rather than throwing so layouts stay simple. */
export async function requirePage(capability: Capability): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect(`/login?redirect=/admin`);
  if (!can(session.role, capability)) {
    redirect(`/admin?denied=${encodeURIComponent(capability)}`);
  }
  return session;
}

/** Action guard: returns null instead of redirecting. */
export async function authorize(
  capability: Capability
): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session || !can(session.role, capability)) return null;
  return session;
}

export const PERMISSION_ERROR = "You do not have permission to do that.";

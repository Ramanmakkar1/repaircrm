import { cookies } from "next/headers";

/**
 * Legacy helper retained for compatibility with public entry routes.
 * The live demo now runs completely self-contained inside `/demo` with zero
 * database login or writes, so normal signed-in sessions are never treated as
 * demo sessions.
 */
export const DEMO_VISIT_COOKIE = "rh_demo_visit";

export async function isDemoSession(
  session: { shopId?: string } | null | undefined,
): Promise<boolean> {
  if (!session?.shopId) return false;

  try {
    const jar = await cookies();
    return jar.get(DEMO_VISIT_COOKIE)?.value === session.shopId;
  } catch {
    return false;
  }
}

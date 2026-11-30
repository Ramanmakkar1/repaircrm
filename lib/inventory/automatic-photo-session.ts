import { getSession, passwordVersion } from "@/lib/auth";
import { appOrigin } from "@/lib/comms/config";
import { db } from "@/lib/db";

function requestHostOrigin(request: Request, fallbackProtocol: string): string | null {
  const rawHost = (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))?.split(",")[0]?.trim();
  if (!rawHost) return null;
  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const protocol = rawProto === "http" || rawProto === "https" ? `${rawProto}:` : fallbackProtocol;
  try {
    const parsed = new URL(`${protocol}//${rawHost}`);
    return parsed.host === rawHost ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function automaticPhotoSameOrigin(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const requestUrl = new URL(request.url);
  if (origin === appOrigin(request.url) || origin === requestUrl.origin) return true;
  const hostOrigin = requestHostOrigin(request, requestUrl.protocol);
  return hostOrigin !== null && origin === hostOrigin;
}

export async function automaticPhotoSession() {
  const session = await getSession();
  if (!session) return null;
  const account = await db.user.findFirst({
    where: { id: session.userId, shopId: session.shopId },
    select: { active: true, passwordChangedAt: true, mustChangePassword: true },
  });
  if (!account?.active || account.mustChangePassword || (session.pv ?? 0) < passwordVersion(account.passwordChangedAt)) return null;
  return session;
}

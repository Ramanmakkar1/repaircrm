import { signOutCurrentUser } from "@/lib/auth";

/**
 * Sign-out endpoint. Works as a plain link (<a href="/logout">) or a form POST.
 * The session cookie is cleared, then we bounce to /login.
 *
 * The redirect is RELATIVE (`Location: /login`): the browser resolves it
 * against the address it actually used, so it lands on the public domain
 * behind nginx (without trusting a Host header) and on the same port in
 * development. An absolute APP_URL redirect sent every worktree on another
 * port (3027…) to APP_URL's port (3020); with nothing running there, the
 * service worker showed "No internet right now".
 */
async function signOut() {
  await signOutCurrentUser();
  // 303 so a POST turns into a GET on /login.
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}

export async function GET() {
  return signOut();
}

export async function POST() {
  return signOut();
}

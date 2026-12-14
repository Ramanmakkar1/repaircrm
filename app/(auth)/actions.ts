"use server";

import { redirect } from "next/navigation";

import { login, signOutCurrentUser, signup } from "@/lib/auth";
import { HOME_PATH } from "@/lib/prefs";

export type AuthFormState =
  | {
      error?: string;
      shopDeletionPending?: boolean;
      /** What was typed (never the password), so a refused form comes back filled in. */
      values?: Record<string, string>;
    }
  | undefined;

function safeRedirectTarget(value: FormDataEntryValue | null): string {
  const target = typeof value === "string" ? value : "";
  // Only allow same-origin, non-protocol-relative paths.
  return target.startsWith("/") && !target.startsWith("//") ? target : HOME_PATH;
}

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const target = safeRedirectTarget(formData.get("redirectTo"));

  const result = await login(
    String(formData.get("email") ?? ""),
    String(formData.get("password") ?? "")
  );

  if (result.status === "error") return { error: result.error, values: { email: String(formData.get("email") ?? "") } };
  if (result.status === "shop-deletion-pending") return { error: result.error, shopDeletionPending: true };

  // redirect() throws — keep it out of any try/catch.
  if (result.status === "2fa") {
    // The password was right but no session exists yet; the pending cookie
    // login() just set is what /login/verify trades for one.
    redirect(`/login/verify?next=${encodeURIComponent(target)}`);
  }

  redirect(target);
}

export async function signupAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const typed = {
    shopName: String(formData.get("shopName") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const result = await signup({ ...typed, password: String(formData.get("password") ?? "") });

  if (!result.ok) return { error: result.error, values: typed };

  // A brand new shop goes to the setup wizard, not the (empty) dashboard.
  redirect("/setup");
}

/** Server Action form of sign-out. There is also a GET/POST route at /logout. */
export async function logoutAction(): Promise<void> {
  await signOutCurrentUser();
  redirect("/login");
}

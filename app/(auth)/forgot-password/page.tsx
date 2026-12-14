import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { getSession } from "@/lib/auth";

import { AUTH_LINK } from "../auth-link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = {
  title: "Reset your password · Repairs helper",
};

export default async function ForgotPasswordPage() {
  const session = await getSession();
  if (session) redirect("/");

  return (
    <>
      <div className="mb-7 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Reset your password
        </h1>
        <p className="text-body text-muted-foreground">
          Enter the email you sign in with and we&apos;ll send you a link.
        </p>
      </div>

      <ForgotForm />

      <p className="mt-4 text-center text-body">
        <Link href="/email-code?purpose=reset" className={AUTH_LINK}>
          Use a 6-digit email code instead
        </Link>
      </p>

      <p className="mt-6 border-t border-border pt-5 text-center text-body text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className={AUTH_LINK}>
          Back to sign in
        </Link>
      </p>
    </>
  );
}

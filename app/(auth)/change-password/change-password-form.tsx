"use client";

import * as React from "react";
import { useActionState } from "react";

import {
  forcedPasswordChangeAction,
  type SecurityFormState,
} from "../security-actions";
import { checkNewPassword, type NewPasswordErrors } from "../new-password-checks";
import { ErrorBanner, Field, SubmitButton } from "../form-parts";

export function ChangePasswordForm() {
  const [state, formAction] = useActionState<SecurityFormState, FormData>(
    forcedPasswordChangeAction,
    undefined,
  );
  const [errors, setErrors] = React.useState<NewPasswordErrors>({});

  // Checked here first, so a short or mismatched password is explained under
  // its box and nothing typed is lost to a round trip.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const data = new FormData(e.currentTarget);
    const next = checkNewPassword(String(data.get("password") ?? ""), String(data.get("confirm") ?? ""));
    setErrors(next);
    const first = next.password ? "password" : next.confirm ? "confirm" : null;
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    }
  };

  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="space-y-5">
      <ErrorBanner message={state?.error} />

      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        minLength={8}
        error={errors.password}
      />
      <Field
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        minLength={8}
        error={errors.confirm}
      />

      <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>

      <p className="text-center text-body text-muted-foreground">
        <a
          href="/logout"
          className="inline-flex min-h-12 items-center rounded-md px-1 font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sign out instead
        </a>
      </p>
    </form>
  );
}

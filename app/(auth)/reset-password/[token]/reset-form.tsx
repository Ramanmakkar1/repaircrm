"use client";

import * as React from "react";
import { useActionState } from "react";

import {
  resetPasswordAction,
  type SecurityFormState,
} from "../../security-actions";
import { checkNewPassword, type NewPasswordErrors } from "../../new-password-checks";
import { ErrorBanner, Field, SubmitButton } from "../../form-parts";

export function ResetForm({ token, firstPassword = false }: { token: string; firstPassword?: boolean }) {
  const [state, formAction] = useActionState<SecurityFormState, FormData>(
    resetPasswordAction,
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
      <input type="hidden" name="token" value={token} />

      <ErrorBanner message={state?.error} />

      <Field
        label={firstPassword ? "Password" : "New password"}
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        minLength={8}
        error={errors.password}
      />
      <Field
        label={firstPassword ? "Confirm password" : "Confirm new password"}
        name="confirm"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        minLength={8}
        error={errors.confirm}
      />

      <SubmitButton pendingLabel="Saving…">Save and sign in</SubmitButton>
    </form>
  );
}

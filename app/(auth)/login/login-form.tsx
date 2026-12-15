"use client";

import Link from "next/link";
import * as React from "react";
import { useActionState } from "react";

import { loginAction, type AuthFormState } from "../actions";
import { ErrorBanner, Field, SubmitButton } from "../form-parts";

type LoginErrors = { email?: string; password?: string };

/** Empty or half-typed fields are explained under the field, not in a browser bubble. */
export function checkLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const typed = email.trim();
  if (!typed) errors.email = "Enter the email you signed up with.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) errors.email = "That email looks incomplete. It should look like you@shop.com.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    loginAction,
    undefined
  );
  const [errors, setErrors] = React.useState<LoginErrors>({});

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const data = new FormData(e.currentTarget);
    const next = checkLogin(String(data.get("email") ?? ""), String(data.get("password") ?? ""));
    setErrors(next);
    const first = next.email ? "email" : next.password ? "password" : null;
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    }
  };

  return (
    <form action={formAction} onSubmit={onSubmit} noValidate className="space-y-5">
      <input type="hidden" name="redirectTo" value={redirectTo} />

      {state?.shopDeletionPending ? (
        <div role="alert" className="space-y-2 rounded-md border border-border bg-surface px-4 py-3 text-body">
          <p className="font-medium text-foreground">{state.error}</p>
          <Link
            href="/delete-account#keep"
            className="inline-flex min-h-12 items-center font-semibold text-accent-soft-foreground underline-offset-4 hover:underline"
          >
            Keep my shop
          </Link>
        </div>
      ) : (
        <ErrorBanner message={state?.error} />
      )}

      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="e.g. you@shop.com"
        defaultValue={state?.values?.email}
        error={errors.email}
        fineAutoFocus
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        error={errors.password}
        labelAside={
          <Link
            href="/forgot-password"
            className="-my-3 inline-flex min-h-11 items-center rounded-md px-1 text-label font-semibold text-accent-soft-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Forgot password?
          </Link>
        }
      />

      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

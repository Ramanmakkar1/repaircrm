"use client";

import * as React from "react";
import { useActionState } from "react";

import { signupAction, type AuthFormState } from "../actions";
import { ErrorBanner, Field, SubmitButton } from "../form-parts";
import { checkSignup, fieldForServerError, type SignupErrors, type SignupField } from "./signup-checks";

const ORDER: SignupField[] = ["shopName", "name", "email", "password"];

/**
 * Create a shop. Mistakes are explained in words under the field they belong
 * to (never as a browser bubble), checked when Create shop is pressed and
 * then again as each field is left, and the cursor goes to the first one to
 * fix. A refusal from the server (an email already in use) lands under its
 * field too, and the form comes back filled in.
 */
export function SignupForm({ email }: { email?: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(signupAction, undefined);
  const [errors, setErrors] = React.useState<SignupErrors>({});
  const [checked, setChecked] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  // A server refusal that belongs to one field is shown there, not in the banner.
  const serverField = state?.error ? fieldForServerError(state.error) : undefined;
  const shown: SignupErrors = { ...errors };
  if (serverField && !shown[serverField]) shown[serverField] = state?.error;
  const banner = state?.error && !serverField ? state.error : undefined;

  const read = (form: HTMLFormElement) => {
    const data = new FormData(form);
    return {
      shopName: String(data.get("shopName") ?? ""),
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    };
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const next = checkSignup(read(e.currentTarget));
    setErrors(next);
    setChecked(true);
    const first = ORDER.find((key) => next[key]);
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    }
  };

  // After the first try, each field is re-checked as it is left (and as it is fixed).
  const recheck = () => {
    if (!checked || !formRef.current) return;
    setErrors(checkSignup(read(formRef.current)));
  };

  const values = state?.values;
  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={onSubmit}
      onBlur={recheck}
      onChange={checked ? recheck : undefined}
      noValidate
      className="space-y-5"
    >
      <ErrorBanner message={banner} />

      <Field
        label="Shop name"
        name="shopName"
        autoComplete="organization"
        placeholder="e.g. Downtown Device Repair"
        defaultValue={values?.shopName}
        error={shown.shopName}
      />
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        placeholder="e.g. Alex Rivera"
        defaultValue={values?.name}
        error={shown.name}
      />
      <Field
        label="Email"
        name="email"
        defaultValue={values?.email ?? email}
        type="email"
        autoComplete="email"
        placeholder="e.g. you@shop.com"
        error={shown.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        error={shown.password}
        hint={shown.password ? undefined : "At least 8 characters."}
      />

      <SubmitButton pendingLabel="Creating your shop…">Create shop</SubmitButton>
    </form>
  );
}

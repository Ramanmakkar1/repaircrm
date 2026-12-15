"use client";

import * as React from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFineAutoFocus } from "@/components/ui/auto-focus";
import { SubmitButton as UiSubmitButton } from "@/components/ui/submit-button";

/**
 * Small shared bits for the auth forms.
 *
 * These are the house primitives, not lookalikes: `Input`, `Label` and `Button`
 * from components/ui, at the public touch size (48px, 16px type so a phone
 * does not zoom in on focus), because an auth card is a single-purpose screen
 * used on phones and counter tablets.
 */

/** 48px at 16px type: the public touch size. */
const AUTH_CONTROL = "h-12 text-base";

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  placeholder,
  required = true,
  defaultValue,
  minLength,
  fineAutoFocus = false,
  error,
  hint,
  labelAside,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
  minLength?: number;
  /** Take the cursor on arrival with a mouse (not on a phone, where it would pop the keyboard). */
  fineAutoFocus?: boolean;
  /** What is wrong with this field, shown under it in words (not a browser bubble). */
  error?: string;
  /** A small link on the label's line, at the right (Forgot password?). */
  labelAside?: React.ReactNode;
  /** A short line under the field that stays visible (what a good value looks like). */
  hint?: string;
}) {
  const ref = useFineAutoFocus<HTMLInputElement>(fineAutoFocus && type !== "password");
  if (type === "password") {
    return (
      <PasswordField
        label={label}
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        error={error}
        hint={hint}
        labelAside={labelAside}
      />
    );
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={name} className="text-body">
        {label}
      </Label>
      <Input
        ref={ref}
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, error, hint)}
        className={error ? `${AUTH_CONTROL} ${INVALID}` : AUTH_CONTROL}
      />
      <FieldMessage name={name} error={error} hint={hint} />
    </div>
  );
}

const INVALID = "border-destructive focus-visible:ring-destructive";

function describedBy(name: string, error?: string, hint?: string): string | undefined {
  const ids = [error ? `${name}-error` : null, hint ? `${name}-hint` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

/** The words under a field: what went wrong (red, with an icon) and the standing hint. */
function FieldMessage({ name, error, hint }: { name: string; error?: string; hint?: string }) {
  return (
    <>
      {error ? (
        <p id={`${name}-error`} className="flex items-start gap-1.5 text-label font-medium text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={`${name}-hint`} className="text-label text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </>
  );
}

/** A password box with a 48px Show / Hide button, so a long password can be checked before it is sent. */
export function PasswordField({
  label,
  name,
  autoComplete,
  placeholder,
  required = true,
  minLength,
  error,
  hint,
  labelAside,
}: {
  label: string;
  name: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  error?: string;
  hint?: string;
  labelAside?: React.ReactNode;
}) {
  const [shown, setShown] = React.useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={name} className="text-body">
          {label}
        </Label>
        {labelAside}
      </div>
      <div className="relative">
        <Input
          id={name}
          name={name}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(name, error, hint)}
          className={`${AUTH_CONTROL} pr-24${error ? ` ${INVALID}` : ""}`}
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-pressed={shown}
          aria-controls={name}
          className="absolute inset-y-0 right-0 flex min-w-20 items-center justify-center gap-1.5 rounded-r-md px-3 text-[14px] font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      <FieldMessage name={name} error={error} hint={hint} />
    </div>
  );
}

/** The one-line code box on the two-step screen: same control, monospaced. */
export function CodeField({
  label,
  name,
  placeholder,
  autoComplete,
  maxLength,
  inputMode = "text",
  pattern,
  error,
}: {
  label: string;
  name: string;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  inputMode?: "text" | "numeric";
  pattern?: string;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name} className="text-body">
        {label}
      </Label>
      <Input
        id={name}
        name={name}
        type="text"
        inputMode={inputMode}
        pattern={pattern}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        maxLength={maxLength}
        autoFocus
        className="h-14 text-center font-mono text-2xl tracking-[0.3em]"
      />
      <FieldMessage name={name} error={error} />
    </div>
  );
}

export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive-soft px-4 py-3 text-body font-medium text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  );
}

/**
 * The house submit button at the public 48px size. It wraps the shared one
 * rather than re-reading `useFormStatus` here, so these forms get the same
 * spinner as every other form in the app instead of a silently disabled button.
 */
export function SubmitButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  return (
    <UiSubmitButton size="lg" pendingLabel={pendingLabel} className="h-12 min-h-12 w-full text-body">
      {children}
    </UiSubmitButton>
  );
}

/** The same email rule the server uses, in words a person can act on. */
export function emailProblem(value: string): string | undefined {
  const typed = value.trim();
  if (!typed) return "Enter the email you sign in with.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return "That email looks incomplete. It should look like you@shop.com.";
  return undefined;
}

/**
 * Check a form in the browser before it is sent: problems are shown under
 * their fields (never as browser bubbles) and the cursor goes to the first
 * one. Pair with `noValidate` on the form.
 */
export function useInlineCheck(check: (data: FormData) => Record<string, string | undefined>) {
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const next = check(new FormData(e.currentTarget));
    setErrors(next);
    const first = Object.keys(next).find((key) => next[key]);
    if (first) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    }
  };
  return { errors, onSubmit };
}

"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import type { EmailCodePurpose } from "@/lib/email-code";
import { CodeField, emailProblem, ErrorBanner, Field, SubmitButton, useInlineCheck } from "../form-parts";
import { emailCodeAction, type CodeState } from "./actions";

/**
 * Two screens in one form: the email box, then the 6-digit code box. The code
 * box is the shared CodeField (theme colours, focus-visible ring), not a
 * hard-coded white input that went blank in dark mode.
 */
export function EmailCodeForm({ purpose }: { purpose: EmailCodePurpose }) {
  const [state, action, pending] = useActionState(emailCodeAction.bind(null, purpose), {} as CodeState);
  const { errors, onSubmit } = useInlineCheck((data) => {
    // "Send me a new code" needs no code typed.
    if (state.challenge) {
      const code = String(data.get("code") ?? "").trim();
      return { code: /^\d{6}$/.test(code) ? undefined : "Enter the 6 numbers from the email." };
    }
    return { email: emailProblem(String(data.get("email") ?? "")) };
  });
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (submitter?.value === "resend") return;
        onSubmit(e);
      }}
      noValidate
      className="space-y-5"
    >
      <ErrorBanner message={state.error} />
      {state.challenge ? (
        <>
          <p className="text-body leading-relaxed text-muted-foreground" role="status">
            If an account uses <strong className="text-foreground">{state.email}</strong>, a 6-digit code is on its way. Check your inbox and
            your spam folder.
          </p>
          <CodeField
            label="6-digit code"
            name="code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="123456"
            error={errors.code}
          />
          <SubmitButton pendingLabel="Checking the code…">
            {purpose === "login" ? "Sign in" : "Continue to reset password"}
          </SubmitButton>
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            A code works for 10 minutes. You can ask for a new one after a minute.
          </p>
          <Button
            type="submit"
            name="action"
            value="resend"
            formNoValidate
            disabled={pending}
            variant="outline"
            size="lg"
            className="h-12 min-h-12 w-full text-body"
          >
            Send me a new code
          </Button>
        </>
      ) : (
        <>
          <Field name="email" type="email" label="Email address" autoComplete="email" placeholder="e.g. you@shop.com" error={errors.email} />
          <SubmitButton pendingLabel="Sending the code…">Email me a code</SubmitButton>
        </>
      )}
    </form>
  );
}

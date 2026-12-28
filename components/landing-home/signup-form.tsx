"use client";

import { useState } from "react";

/** One email box that opens sign-up with it filled in. A plain GET form, so it works before the page's script loads. */
export function SignupForm({ id, note }: { id: string; note: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      action="/signup"
      method="get"
      noValidate
      className="hm-signup"
      onSubmit={(e) => {
        const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
        // Empty is fine: the sign-up page asks for it. Only a mistyped address stops here.
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          e.preventDefault();
          setError("That email looks incomplete. Check it, or leave it empty for now.");
        }
      }}
    >
      <div className="hm-signup-row">
        <label htmlFor={id} className="sr-only">
          Your shop’s email
        </label>
        <input
          id={id}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Your shop’s email"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={() => error && setError(null)}
        />
        <button type="submit">Start free</button>
      </div>
      <p id={`${id}-note`} role={error ? "alert" : undefined} className={error ? "hm-signup-error" : undefined}>
        {error ?? note}
      </p>
    </form>
  );
}

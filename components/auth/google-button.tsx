import { Roboto } from "next/font/google";

import { cn } from "@/components/ui/cn";

import "./google-button.css";

/** Google asks for Roboto Medium on its button label; self-hosted, only this weight. */
const roboto = Roboto({ subsets: ["latin"], weight: "500", display: "swap", preload: false });

/**
 * "Continue with Google", to Google's branding guidance.
 *
 * The mark is Google's own four-colour G as inline SVG — not an icon-font
 * glyph, not a coloured circle with a letter in it. A sign-in button that
 * looks approximately like Google's is the exact thing people have been
 * trained not to trust, and it is also against the guidance we are asked to
 * follow: white background, a hairline neutral border, the unmodified mark,
 * and one of the sanctioned labels.
 *
 * It is a plain link, not a form: GET /api/auth/google/start has no side
 * effect beyond setting the flow cookie, and a link works with JavaScript off.
 */

export function GoogleMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={cn("size-[18px] shrink-0", className)}
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * Google's palette is fixed, so the button carries its own colours rather than
 * the app's theme tokens: this is the one control on the page that is not
 * allowed to be re-skinned. Google's 2024 sign-in branding: light theme is a
 * white fill, a 1px #747775 border, #1F1F1F Roboto Medium label, the mark at
 * 20px with 12px before it and 10px after it; dark theme is #131314 with a
 * #8E918F border and #E3E3E3 label (google-button.css). 48px tall here so it
 * is a comfortable touch target next to the 48px fields below it.
 */
const GOOGLE_BUTTON = "gsi-button";

export type GoogleButtonProps = {
  /** `signin` | `signup` | `link` | `invite:<token>` — see lib/google/oidc.ts. */
  intent: string;
  /** Where to land afterwards. Same-origin paths only; the route re-checks. */
  next?: string;
  /** One of Google's sanctioned labels. */
  label?: string;
  className?: string;
};

export function GoogleButton({
  intent,
  next,
  label = "Continue with Google",
  className,
}: GoogleButtonProps) {
  const params = new URLSearchParams({ intent });
  if (next) params.set("next", next);

  return (
    // A plain <a>, not next/link: the route answers with a redirect to Google, which the
    // router would first try (and fail) to fetch in the background before going there.
    <a href={`/api/auth/google/start?${params.toString()}`} className={cn(GOOGLE_BUTTON, roboto.className, className)}>
      <GoogleMark className="size-5" />
      <span className="gsi-button-label">{label}</span>
    </a>
  );
}

/** The hairline "or" between the Google button and the email form. */
export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-4" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      <span className="text-label font-medium text-muted-foreground">{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/**
 * The banner the auth screens show for `?google=<code>`.
 *
 * Kept beside the button because every page that offers the button needs it,
 * and an outcome that lands on a page with nowhere to say what happened is a
 * silent failure.
 */
export function GoogleNoticeBanner({
  notice,
  children,
}: {
  notice: { tone: "ok" | "bad"; text: string } | null;
  children?: React.ReactNode;
}) {
  if (!notice) return null;

  return (
    <div
      role={notice.tone === "bad" ? "alert" : "status"}
      className={cn(
        "mb-5 rounded-md border px-4 py-3 text-[14.5px] font-medium",
        notice.tone === "bad"
          ? "border-destructive/30 bg-destructive-soft text-destructive"
          : "border-border-strong bg-surface-hover text-foreground",
      )}
    >
      {notice.text}
      {children}
    </div>
  );
}

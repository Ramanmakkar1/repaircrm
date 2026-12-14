import type { StatusTone } from "@/components/ui/badge";
import type { CheckStatus, StaffCheckResult } from "@/lib/diagnostics/types";

/**
 * How a diagnostic status looks and reads everywhere it is shown (ticket
 * panel, printed report, portal). The word is always shown; the tone is the
 * second signal, never the only one.
 */
export const CHECK_TONE: Record<CheckStatus, StatusTone> = {
  pass: "success",
  warn: "active",
  fail: "danger",
  unknown: "neutral",
};

export const CHECK_WORD: Record<CheckStatus, string> = {
  pass: "Pass",
  warn: "Check",
  fail: "Fail",
  unknown: "Not read",
};

export const STAFF_WORD: Record<StaffCheckResult, string> = {
  pass: "Pass",
  fail: "Fail",
  not_checked: "Not checked",
};

export const STAFF_TONE: Record<StaffCheckResult, StatusTone> = {
  pass: "success",
  fail: "danger",
  not_checked: "neutral",
};

export const OVERALL_WORD: Record<CheckStatus, string> = {
  pass: "All good",
  warn: "Worth a look",
  fail: "Needs attention",
  unknown: "Could not read",
};

export function deviceTitle(row: { make: string | null; model: string | null; platform: string }): string {
  const name = [row.make, row.model].filter(Boolean).join(" ").replace(/^Apple iPhone/, "iPhone");
  return name || (row.platform === "ios" ? "iPhone" : "Android phone");
}

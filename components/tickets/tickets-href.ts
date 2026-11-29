/**
 * The one place a /tickets URL is spelled, shared by the page (a Server
 * Component) and the toolbar (a client island).
 *
 * Pure: no `db`, no `next/*`, no "use client", so both sides can CALL it. (A
 * helper exported from a "use client" module cannot be called during a server
 * render, which is why the toolbar used to carry its own copy.)
 *
 * Defaults are stripped so the everyday views stay on clean, shareable links;
 * `customerId` survives every filter change because it scopes the list rather
 * than filtering it.
 */

import { DEFAULT_TICKET_SORT } from "./ticket-sort";

/** Board: the four status columns. List: the Easy / Full card lists with their tabs. */
export type RepairsView = "board" | "list";

/**
 * The view a URL opens when it does not say. The board is a picture of the open
 * work, so it is the default; a link that asks for one status lens (Ready for
 * pickup, Needs reply, All, Resolved...) opens the list, which is the only view
 * that can show it. Every link written before the board existed keeps opening
 * what it always opened.
 */
export function defaultRepairsView(status: string): RepairsView {
  return status === "open" ? "board" : "list";
}

/** `?view=`, or the default for the status lens when it is missing or unknown. */
export function parseRepairsView(raw: string | undefined, status: string): RepairsView {
  return raw === "board" || raw === "list" ? raw : defaultRepairsView(status);
}

export type TicketsHrefValues = {
  q: string;
  status: string;
  tech: string;
  problemType: string;
  sort: string;
  due: string;
  customerId: string;
  /** Left out of the URL when it is the default for `status`. */
  view?: RepairsView;
};

export function ticketsHref(
  values: TicketsHrefValues,
  page = 1,
  /** `open`: the repair shown in the side panel (?open=<id>). */
  extra: { open?: string | null } = {},
): string {
  const params = new URLSearchParams();
  if (values.q) params.set("q", values.q);
  if (values.status !== "open") params.set("status", values.status);
  if (values.tech !== "all") params.set("tech", values.tech);
  if (values.problemType !== "all") params.set("problemType", values.problemType);
  if (values.sort !== DEFAULT_TICKET_SORT) params.set("sort", values.sort);
  if (values.due !== "all") params.set("due", values.due);
  if (values.customerId) params.set("customerId", values.customerId);
  if (values.view && values.view !== defaultRepairsView(values.status)) params.set("view", values.view);
  if (page > 1) params.set("page", String(page));
  if (extra.open) params.set("open", extra.open);
  const qs = params.toString();
  return qs ? `/tickets?${qs}` : "/tickets";
}

/** The same URL with `?open=<id>` on it (or replaced): the card's link to its side panel. */
export function withOpen(href: string, id: string): string {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("open", id);
  return `${path}?${params.toString()}`;
}

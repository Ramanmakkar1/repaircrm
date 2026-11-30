import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { GoHome } from "@/components/shell/go-home";

export const metadata: Metadata = { title: "Repairs helper" };
export const dynamic = "force-dynamic";

/**
 * "Home" is not a page of its own any more: the till is home.
 *
 * Every link, redirect and Back button that says /counter lands here and is
 * sent on to the place this person works from — the register for whoever takes
 * money at a shop that sells at the counter, the repairs queue for everyone
 * else. A technician is sent on the server; the counter roles wait one tick for
 * the shop's own setup (kept on this device), which says whether the shop sells
 * at the counter at all.
 */
export default async function CounterPage() {
  const user = await requireUser();
  if (user.role === "TECH") redirect("/tickets");
  return <GoHome role={user.role} />;
}

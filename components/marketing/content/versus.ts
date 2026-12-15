import type { Faq } from "@/lib/seo/schema";

import { OURS, type CompareSource } from "./compare";
import type { ContentSection } from "./sections";

/**
 * /compare/repairshopr-vs-repairdesk: two competitors side by side, with
 * Repairs helper in its own clearly labelled column. Same rule as the other
 * comparisons: each company's column paraphrases only its own website, read
 * on `checked`, cited row by row; anything unconfirmed is left out.
 */

export type VersusRow = {
  topic: string;
  a: string;
  b: string;
  ours: string;
  /** Keys into `sources`, for columns a and b. */
  sourceA: string[];
  sourceB: string[];
};

export const VERSUS = {
  slug: "repairshopr-vs-repairdesk",
  a: "RepairShopr",
  b: "RepairDesk",
  metaTitle: "RepairShopr vs RepairDesk: Prices Compared | Repairs helper",
  metaDescription:
    "RepairShopr vs RepairDesk from their own websites: pricing, users, locations, payments, parts suppliers and integrations, with sources and dates.",
  query: "RepairShopr vs RepairDesk",
  h1: "RepairShopr vs RepairDesk",
  lede:
    "Two of the best-known repair shop platforms, compared using only what each publishes on its own website (checked December 14, 2026). Repairs helper is our product; it is in the last column, labelled as ours, so you can skip it if you only want the two.",
  checked: "2026-12-14",
  sources: {
    rsPricing: { href: "https://www.repairshopr.com/pricing", label: "RepairShopr pricing page" },
    rsHome: { href: "https://www.repairshopr.com/", label: "RepairShopr home page" },
    rsFeatures: { href: "https://www.repairshopr.com/features", label: "RepairShopr features page" },
    rsIntegrations: { href: "https://www.repairshopr.com/integrations", label: "RepairShopr integrations (App Center)" },
    rdPricing: { href: "https://www.repairdesk.co/pricing/", label: "RepairDesk pricing page" },
    rdIntegrations: { href: "https://www.repairdesk.co/integrations/", label: "RepairDesk integrations page" },
    rdPayments: { href: "https://www.repairdesk.co/features/repairdesk-payments/", label: "RepairDesk Payments page" },
    rdSms: { href: "https://help.repairdesk.co/portal/en/kb/articles/repairdesk-sms", label: "RepairDesk help: RepairDesk SMS" },
    rdMailIn: { href: "https://www.repairdesk.co/mail-in-repair/", label: "RepairDesk mail-in repair page" },
    rdApi: { href: "https://help.repairdesk.co/portal/en/kb/api", label: "RepairDesk help: API" },
  } satisfies Record<string, CompareSource>,
  rows: [
    {
      topic: "Published price",
      a: "Starter $74.99, Repair Shop $164.99, Big Chain $174.99 USD a month billed annually; $89.99, $179.99 and $189.99 billed monthly.",
      b: "Essential $79 and Growth $119 per store a month billed annually; $99 and $149 billed monthly. Advanced is a custom quote. Currency not named.",
      ours: OURS.price,
      sourceA: ["rsPricing"],
      sourceB: ["rdPricing"],
    },
    {
      topic: "How the price scales",
      a: "By plan. User accounts: 1 on Starter, 10 on Repair Shop and Big Chain. Locations: one, one, and 2+ on Big Chain.",
      b: "Per store. Users per location: 5 on Essential, 8 on Growth, unlimited on Advanced.",
      ours: OURS.limits,
      sourceA: ["rsPricing"],
      sourceB: ["rdPricing"],
    },
    {
      topic: "Tickets",
      a: "75 tickets and invoices a month on Starter; unlimited on the other plans.",
      b: "Unlimited tickets on every plan.",
      ours: "No limit during early access.",
      sourceA: ["rsPricing"],
      sourceB: ["rdPricing"],
    },
    {
      topic: "Trying it",
      a: "Offers a free trial.",
      b: "The pricing page's Free Trial button leads to a demo request.",
      ours: OURS.trying,
      sourceA: ["rsHome"],
      sourceB: ["rdPricing"],
    },
    {
      topic: "Card payments",
      a: "Worldpay, ACH, PayPal, Square, Authorize.net and Stripe in the App Center.",
      b: "RepairDesk Payments (from 2.6% + $0.10 swiped on Essential, as low as 2.4% + $0.10 on Growth), plus Square, PayPal, Stripe, Paymentsense, Tyro and PayFacto.",
      ours: OURS.pos,
      sourceA: ["rsIntegrations"],
      sourceB: ["rdPayments", "rdIntegrations"],
    },
    {
      topic: "Accounting",
      a: "QuickBooks Desktop, QuickBooks Online and Xero.",
      b: "QuickBooks Online and Xero, plus Avalara for tax.",
      ours: OURS.accounting,
      sourceA: ["rsIntegrations"],
      sourceB: ["rdIntegrations"],
    },
    {
      topic: "Parts suppliers",
      a: "Mobile Defenders, iFixit and Wholesale Gadget Parts, plus vendor catalogs.",
      b: "Injured Gadgets, MobileSentrix, Phone LCD Parts, Wholesale Gadget Parts, Parts4Cell, Nexus Cellular and others.",
      ours: OURS.suppliers,
      sourceA: ["rsIntegrations"],
      sourceB: ["rdIntegrations"],
    },
    {
      topic: "Text messages",
      a: "An SMS allowance that varies by plan; SMS is a paid service. Twilio and Flowroute in the App Center.",
      b: "RepairDesk SMS credit packs (1 credit per 160 characters) with a recurring fee for a local number; Clickatell, SMS Broadcast and SMS Global listed.",
      ours: OURS.sms,
      sourceA: ["rsPricing", "rsIntegrations"],
      sourceB: ["rdSms", "rdIntegrations"],
    },
    {
      topic: "Beyond the counter",
      a: "Field Jobs on all plans; Snail Mail in the U.S.; IT tools such as IT Glue, SolarWinds and ScreenConnect.",
      b: "A Mail-in Suite add-on with ShipStation labels; Shopify, WooCommerce and STACKS online store integrations.",
      ours: OURS.field,
      sourceA: ["rsPricing", "rsIntegrations"],
      sourceB: ["rdMailIn", "rdIntegrations"],
    },
    {
      topic: "API",
      a: "Mentions an API alongside the App Center; Zapier listed.",
      b: "API access on every plan, with an API key or OAuth 2.0; Zapier listed.",
      ours: OURS.api,
      sourceA: ["rsHome", "rsIntegrations"],
      sourceB: ["rdPricing", "rdApi"],
    },
  ] satisfies VersusRow[],
  sections: [
    {
      id: "cost",
      title: "What each costs for a typical shop",
      paragraphs: [
        "One store with three staff signing in: RepairShopr's Starter has one user account, so the shop needs Repair Shop at $164.99 a month billed annually, $1,979.88 a year. On RepairDesk, Essential covers 5 users per location at $79 a month billed annually, $948 a year.",
        "A second store: RepairShopr's Big Chain lists 2+ locations at $174.99 a month billed annually, with 10 user accounts. RepairDesk charges per store, so two stores on Essential are $158 a month billed annually.",
        "Both figures are before text message costs, card processing and paid extras. Repairs helper is $0 during early access for any number of stores and staff, with card processing and texts billed by Stripe, Square and Twilio under your own accounts.",
      ],
    },
    {
      id: "fit",
      title: "Which suits which shop",
      points: [
        {
          title: "RepairShopr may suit you if",
          body: "You also do field work or managed IT, and want IT Glue, SolarWinds, ScreenConnect or QuickBooks Desktop in the same system, or you mail letters to customers in the U.S.",
        },
        {
          title: "RepairDesk may suit you if",
          body: "You run several phone repair stores and want per-store pricing, a long list of phone parts suppliers, its own card processing, mail-in repairs and online store sync.",
        },
        {
          title: "Repairs helper may suit you if",
          body: "You run an in-shop counter, want every staff account included while it is free in early access, and can live without field jobs, mail-in and a long integration list.",
        },
      ],
    },
  ] satisfies ContentSection[],
  faqs: [
    {
      q: "Is RepairShopr or RepairDesk cheaper?",
      a: "It depends on staff and stores. For one store with up to five staff, RepairDesk Essential at $79 a month billed annually costs less than RepairShopr Repair Shop at $164.99, since RepairShopr Starter has one user. With more stores, RepairDesk's per-store price adds up, while RepairShopr Big Chain lists 2+ locations on one plan.",
    },
    {
      q: "Which has more integrations?",
      a: "Both list long integration pages. RepairShopr leans to IT and managed services tools and QuickBooks Desktop; RepairDesk lists more phone parts suppliers, its own payments service, online store sync and more SMS providers. Check the specific integration you need on their pages.",
    },
    {
      q: "Where does Repairs helper fit?",
      a: "Repairs helper is our product: a newer repair shop app in early access, free with every staff account included. It connects to fewer services than either and has no field jobs or mail-in, so it suits in-shop repair counters.",
    },
    {
      q: "Is this page affiliated with RepairShopr or RepairDesk?",
      a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. RepairShopr and RepairDesk are trademarks of their owners, and their details here come from their own websites.",
    },
  ] satisfies Faq[],
};

import type { Faq } from "@/lib/seo/schema";

import type { Point } from "./features";
import type { ContentSection } from "./sections";

/**
 * Comparison pages under /compare/<slug>.
 *
 * The competitor column paraphrases only what that company publishes on its
 * own website, read on the `checked` date and cited row by row. Where a detail
 * could not be confirmed it is left out rather than guessed. The Repairs
 * helper column uses the same product facts as the feature pages.
 */

export type CompareSource = { href: string; label: string };

export type CompareRow = {
  topic: string;
  ours: string;
  theirs: string;
  /** Keys into the page's `sources`. */
  source: string[];
};

export type ComparePage = {
  slug: string;
  competitor: string;
  /** One line for the /compare index card. */
  summary: string;
  metaTitle: string;
  metaDescription: string;
  /** Search query this page is written to answer. */
  query: string;
  h1: string;
  lede: string;
  /** ISO date the competitor's pages were read. */
  checked: string;
  sources: Record<string, CompareSource>;
  rows: CompareRow[];
  /** "When <competitor> may suit you better", one paragraph per entry. */
  theirFit: string[];
  faqs: Faq[];
  /** Longer sections (pricing worked through, integrations, switching), after the fit paragraphs. */
  sections?: ContentSection[];
};

/** Repairs helper's side of every table, so all comparisons say the same thing. */
export const OURS = {
  price: "$0 per shop during the beta. No credit card asked for.",
  staff: "Every staff account included during the beta, with owner, technician and front-desk roles.",
  limits: "No plan tiers during the beta.",
  locations: "Multiple locations with a location switcher and an all-locations view.",
  trying: "Free to use during the beta.",
  portal:
    "Repair status, estimate approval with optional signature, online payment, new repair requests. Sign-in by link, no password.",
  pos: "Sell screen with barcode scanning, Stripe Terminal and Square Terminal, manual mode for other card machines, cash drawer sessions.",
  inventory: "Low-stock levels, serial numbers, vendors, purchase orders, barcode labels, CSV import.",
  payments: "Stripe and Square, connected with your own account.",
  accounting: "QuickBooks Online and Xero.",
  sms: "Through your own Twilio account; Twilio bills you directly.",
  marketing:
    "Follow-up campaigns triggered by resolved repairs, paid invoices or new customers, plus post-pickup review requests.",
  field: "Not available. Appointments are for visits to your shop.",
  api: "REST API (v1) with per-shop keys, plus signed webhooks for 12 events.",
  devices: "Runs in the browser on phones, tablets and computers, and can be added to the home screen.",
  shipping: "No shipping labels. Built for repairs brought to your counter.",
  migration: "Import customers, products and past repairs from a spreadsheet yourself, free. Past invoices, payments and photos don't move across.",
  suppliers:
    "MobileSentrix live search (with API access from MobileSentrix), plus searchable price lists from any supplier. Purchase orders are emailed to the supplier as PDF and CSV.",
} as const;

/** Every comparison, for the "other comparisons" links on each page. */
export const COMPARE_LINKS = {
  "repairshopr-alternative": { href: "/compare/repairshopr-alternative", label: "RepairShopr alternative" },
  "repairdesk-alternative": { href: "/compare/repairdesk-alternative", label: "RepairDesk alternative" },
  "orderry-alternative": { href: "/compare/orderry-alternative", label: "Orderry alternative" },
  "mygadgetrepairs-alternative": { href: "/compare/mygadgetrepairs-alternative", label: "MyGadgetRepairs alternative" },
  "repaircms-alternative": { href: "/compare/repaircms-alternative", label: "RepairCMS alternative" },
  "repairshopr-vs-repairdesk": { href: "/compare/repairshopr-vs-repairdesk", label: "RepairShopr vs RepairDesk" },
} as const;

/** What Repairs helper connects to, for the integrations sections. */
export const OUR_INTEGRATIONS: Point[] = [
  { title: "Payments", body: "Stripe and Square with your own accounts, including Stripe Terminal and Square Terminal readers at the counter." },
  { title: "Accounting", body: "QuickBooks Online and Xero." },
  { title: "Text messages", body: "Through your own Twilio account, which bills you directly." },
  { title: "Parts", body: "MobileSentrix live search, and searchable price lists from any other supplier." },
  { title: "Developers", body: "A REST API with per-shop keys, and signed webhooks for 12 events." },
];

/** The honest switching steps, shared by the comparison pages. */
export function switchingSteps(competitor: string): { title: string; body: string }[] {
  return [
    {
      title: "Run both for a week or two",
      body: `Keep ${competitor} for the repairs already in progress and check new ones in to Repairs helper, so nothing is half-moved.`,
    },
    {
      title: "Bring customers, products and past repairs across",
      body: `Export your customers, products and past repairs from ${competitor} as spreadsheets where it offers an export, then import each one. You see every row before anything is saved. Past invoices, payments and photos don't move across.`,
    },
    {
      title: "Connect and test payments and messages",
      body: "Connect Stripe or Square, email sending and Twilio, then send yourself a test estimate, invoice and text before customers rely on them.",
    },
    {
      title: "Set up your counter",
      body: "Add staff with their roles and PINs, your repair statuses, warranty wording and printed paperwork, and your common repairs as products with prices.",
    },
    {
      title: `Keep your ${competitor} records`,
      body: `Before you cancel, export or save the invoices and repair history you need to keep for tax and warranty claims.`,
    },
  ];
}

/** What sets Repairs helper apart, shown on every comparison. */
export const OUR_DIFFERENCES: Point[] = [
  {
    title: "Built for a tablet on the counter",
    body: "Easy mode puts New repair and New sale on two big buttons, with picture boxes for devices and problems. Full view adds tables for the back office.",
  },
  {
    title: "An AI assistant in the app",
    body: "Ask about repairs, stock and sales, summarise ticket notes and draft customer replies, by typing or by voice. It asks before changing anything.",
  },
  {
    title: "Walk-in check-in and a shop page",
    body: "A public check-in form with a QR code or kiosk mode, and one shop link for status, booking, quotes and payment.",
  },
  {
    title: "Card machines either way",
    body: "Send the amount to a Stripe Terminal or Square Terminal reader, or keep your bank's machine and record the payment with one tap.",
  },
];

export const COMPARE_PAGES: ComparePage[] = [
  {
    slug: "repairshopr-alternative",
    competitor: "RepairShopr",
    summary: "Published pricing, user and location limits, portal, POS, inventory and integrations, side by side.",
    metaTitle: "RepairShopr Alternative: Pricing Compared | Repairs helper",
    metaDescription:
      "RepairShopr alternative: its published pricing, users, locations and integrations next to Repairs helper, with sources, plus how to switch.",
    query: "RepairShopr alternative",
    h1: "Repairs helper as a RepairShopr alternative",
    lede:
      "RepairShopr is a long-established repair shop platform. Repairs helper is a newer one in beta. This page puts the two side by side using only what RepairShopr publishes on its own website (checked December 14, 2026), so you can see where each fits.",
    checked: "2026-12-14",
    sources: {
      pricing: { href: "https://www.repairshopr.com/pricing", label: "RepairShopr pricing page" },
      features: { href: "https://www.repairshopr.com/features", label: "RepairShopr features page" },
      home: { href: "https://www.repairshopr.com/", label: "RepairShopr home page" },
      integrations: { href: "https://www.repairshopr.com/integrations", label: "RepairShopr integrations (App Center)" },
    },
    rows: [
      {
        topic: "Published price",
        ours: OURS.price,
        theirs:
          "Three plans a month: Starter $74.99, Repair Shop $164.99 and Big Chain $174.99 USD billed annually, or $89.99, $179.99 and $189.99 USD billed monthly.",
        source: ["pricing"],
      },
      {
        topic: "Staff accounts",
        ours: OURS.staff,
        theirs: "Starter lists 1 user account; Repair Shop and Big Chain list 10 user accounts.",
        source: ["pricing"],
      },
      {
        topic: "Tickets and invoices",
        ours: OURS.limits,
        theirs: "Starter lists 75 tickets and invoices per month; the other plans list unlimited.",
        source: ["pricing"],
      },
      {
        topic: "Locations",
        ours: OURS.locations,
        theirs: "Starter and Repair Shop list one location; Big Chain lists 2+ locations.",
        source: ["pricing"],
      },
      {
        topic: "Trying it",
        ours: OURS.trying,
        theirs: "Offers a free trial.",
        source: ["home"],
      },
      {
        topic: "Customer portal",
        ours: OURS.portal,
        theirs:
          "Customers can check status, see invoice history and approve or decline estimates; access by login or email link.",
        source: ["features"],
      },
      {
        topic: "Point of sale",
        ours: OURS.pos,
        theirs: "POS linked to inventory; Cash Registers listed on all plans.",
        source: ["features", "pricing"],
      },
      {
        topic: "Inventory",
        ours: OURS.inventory,
        theirs: "Stock levels with reorder reminders, barcode labels, CSV import and export, purchase order history.",
        source: ["features"],
      },
      {
        topic: "Online payments",
        ours: OURS.payments,
        theirs: "Stripe, PayPal and Authorize.net listed as online payment integrations.",
        source: ["features"],
      },
      {
        topic: "Accounting",
        ours: OURS.accounting,
        theirs: "QuickBooks integration listed on all plans; Xero named among integrations on the home page.",
        source: ["pricing", "home"],
      },
      {
        topic: "Text messages",
        ours: OURS.sms,
        theirs: "An SMS allowance per month that varies by plan.",
        source: ["pricing"],
      },
      {
        topic: "Marketing",
        ours: OURS.marketing,
        theirs: "Marketr automated marketing listed on all plans.",
        source: ["pricing"],
      },
      {
        topic: "Field jobs and mail",
        ours: OURS.field,
        theirs: "Field Jobs listed on all plans; Snail Mail in the U.S. with stamp credits bought separately.",
        source: ["pricing"],
      },
      {
        topic: "API",
        ours: OURS.api,
        theirs: "Mentions an app center of integrations and an API.",
        source: ["home"],
      },
      {
        topic: "Parts suppliers",
        ours: OURS.suppliers,
        theirs: "Mobile Defenders, iFixit and Wholesale Gadget Parts listed in the App Center, plus vendor catalogs.",
        source: ["integrations"],
      },
    ],
    theirFit: [
      "RepairShopr lists field jobs, mailed letters in the U.S., a customer map, localization and a large app center with integrations such as Slack, Google Calendar, PayPal and IT management tools. If your business depends on any of those, Repairs helper does not offer them today.",
      "Repairs helper is also in beta. Past repairs come across from a spreadsheet, but past invoices, payments and photos do not, and Stripe, Square, email and SMS each need setting up and testing before customers rely on them.",
    ],
    faqs: [
      {
        q: "Is Repairs helper a good RepairShopr alternative for a small shop?",
        a: "It can be if you run an in-shop repair counter and want tickets, POS, inventory and a customer portal without per-user pricing during the beta. If you rely on field jobs, mailed letters or a specific RepairShopr integration, check that first: those are not in Repairs helper.",
      },
      {
        q: "Can I import my data from RepairShopr?",
        a: "Yes, from spreadsheet or CSV exports: customers, products and past repairs, each with a preview before anything is saved. Past invoices, payments and photos don't move across.",
      },
      {
        q: "Where did the RepairShopr details come from?",
        a: "From RepairShopr's own public pricing, features, integrations and home pages, checked on December 14, 2026. Plans and prices change, so confirm on their site before deciding.",
      },
      {
        q: "How much does RepairShopr cost?",
        a: "On its pricing page, checked December 14, 2026: Starter $74.99, Repair Shop $164.99 and Big Chain $174.99 USD a month billed annually, or $89.99, $179.99 and $189.99 USD billed monthly. Starter includes one user account and 75 tickets and invoices a month.",
      },
      {
        q: "Is Repairs helper affiliated with RepairShopr?",
        a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. RepairShopr is a trademark of its owner.",
      },
    ],
    sections: [
      {
        id: "pricing",
        title: "RepairShopr pricing, worked through",
        paragraphs: [
          "RepairShopr's pricing page, checked December 14, 2026, lists three plans in US dollars. Starter is $74.99 a month billed annually or $89.99 billed monthly, with one user account, one location and 75 tickets and invoices a month. Repair Shop is $164.99 or $179.99, with 10 user accounts, one location and unlimited tickets and invoices. Big Chain is $174.99 or $189.99, with 10 user accounts and 2+ locations.",
          "Because Starter has one user account, a shop with two or more staff signing in needs Repair Shop: $164.99 × 12 = $1,979.88 a year on annual billing, or $179.99 × 12 = $2,159.88 a year on monthly billing, before text message costs and paid extras. Each plan includes an SMS allowance that varies by plan, and the page notes SMS is a paid service.",
          "Repairs helper is $0 during the beta for any number of staff and locations. Costs from the providers you connect still apply, such as card processing from Stripe or Square and text messages from Twilio.",
        ],
      },
      {
        id: "integrations",
        title: "RepairShopr integrations",
        intro: "RepairShopr's App Center lists a long set of integrations. Grouped as it presents them:",
        list: [
          "Payments: Worldpay, ACH, PayPal, Square, Authorize.net and Stripe.",
          "Accounting: QuickBooks Desktop and QuickBooks Online, and Xero.",
          "Parts: Mobile Defenders, iFixit, Wholesale Gadget Parts and vendor catalogs.",
          "Text messages: Twilio and Flowroute.",
          "IT and managed services: IT Glue, SolarWinds N-central and RMM, Ninja, ScreenConnect and TeamViewer, among others.",
          "Other: Zapier, Mailchimp, WooCommerce, Slack, Microsoft Teams, Google Calendar, ShipStation and ShipRush.",
        ],
        after: [
          "Repairs helper connects to fewer services. If your shop depends on an integration on RepairShopr's list that is not on ours, that alone may decide it. What Repairs helper connects to today:",
        ],
        points: OUR_INTEGRATIONS,
      },
      {
        id: "switching",
        title: "Switching from RepairShopr: an honest guide",
        intro: "There is no one-click migration yet. This is how to move without losing anything:",
        steps: switchingSteps("RepairShopr"),
      },
      {
        id: "competitors",
        title: "RepairShopr competitors",
        paragraphs: [
          "Shops comparing RepairShopr usually also look at RepairDesk, Orderry, MyGadgetRepairs and RepairCMS. Each comparison below uses that company's own published details, with the date checked, and lists where it may suit you better than Repairs helper.",
        ],
        links: [
          COMPARE_LINKS["repairshopr-vs-repairdesk"],
          COMPARE_LINKS["repairdesk-alternative"],
          COMPARE_LINKS["orderry-alternative"],
          COMPARE_LINKS["mygadgetrepairs-alternative"],
          COMPARE_LINKS["repaircms-alternative"],
        ],
      },
    ],
  },
  {
    slug: "repairdesk-alternative",
    competitor: "RepairDesk",
    summary: "Per-store pricing, users per location, SMS credits, card terminals and integrations, side by side.",
    metaTitle: "RepairDesk Alternative: Pricing Compared | Repairs helper",
    metaDescription:
      "RepairDesk alternative: its per-store pricing, users, SMS credits and integrations next to Repairs helper, with sources and the date checked.",
    query: "RepairDesk alternative",
    h1: "Repairs helper as a RepairDesk alternative",
    lede:
      "RepairDesk is an established repair shop POS, priced per store. Repairs helper is a newer one in beta. This page puts the two side by side using only what RepairDesk publishes on its own website (checked December 14, 2026), so you can see where each fits.",
    checked: "2026-12-14",
    sources: {
      pricing: { href: "https://www.repairdesk.co/pricing/", label: "RepairDesk pricing page" },
      integrations: { href: "https://www.repairdesk.co/integrations/", label: "RepairDesk integrations page" },
      payments: { href: "https://www.repairdesk.co/features/repairdesk-payments/", label: "RepairDesk Payments page" },
      inventory: {
        href: "https://www.repairdesk.co/features/inventory-management-software/",
        label: "RepairDesk inventory page",
      },
      marketing: { href: "https://www.repairdesk.co/features/marketing-automation-tool/", label: "RepairDesk marketing page" },
      multiLocation: {
        href: "https://www.repairdesk.co/multi-location-pos-system-for-repair-shops/",
        label: "RepairDesk multi-location page",
      },
      mailIn: { href: "https://www.repairdesk.co/mail-in-repair/", label: "RepairDesk mail-in repair page" },
      portal: {
        href: "https://help.repairdesk.co/portal/en/kb/articles/customer-portal",
        label: "RepairDesk help: customer portal",
      },
      sms: { href: "https://help.repairdesk.co/portal/en/kb/articles/repairdesk-sms", label: "RepairDesk help: RepairDesk SMS" },
      api: { href: "https://help.repairdesk.co/portal/en/kb/api", label: "RepairDesk help: API" },
    },
    rows: [
      {
        topic: "Published price",
        ours: OURS.price,
        theirs:
          "Essential $99 and Growth $149 per store per month, or $79 and $119 per store per month billed annually; Advanced is a custom quote. The page shows “$” without naming the currency.",
        source: ["pricing"],
      },
      {
        topic: "Staff accounts",
        ours: OURS.staff,
        theirs: "5 users per location on Essential, 8 on Growth and unlimited on Advanced.",
        source: ["pricing"],
      },
      {
        topic: "Tickets and invoices",
        ours: OURS.limits,
        theirs: "Unlimited tickets on every plan.",
        source: ["pricing"],
      },
      {
        topic: "Locations",
        ours: OURS.locations,
        theirs: "Priced per store, with multiple locations and stock transfers between stores.",
        source: ["pricing", "multiLocation"],
      },
      {
        topic: "Trying it",
        ours: OURS.trying,
        theirs: "The pricing page's Free Trial button leads to a demo request; no free plan is listed.",
        source: ["pricing"],
      },
      {
        topic: "Customer portal",
        ours: OURS.portal,
        theirs: "Customers log in to create tickets, see estimates, invoices and messages, and pay online.",
        source: ["portal"],
      },
      {
        topic: "Point of sale",
        ours: OURS.pos,
        theirs: "Card terminals through Square, Paymentsense (UK and Ireland), Tyro (Australia) and RepairDesk's own payments service.",
        source: ["integrations", "payments"],
      },
      {
        topic: "Inventory",
        ours: OURS.inventory,
        theirs: "Serial and IMEI tracking, purchase orders, supplier returns, transfers between stores, barcode labels and spreadsheet import.",
        source: ["inventory"],
      },
      {
        topic: "Online payments",
        ours: OURS.payments,
        theirs: "Pay Now links on invoices sent by email or text; Stripe, PayPal and Square listed.",
        source: ["payments", "integrations"],
      },
      {
        topic: "Accounting",
        ours: OURS.accounting,
        theirs: "QuickBooks Online and Xero listed on every plan.",
        source: ["pricing"],
      },
      {
        topic: "Text messages",
        ours: OURS.sms,
        theirs: "RepairDesk SMS, sold as credit packs (1 credit per 160 characters), with a recurring fee for a local number.",
        source: ["sms"],
      },
      {
        topic: "Marketing",
        ours: OURS.marketing,
        theirs:
          "Email and SMS campaigns, automated follow-ups and review requests; Email Campaigns, Loyalty and Gift Cards are marked paid on Essential.",
        source: ["marketing", "pricing"],
      },
      {
        topic: "Field jobs and mail-in",
        ours: OURS.field,
        theirs: "A Mail-in Suite add-on with ShipStation shipping labels and a portal for business customers.",
        source: ["mailIn"],
      },
      {
        topic: "API",
        ours: OURS.api,
        theirs: "API access listed on every plan, with an API key or OAuth 2.0; Zapier listed among integrations.",
        source: ["pricing", "api", "integrations"],
      },
      {
        topic: "Parts suppliers",
        ours: OURS.suppliers,
        theirs:
          "Injured Gadgets, MobileSentrix, Phone LCD Parts, Wholesale Gadget Parts, Parts4Cell and other parts suppliers listed among integrations.",
        source: ["integrations"],
      },
    ],
    theirFit: [
      "RepairDesk lists features Repairs helper does not have today: a buyback and trade-in widget, a Mail-in Suite, prepaid PIN sales for US carriers, an AI receptionist and phone system, a shared inbox for Messenger, Google Business and web chat, a longer list of parts supplier integrations than Repairs helper's, and an interface that can be translated into many languages. If your shop depends on any of those, check them first.",
      "RepairDesk also says it migrates data from other systems for free. Repairs helper is in beta: past repairs come across from a spreadsheet, but past invoices, payments and photos do not, and Stripe, Square, email and SMS each need setting up and testing before customers rely on them.",
    ],
    faqs: [
      {
        q: "Is Repairs helper a good RepairDesk alternative?",
        a: "It can be if you run an in-shop repair counter and want tickets, POS, inventory and a customer portal without per-store or per-user pricing during the beta. If you rely on buyback, mail-in repairs, carrier PIN sales or a specific integration, check that first: those are not in Repairs helper.",
      },
      {
        q: "How does pricing compare for a shop with two stores?",
        a: "RepairDesk prices per store, so two stores on Essential start at $198 a month billed monthly, or $158 a month billed annually, before paid add-ons and SMS credits. Repairs helper is $0 for any number of locations during the beta.",
      },
      {
        q: "Can I import my data from RepairDesk?",
        a: "Yes, from spreadsheet or CSV exports: customers, products and past repairs, each with a preview before anything is saved. Past invoices, payments and photos don't move across.",
      },
      {
        q: "Where did the RepairDesk details come from?",
        a: "From RepairDesk's own pricing, features, integrations and help pages, checked on December 14, 2026. Plans and prices change, so confirm on their site before deciding.",
      },
      {
        q: "Is Repairs helper affiliated with RepairDesk?",
        a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. RepairDesk is a trademark of its owner.",
      },
    ],
    sections: [
      {
        id: "pricing",
        title: "RepairDesk pricing, worked through",
        paragraphs: [
          "RepairDesk's pricing page, checked December 14, 2026, prices each plan per store per month. Essential is $99 billed monthly or $79 billed annually, with 5 users per location. Growth is $149 or $119, with 8 users per location. Advanced is a custom quote with unlimited users. The page shows “$” without naming the currency.",
          "For one store on Essential that is $79 × 12 = $948 a year billed annually, or $99 × 12 = $1,188 billed monthly. A shop with three stores on Growth, billed annually, is $119 × 3 × 12 = $4,284 a year, before paid add-ons and SMS credits.",
          "Card processing through RepairDesk Payments is listed from 2.6% + $0.10 per swiped transaction on Essential and as low as 2.4% + $0.10 on Growth. Repairs helper is $0 during the beta for any number of stores and staff; card processing is billed by Stripe or Square under your own account.",
        ],
      },
      {
        id: "integrations",
        title: "RepairDesk integrations",
        intro: "RepairDesk's integrations page lists, by group:",
        list: [
          "Payments: RepairDesk Payments, Square, PayPal, Stripe, Paymentsense, Tyro and PayFacto.",
          "Accounting and tax: QuickBooks Online, Xero and Avalara.",
          "Parts: Injured Gadgets, MobileSentrix, Phone LCD Parts, Wholesale Gadget Parts, Parts4Cell, Nexus Cellular, Balaji Wireless, Mobilenzo and One Source Suppliers, plus Reusely and OrderSync.",
          "Online store: WooCommerce, Shopify and STACKS.",
          "Messages and calls: RepairDesk SMS, Clickatell, SMS Broadcast, SMS Global and the 3CX phone system.",
          "Other: ShipStation, Mailchimp, Campaigner, Zapier, Integrately, Google Calendar and M360 diagnostics.",
        ],
        after: ["RepairDesk notes that not every integration is available on every plan. What Repairs helper connects to today:"],
        points: OUR_INTEGRATIONS,
      },
      {
        id: "switching",
        title: "Switching from RepairDesk",
        steps: switchingSteps("RepairDesk"),
        links: [COMPARE_LINKS["repairshopr-vs-repairdesk"], COMPARE_LINKS["repairshopr-alternative"]],
      },
    ],
  },
  {
    slug: "orderry-alternative",
    competitor: "Orderry",
    summary: "Plans with per-employee and per-location fees, card terminals, field service and integrations, side by side.",
    metaTitle: "Orderry Alternative: Pricing Compared | Repairs helper",
    metaDescription:
      "Repairs helper and Orderry side by side: plans, per-employee and per-location fees, card terminals, inventory and integrations. Checked December 2026.",
    query: "Orderry alternative",
    h1: "Repairs helper as an Orderry alternative",
    lede:
      "Orderry is a work-order and POS platform for repair shops and other service businesses, with plans priced in US dollars. Repairs helper is a newer repair shop app in beta. This page puts the two side by side using only what Orderry publishes on its own website (checked December 14, 2026), so you can see where each fits.",
    checked: "2026-12-14",
    sources: {
      pricing: { href: "https://orderry.com/pricing/", label: "Orderry pricing page" },
      plansHelp: {
        href: "https://help.orderry.com/en/articles/9148864-orderry-subscription-plans-features-and-benefits",
        label: "Orderry help: subscription plans",
      },
      integrations: { href: "https://orderry.com/integrations/", label: "Orderry integrations page" },
      statusWidget: {
        href: "https://help.orderry.com/en/articles/9139796-work-order-status-widget",
        label: "Orderry help: work order status widget",
      },
      publicPages: {
        href: "https://help.orderry.com/en/articles/10079097-how-to-set-up-public-pages-for-work-orders-and-estimates",
        label: "Orderry help: public work order and estimate pages",
      },
      square: {
        href: "https://help.orderry.com/en/articles/12166156-how-do-i-connect-and-set-up-integration-with-square",
        label: "Orderry help: Square integration",
      },
      purchaseOrders: { href: "https://orderry.com/purchase-order-software-20379/", label: "Orderry purchase order page" },
      twilio: { href: "https://help.orderry.com/en/articles/9134669-integration-with-twilio", label: "Orderry help: Twilio integration" },
      notifications: {
        href: "https://orderry.com/customer-notification-system-20411/",
        label: "Orderry customer notifications page",
      },
      fieldService: {
        href: "https://orderry.com/field-service-management-software-20172/",
        label: "Orderry field service page",
      },
      api: { href: "https://orderry.readme.io/reference/getting-started-page", label: "Orderry API reference" },
      app: { href: "https://orderry.com/work-order-app-20197/", label: "Orderry app page" },
    },
    rows: [
      {
        topic: "Published price",
        ours: OURS.price,
        theirs: "Hobby $39 a month; Startup from $69, Business from $99 and Enterprise from $199 a month, in USD. Paying annually saves 10%.",
        source: ["pricing"],
      },
      {
        topic: "Staff accounts",
        ours: OURS.staff,
        theirs:
          "Hobby includes 2 employees. Startup, Business and Enterprise include 3, with extra employees at $6, $9 or $19 a month each, up to 15, 150 or 1,500.",
        source: ["pricing"],
      },
      {
        topic: "Work orders",
        ours: OURS.limits,
        theirs: "Hobby is limited to 100 work orders per 30 days; the other plans are not limited.",
        source: ["pricing", "plansHelp"],
      },
      {
        topic: "Locations",
        ours: OURS.locations,
        theirs: "Hobby is one location and cannot be extended; on the other plans each extra location costs $49, $79 or $179 a month.",
        source: ["pricing"],
      },
      {
        topic: "Trying it",
        ours: OURS.trying,
        theirs: "A 7-day free trial with no credit card required; no free plan.",
        source: ["pricing"],
      },
      {
        topic: "Customer portal",
        ours: OURS.portal,
        theirs:
          "A website widget where customers check work-order status by phone number (Startup and up), and public pages where clients view, approve and pay work orders and estimates.",
        source: ["statusWidget", "publicPages"],
      },
      {
        topic: "Point of sale",
        ours: OURS.pos,
        theirs: "Card terminals through Stripe, Square and SumUp, including Square Terminal and Stripe's readers, plus Tap to Pay.",
        source: ["integrations", "square"],
      },
      {
        topic: "Inventory",
        ours: OURS.inventory,
        theirs: "Serial tracking, purchase orders with reorder suggestions, barcode labels, stocktaking and bulk product import.",
        source: ["pricing", "purchaseOrders"],
      },
      {
        topic: "Online payments",
        ours: OURS.payments,
        theirs: "Stripe, Square and SumUp for payment links, scan-to-pay QR codes and invoice payments.",
        source: ["integrations"],
      },
      {
        topic: "Accounting",
        ours: OURS.accounting,
        theirs: "QuickBooks Online and Xero, with two-way sync of invoices and payments.",
        source: ["integrations"],
      },
      {
        topic: "Text messages",
        ours: OURS.sms,
        theirs: "Sent through your own Twilio, BulkSMS or Zadarma account, which you open and fund.",
        source: ["twilio"],
      },
      {
        topic: "Marketing",
        ours: OURS.marketing,
        theirs: "Bulk SMS campaigns, review requests, gift cards, loyalty points and online booking.",
        source: ["notifications", "pricing"],
      },
      {
        topic: "Field jobs",
        ours: OURS.field,
        theirs: "A dispatch calendar, and a mobile app for technicians to update jobs, capture photos and signatures and take payment on site.",
        source: ["fieldService"],
      },
      {
        topic: "Apps",
        ours: OURS.devices,
        theirs: "A free Orderry app for iOS and Android, and a separate dashboard app for owners.",
        source: ["app"],
      },
      {
        topic: "API",
        ours: OURS.api,
        theirs: "REST API with API keys, webhooks and an MCP server on Startup and up; Zapier, Make and n8n listed.",
        source: ["api", "pricing"],
      },
    ],
    theirFit: [
      "Orderry covers more than repair: it is also sold to service businesses such as HVAC and cleaning, and lists field service with on-site payments, payroll with commissions, phone calls through Aircall or Twilio Voice, one inbox for WhatsApp, Instagram and Messenger, online store sync with Shopify and WooCommerce, VIN and IMEI lookups, and native mobile apps. If your business depends on any of those, Repairs helper does not offer them today.",
      "Repairs helper is in beta: past repairs come across from a spreadsheet, but past invoices, payments and photos do not, and Stripe, Square, email and SMS each need setting up and testing before customers rely on them.",
    ],
    faqs: [
      {
        q: "Is Repairs helper a good Orderry alternative?",
        a: "It can be if you run an in-shop repair counter and want tickets, POS, inventory and a customer portal without per-employee or per-location fees during the beta. If you rely on field service, payroll, phone calls in the app or a specific integration, check that first: those are not in Repairs helper.",
      },
      {
        q: "How does pricing compare for a shop with five staff?",
        a: "On Orderry's Startup plan, five employees means the plan price from $69 a month plus two extra employees at $6 each, so from $81 a month before add-ons. Repairs helper includes every staff account at $0 during the beta.",
      },
      {
        q: "Can I import my data from Orderry?",
        a: "Yes, from spreadsheet or CSV exports: customers, products and past repairs, each with a preview before anything is saved. Past invoices, payments and photos don't move across.",
      },
      {
        q: "Where did the Orderry details come from?",
        a: "From Orderry's own pricing, features, integrations and help pages, checked on December 14, 2026. Its prices are in US dollars. Plans change, so confirm on their site before deciding.",
      },
      {
        q: "Is Repairs helper affiliated with Orderry?",
        a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. Orderry is a trademark of its owner.",
      },
    ],
    sections: [
      {
        id: "pricing",
        title: "Orderry pricing, worked through",
        paragraphs: [
          "Orderry's prices are in US dollars, and paying annually saves 10%. Startup is from $69 a month with 3 employees included and extra employees at $6 each; each extra location on Startup is $49 a month.",
          "A shop with five staff and two locations on Startup, billed monthly, is from $69 + 2 × $6 + $49 = $130 a month, or $1,560 a year, before add-ons and text message costs from your SMS provider. Hobby, at $39 a month, is limited to 2 employees, one location and 100 work orders per 30 days.",
          "Repairs helper is $0 during the beta with every staff account and location included.",
        ],
      },
      {
        id: "switching",
        title: "Switching from Orderry",
        steps: switchingSteps("Orderry"),
        links: [COMPARE_LINKS["repairshopr-alternative"], COMPARE_LINKS["repairdesk-alternative"], COMPARE_LINKS["repaircms-alternative"]],
      },
    ],
  },
  {
    slug: "mygadgetrepairs-alternative",
    competitor: "MyGadgetRepairs",
    summary: "Plans in pounds with user, ticket and shop limits, the free plan, portal, card terminals and integrations, side by side.",
    metaTitle: "MyGadgetRepairs Alternative: Plans Compared | Repairs helper",
    metaDescription:
      "Repairs helper and MyGadgetRepairs side by side: published plans and limits, free options, portal, POS, inventory and integrations. Checked November 2026.",
    query: "MyGadgetRepairs alternative",
    h1: "Repairs helper as a MyGadgetRepairs alternative",
    lede:
      "MyGadgetRepairs is an established repair shop platform based in London, with plans priced in pounds sterling. Repairs helper is a newer one in beta. This page puts the two side by side using only what MyGadgetRepairs publishes on its own website (checked November 1, 2026), so you can see where each fits.",
    checked: "2026-11-01",
    sources: {
      pricing: { href: "https://www.mygadgetrepairs.com/pricing", label: "MyGadgetRepairs pricing page" },
      integrations: { href: "https://www.mygadgetrepairs.com/app-integration/", label: "MyGadgetRepairs integrations page" },
      features: { href: "https://www.mygadgetrepairs.com/features/", label: "MyGadgetRepairs features page" },
      inventory: {
        href: "https://www.mygadgetrepairs.com/features/robust-inventory-management/",
        label: "MyGadgetRepairs inventory page",
      },
      ticketing: {
        href: "https://www.mygadgetrepairs.com/features/repair-ticketing-management/",
        label: "MyGadgetRepairs ticketing page",
      },
      marketing: {
        href: "https://www.mygadgetrepairs.com/features/marketing-campaigns/",
        label: "MyGadgetRepairs marketing page",
      },
      portal: {
        href: "https://docs.mygadgetrepairs.com/customers/what-is-a-customer-portal/",
        label: "MyGadgetRepairs help: customer portal",
      },
      fieldJobs: {
        href: "https://docs.mygadgetrepairs.com/field-jobs/field-jobs-module-work/",
        label: "MyGadgetRepairs help: field jobs",
      },
      api: { href: "https://docs.mygadgetrepairs.com/api/public-api/", label: "MyGadgetRepairs help: public API" },
      webhooks: {
        href: "https://docs.mygadgetrepairs.com/system-settings/how-to-push-notifications-via-webhook/",
        label: "MyGadgetRepairs help: webhooks",
      },
    },
    rows: [
      {
        topic: "Published price",
        ours: OURS.price,
        theirs:
          "Four plans in GBP: Free for Life £0, Regular £30, Enterprise £60 (£54 billed yearly) and Premium £270 (£243 billed yearly) a month. Extra shops cost £40, £75 or £90 each, depending on the plan.",
        source: ["pricing"],
      },
      {
        topic: "Staff accounts",
        ours: OURS.staff,
        theirs: "Users per location: 1 on Free for Life, 2 on Regular, 10 on Enterprise and unlimited (fair usage) on Premium.",
        source: ["pricing"],
      },
      {
        topic: "Tickets and invoices",
        ours: OURS.limits,
        theirs: "25 a month on Free for Life and 75 on Regular; Enterprise and Premium list unlimited, with fair usage.",
        source: ["pricing"],
      },
      {
        topic: "Locations",
        ours: OURS.locations,
        theirs: "Free for Life is one shop only; Regular and Enterprise include one, with more at extra cost; Premium includes three.",
        source: ["pricing"],
      },
      {
        topic: "Trying it",
        ours: OURS.trying,
        theirs: "A Free for Life plan, and a 7-day free trial with no payment details required.",
        source: ["pricing"],
      },
      {
        topic: "Customer portal",
        ours: OURS.portal,
        theirs:
          "On all plans: customers follow tickets, accept or reject estimates, pay invoices (with a payment integration) and see warranties; access by email invitation.",
        source: ["pricing", "portal"],
      },
      {
        topic: "Point of sale",
        ours: OURS.pos,
        theirs: "Card terminal integrations listed for Dojo (Payment Sense) and the SumUp Solo reader, and card swiping through Authorize.net.",
        source: ["integrations"],
      },
      {
        topic: "Inventory",
        ours: OURS.inventory,
        theirs: "Serialised stock, purchase orders with partial receipts, barcode labels, transfers between locations, and spreadsheet import and export.",
        source: ["inventory"],
      },
      {
        topic: "Online payments",
        ours: OURS.payments,
        theirs: "Many gateways listed, including Stripe, Square, PayPal, Worldpay, Klarna and Authorize.net.",
        source: ["integrations"],
      },
      {
        topic: "Accounting",
        ours: OURS.accounting,
        theirs:
          "Xero and QuickBooks, each needing an extra recurring subscription, plus Sage Accounting, FreeAgent, MYOB AccountRight and Yuki.",
        source: ["integrations"],
      },
      {
        topic: "Text messages",
        ours: OURS.sms,
        theirs: "Through a third-party SMS gateway you connect, such as Twilio, ClickSend, textlocal or Vonage.",
        source: ["integrations"],
      },
      {
        topic: "Marketing",
        ours: OURS.marketing,
        theirs: "Email and SMS campaigns, coupons, loyalty rewards, gift cards, feedback surveys and a reviews widget.",
        source: ["marketing", "features"],
      },
      {
        topic: "Field jobs and mail-in",
        ours: OURS.field,
        theirs:
          "A field service module with a calendar, technician assignment and map view; mail-in repairs at intake, with courier integrations listed.",
        source: ["fieldJobs", "ticketing", "integrations"],
      },
      {
        topic: "API",
        ours: OURS.api,
        theirs: "A REST API with a key from the shop settings, and outgoing webhooks.",
        source: ["api", "webhooks"],
      },
    ],
    theirFit: [
      "MyGadgetRepairs lists a lot that Repairs helper does not have today: buyback and trade-in, loan devices, RMA returns, field service, mail-in repairs with courier integrations, an Apple GSX integration, device checks such as CheckMEND, gift cards and loyalty rewards, and many interface languages and currencies. If your shop depends on any of those, check them first.",
      "Its Free for Life plan also stays free, within its limits of one user, one shop and 25 tickets and invoices a month. Repairs helper is in beta: past repairs come across from a spreadsheet, but past invoices, payments and photos do not, and Stripe, Square, email and SMS each need setting up and testing before customers rely on them.",
    ],
    faqs: [
      {
        q: "Is Repairs helper a good MyGadgetRepairs alternative?",
        a: "It can be if you run an in-shop repair counter and want tickets, POS, inventory and a customer portal with every staff account included during the beta. If you rely on buyback, field service, mail-in repairs, Apple GSX or a specific integration, check that first: those are not in Repairs helper.",
      },
      {
        q: "MyGadgetRepairs has a free plan. How is Repairs helper different?",
        a: "MyGadgetRepairs' Free for Life plan lists one user, one shop and 25 tickets and invoices a month. Repairs helper has no plan tiers during the beta, so every staff account and location is included. Its paid plans have not been announced and will be announced well before anything changes.",
      },
      {
        q: "Can I import my data from MyGadgetRepairs?",
        a: "Yes, from spreadsheet or CSV exports: customers, products and past repairs, each with a preview before anything is saved. Past invoices, payments and photos don't move across.",
      },
      {
        q: "Where did the MyGadgetRepairs details come from?",
        a: "From MyGadgetRepairs' own pricing, features, integrations and help pages, checked on November 1, 2026. Its prices are listed in pounds sterling. Plans change, so confirm on their site before deciding.",
      },
      {
        q: "Is Repairs helper affiliated with MyGadgetRepairs?",
        a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. MyGadgetRepairs is a trademark of its owner.",
      },
    ],
  },
  {
    slug: "repaircms-alternative",
    competitor: "RepairCMS",
    summary: "Euro plans by user count, the 14-day trial, add-ons, integrations and apps, side by side.",
    metaTitle: "RepairCMS Alternative: Plans and Pricing | Repairs helper",
    metaDescription:
      "RepairCMS alternative: its euro plans, users per plan, add-ons, integrations and trial next to Repairs helper, with sources and the date checked.",
    query: "RepairCMS alternative",
    h1: "Repairs helper as a RepairCMS alternative",
    lede:
      "RepairCMS is repair shop software from Candy Melon Software GmbH in Austria, priced in euros. Repairs helper is a newer one in beta, built in Canada. This page puts the two side by side using only what RepairCMS publishes on its own website (checked December 14, 2026), so you can see where each fits.",
    checked: "2026-12-14",
    sources: {
      pricing: { href: "https://repaircms.com/pricing/", label: "RepairCMS pricing page" },
      integrations: { href: "https://repaircms.com/apps-and-integrations/", label: "RepairCMS apps and integrations page" },
      comparison: { href: "https://repaircms.com/comparison/", label: "RepairCMS plan comparison page" },
      legal: { href: "https://repaircms.com/legal-disclosure/", label: "RepairCMS legal disclosure" },
    },
    rows: [
      {
        topic: "Published price",
        ours: OURS.price,
        theirs:
          "Starter €29, Business €69 and Team €99 a month billed annually, or €32, €77 and €110 billed monthly; Enterprise from €299 (annual) or €329 (monthly). All excluding VAT.",
        source: ["pricing"],
      },
      {
        topic: "Staff accounts",
        ours: OURS.staff,
        theirs:
          "Starter 1 user, Business 2 and Team 3; Enterprise 3 per location. Extra users on Business and up are €22.50 a month (annual) or €25 (monthly).",
        source: ["pricing"],
      },
      {
        topic: "Repair jobs",
        ours: OURS.limits,
        theirs: "Unlimited repair jobs on every plan.",
        source: ["pricing"],
      },
      {
        topic: "Locations",
        ours: OURS.locations,
        theirs: "Multiple locations on Enterprise, with each extra location at €99 a month (annual) or €110 (monthly).",
        source: ["pricing"],
      },
      {
        topic: "Trying it",
        ours: OURS.trying,
        theirs: "A 14-day free trial with everything in Team. It ends on its own and does not turn into a paid subscription.",
        source: ["pricing"],
      },
      {
        topic: "Customer portal",
        ours: OURS.portal,
        theirs:
          "Online repair status and payment links on every plan; estimates customers approve online from Business; a B2B Partner Portal on Enterprise or as an add-on to Team.",
        source: ["pricing"],
      },
      {
        topic: "Point of sale",
        ours: OURS.pos,
        theirs: "A cash register through the HelloCash integration (Germany and Austria, in early access), with SumUp card terminals.",
        source: ["integrations"],
      },
      {
        topic: "Inventory",
        ours: OURS.inventory,
        theirs: "Spare parts and stock management from Team; a Purchasing Hub add-on for Business and up.",
        source: ["pricing"],
      },
      {
        topic: "Online payments",
        ours: OURS.payments,
        theirs: "Ultimate FastPAY through Stripe, at the Stripe fee plus €0.25 per transaction.",
        source: ["integrations"],
      },
      {
        topic: "Accounting",
        ours: OURS.accounting,
        theirs: "Invoices and e-invoices on every plan; Lexware Office integration.",
        source: ["pricing", "integrations"],
      },
      {
        topic: "Text messages",
        ours: OURS.sms,
        theirs: "Through your own seven.io account, which bills SMS separately.",
        source: ["pricing", "integrations"],
      },
      {
        topic: "Shipping",
        ours: OURS.shipping,
        theirs: "DHL shipping labels through the Repair Logistics add-on, included in Enterprise.",
        source: ["pricing", "integrations"],
      },
      {
        topic: "Apps",
        ours: OURS.devices,
        theirs: "A RepairCMS app for iPhone and Android, included in every plan, for check-in, serial scanning and signatures.",
        source: ["integrations"],
      },
      {
        topic: "Setup and migration",
        ours: OURS.migration,
        theirs: "CSV or Excel import is free and done by you; Onboarding Plus data migration and setup is €490 one-time, excluding VAT.",
        source: ["pricing"],
      },
    ],
    theirFit: [
      "RepairCMS is built in Austria and lists much that suits shops in Germany and Austria: prices in euros, e-invoices on every plan, a HelloCash cash register with fiscal compliance for Germany and Austria, Lexware Office accounting and DHL shipping labels. If your shop is in Germany or Austria, or ships repairs by DHL, those count for a lot, and Repairs helper does not offer them.",
      "RepairCMS also offers paid data migration and setup, a website repair form builder and a B2B Partner Portal for business customers. Repairs helper is in beta: past repairs come across from a spreadsheet, but past invoices, payments and photos do not, and Stripe, Square, email and SMS each need setting up and testing before customers rely on them.",
    ],
    faqs: [
      {
        q: "Is Repairs helper a good RepairCMS alternative?",
        a: "It can be if you run an in-shop repair counter, especially in North America, and want tickets, a point of sale with card readers, inventory and a customer portal without per-user pricing during the beta. If you need German e-invoicing, HelloCash, Lexware or DHL labels, RepairCMS covers those and Repairs helper does not.",
      },
      {
        q: "How much does RepairCMS cost for a shop with four staff?",
        a: "Team includes 3 users, so a fourth is an extra user: €99 + €22.50 = €121.50 a month billed annually, or €110 + €25 = €135 billed monthly, excluding VAT. Repairs helper includes every staff account at $0 during the beta.",
      },
      {
        q: "Can I import my data from RepairCMS?",
        a: "Yes, from spreadsheet or CSV exports: customers, products and past repairs, each with a preview before anything is saved. Past invoices, payments and photos don't move across.",
      },
      {
        q: "Where did the RepairCMS details come from?",
        a: "From RepairCMS's own pricing, plan comparison, apps and integrations and legal disclosure pages, checked on December 14, 2026. Prices are in euros excluding VAT. Plans change, so confirm on their site before deciding.",
      },
      {
        q: "Is Repairs helper affiliated with RepairCMS?",
        a: "No. Repairs helper is an independent product operated by Town Media Labs in Edmonton, Canada. RepairCMS is a trademark of its owner.",
      },
    ],
    sections: [
      {
        id: "pricing",
        title: "RepairCMS pricing, worked through",
        paragraphs: [
          "RepairCMS prices plans by how many people sign in, in euros excluding VAT. On annual billing, Starter is €29 a month (€348 a year) for 1 user, Business €69 (€828) for 2 users and Team €99 (€1,188) for 3 users. Monthly billing is €32, €77 and €110. Enterprise is from €299 a month billed annually, with 3 users per location and extra locations at €99 a month.",
          "Features step up with the plan: online estimate approval starts at Business, and stock management and the website repair form at Team. Add-ons are priced separately: Repair Logistics for DHL labels, the Purchasing Hub and the B2B Partner Portal.",
          "Repairs helper is $0 during the beta, with every feature, staff account and location included.",
        ],
      },
      {
        id: "switching",
        title: "Switching from RepairCMS",
        steps: switchingSteps("RepairCMS"),
        links: [COMPARE_LINKS["repairshopr-alternative"], COMPARE_LINKS["orderry-alternative"]],
      },
    ],
  },
];

export function compareBySlug(slug: string): ComparePage | undefined {
  return COMPARE_PAGES.find((page) => page.slug === slug);
}

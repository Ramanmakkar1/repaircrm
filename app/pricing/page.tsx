import { NOT_YET, PriceCard } from "@/components/landing/pricing";
import Link from "next/link";

import {
  Band,
  ClosingCta,
  FaqSection,
  PageHero,
  PointGrid,
  Related,
} from "@/components/marketing/parts";
import { COMPARE_LINK, CONTACT_LINK } from "@/components/marketing/related";
import { MarketingShell } from "@/components/marketing/shell";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, faqSchema, softwareSchema } from "@/lib/seo/schema";

export const metadata = pageMetadata({
  title: "Repair Shop Software Cost and Pricing | Repairs helper",
  description:
    "Repairs helper is free during the beta: no tiers, no per-seat fees, no credit card. See what is included and which third-party fees can apply.",
  path: "/pricing",
});

const TRAIL = [{ name: "Pricing", path: "/pricing" }];

const FAQS = [
  {
    q: "Is Repairs helper really free?",
    a: "Yes, during the beta. Signing up creates your shop and owner account, and there is no billing anywhere in the product right now.",
  },
  {
    q: "How much does repair shop software cost?",
    a: "Published prices for other repair shop software, checked December 14, 2026, run from $39 to about $199 a month for the dollar-priced plans, and more with extra stores, users or locations. Repairs helper is $0 during the beta with every staff account included.",
  },
  {
    q: "Do I need a credit card to sign up?",
    a: "No. Nothing in Repairs helper asks for a card.",
  },
  {
    q: "Is there a limit on staff or repairs?",
    a: "There are no feature tiers and no per-seat charges during the beta. AI features have daily per-shop limits (400 text, 200 voice and 100 photo requests a day) to keep the service fair for everyone.",
  },
  {
    q: "What will it cost after the beta?",
    a: "Paid plans have not been announced. They will be announced well before anything changes, and your data stays exportable the whole time.",
  },
  {
    q: "What could I pay for while it is free?",
    a: "Services you connect may charge you directly: Stripe or Square for card processing, Twilio for text messages, and your email provider. Splitforms webhooks for website enquiries need a paid Splitforms plan.",
  },
  {
    q: "Can I take my data with me?",
    a: "Owners can export customers, invoices, payments and report data to CSV at any time. A complete archive of every record is not available yet.",
  },
];

/** Figures from each company's own pricing page, as cited on the comparison pages (checked December 14, 2026). */
const MARKET = [
  { name: "RepairShopr", href: "/compare/repairshopr-alternative", price: "$74.99 to $174.99 USD", note: "Billed annually, or $89.99 to $189.99 billed monthly. Priced by plan, with 1 user account on Starter." },
  { name: "RepairDesk", href: "/compare/repairdesk-alternative", price: "$79 or $119", note: "Per store, billed annually, or $99 or $149 billed monthly. Advanced is a custom quote." },
  { name: "Orderry", href: "/compare/orderry-alternative", price: "$39 to $199 USD", note: "$39 for Hobby, then from $69, $99 and $199, plus fees for extra employees and locations." },
  { name: "RepairCMS", href: "/compare/repaircms-alternative", price: "€29 to €99", note: "Billed annually for 1 to 3 users, Enterprise from €299, excluding VAT." },
];

const CHECKS = [
  {
    title: "Count your seats",
    body: "Many repair shop tools price by user or location. Here every staff account is included during the beta, with owner, technician and front-desk roles.",
  },
  {
    title: "Price your card processing",
    body: "Repairs helper does not add a fee to card payments. Your processor (Stripe or Square) charges its own rates, or you keep your bank's terminal and record payments manually.",
  },
  {
    title: "Price your messages",
    body: "Text messages are billed by your SMS provider. Email sending depends on the provider set up for your shop.",
  },
  {
    title: "Check what you need on day one",
    body: "Stripe, Square, email and SMS all need setup and a test before customers rely on them. The counter, tickets, stock and reports work straight away.",
  },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <JsonLd data={[breadcrumbSchema(TRAIL), softwareSchema(), faqSchema(FAQS)]} />
      <PageHero
        trail={TRAIL}
        title="Repair shop software pricing"
        media={<PriceCard />}
        lede={
          <p>
            One plan, and it costs nothing while Repairs helper is in beta. Below is exactly what is
            included, what is not finished yet, and the third-party costs you might still have.
          </p>
        }
      />

      <Band id="not-yet" title="Before you rely on it" intro={<p>What is not finished yet, or needs an account of your own.</p>}>
        <ul className="border-t border-neutral-300">
          {NOT_YET.map((item) => (
            <li key={item} className="border-b border-neutral-300 py-5 text-body text-neutral-700">
              {item}
            </li>
          ))}
        </ul>
      </Band>

      <Band id="costs" tone="tray" title="Working out what your shop will actually spend">
        <PointGrid points={CHECKS} />
      </Band>

      <Band
        id="market"
        title="What repair shop software usually costs"
        intro={<p>What others list on their own pricing pages, checked December 14, 2026. Each comparison page cites the source.</p>}
      >
        <table className="site-facts stacks">
          <thead>
            <tr>
              <th scope="col">Software</th>
              <th scope="col">Listed price, a month</th>
              <th scope="col">What to know</th>
            </tr>
          </thead>
          <tbody>
            {MARKET.map((row) => (
              <tr key={row.name}>
                <th scope="row">
                  <Link href={row.href} className="text-(--site-accent-ink) underline underline-offset-4">
                    {row.name}
                  </Link>
                </th>
                <td className="site-price">{row.price}</td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-body text-neutral-700">
          On top of the subscription, most shops also pay for card processing and text messages, and sometimes for
          add-ons, extra users or extra locations. Add those up for your own staff and stores before comparing. Weighing
          up the two biggest?{" "}
          <Link href="/compare/repairshopr-vs-repairdesk" className="text-(--site-accent-ink) underline underline-offset-4">
            RepairShopr vs RepairDesk
          </Link>
        </p>
      </Band>

      <FaqSection faqs={FAQS} title="Pricing questions" />
      <Related links={[COMPARE_LINK, CONTACT_LINK, { href: "/features", title: "All features", body: "Every part of the app, with what each one needs before you rely on it." }]} />
      <ClosingCta
        title="Start while it is free"
        body="Create your shop in a few minutes. No credit card needed."
      />
    </MarketingShell>
  );
}

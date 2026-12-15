import { COMPARE_LINKS } from "@/components/marketing/content/compare";
import { VERSUS } from "@/components/marketing/content/versus";
import { Band, ClosingCta, FaqSection, HeroActions, Note, PageHero, Related } from "@/components/marketing/parts";
import { COMPARE_VISUAL } from "@/components/marketing/visuals";
import { PRICING_LINK } from "@/components/marketing/related";
import { ContentSections } from "@/components/marketing/sections";
import { MarketingShell } from "@/components/marketing/shell";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatLongDate } from "@/lib/seo/site";
import { breadcrumbSchema, faqSchema } from "@/lib/seo/schema";

export const metadata = pageMetadata({
  title: VERSUS.metaTitle,
  description: VERSUS.metaDescription,
  path: `/compare/${VERSUS.slug}`,
});

type SourceKey = keyof typeof VERSUS.sources;

function Sources({ ids }: { ids: string[] }) {
  return (
    <>
      {ids.map((id) => {
        const source = VERSUS.sources[id as SourceKey];
        return (
          <a
            key={id}
            href={source.href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block text-[12px] text-neutral-600 underline underline-offset-2"
          >
            Source: {source.label}
          </a>
        );
      })}
    </>
  );
}

export default function RepairShoprVsRepairDeskPage() {
  const checked = `checked ${formatLongDate(VERSUS.checked)}`;
  const trail = [
    { name: "Compare", path: "/compare" },
    { name: `${VERSUS.a} vs ${VERSUS.b}`, path: `/compare/${VERSUS.slug}` },
  ];
  const ours = "Repairs helper (our product)";

  return (
    <MarketingShell>
      <JsonLd data={[breadcrumbSchema(trail), faqSchema(VERSUS.faqs)]} />
      <PageHero visual={COMPARE_VISUAL} trail={trail} eyebrow="Compare" title={VERSUS.h1} lede={<p>{VERSUS.lede}</p>}>
        <HeroActions secondary={{ href: "/compare", label: "All comparisons" }} />
      </PageHero>

      <Band
        id="table"
        tone="tray"
        title="Side by side"
        intro={
          <p>
            {VERSUS.a} and {VERSUS.b} details are paraphrased from the linked pages, {checked}. Prices are as listed
            there. Where we could not confirm a detail, it is left out rather than guessed.
          </p>
        }
      >
        <div className="rounded-2xl bg-white md:overflow-x-auto">
          {/* Below md each row stacks into a card with its own labels; the header row is visually hidden. */}
          <table className="w-full border-collapse text-left text-[14px] leading-relaxed max-md:block md:min-w-[820px]">
            <caption className="sr-only">
              {VERSUS.a} and {VERSUS.b} compared, {checked}, with Repairs helper, our product
            </caption>
            <thead className="max-md:sr-only">
              <tr className="border-b border-neutral-200">
                <th scope="col" className="w-[16%] p-4 font-semibold text-neutral-900">
                  Topic
                </th>
                <th scope="col" className="w-[28%] p-4 font-semibold text-neutral-900">
                  {VERSUS.a} (from its website)
                </th>
                <th scope="col" className="w-[28%] p-4 font-semibold text-neutral-900">
                  {VERSUS.b} (from its website)
                </th>
                <th scope="col" className="w-[28%] p-4 font-semibold text-neutral-900">
                  {ours}
                </th>
              </tr>
            </thead>
            <tbody className="max-md:block">
              {VERSUS.rows.map((row) => (
                <tr
                  key={row.topic}
                  className="border-b border-neutral-100 align-top last:border-0 max-md:block max-md:px-1 max-md:py-3"
                >
                  <th scope="row" className="p-4 font-medium text-neutral-900 max-md:block max-md:pb-1 max-md:text-[16px]">
                    {row.topic}
                  </th>
                  <td className="p-4 text-neutral-700 max-md:block max-md:py-1.5">
                    <span className="block text-[12px] font-semibold text-neutral-900 md:hidden">{VERSUS.a}</span>
                    {row.a}
                    <Sources ids={row.sourceA} />
                  </td>
                  <td className="p-4 text-neutral-700 max-md:block max-md:py-1.5">
                    <span className="block text-[12px] font-semibold text-neutral-900 md:hidden">{VERSUS.b}</span>
                    {row.b}
                    <Sources ids={row.sourceB} />
                  </td>
                  <td className="p-4 text-neutral-700 max-md:block max-md:py-1.5">
                    <span className="block text-[12px] font-semibold text-neutral-900 md:hidden">{ours}</span>
                    {row.ours}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Band>

      <ContentSections sections={VERSUS.sections} first="white" />

      <Band id="sources" title="Sources">
        <div className="max-w-3xl">
          <Note title={`Pages read, ${checked}`}>
            <ul className="space-y-1.5">
              {Object.values(VERSUS.sources).map((source) => (
                <li key={source.href}>
                  <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3">Plans and prices change, so confirm on each company&apos;s site before deciding.</p>
          </Note>
        </div>
      </Band>

      <FaqSection faqs={VERSUS.faqs} title="RepairShopr vs RepairDesk questions" />
      <Related
        links={[
          {
            href: COMPARE_LINKS["repairshopr-alternative"].href,
            title: "RepairShopr alternative",
            body: "RepairShopr's plans, integrations and an honest switching guide, next to Repairs helper.",
          },
          {
            href: COMPARE_LINKS["repairdesk-alternative"].href,
            title: "RepairDesk alternative",
            body: "RepairDesk's per-store pricing and integrations, next to Repairs helper.",
          },
          PRICING_LINK,
        ]}
      />
      <ClosingCta
        title="Or try the third option free"
        body="Create a shop, import a few customers and products from a CSV, and run a test repair through to pickup."
      />
    </MarketingShell>
  );
}

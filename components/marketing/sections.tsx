import { Band, PointGrid, Steps } from "./parts";
import type { ContentSection } from "./content/sections";

/** Extra bands from page data, alternating tray and white from `first`. */
export function ContentSections({
  sections,
  first = "tray",
}: {
  sections: readonly ContentSection[] | undefined;
  first?: "tray" | "white";
}) {
  if (!sections?.length) return null;
  const other = first === "tray" ? "white" : "tray";
  return (
    <>
      {sections.map((section, i) => (
        <Band
          key={section.id}
          id={section.id}
          tone={i % 2 === 0 ? first : other}
          title={section.title}
          intro={section.intro ? <p>{section.intro}</p> : undefined}
        >
          {section.paragraphs || section.list ? (
            <div className="max-w-3xl space-y-4 text-[15px] leading-relaxed text-neutral-700">
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.list ? (
                <ul className="list-disc space-y-1.5 pl-5">
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {section.points ? (
            <div className={section.paragraphs || section.list ? "mt-10" : undefined}>
              <PointGrid points={section.points} />
            </div>
          ) : null}
          {section.steps ? (
            <div className={section.paragraphs || section.list || section.points ? "mt-10" : undefined}>
              <Steps steps={section.steps} />
            </div>
          ) : null}
        </Band>
      ))}
    </>
  );
}

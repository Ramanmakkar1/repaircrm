/**
 * An extra content band on a marketing page: a heading, an optional intro, and
 * then paragraphs, a bullet list, titled points or numbered steps. Pages use it
 * for the sections that only some of them need (a switching guide, the parts of
 * a console repair, how pricing works), drawn with the same Band, PointGrid and
 * Steps as the rest of the page.
 */

export type SectionPoint = { title: string; body: string };

export type ContentSection = {
  /** Anchor id, unique on the page. */
  id: string;
  /** The section's h2. */
  title: string;
  intro?: string;
  paragraphs?: string[];
  list?: string[];
  /** Paragraphs after the list, before any points or steps. */
  after?: string[];
  points?: SectionPoint[];
  steps?: SectionPoint[];
  /** "Read next" links at the end of the section. */
  links?: { href: string; label: string }[];
};

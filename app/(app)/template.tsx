/**
 * A short, calm fade as you move between areas of the app (Home → Repairs →
 * Customers…). Opacity only, on purpose: a transform here would become the
 * containing block for every `position: fixed` bar inside the page (the Next /
 * Save / Pay bars) and make them jump while it ran. Reduced motion turns it off
 * (globals.css, `.rf-page-enter`).
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="rf-page-enter">{children}</div>;
}

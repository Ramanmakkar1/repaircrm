import { ViewTransition } from "react";

/**
 * How one screen gives way to the next.
 *
 * On a phone the new screen slides in and the old one leaves, the way an app
 * moves; which way depends on where the person is going (components/shell/
 * app-motion.tsx sets `data-nav`, globals.css has the slides). The browser
 * animates pictures of the two screens, so the `position: fixed` Next / Save /
 * Pay bars inside a page do not jump, which a transform on this wrapper would
 * make them do. A computer, or a browser without view transitions, gets the
 * calm fade. Reduced motion turns both off.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="rf-screen-in" exit="rf-screen-out" default="none">
      <div className="rf-page-enter">{children}</div>
    </ViewTransition>
  );
}

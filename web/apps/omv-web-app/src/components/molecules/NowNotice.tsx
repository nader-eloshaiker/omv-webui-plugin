// SPDX-License-Identifier: GPL-3.0-or-later
// "What to do now" on an object's page (docs/design/redesign-raid.md 3.2): a notice that stands out
// from the sections round it, as the owner asks of every notice. It sits on its status family's ground
// with that family's stroke all round, leads its h2 with the status icon, and never uses a coloured
// left edge (style guide 10, rule 13). `neutral` is for work under way that asks nothing of the reader
// (an array rebuilding): the muted ground and the Info shape.
//
// The steps are numbered because their order is the content (style guide 10, rule 9): each ends in
// the button that does it, when there is one.
import { StatusIcon } from "@atrium-ui/react-ui-components";
import { Info } from "lucide-react";
import { useId, type ReactNode } from "react";

type Tone = "critical" | "warning" | "neutral";

const GROUND: Record<Tone, string> = {
  critical: "border-critical-stroke bg-critical-wash",
  warning: "border-warning-stroke bg-warning-wash",
  neutral: "border-border bg-muted",
};

const INK: Record<Tone, string> = {
  critical: "text-critical-label",
  warning: "text-warning-label",
  neutral: "text-muted-foreground",
};

export function NowNotice({
  tone,
  heading,
  id,
  children,
}: {
  tone: Tone;
  /** The case's heading, a whole instruction: "Replace the failed disk". */
  heading: ReactNode;
  /** For a jump link to the notice. */
  id?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      data-slot="now-notice"
      data-tone={tone}
      className={`flex min-w-0 flex-col gap-group rounded-card border p-card text-foreground ${GROUND[tone]}`}
    >
      <div className="flex items-center gap-2.5">
        <span className={`flex shrink-0 ${INK[tone]}`}>
          {tone === "neutral" ? (
            <Info aria-hidden="true" className="size-6" />
          ) : (
            <StatusIcon status={tone} className="size-6" />
          )}
        </span>
        <h2 id={headingId} className="text-section text-foreground">
          {heading}
        </h2>
      </div>
      {children}
    </section>
  );
}

/** The steps, in order. */
export function NowSteps({ children }: { children: ReactNode }) {
  return (
    // An explicit role: a list with no markers loses it in some browsers.
    <ol role="list" className="flex max-w-prose flex-col gap-group">
      {children}
    </ol>
  );
}

/** One step: its number (read out, so the order is heard too), what to do, and its button. */
export function NowStep({
  number,
  children,
  action,
}: {
  number: number;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2">
      <span className="text-body font-semibold text-foreground tabular-nums">
        {`${String(number)}.`}
      </span>
      <div className="flex min-w-0 flex-col items-start gap-pair">
        <p>{children}</p>
        {action}
      </div>
    </li>
  );
}

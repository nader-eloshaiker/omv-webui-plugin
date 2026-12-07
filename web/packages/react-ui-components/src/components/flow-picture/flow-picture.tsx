// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

// What a page is for, drawn instead of said (owner, 2026-12-07: "where a sentence can be replaced
// with an obvious visual, do that"): who or what is at each end, and what passes between them. A
// row of things on tiles in the page's area colour, each joined to the next by a short straight line
// (never crossing, never curved: owner, 2026-11-25). The words of the page say the rest; the sentence
// the picture replaces stays behind the page's (i). One image to assistive technology, named by `label`.
//
// Its motion follows the rule for the whole interface (style guide 5.4): a motion that shows a state
// runs for as long as the state holds, one that answers an event runs once. `live`: the thing is
// working now (a service that is on), so dashes flow along the line without end, in the direction
// the work goes. `live` false: it is off, nothing passes, and the line stands still and faint. Left
// out, nothing is said of the state, and a dash travels along the line once as the picture arrives.

interface FlowStep {
  id: string;
  /** The thing: a library `Icon` or a lucide glyph. Decorative; `label` says what the picture shows. */
  icon: React.ReactElement;
  /** Its name under it: "Your computer", "nas". */
  name: React.ReactNode;
  /** The thing the reader acts on here: drawn in the area's colour; the others in the drawing's line. */
  current?: boolean;
}

interface FlowPictureProps extends Omit<
  React.ComponentProps<"figure">,
  "children" | "role"
> {
  /** The things, in the order the work goes. */
  steps: readonly FlowStep[];
  /** What passes along each join, one fewer than the steps: "Commands", "Files". */
  joins?: readonly React.ReactNode[];
  /** The whole picture as one sentence: "Your computer sends commands to nas over SSH". */
  label: string;
  /** Both ways along every join (a copy that can go either way). */
  both?: boolean;
  /** Whether the work is going on now: dashes flow without end, or the line stands still. */
  live?: boolean;
}

/** The picture of what a page does: things on tiles joined by short straight lines. */
function FlowPicture({
  steps,
  joins = [],
  label,
  both = false,
  live,
  className,
  ...props
}: FlowPictureProps) {
  return (
    <figure
      data-slot="flow-picture"
      data-live={live === undefined ? undefined : String(live)}
      role="img"
      aria-label={label}
      className={cn("m-0 flex min-w-0 items-start", className)}
      {...props}
    >
      {steps.map((step, i) => (
        <FlowPart
          key={step.id}
          step={step}
          index={i}
          join={i < steps.length - 1 ? (joins[i] ?? null) : undefined}
          both={both}
          live={live}
        />
      ))}
    </figure>
  );
}

/**
 * The lines of a join. Flowing both ways, a lane each way, like traffic: there to here above, back
 * below, so the two streams never cross. Otherwise one line down the middle.
 */
function lanes(
  both: boolean,
  live: boolean | undefined,
): readonly { key: string; y: number; back: boolean }[] {
  if (live === false) {
    return [{ key: "line", y: 6, back: false }];
  }
  if (both && live === true) {
    return [
      { key: "there", y: 2.5, back: false },
      { key: "back", y: 9.5, back: true },
    ];
  }
  return both
    ? [
        { key: "there", y: 6, back: false },
        { key: "back", y: 6, back: true },
      ]
    : [{ key: "there", y: 6, back: false }];
}

function FlowPart({
  step,
  index,
  join,
  both,
  live,
}: {
  step: FlowStep;
  index: number;
  /** undefined for the last step; null for a join with no words. */
  join: React.ReactNode | undefined;
  both: boolean;
  live: boolean | undefined;
}) {
  const motion = live === undefined ? "travel-dash" : "flow-dash";
  const delay = (once: number, flowing: number) => ({
    animationDelay: `${String(live === undefined ? once : flowing)}ms`,
  });
  return (
    <>
      <span
        data-part="step"
        aria-hidden="true"
        className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center"
      >
        <span
          data-part="tile"
          data-current={step.current || undefined}
          className={cn(
            "grid size-12 place-items-center rounded-control border-[1.5px] [&_svg]:size-6",
            step.current
              ? "border-transparent bg-area-wash text-area"
              : "border-art-faint bg-art-surface text-art-line",
          )}
        >
          {step.icon}
        </span>
        <span className="text-caption leading-tight font-medium text-muted-foreground [overflow-wrap:anywhere]">
          {step.name}
        </span>
      </span>
      {join === undefined ? null : (
        <span
          data-part="join"
          aria-hidden="true"
          className="relative mt-[1.125rem] flex min-w-12 flex-1 flex-col items-center"
        >
          <svg
            className={cn(
              "h-3 w-full overflow-visible",
              live === false ? "text-art-faint" : "text-art-line",
            )}
            viewBox="0 0 100 12"
            preserveAspectRatio="none"
          >
            {lanes(both, live).map((lane) => (
              <g key={lane.key}>
                <line
                  x1="0"
                  y1={lane.y}
                  x2="100"
                  y2={lane.y}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="2 4"
                  opacity={live === true ? 0.5 : 1}
                />
                {live === false ? null : (
                  <line
                    data-part="travel"
                    x1={lane.back ? 100 : 0}
                    y1={lane.y}
                    x2={lane.back ? 0 : 100}
                    y2={lane.y}
                    pathLength={70}
                    stroke="var(--area)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    className={motion}
                    style={
                      lane.back
                        ? delay(1100 + index * 300, -400 - index * 200)
                        : delay(400 + index * 300, index * -200)
                    }
                  />
                )}
              </g>
            ))}
          </svg>
          {join ? (
            <span className="mt-1 text-caption leading-tight whitespace-nowrap text-tertiary-foreground">
              {join}
            </span>
          ) : null}
        </span>
      )}
    </>
  );
}

export { FlowPicture };
export type { FlowPictureProps, FlowStep };

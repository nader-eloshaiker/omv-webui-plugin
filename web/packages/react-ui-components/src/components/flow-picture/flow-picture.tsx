// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

// What a page is for, drawn instead of said (owner, 2026-12-07: "where a sentence can be replaced
// with an obvious visual, do that"): who or what is at each end, and what passes between them. The
// things stand on the page with no tile behind them (the subject is the hero), each joined to the
// next by a network cable: a short straight line (never crossing, never curved: owner, 2026-11-25)
// that goes into an RJ45 plug at each end, beside the thing it plugs into. Each plug has its port's
// activity light. The words of the page say the rest; the sentence the picture replaces stays behind
// the page's (i). One image to assistive technology, named by `label`.
//
// Its motion shows the real mechanism, as the drives do (owner, 2026-12-07: the dashes it had were
// "not relatable like the disk animations"), and follows the rule for the whole interface (visual
// foundation 7.2): a state loops for as long as it holds, an event plays once.
//
//   - `live`: the thing is working now (a service that is on). Packets ride along the cable in the
//     direction the work goes, at uneven times, a few at once at most, both ways on two close lanes
//     when the work goes both ways; and the lights at the two ends flicker out of step, like a
//     router's port lights. What a packet looks like says what passes (`carries`): a document for
//     files, a prompt ">" for commands, a small square for anything else.
//   - `live` false: it is off. The cable lies still in the faint line ink, the lights are dark,
//     nothing passes, and the word under the cable says so ("Off", from the caller).
//   - left out: nothing is said of the state. One packet travels once as the picture arrives (each
//     way, after one another, when the work goes both ways); the lights stay dark.
//
// The motion is css-ui-style `src/flow-picture.css`, keyed on `data-live`, the parts and their
// order: no inline style, no colour in the markup. A light changes ink only: no glow, no shadow, no
// scale. Under reduced motion the packets are not shown and the lights stand steady (on while live).

type FlowCarries = "files" | "commands" | "data";

interface FlowStep {
  id: string;
  /** The thing: a library `Icon` or a lucide glyph. Decorative; `label` says what the picture shows. */
  icon: React.ReactElement;
  /** Its name under it: "Your computer", "nas". */
  name: React.ReactNode;
  /** The thing the reader acts on here: drawn in the area's colour; the others in the secondary ink. */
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
  /** Whether the work is going on now: packets travel and the lights flicker, or all stands still. */
  live?: boolean;
  /** What a packet on the cable looks like: a document, a prompt ">", or a small square. */
  carries?: FlowCarries;
}

/** The picture of what a page does: things on the page joined by a network cable. */
function FlowPicture({
  steps,
  joins = [],
  label,
  both = false,
  live,
  carries = "data",
  className,
  ...props
}: FlowPictureProps) {
  return (
    <figure
      data-slot="flow-picture"
      data-live={live === undefined ? undefined : String(live)}
      data-carries={carries}
      role="img"
      aria-label={label}
      className={cn("m-0 flex min-w-0 items-start", className)}
      {...props}
    >
      {steps.map((step, i) => (
        <FlowPart
          key={step.id}
          step={step}
          join={i < steps.length - 1 ? (joins[i] ?? null) : undefined}
          both={both}
          live={live}
          carries={carries}
        />
      ))}
    </figure>
  );
}

/**
 * The packets on a join's cable, by lane. Live, a few each way the work goes; arriving, one each
 * way; off, none. Both ways, a lane each way, like traffic: there above the cable, back below it,
 * so the two streams never cross. One way, the packets ride on the cable.
 */
function lanes(
  both: boolean,
  live: boolean | undefined,
): readonly { way: "there" | "back"; packets: number }[] {
  if (live === false) {
    return [];
  }
  const many = live === true;
  return both
    ? [
        { way: "there", packets: many ? 2 : 1 },
        { way: "back", packets: many ? 2 : 1 },
      ]
    : [{ way: "there", packets: many ? 3 : 1 }];
}

function FlowPart({
  step,
  join,
  both,
  live,
  carries,
}: {
  step: FlowStep;
  /** undefined for the last step; null for a join with no words. */
  join: React.ReactNode | undefined;
  both: boolean;
  live: boolean | undefined;
  carries: FlowCarries;
}) {
  const ways = lanes(both, live);
  return (
    <>
      <span
        data-part="step"
        aria-hidden="true"
        className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center"
      >
        <span
          data-part="device"
          data-current={step.current || undefined}
          className={cn(
            // The icon fills the box the tile had: there is no tile (owner, 2026-12-07). The stroke is
            // set in the icon's own units so the outline keeps the weight of a page's icon (AreaTile).
            "grid size-16 place-items-center [&_svg]:size-15 [&_svg]:[stroke-width:1.15]",
            step.current ? "text-area" : "text-muted-foreground",
          )}
        >
          {step.icon}
        </span>
        <span
          data-part="name"
          className="text-sm leading-tight font-medium text-muted-foreground [overflow-wrap:anywhere]"
        >
          {step.name}
        </span>
      </span>
      {join === undefined ? null : (
        <span
          data-part="join"
          aria-hidden="true"
          className="flex min-w-36 flex-1 flex-col items-center"
        >
          <span
            data-part="link"
            className={cn(
              // As tall as the device box, so the cable runs level with the middle of each icon. The picture is
              // the page's subject, so it is drawn large (owner, 2026-12-07).
              "flex h-16 w-full items-center",
              live === false ? "text-art-faint" : "text-art-line",
            )}
          >
            <Plug end="start" live={live} />
            <span
              data-part="cable"
              className="relative h-[3px] min-w-6 flex-1 rounded-full bg-current"
            >
              {ways.length > 0 ? (
                // The packets' track: clipped at the plugs, so a packet moving along it never
                // widens the page.
                <span className="pointer-events-none absolute inset-x-0 top-1/2 h-8 -translate-y-1/2 overflow-hidden text-area">
                  {ways.map((lane) => (
                    <span
                      key={lane.way}
                      data-part="lane"
                      data-way={lane.way}
                      className={cn(
                        "absolute inset-x-0 h-3.5",
                        !both
                          ? "top-[9px]"
                          : lane.way === "there"
                            ? "top-0"
                            : "top-[18px]",
                      )}
                    >
                      {Array.from({ length: lane.packets }, (_, n) => (
                        // The packet spans the track less its own width, so a move by its own
                        // width (100%) takes the glyph at its start from one plug to the other.
                        <span
                          key={n}
                          data-part="packet"
                          className="absolute inset-y-0 left-0 w-[calc(100%-14px)]"
                        >
                          <Packet
                            carries={carries}
                            back={lane.way === "back"}
                          />
                        </span>
                      ))}
                    </span>
                  ))}
                </span>
              ) : null}
            </span>
            <Plug end="end" live={live} />
          </span>
          {join ? (
            <span
              data-part="what"
              className="mt-1.5 text-caption leading-tight whitespace-nowrap text-tertiary-foreground"
            >
              {join}
            </span>
          ) : null}
        </span>
      )}
    </>
  );
}

/**
 * An RJ45 plug, drawn from the side in the line's ink: the body with its latch on top, and the boot
 * the cable goes into. Its tip faces the thing it plugs into, and the port's activity light sits
 * under the tip. It reaches back over the gap beside the icon, so the plug goes into the thing.
 */
function Plug({
  end,
  live,
}: {
  end: "start" | "end";
  live: boolean | undefined;
}) {
  return (
    <span
      data-part="plug"
      data-end={end}
      className={cn("relative shrink-0", end === "start" ? "-ms-3" : "-me-3")}
    >
      <svg
        className="block h-5 w-[27px] overflow-visible"
        viewBox="0 0 16 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g transform={end === "end" ? "matrix(-1 0 0 1 16 0)" : undefined}>
          <rect
            x="1"
            y="2.5"
            width="9"
            height="7"
            rx="1.25"
            vectorEffect="non-scaling-stroke"
          />
          <path d="M3.5 2.5V1h3.5v1.5" vectorEffect="non-scaling-stroke" />
          <path d="M10 4.5h5.25v3H10" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <span
        data-part="light"
        data-end={end}
        className={cn(
          "absolute top-full mt-1.5 size-2 rounded-[2px]",
          end === "start" ? "start-0.5" : "end-0.5",
          live === true ? "bg-area" : "bg-art-faint",
        )}
      />
    </span>
  );
}

/**
 * What rides the cable, 10 by 10, in the area's ink: a document with its corner folded (files), a
 * prompt ">" (commands, pointing the way it goes), or a small square (anything else).
 */
function Packet({ carries, back }: { carries: FlowCarries; back: boolean }) {
  return (
    <svg className="block size-3.5 overflow-visible" viewBox="0 0 10 10">
      {carries === "files" ? (
        <>
          <path d="M2 0.5h4V3h2.5v6.5H2z" fill="currentColor" />
          <path d="M6 0.5 8.5 3H6z" fill="currentColor" opacity="0.45" />
        </>
      ) : carries === "commands" ? (
        <path
          d="M3 1.5 6.75 5 3 8.5"
          transform={back ? "matrix(-1 0 0 1 10 0)" : undefined}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <rect
          x="1.5"
          y="1.5"
          width="7"
          height="7"
          rx="1.5"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

export { FlowPicture };
export type { FlowCarries, FlowPictureProps, FlowStep };

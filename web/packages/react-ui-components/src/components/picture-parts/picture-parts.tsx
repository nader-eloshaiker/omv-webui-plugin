// SPDX-License-Identifier: GPL-3.0-or-later
// The parts the shares and users pictures draw with (redesign-shares 1, redesign-users 1): plates,
// nodes, chips, avatars, straight connectors, the dashed "not yet" stroke and the cut, so the reach,
// access, group and home folder pictures read as one family. Internal to the library: each picture is
// the public surface. JSX from props, never an SVG string (UI-2); every colour is a theme token through
// a utility class, never an attribute or a style string (UI-1).
import * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import type { IconName } from "../icon/icon-drawings";
import { drawPath } from "../motion/draw-path";
import { useReducedMotion } from "../motion/reduced-motion";
import { useDrawPath } from "../motion/use-draw-path";
import { type Point, STAGGER_MS } from "./picture-geometry";

/**
 * A connector: a faint dashed track that is always there, and the stroke drawn along its length when
 * its cause turns it on, retracted when it turns off; on the first render it is simply there
 * (`useDrawPath`, which crossfades under reduced motion). A change not saved (`pending`) is the
 * dashed pending stroke instead, which says what will change, not what is. A `fresh` line (its route
 * was just added) draws as it mounts: the solid stroke along its length, the pending one growing
 * from its start, or under reduced motion fading in.
 */
function PictureLine({
  d,
  on,
  pending = false,
  fresh = false,
  index = 0,
}: {
  d: string;
  on: boolean;
  pending?: boolean;
  fresh?: boolean;
  index?: number;
}) {
  const drawn = on && !pending;
  const stroke = useDrawPath<SVGPathElement>(drawn, {
    delay: drawn ? index * STAGGER_MS : 0,
  });
  const reduced = useReducedMotion();
  // Read once, when the line mounts: a fresh line draws then, and never again for the same cause.
  const mountRef = React.useRef({ fresh, drawn, delay: index * STAGGER_MS });
  React.useEffect(() => {
    const path = stroke.current;
    const { fresh: isFresh, drawn: isDrawn, delay } = mountRef.current;
    if (isFresh && isDrawn && path) {
      void drawPath(path, { delay });
    }
  }, [stroke]);
  return (
    <g
      data-part="line"
      data-on={on || undefined}
      data-pending={(on && pending) || undefined}
    >
      <path
        d={d}
        className="fill-none stroke-art-faint stroke-[1.5] [stroke-dasharray:2_4]"
      />
      <path
        ref={stroke}
        d={d}
        pathLength={1}
        // The first frame, before the effect sets the same through the CSSOM.
        strokeDasharray={1}
        strokeDashoffset={drawn ? 0 : 1}
        className={cn(
          "fill-none stroke-art-path stroke-2",
          // Round ends only while on: retracted, the dash left at the path's end has no length,
          // and a round cap would draw it as a dot.
          drawn && "[stroke-linecap:round]",
        )}
      />
      {on && pending ? (
        <path
          d={d}
          data-part="pending-line"
          className={cn(
            "fill-none stroke-pending-stroke stroke-2 [stroke-dasharray:5_4]",
            fresh &&
              (reduced
                ? "animate-fade-in"
                : "origin-left animate-grow-x grow-box"),
          )}
        />
      ) : null}
    </g>
  );
}

/** A node on its plate: the object's icon of the set. `new` dashed until named; `struck` crossed. */
function PlateNode({
  at,
  w,
  h,
  icon,
  state,
}: {
  at: Point;
  w: number;
  h: number;
  icon: IconName;
  state: "on" | "new" | "off" | "struck";
}) {
  const x0 = at.x - w / 2;
  const y0 = at.y - h / 2;
  return (
    <g data-part="node" data-state={state}>
      <rect
        x={x0}
        y={y0}
        width={w}
        height={h}
        rx={10}
        className={cn(
          "stroke-[1.5] transition-[fill,stroke] duration-base",
          (state === "on" || state === "struck") && "fill-art-surface",
          state === "on" && "stroke-art-line",
          state === "struck" && "stroke-critical-stroke",
          state === "new" &&
            "fill-transparent stroke-tertiary-foreground [stroke-dasharray:5_4]",
          state === "off" &&
            "fill-transparent stroke-art-faint [stroke-dasharray:3_3]",
        )}
      />
      <g
        transform={`translate(${String(at.x - 10)} ${String(at.y - 10)})`}
        className={
          state === "on" ? "text-foreground" : "text-tertiary-foreground"
        }
      >
        <Icon name={icon} size={20} motion="none" />
      </g>
      {state === "struck" ? (
        <path
          data-part="strike"
          d={`M ${String(x0 + 8)} ${String(y0 + 8)} L ${String(x0 + w - 8)} ${String(y0 + h - 8)} M ${String(x0 + w - 8)} ${String(y0 + 8)} L ${String(x0 + 8)} ${String(y0 + h - 8)}`}
          className="fill-none stroke-critical-stroke stroke-2 [stroke-linecap:round]"
        />
      ) : null}
    </g>
  );
}

/** A person's round avatar with their initials; a change not saved has a dashed pending ring. */
function Avatar({
  at,
  r,
  text,
  pending = false,
  more = false,
}: {
  at: Point;
  r: number;
  text: string;
  pending?: boolean;
  /** The "+2" after the avatars drawn: its words in the secondary ink. */
  more?: boolean;
}) {
  return (
    <g
      data-part={more ? "avatar-more" : "avatar"}
      data-pending={pending || undefined}
      transform={`translate(${String(at.x)} ${String(at.y)})`}
    >
      {pending ? (
        <circle
          r={r + 3.5}
          className="fill-none stroke-pending-stroke stroke-[1.5] [stroke-dasharray:3_2.5]"
        />
      ) : null}
      <circle r={r} className="fill-muted-strong stroke-page stroke-2" />
      <text
        y={3.8}
        textAnchor="middle"
        className={cn(
          "text-[10px] font-semibold",
          more ? "fill-muted-foreground" : "fill-foreground",
        )}
      >
        {text}
      </text>
    </g>
  );
}

/** The dashed ring where nobody is yet. */
function EmptyRing({ at, r }: { at: Point; r: number }) {
  return (
    <circle
      data-part="nobody"
      cx={at.x}
      cy={at.y}
      r={r}
      className="fill-none stroke-art-faint stroke-[1.5] [stroke-dasharray:3_3]"
    />
  );
}

/**
 * A small chip on a row: a plate round an icon (a folder, a home folder). `pending` dashes it in the
 * pending stroke; `empty` is the dashed outline where there is nothing yet; `off` dashed and faint.
 */
function Chip({
  at,
  icon,
  state = "on",
  size = "small",
}: {
  at: Point;
  icon: IconName;
  state?: "on" | "pending" | "empty" | "off";
  /** `small`: 30 by 26 round a 16px icon; `large`: 36 by 30 round a 20px icon. */
  size?: "small" | "large";
}) {
  const [w, h, iconSize] =
    size === "large" ? ([36, 30, 20] as const) : ([30, 26, 16] as const);
  const faint = state === "empty" || state === "off";
  return (
    <g data-part="chip" data-state={state}>
      <rect
        x={at.x - w / 2}
        y={at.y - h / 2}
        width={w}
        height={h}
        rx={7}
        className={cn(
          state === "on" && "fill-art-surface stroke-art-line stroke-[1.25]",
          state === "pending" &&
            "fill-art-surface stroke-pending-stroke stroke-[1.5] [stroke-dasharray:4_3]",
          faint &&
            "fill-transparent stroke-art-faint stroke-[1.25] [stroke-dasharray:3_3]",
        )}
      />
      <g
        transform={`translate(${String(at.x - iconSize / 2)} ${String(at.y - iconSize / 2)})`}
        className={faint ? "text-tertiary-foreground" : "text-foreground"}
      >
        <Icon name={icon} size={iconSize} motion="none" />
      </g>
    </g>
  );
}

type WordsTone = "plain" | "muted" | "pending" | "warning" | "placeholder";

const WORDS_KIND = {
  name: "text-[13px] font-semibold",
  label: "text-[12px] font-semibold",
  fact: "text-[11px]",
} as const;

const WORDS_TONE: Record<WordsTone, string> = {
  plain: "fill-foreground",
  muted: "fill-muted-foreground",
  pending: "fill-pending-label font-semibold",
  warning: "fill-warning-label",
  placeholder: "fill-tertiary-foreground font-medium",
};

/** One line of words in the drawing: `name` 13px, `label` 12px, `fact` 11px. */
function PictureWords({
  at,
  kind,
  tone = kind === "fact" ? "muted" : "plain",
  anchor = "middle",
  children,
}: {
  at: Point;
  kind: keyof typeof WORDS_KIND;
  tone?: WordsTone;
  anchor?: "start" | "middle" | "end";
  children: string;
}) {
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor={anchor}
      className={cn(WORDS_KIND[kind], WORDS_TONE[tone])}
    >
      {children}
    </text>
  );
}

/** The cut: a gap in the line with a mark in its status's stroke, and its words beside it. */
function Cut({
  at: point,
  tone,
  words,
  place,
}: {
  at: Point;
  tone: "critical" | "muted";
  words: readonly string[];
  place: "above" | "right" | "left";
}) {
  const r = 7;
  const tx =
    place === "right"
      ? point.x + 14
      : place === "left"
        ? point.x - 14
        : point.x;
  const anchor =
    place === "right" ? "start" : place === "left" ? "end" : "middle";
  const first =
    place === "above"
      ? point.y - r - 26 - (words.length - 1) * 12
      : point.y - 14;
  const stroke =
    tone === "critical" ? "stroke-critical-stroke" : "stroke-muted-foreground";
  const { x, y } = point;
  return (
    <g data-part="cut" data-tone={tone}>
      {/* The gap: the ground the picture stands on (a `Panel` names it in --ground). */}
      <circle
        cx={x}
        cy={y}
        r={r + 3}
        className="fill-[var(--ground,var(--theme-page))]"
      />
      <circle
        cx={x}
        cy={y}
        r={r}
        className={cn(
          "fill-[var(--ground,var(--theme-page))] stroke-[1.75]",
          stroke,
        )}
      />
      <path
        d={`M ${String(x - 3)} ${String(y - 3)} L ${String(x + 3)} ${String(y + 3)} M ${String(x + 3)} ${String(y - 3)} L ${String(x - 3)} ${String(y + 3)}`}
        className={cn("fill-none stroke-[1.75] [stroke-linecap:round]", stroke)}
      />
      {words.map((word, i) => (
        <text
          key={`${String(i)}-${word}`}
          x={tx}
          y={first + i * 12}
          textAnchor={anchor}
          className={cn(
            "text-[11px] font-semibold",
            tone === "critical"
              ? "fill-critical-label"
              : "fill-muted-foreground",
          )}
        >
          {word}
        </text>
      ))}
    </g>
  );
}

export { Avatar, Chip, Cut, EmptyRing, PictureLine, PictureWords, PlateNode };
export type { WordsTone };

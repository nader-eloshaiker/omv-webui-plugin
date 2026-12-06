// SPDX-License-Identifier: GPL-3.0-or-later
// The parts the group and home folder pictures draw with (redesign-users 1.2, 1.3): the reach
// picture's language (plates, nodes, straight connectors, the dashed "not yet" stroke) as lab SVG.
// Development only (UI-11). JSX from props, never an SVG string (UI-2); every colour is a theme token
// through groups.css, never an attribute or a style string (UI-1). The pictures are aria-hidden: the
// answer and the sections say everything they show.
import { Icon, type IconName } from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import type { Point } from "./groupGeometry.ts";

/**
 * A connector: a faint dashed track that is always there, and the stroke drawn along its length when
 * `on` turns true (forms.css `lf-line`), retracted when it turns false. Pending: the stroke is dashed
 * in the pending colour and does not draw, since it says what will change, not what is.
 */
export function Link({
  d,
  on,
  pending = false,
}: {
  d: string;
  on: boolean;
  pending?: boolean;
}) {
  return (
    <g className="lf-line" data-on={(on && !pending) || undefined}>
      <path className="lf-line-track" d={d} />
      <path className="lf-line-draw" d={d} pathLength={1} />
      {on && pending ? <path className="lg-line-pending" d={d} /> : null}
    </g>
  );
}

/** A node on its plate: the object's icon of the set. `new` dashed until named; `struck` crossed. */
export function PlateNode({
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
    <g className="lg-node" data-state={state}>
      <rect
        className="lg-node-plate"
        x={x0}
        y={y0}
        width={w}
        height={h}
        rx={10}
      />
      <g
        className="lg-node-icon"
        transform={`translate(${String(at.x - 10)} ${String(at.y - 10)})`}
      >
        <Icon name={icon} size={20} motion="none" />
      </g>
      {state === "struck" ? (
        <path
          className="lg-strike"
          d={`M ${String(x0 + 8)} ${String(y0 + 8)} L ${String(x0 + w - 8)} ${String(y0 + h - 8)} M ${String(x0 + w - 8)} ${String(y0 + 8)} L ${String(x0 + 8)} ${String(y0 + h - 8)}`}
        />
      ) : null}
    </g>
  );
}

/** A person's round avatar with their initials; a change not saved has a dashed pending ring. */
export function Avatar({
  at,
  r,
  text,
  pending = false,
}: {
  at: Point;
  r: number;
  text: string;
  pending?: boolean;
}) {
  return (
    <g
      className="lg-avatar"
      transform={`translate(${String(at.x)} ${String(at.y)})`}
    >
      {pending ? <circle className="lg-avatar-pending" r={r + 3.5} /> : null}
      <circle className="lg-avatar-disc" r={r} />
      <text className="lg-avatar-text" y={3.8}>
        {text}
      </text>
    </g>
  );
}

/** The dashed ring where nobody is yet. */
export function EmptyRing({ at, r }: { at: Point; r: number }) {
  return <circle className="lg-avatar-empty" cx={at.x} cy={at.y} r={r} />;
}

/**
 * A small chip on a row: a plate with an icon (a folder, a home folder). `pending` dashes it in the
 * pending stroke; `empty` is the dashed outline where there is nothing yet; `off` dashed and faint.
 */
export function Chip({
  at,
  children,
  state = "on",
  size = "small",
}: {
  at: Point;
  children: ReactNode;
  state?: "on" | "pending" | "empty" | "off";
  /** `small`: 30 by 26 round a 16px icon; `large`: 36 by 30 round a 20px icon. */
  size?: "small" | "large";
}) {
  const [w, h, icon] = size === "large" ? [36, 30, 20] : [30, 26, 16];
  return (
    <g className="lg-chip" data-state={state}>
      <rect
        className="lg-chip-plate"
        x={at.x - w / 2}
        y={at.y - h / 2}
        width={w}
        height={h}
        rx={7}
      />
      <g
        className="lg-chip-icon"
        transform={`translate(${String(at.x - icon / 2)} ${String(at.y - icon / 2)})`}
      >
        {children}
      </g>
    </g>
  );
}

type Tone = "plain" | "muted" | "pending" | "warning" | "placeholder";

/** One line of words in the drawing. */
export function Words({
  at,
  kind,
  tone = kind === "fact" ? "muted" : "plain",
  anchor = "middle",
  children,
}: {
  at: Point;
  /** `name` 13px, `label` 12px semibold, `fact` 11px. */
  kind: "name" | "label" | "fact";
  tone?: Tone;
  anchor?: "start" | "middle" | "end";
  children: string;
}) {
  return (
    <text
      className="lg-words"
      data-kind={kind}
      data-tone={tone}
      x={at.x}
      y={at.y}
      textAnchor={anchor}
    >
      {children}
    </text>
  );
}

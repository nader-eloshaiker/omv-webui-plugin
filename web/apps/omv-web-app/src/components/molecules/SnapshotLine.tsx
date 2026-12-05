// SPDX-License-Identifier: GPL-3.0-or-later
// A file system's snapshots as points on a line that ends in Now (docs/design/redesign-zfs.md 1.4).
// A snapshot the NAS named stands at its time; others stand between their neighbours. The newest and
// the oldest are named under their points. In a roll-back dialog the line from the newest point to
// Now is struck in the critical stroke: that is what is lost. In a delete dialog the one point is
// struck and the line runs on: the files of now are not touched.
//
// aria-hidden: the table and the dialog's words say every fact it shows. JSX from props (UI-2).
import { snapshotPositions, snapshotTime } from "../../zfs/poolPicture.ts";

export interface SnapshotLineWords {
  now: string;
  newest: string;
  /** Over the struck part in a roll-back: "Changes since then are lost". */
  lost: string;
  /** At the left end when older ones are not drawn: "and 140 older". */
  older: (count: number) => string;
}

const WIDTH = 636;
const HEIGHT = 86;
const LINE_Y = 34;
const START = 22;
const NOW_X = WIDTH - 24;
/** The stretch from the newest point to Now: what a roll-back loses, always wide enough to see. */
const SINCE = 150;
const LEAST = 11;

/** The snapshot glyph: a folder with a shutter corner (rethink 5.3), centred on (x, y). */
function SnapshotMark({
  x,
  y,
  tone,
}: {
  x: number;
  y: number;
  tone: "plain" | "newest" | "struck" | "faded";
}) {
  const body =
    tone === "newest"
      ? "fill-art-surface stroke-foreground"
      : tone === "faded"
        ? "fill-surface stroke-tertiary-foreground"
        : "fill-art-surface stroke-art-line";
  return (
    <g
      transform={`translate(${String(x - 8)} ${String(y - 15)})`}
      opacity={tone === "struck" ? 0.5 : 1}
    >
      <path
        d="M0.75 3.5 Q0.75 2 2.25 2 H6 L7.5 3.75 H13.75 Q15.25 3.75 15.25 5.25 V11.75 Q15.25 13.25 13.75 13.25 H2.25 Q0.75 13.25 0.75 11.75 Z"
        className={`${body} stroke-[1.25]`}
        strokeLinejoin="round"
      />
      <circle
        cx="11.5"
        cy="9.5"
        r="2.25"
        className="fill-none stroke-muted-foreground stroke-1"
      />
    </g>
  );
}

export function SnapshotLine({
  names,
  now,
  words,
  mode = "plain",
  target,
  arriving,
  className,
}: {
  /** The file system's snapshots' names, oldest first (the server's order). */
  names: readonly string[];
  /** The time of Now, in milliseconds: the end of the line. */
  now: number;
  words: SnapshotLineWords;
  /** `rollback`: the part from the newest to Now struck; `delete`: the target point struck. */
  mode?: "plain" | "rollback" | "delete";
  /** The snapshot a delete names. */
  target?: string;
  /** The snapshot just taken: it drops onto the line at Now (reduced motion: it is there). */
  arriving?: string;
  className?: string;
}) {
  // As many points as fit at their least distance; older ones are counted at the left end.
  const fit = (from: number) => Math.floor((NOW_X - SINCE - from) / LEAST) + 1;
  const hidden = names.length > fit(START) ? names.length - fit(START + 64) : 0;
  const shown = names.slice(hidden);
  const start = hidden > 0 ? START + 64 : START;
  // Times run from the oldest to the newest point; Now stands apart, SINCE further on.
  const latest = shown.reduce((t, n) => {
    const at = snapshotTime(n);
    return at !== null && at <= now ? Math.max(t, at) : t;
  }, -Infinity);
  const xs = snapshotPositions(
    shown,
    Number.isFinite(latest) ? latest : now,
    start,
    NOW_X - SINCE + LEAST,
    LEAST,
  );
  const newest = shown.length - 1;
  const newestX = xs[newest];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="snapshot-line"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      className={className ?? "block h-auto max-w-full flex-none"}
    >
      {hidden > 0 ? (
        <text
          x={START - 6}
          y={LINE_Y + 4}
          className="fill-muted-foreground font-sans text-[11px]"
        >
          {words.older(hidden)}
        </text>
      ) : null}
      {/* The line, from the oldest drawn point to Now. */}
      <path
        d={`M${String(shown.length > 0 ? (xs[0] ?? start) : start)} ${String(LINE_Y)} H${String(NOW_X)}`}
        className="stroke-art-line stroke-[1.5]"
        strokeLinecap="round"
      />
      {mode === "rollback" && newestX !== undefined ? (
        <g>
          <path
            d={`M${String(newestX + 10)} ${String(LINE_Y)} H${String(NOW_X - 8)}`}
            className="stroke-critical-stroke stroke-[3]"
            strokeLinecap="round"
          />
          {Array.from(
            { length: Math.max(1, Math.floor((NOW_X - newestX - 24) / 14)) },
            (_, i) => {
              const x = newestX + 16 + i * 14;
              return (
                <path
                  key={`cut-${String(i)}`}
                  d={`M${String(x - 3)} ${String(LINE_Y + 5)} L${String(x + 3)} ${String(LINE_Y - 5)}`}
                  className="stroke-critical-stroke stroke-[1.5]"
                  strokeLinecap="round"
                />
              );
            },
          )}
          {/* Above the glyphs' row, so it never runs into the newest point when that one is near. */}
          <text
            x={NOW_X + 6}
            y={LINE_Y - 23}
            textAnchor="end"
            className="fill-critical-label font-sans text-[11px] font-semibold"
          >
            {words.lost}
          </text>
        </g>
      ) : null}
      {shown.map((name, i) => {
        const x = xs[i] ?? start;
        const struck = mode === "delete" && name === target;
        const tone = struck
          ? "struck"
          : mode === "rollback" && i !== newest
            ? "faded"
            : i === newest
              ? "newest"
              : "plain";
        return (
          <g
            key={name}
            className={name === arriving ? "animate-slot-in" : undefined}
          >
            <path
              d={`M${String(x)} ${String(LINE_Y - 5)} V${String(LINE_Y)}`}
              className="stroke-art-line stroke-[1.25]"
            />
            <SnapshotMark x={x} y={LINE_Y - 5} tone={tone} />
            {struck ? (
              <path
                d={`M${String(x - 10)} ${String(LINE_Y + 2)} L${String(x + 10)} ${String(LINE_Y - 22)}`}
                className="stroke-critical-stroke stroke-[1.75]"
                strokeLinecap="round"
              />
            ) : null}
          </g>
        );
      })}
      {/* Names under the oldest and the newest only, so the line never crowds. */}
      {shown.length > 0 ? (
        <g className="font-mono text-[10.5px]">
          {newest > 0 ? (
            <text
              x={xs[0] ?? start}
              y={LINE_Y + 20}
              textAnchor="start"
              className="fill-muted-foreground"
            >
              {shown[0]}
            </text>
          ) : null}
          <text
            x={Math.min(newestX ?? start, NOW_X - 40)}
            y={LINE_Y + (newest > 0 ? 38 : 20)}
            textAnchor={newest > 0 ? "end" : "start"}
            className="fill-foreground"
          >
            {shown[newest]}
          </text>
          <text
            x={Math.min(newestX ?? start, NOW_X - 40)}
            y={LINE_Y + (newest > 0 ? 52 : 34)}
            textAnchor={newest > 0 ? "end" : "start"}
            className="fill-muted-foreground font-sans text-[11px]"
          >
            {words.newest}
          </text>
        </g>
      ) : null}
      {/* Now. */}
      <circle cx={NOW_X} cy={LINE_Y} r={5} className="fill-foreground" />
      <text
        x={NOW_X}
        y={LINE_Y + 20}
        textAnchor="middle"
        className="fill-foreground font-sans text-[11px] font-semibold"
      >
        {words.now}
      </text>
    </svg>
  );
}

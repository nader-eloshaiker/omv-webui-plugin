// SPDX-License-Identifier: GPL-3.0-or-later
// One bar of a ZFS pool's space for files, split by file system (docs/design/redesign-zfs.md 1.3):
// a segment per file system, largest first, in the chart series, the pool's own folder muted, and
// the rest free in the usage slate. On a file system's page it is drawn with that file system lit and
// the others muted, so "shared with the other file systems" is something the person sees.
//
// Filled, never outlined (style guide 5.6). At most four series (style guide, charts), each named
// directly in the legend with its own marker shape, so colour is never the only link. The bar is
// aria-hidden; the legend and the figures say everything it shows. Widths are SVG attributes (UI-1).
import { cn } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import {
  spaceLayout,
  type SpacePart,
  type SpaceSegment,
  spaceSegments,
} from "../../zfs/poolPicture.ts";

export interface PoolSpaceBarWords {
  /** A file system's legend entry: "media 340.0 GiB", "backup 500.0 GiB of 1.0 TiB". */
  part: (name: string, used: string, limit: string | null) => ReactNode;
  /** The folded ones: "2 other file systems 12.0 GiB"; highlighted: "The others 1.2 TiB". */
  others: (count: number, used: string) => ReactNode;
  /** "The pool's own folder 1.0 GiB". */
  ownFolder: (used: string) => ReactNode;
  /** "6.8 TiB free". */
  free: (free: string) => ReactNode;
  /**
   * The file system about to be made (`planned`): "photos can grow into 6.8 TiB" without a limit,
   * "photos up to 500.0 GiB" with one.
   */
  planned?: (name: string, size: string, limited: boolean) => ReactNode;
}

/** `rail`: a form's rail, narrower than a page's text column, so the bar keeps its height there. */
type Size = "page" | "rail" | "cell";

const BAR = {
  page: { width: 636, height: 14, gap: 2, rx: 3 },
  rail: { width: 400, height: 14, gap: 2, rx: 3 },
  cell: { width: 148, height: 8, gap: 1.5, rx: 2 },
} as const;

const SERIES_FILL = [
  "fill-tertiary-foreground",
  "fill-series-1",
  "fill-series-2",
  "fill-series-3",
  "fill-series-4",
] as const;

/** Each series has its own marker shape, so the legend never relies on colour alone. */
function Marker({ series, highlight }: { series: number; highlight: boolean }) {
  const fill = highlight
    ? "fill-usage"
    : (SERIES_FILL[series] ?? SERIES_FILL[0]);
  const shape =
    series === 2 ? (
      <circle cx="5" cy="5" r="4.25" className={fill} />
    ) : series === 3 ? (
      <path d="M5 0.75 L9.25 9 H0.75 Z" className={fill} />
    ) : series === 4 ? (
      <path d="M5 0.5 L9.5 5 L5 9.5 L0.5 5 Z" className={fill} />
    ) : (
      <rect x="1" y="1" width="8" height="8" rx="1.5" className={fill} />
    );
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      className="mt-1 block flex-none"
    >
      {shape}
    </svg>
  );
}

export function PoolSpaceBar({
  total,
  parts,
  ownFolder,
  highlight,
  size = "page",
  format,
  words,
  legend = size !== "cell",
  planned,
  className,
}: {
  /** The pool's space for files in bytes: its own folder's used + available (phase-5-zfs 0.2). */
  total: number;
  /** The file systems on the pool, not the pool's own folder. */
  parts: readonly SpacePart[];
  /** What the pool's own folder holds outside its file systems, in bytes. */
  ownFolder: number;
  /** A file system's name: it alone is lit, the rest muted. */
  highlight?: string;
  size?: Size;
  /** Bytes in words, by the app's rule: "340.0 GiB". */
  format: (bytes: number) => string;
  words: PoolSpaceBarWords;
  /** The legend under the bar; a table cell has none. */
  legend?: boolean;
  /**
   * A file system about to be made (Add a file system's rail, redesign-zfs 6): a dashed outline over
   * the free part it may use, the whole free part without a limit, the limit's width with one.
   */
  planned?: { name: string; limit: number | null };
  className?: string;
}) {
  const bar = BAR[size];
  const segments = spaceSegments(parts, ownFolder, highlight);
  const boxes = spaceLayout(segments, total, bar.width, bar.gap);
  const used = segments.reduce((sum, s) => sum + s.used, 0);
  const free = Math.max(0, total - used);
  const lit = (s: SpaceSegment) => highlight !== undefined && s.kind === "fs";
  // The planned part starts where the last segment ends and runs into the free part.
  const last = boxes[boxes.length - 1];
  const plannedX = last && last.w > 0 ? last.x + last.w + bar.gap : 0;
  const room = Math.max(0, bar.width - plannedX);
  const plannedW =
    planned === undefined
      ? 0
      : planned.limit === null || total <= 0
        ? room
        : Math.min(room, Math.max(6, (planned.limit / total) * bar.width));
  return (
    <div
      data-slot="pool-space-bar"
      data-size={size}
      className={cn("flex min-w-0 flex-col gap-2", className)}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width={bar.width}
        height={bar.height}
        viewBox={`0 0 ${String(bar.width)} ${String(bar.height)}`}
        className="block h-auto max-w-full flex-none"
      >
        <rect
          x={0}
          y={0}
          width={bar.width}
          height={bar.height}
          rx={bar.rx}
          className="fill-usage-empty"
        />
        {segments.map((s, i) => {
          const b = boxes[i];
          if (!b || b.w <= 0) {
            return null;
          }
          return (
            <rect
              key={s.key}
              x={b.x}
              y={0}
              width={b.w}
              height={bar.height}
              rx={bar.rx}
              className={cn(
                "grow-box origin-left animate-grow-x",
                lit(s)
                  ? "fill-usage"
                  : (SERIES_FILL[s.series] ?? SERIES_FILL[0]),
              )}
            />
          );
        })}
        {planned && plannedW > 1.5 ? (
          <rect
            x={plannedX + 0.75}
            y={0.75}
            width={plannedW - 1.5}
            height={bar.height - 1.5}
            rx={bar.rx}
            className="fill-none stroke-action-stroke stroke-[1.5] [stroke-dasharray:4_3]"
          />
        ) : null}
        {/* A size limit: a short rule where the file system's limit ends. */}
        {segments.map((s, i) => {
          const b = boxes[i];
          if (!b || s.limit === null || total <= 0 || s.limit >= total) {
            return null;
          }
          const x = Math.min(
            bar.width - 1,
            b.x + (s.limit / total) * bar.width,
          );
          return (
            <path
              key={`limit-${s.key}`}
              d={`M${String(x)} -3 V${String(bar.height + 3)}`}
              className="stroke-foreground stroke-[1.5]"
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      {legend ? (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-caption text-muted-foreground tabular-nums [&_strong]:font-semibold [&_strong]:text-foreground">
          {segments.map((s) => (
            <li key={s.key} className="flex items-start gap-1.5">
              <Marker series={s.series} highlight={lit(s)} />
              <span>
                {s.kind === "fs"
                  ? words.part(
                      s.name,
                      format(s.used),
                      s.limit === null ? null : format(s.limit),
                    )
                  : s.kind === "others"
                    ? words.others(s.count, format(s.used))
                    : words.ownFolder(format(s.used))}
              </span>
            </li>
          ))}
          {planned && words.planned ? (
            <li className="flex items-start gap-1.5">
              <svg
                aria-hidden="true"
                focusable="false"
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className="mt-1 block flex-none"
              >
                <rect
                  x="1.25"
                  y="1.25"
                  width="7.5"
                  height="7.5"
                  rx="1.5"
                  className="fill-none stroke-action-stroke stroke-[1.5] [stroke-dasharray:2_1.5]"
                />
              </svg>
              <span>
                {words.planned(
                  planned.name,
                  format(planned.limit ?? free),
                  planned.limit !== null,
                )}
              </span>
            </li>
          ) : null}
          <li className="flex items-start gap-1.5">
            <svg
              aria-hidden="true"
              focusable="false"
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className="mt-1 block flex-none"
            >
              <rect
                x="1"
                y="1"
                width="8"
                height="8"
                rx="1.5"
                className="fill-usage-empty"
              />
            </svg>
            <span>{words.free(format(free))}</span>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// A RAID array drawn as what it is (docs/design/redesign-raid.md 1): its disks side by side on one
// baseline, each drawn as its kind and wearing its role, joined by a bracket that carries the level's
// name. Over each disk in the array stand the blocks it keeps, so a mirror shows the same letters on
// every disk and parity shows its P moving. A failed disk is struck in the critical colour, a missing
// one is an empty dashed slot, a rebuilding one fills its bar, a spare stands a step apart and keeps
// nothing yet. Position carries the relationships; no line crosses another.
//
// aria-hidden: the text beside it says every fact it shows. JSX from props (UI-2); the words come in
// translated, and a device's name is drawn as text.
import { DrivePicture } from "@atrium-ui/react-ui-components";
import {
  arrayGroupBox,
  arrayOrder,
  GROUP,
  levelBlocks,
  type LevelBlock,
  type PictureMember,
  type PictureRole,
} from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";

export interface ArrayPictureWords {
  /** On the bracket: "Mirror", "Parity". */
  level: string;
  /** Under each disk, by role: "Working", "Rebuilding", "Spare", "Failed", "Missing", "New". */
  roles: Record<Exclude<PictureRole, "errors" | "offline">, string> &
    Partial<Record<"errors" | "offline", string>>;
  /** Under a spare, small: "Waits". */
  spareNote?: string;
}

export type PictureSize = "large" | "small";
type Size = PictureSize;

const GEOMETRY = {
  large: {
    slot: GROUP.slot,
    spareGap: GROUP.spareGap,
    drive: { w: 40, h: GROUP.driveH },
    blocksTop: 18,
    blockW: 26,
    blockH: 10,
    blockStep: 13,
    bracket: GROUP.bracket,
    driveTop: GROUP.driveTop,
  },
  small: {
    slot: 17,
    spareGap: 9,
    drive: { w: 12, h: 15 },
    blocksTop: 0,
    blockW: 0,
    blockH: 0,
    blockStep: 0,
    bracket: 20,
    driveTop: 0,
  },
} as const;

const TEXT = "font-sans text-[11px]";
const ROLE_INK: Record<PictureRole, string> = {
  working: "fill-muted-foreground",
  errors: "fill-warning-label font-semibold",
  offline: "fill-muted-foreground",
  rebuilding: "fill-foreground",
  spare: "fill-muted-foreground",
  failed: "fill-critical-label font-semibold",
  missing: "fill-critical-label font-semibold",
  joining: "fill-action-label font-semibold",
};

/** One member drawn as its kind, with its role's marks. */
export function Drive({
  member,
  size,
  x,
  y,
  ghost = false,
}: {
  member: PictureMember;
  size: Size;
  x: number;
  y: number;
  ghost?: boolean;
}) {
  const g = GEOMETRY[size];
  const { w, h } = g.drive;
  if (ghost) {
    return (
      <rect
        x={x + 0.75}
        y={y + 0.75}
        width={w - 1.5}
        height={h - 1.5}
        rx={size === "large" ? 4 : 2}
        className="fill-none stroke-tertiary-foreground stroke-[1.5] [stroke-dasharray:5_4]"
      />
    );
  }
  if (member.role === "missing") {
    return (
      <rect
        x={x + 0.75}
        y={y + 0.75}
        width={w - 1.5}
        height={h - 1.5}
        rx={size === "large" ? 4 : 2}
        className="fill-none stroke-critical-stroke stroke-[1.5] [stroke-dasharray:4_3]"
      />
    );
  }
  const failed = member.role === "failed";
  const offline = member.role === "offline";
  return (
    <g>
      <g
        transform={`translate(${String(x)} ${String(y)})`}
        opacity={failed || offline ? 0.45 : 1}
      >
        <DrivePicture
          kind={member.shape}
          size={size === "large" ? "tile" : "marker"}
          orientation="upright"
        />
      </g>
      {failed ? (
        <>
          <rect
            x={x - 2}
            y={y - 2}
            width={w + 4}
            height={h + 4}
            rx={size === "large" ? 5 : 3}
            className="fill-none stroke-critical-stroke stroke-[1.5]"
          />
          <path
            d={`M${String(x - 1)} ${String(y + h + 1)} L${String(x + w + 1)} ${String(y - 1)}`}
            className="stroke-critical-stroke stroke-[1.75]"
            strokeLinecap="round"
          />
        </>
      ) : null}
      {offline ? (
        <rect
          x={x - 2}
          y={y - 2}
          width={w + 4}
          height={h + 4}
          rx={size === "large" ? 5 : 3}
          className="fill-none stroke-tertiary-foreground stroke-[1.5] [stroke-dasharray:4_3]"
        />
      ) : null}
      {member.role === "errors" ? (
        <ErrorsMark x={x + w} y={y} size={size} />
      ) : null}
      {member.role === "joining" || member.adding ? (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 6}
          rx={size === "large" ? 6 : 3}
          className="fill-none stroke-action-stroke stroke-[1.5] [stroke-dasharray:4_3]"
        />
      ) : null}
    </g>
  );
}

/** The warning shape at a disk's top corner: it has reported errors that ZFS repaired. */
function ErrorsMark({ x, y, size }: { x: number; y: number; size: Size }) {
  const r = size === "large" ? 8 : 4;
  return (
    <g transform={`translate(${String(x)} ${String(y)})`}>
      <path
        d={`M0 ${String(-r)} L${String(r)} ${String(r * 0.75)} H${String(-r)} Z`}
        className="fill-surface stroke-warning-stroke stroke-[1.5]"
        strokeLinejoin="round"
      />
      {size === "large" ? (
        <path
          d="M0 -3 V1.5 M0 3.6 V3.7"
          className="stroke-warning-label stroke-[1.5]"
          strokeLinecap="round"
        />
      ) : null}
    </g>
  );
}

/** The filled bar of a rebuilding disk: the amount in the usage blue, the rest in usage-empty. */
export function Progress({
  x,
  y,
  w,
  h,
  percent,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  percent: number;
}) {
  const done = Math.max(0, Math.min(100, percent));
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={h / 2}
        className="fill-usage-empty"
      />
      <rect
        x={x}
        y={y}
        width={(w * done) / 100}
        height={h}
        rx={h / 2}
        className="fill-usage transition-[width] duration-slow ease-settle motion-reduce:transition-none"
      />
    </g>
  );
}

/** The blocks one disk of the array keeps, over that disk. */
function Blocks({
  member,
  column,
  cx,
}: {
  member: PictureMember;
  column: (LevelBlock | null)[];
  cx: number;
}) {
  const g = GEOMETRY.large;
  const x = cx - g.blockW / 2;
  // A rebuilding disk has the rows written so far; a failed or missing one keeps none it can give.
  const written =
    member.role === "rebuilding"
      ? Math.floor(((member.progress ?? 0) / 100) * column.length)
      : member.role === "joining"
        ? 0
        : column.length;
  const gone =
    member.role === "failed" ||
    member.role === "missing" ||
    member.role === "offline";
  return (
    <g>
      {column.map((block, r) => {
        if (!block) {
          return null;
        }
        const y = g.blocksTop + r * g.blockStep;
        const solid = !gone && r < written;
        return (
          <g key={`row-${String(r)}`}>
            <rect
              x={x}
              y={y}
              width={g.blockW}
              height={g.blockH}
              rx={2}
              className={
                solid
                  ? block.parity
                    ? "fill-none stroke-art-line stroke-1"
                    : "fill-art-surface stroke-trace stroke-1"
                  : "fill-none stroke-tertiary-foreground stroke-1 [stroke-dasharray:2_2]"
              }
            />
            {solid ? (
              <text
                x={cx}
                y={y + 7.5}
                textAnchor="middle"
                className={
                  block.parity
                    ? "fill-muted-foreground font-sans text-[7.5px] font-semibold"
                    : "fill-foreground font-sans text-[7.5px] font-semibold"
                }
              >
                {block.letter}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export function ArrayPicture({
  level,
  members,
  size = "large",
  words,
  scale = 1,
  ghost = false,
  className,
}: {
  level: KnownLevel;
  members: readonly PictureMember[];
  size?: Size;
  /** The large picture's words; without them (and for the small one) no words are drawn. */
  words?: ArrayPictureWords;
  /** Drawn larger or smaller than its own geometry: 1.35 beside a page's answer. */
  scale?: number;
  /** Before there is an array: the disks as dashed outlines, no blocks and no words (an empty state). */
  ghost?: boolean;
  className?: string;
}) {
  const g = GEOMETRY[size];
  const { inside, spares } = arrayOrder(members);
  const insideW = inside.length * g.slot;
  const width =
    insideW + (spares.length > 0 ? g.spareGap + spares.length * g.slot : 0);
  const centre = (i: number) => i * g.slot + g.slot / 2;
  const spareCentre = (i: number) =>
    insideW + g.spareGap + i * g.slot + g.slot / 2;

  if (size === "small") {
    const height = g.drive.h + 9;
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        data-slot="array-picture"
        data-size="small"
        width={width * scale}
        height={height * scale}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        className={className ?? "block flex-none overflow-visible"}
      >
        {inside.length > 0 ? (
          <path
            d={`M${String(g.slot / 2 - 4)} ${String(g.drive.h + 4)} H${String(insideW - g.slot / 2 + 4)}`}
            className="stroke-art-line stroke-[1.5]"
            strokeLinecap="round"
          />
        ) : null}
        {[
          ...inside.map((m, i) => [m, centre(i)] as const),
          ...spares.map((m, i) => [m, spareCentre(i)] as const),
        ].map(([m, cx]) => (
          <g key={m.id || `slot-${String(cx)}`}>
            <Drive member={m} size="small" x={cx - g.drive.w / 2} y={0} />
            {m.role === "rebuilding" ? (
              <Progress
                x={cx - g.drive.w / 2}
                y={g.drive.h + 6}
                w={g.drive.w}
                h={3}
                percent={m.progress ?? 0}
              />
            ) : null}
          </g>
        ))}
      </svg>
    );
  }

  const box = arrayGroupBox(
    members,
    Boolean(words?.spareNote),
    Boolean(words),
    ghost,
  );
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="array-picture"
      data-size="large"
      width={width * scale}
      height={box.shown * scale}
      viewBox={`0 ${String(box.top)} ${String(width)} ${String(box.shown)}`}
      className={
        className ?? "block h-auto max-w-full flex-none overflow-visible"
      }
    >
      <ArrayGroup
        members={members}
        rows={levelBlocks(level, Math.max(1, inside.length))}
        words={words}
        ghost={ghost}
      />
    </svg>
  );
}

const LARGE = GEOMETRY.large;
const DEVICE_Y = LARGE.driveTop + LARGE.drive.h + 16;
const ROLE_Y = DEVICE_Y + 15;
const BAR_Y = ROLE_Y + 7;
const NOTE_Y = BAR_Y + 16;

/**
 * One group of disks as the large picture draws it, at (x, 0) inside an SVG: the blocks each keeps,
 * the bracket with its word, the drives with their device and role. A RAID array is one group; a ZFS
 * pool stands several in its basin. `rows` is null for a layout whose blocks are not drawn.
 */
export function ArrayGroup({
  members,
  rows,
  words,
  ghost = false,
  x = 0,
}: {
  members: readonly PictureMember[];
  rows: (LevelBlock | null)[][] | null;
  words?: ArrayPictureWords | undefined;
  ghost?: boolean;
  x?: number;
}) {
  const g = LARGE;
  const { inside, spares } = arrayOrder(members);
  const insideW = inside.length * g.slot;
  const centre = (i: number) => i * g.slot + g.slot / 2;
  const spareCentre = (i: number) =>
    insideW + (inside.length > 0 ? g.spareGap : 0) + i * g.slot + g.slot / 2;
  return (
    <g transform={x === 0 ? undefined : `translate(${String(x)} 0)`}>
      {/* The level's name over the disks in the array. */}
      {words && !ghost && inside.length > 0 && words.level ? (
        <text
          x={insideW / 2}
          y={10}
          textAnchor="middle"
          className="fill-foreground font-sans text-[12px] font-semibold"
        >
          {words.level}
        </text>
      ) : null}
      {rows && !ghost
        ? inside.map((m, i) => (
            <Blocks
              key={`blocks-${m.id || String(i)}`}
              member={m}
              column={rows.map((row) => row[i] ?? null)}
              cx={centre(i)}
            />
          ))
        : null}
      {/* The bracket: one line over the array's disks, a short tick down to each. */}
      {inside.length > 0 ? (
        <g
          className="fill-none stroke-art-line stroke-[1.5]"
          strokeLinecap="round"
        >
          <path
            d={`M${String(centre(0))} ${String(g.bracket)} H${String(centre(inside.length - 1))}`}
          />
          {inside.map((m, i) => (
            <path
              key={`tick-${m.id || String(i)}`}
              d={`M${String(centre(i))} ${String(g.bracket)} V${String(g.driveTop - 5)}`}
            />
          ))}
        </g>
      ) : null}
      {[
        ...inside.map((m, i) => [m, centre(i)] as const),
        ...spares.map((m, i) => [m, spareCentre(i)] as const),
      ].map(([m, cx]) => (
        <g key={m.id || `slot-${String(cx)}`}>
          <Drive
            member={m}
            size="large"
            x={cx - g.drive.w / 2}
            y={g.driveTop}
            ghost={ghost}
          />
          {m.id && words && !ghost ? (
            <text
              x={cx}
              y={DEVICE_Y}
              textAnchor="middle"
              className="fill-foreground font-mono text-[11px]"
            >
              {m.id}
            </text>
          ) : null}
          {words && !ghost ? (
            <text
              x={cx}
              y={m.id ? ROLE_Y : DEVICE_Y}
              textAnchor="middle"
              className={`${TEXT} ${ROLE_INK[m.role]}`}
            >
              {m.label ?? words.roles[m.role] ?? ""}
            </text>
          ) : null}
          {m.role === "rebuilding" && words && !ghost ? (
            <Progress
              x={cx - 22}
              y={BAR_Y}
              w={44}
              h={4}
              percent={m.progress ?? 0}
            />
          ) : null}
          {words &&
          !ghost &&
          (m.note ?? (m.role === "spare" ? words.spareNote : undefined)) ? (
            <text
              x={cx}
              y={NOTE_Y}
              textAnchor="middle"
              className="fill-muted-foreground font-sans text-[10px]"
            >
              {m.note ?? words.spareNote}
            </text>
          ) : null}
        </g>
      ))}
    </g>
  );
}

/**
 * One disk drawn as the array picture draws it, with its role's marks (a failed disk struck in the
 * critical colour, a missing one an empty dashed slot), to stand beside a sentence that names it.
 */
export function MemberDrive({
  member,
  className,
}: {
  member: PictureMember;
  className?: string;
}) {
  const { w, h } = GEOMETRY.large.drive;
  const pad = 3;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="member-drive"
      width={w + pad * 2}
      height={h + pad * 2}
      viewBox={`${String(-pad)} ${String(-pad)} ${String(w + pad * 2)} ${String(h + pad * 2)}`}
      className={className ?? "block flex-none overflow-visible"}
    >
      <Drive member={member} size="large" x={0} y={0} />
    </svg>
  );
}

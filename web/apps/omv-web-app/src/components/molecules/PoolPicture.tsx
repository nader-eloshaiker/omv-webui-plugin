// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS pool drawn as what it is (docs/design/redesign-zfs.md 1.1): its disks standing in a basin.
// Each disk group is drawn as a RAID array is (ArrayGroup): the drives on one baseline, each its
// kind and wearing its role, the bracket with the layout's word, and the layout's blocks over each
// disk. The basin runs round every group, the spares and the other classes, because the pool is one
// store of space whatever its groups are.
//
// aria-hidden: the text beside it says every fact it shows. JSX from props (UI-2); the words come in
// translated, and a device's name is drawn as text.
import {
  arrayGroupBox,
  arrayGroupWidth,
  GROUP,
  GROUP_DRIVE_FOOT,
  type PictureMember,
} from "../../raid/arrayPicture.ts";
import { layoutBlocks, PICTURE_ROLE } from "../../zfs/poolPicture.ts";
import type { LayoutKey, Role } from "../../zfs/zfsModel.ts";
import {
  ArrayGroup,
  type ArrayPictureWords,
  Drive,
  MemberDrive,
  Progress,
} from "./ArrayPicture.tsx";

/** A disk of the pool: ZFS's role (phase-5-zfs 0.4), or "joining" for the replace flow's new disk. */
export interface PoolMember {
  /** Drawn under the disk: "sdb"; empty for a missing disk. */
  id: string;
  role: Role | "joining";
  shape: PictureMember["shape"];
  /** 0 to 100, a rebuilding disk's progress. */
  progress?: number;
  /** A short line under the role: "Was sdb", "In place of sdb". */
  note?: string;
}

export interface PoolGroup {
  layout: LayoutKey;
  members: readonly PoolMember[];
}

export interface PoolClass {
  /** On its bracket: "Read cache", "Write log". */
  label: string;
  members: readonly PoolMember[];
}

export interface PoolPictureWords {
  /** On each group's bracket: "Mirror", "Parity (RAID-Z1)"; a layout not drawn says it as received. */
  layouts: Partial<Record<LayoutKey, string>>;
  /** Under each disk, by ZFS's role, and "New" for a disk joining. */
  roles: Record<Role | "joining", string>;
  /** Under a spare, small: "Waits". */
  spareNote: string;
}

type Size = "large" | "small";

const GROUP_GAP = 26;
const PAD = 14;
const SMALL = { slot: 15, groupGap: 7, pad: 4, drive: { w: 12, h: 15 } };

const asPicture = (m: PoolMember, words?: PoolPictureWords): PictureMember => {
  const role = m.role === "joining" ? "joining" : PICTURE_ROLE[m.role];
  const out: PictureMember = {
    id: m.id,
    role,
    shape: m.shape,
    ...(m.progress === undefined ? {} : { progress: m.progress }),
    ...(m.note === undefined ? {} : { note: m.note }),
  };
  if (words && m.role !== "joining") {
    out.label = words.roles[m.role];
  }
  return out;
};

const groupWords = (
  label: string,
  words: PoolPictureWords | undefined,
): ArrayPictureWords | undefined =>
  words
    ? {
        level: label,
        roles: {
          working: words.roles.working,
          errors: words.roles.workingErrors,
          rebuilding: words.roles.rebuilding,
          spare: words.roles.spare,
          failed: words.roles.failed,
          missing: words.roles.missing,
          offline: words.roles.offline,
          joining: words.roles.joining,
        },
        spareNote: words.spareNote,
      }
    : undefined;

/** The basin: a shallow U under and round every disk, the drives standing on its floor. */
function basinPath(width: number, rim: number, floor: number): string {
  const r = 12;
  return [
    `M0.75 ${String(rim)}`,
    `V${String(floor - r)}`,
    `Q0.75 ${String(floor)} ${String(r)} ${String(floor)}`,
    `H${String(width - r)}`,
    `Q${String(width - 0.75)} ${String(floor)} ${String(width - 0.75)} ${String(floor - r)}`,
    `V${String(rim)}`,
  ].join(" ");
}

export function PoolPicture({
  groups,
  spares = [],
  classes = [],
  size = "large",
  words,
  scale = 1,
  ghost = false,
  className,
}: {
  groups: readonly PoolGroup[];
  spares?: readonly PoolMember[];
  classes?: readonly PoolClass[];
  size?: Size;
  /** The large picture's words; without them (and for the small one) no words are drawn. */
  words?: PoolPictureWords;
  /** Drawn larger or smaller than its own geometry: 1.2 beside a page's answer. */
  scale?: number;
  /** Before there is a pool: the disks as dashed outlines, no blocks and no words (an empty state). */
  ghost?: boolean;
  className?: string;
}) {
  if (size === "small") {
    return (
      <SmallPool
        groups={groups}
        spares={spares}
        scale={scale}
        className={className}
      />
    );
  }

  // Each unit stands in the basin a step apart: the groups, then the spares, then each class.
  const units = [
    ...groups.map((g) => ({
      key: `group-${g.members.map((m) => m.id).join("-")}`,
      members: g.members.map((m) => asPicture(m, words)),
      rows: layoutBlocks(g.layout, g.members.length),
      label: words?.layouts[g.layout] ?? "",
    })),
    ...(spares.length > 0
      ? [
          {
            key: "spares",
            members: spares.map((m) => ({
              ...asPicture(m, words),
              role: "spare" as const,
            })),
            rows: null,
            label: "",
          },
        ]
      : []),
    ...classes.map((c) => ({
      key: `class-${c.label}`,
      members: c.members.map((m) => asPicture(m, words)),
      rows: null,
      label: c.label,
    })),
  ];
  let cursor = PAD;
  const placed = units.map((u) => {
    const x = cursor;
    cursor += arrayGroupWidth(u.members) + GROUP_GAP;
    return { ...u, x };
  });
  const width = cursor - GROUP_GAP + PAD;
  const boxes = placed.map((u) =>
    arrayGroupBox(u.members, Boolean(words), Boolean(words), ghost),
  );
  const top = Math.min(...boxes.map((b) => b.top));
  const floor = GROUP_DRIVE_FOOT + 5;
  const height = Math.max(floor + 2, ...boxes.map((b) => b.height));
  const shown = height - top;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="pool-picture"
      data-size="large"
      width={width * scale}
      height={shown * scale}
      viewBox={`0 ${String(top)} ${String(width)} ${String(shown)}`}
      className={
        className ?? "block h-auto max-w-full flex-none overflow-visible"
      }
    >
      <path
        d={basinPath(width, GROUP.driveTop + 18, floor)}
        className={
          ghost
            ? "fill-none stroke-tertiary-foreground stroke-[1.5]"
            : "fill-art-surface stroke-art-line stroke-[1.5]"
        }
        strokeLinejoin="round"
      />
      {placed.map((u) => (
        <ArrayGroup
          key={u.key}
          members={u.members}
          rows={u.rows}
          words={groupWords(u.label, words)}
          ghost={ghost}
          x={u.x}
        />
      ))}
    </svg>
  );
}

/** The small picture: the drives in their basin, the groups a step apart, no words. */
function SmallPool({
  groups,
  spares,
  scale,
  className,
}: {
  groups: readonly PoolGroup[];
  spares: readonly PoolMember[];
  scale: number;
  className?: string | undefined;
}) {
  const s = SMALL;
  const units = [
    ...groups.map((g) => g.members),
    ...(spares.length > 0 ? [spares] : []),
  ];
  let cursor = s.pad;
  const placed = units.map((members) => {
    const x = cursor;
    cursor += members.length * s.slot + s.groupGap;
    return { members, x };
  });
  const width = cursor - s.groupGap + s.pad;
  const floor = s.drive.h + 3;
  const height = floor + 8;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="pool-picture"
      data-size="small"
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className={className ?? "block flex-none overflow-visible"}
    >
      <path
        d={`M0.75 6 V${String(floor - 3)} Q0.75 ${String(floor)} 4 ${String(floor)} H${String(width - 4)} Q${String(width - 0.75)} ${String(floor)} ${String(width - 0.75)} ${String(floor - 3)} V6`}
        className="fill-none stroke-art-line stroke-[1.5]"
        strokeLinejoin="round"
      />
      {placed.map(({ members, x }) =>
        members.map((m, i) => {
          const cx = x + i * s.slot + s.slot / 2;
          const member = asPicture(m);
          return (
            <g key={m.id || `slot-${String(cx)}`}>
              <Drive
                member={member}
                size="small"
                x={cx - s.drive.w / 2}
                y={0}
              />
              {member.role === "rebuilding" ? (
                <Progress
                  x={cx - s.drive.w / 2}
                  y={floor + 3}
                  w={s.drive.w}
                  h={3}
                  percent={member.progress ?? 0}
                />
              ) : null}
            </g>
          );
        }),
      )}
    </svg>
  );
}

/** One disk of the pool drawn alone, beside the words that name it ("What to do now"). */
export function PoolDrive({ member }: { member: PoolMember }) {
  return <MemberDrive member={asPicture(member)} />;
}

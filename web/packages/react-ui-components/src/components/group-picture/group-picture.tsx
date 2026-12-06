// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";
import { fit, type Point, through } from "../picture-parts/picture-geometry";
import {
  Avatar,
  Chip,
  EmptyRing,
  PictureLine,
  PictureWords,
  PlateNode,
} from "../picture-parts/picture-parts";

interface GroupPictureMember {
  /** Stable for the person: "alex". */
  id: string;
  /** Drawn in the avatar: "al". */
  initials: string;
  /** Added and not saved yet: a dashed ring in the pending stroke. */
  pending?: boolean;
}

interface GroupPictureFolder {
  /** Stable: "Photos". */
  id: string;
  /** From the backend; cut short to fit, the page says it in full. */
  name: string;
  /** Under the name: "read and change", "read only". */
  level: string;
  /** Given and not saved yet: the chip and its line dashed in the pending stroke. */
  pending?: boolean;
}

interface GroupPictureGroup {
  /** Under the node: "family". Empty while the add form has no name: `placeholder` is drawn. */
  name: string;
  /** Under the name: the group's description. */
  line?: string;
  /**
   * `present` (the default) is drawn solid. `new` is dashed with the name in the placeholder ink.
   * `struck` is crossed out in the critical stroke and its folders faded, as the delete dialog shows
   * it; the people stay.
   */
  state?: "present" | "new" | "struck";
  /** Drawn while `name` is empty: "Its name". */
  placeholder?: string;
}

const groupPictureVariants = cva("w-full min-w-0", {
  variants: {
    layout: {
      // A row from 25rem of its own width, a column below it, so the words keep their size.
      auto: "@container",
      column: "",
    },
  },
  defaultVariants: { layout: "auto" },
});

interface GroupPictureProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "aria-hidden"
> {
  group: GroupPictureGroup;
  /** In the order the page lists them. Up to five are drawn, then "+2". None: one dashed ring. */
  members: readonly GroupPictureMember[];
  /** Under the members: "3 people", "Nobody yet". */
  membersLabel: string;
  /** Under the label: "They stay on the NAS", "kim not saved yet". */
  membersLine?: string;
  /** `membersLine` says a change not saved: it is in the pending label. */
  membersLinePending?: boolean;
  /** Up to four are drawn, then `more`. None: one dashed folder and `noFolders`. */
  folders: readonly GroupPictureFolder[];
  /** After four folders: "and 2 more". */
  more?: string;
  /** Where there is no folder: "No shared folders yet". */
  noFolders: string;
  /** `auto` (the default): a row from 25rem of its width, a column below. `column`: always the column. */
  layout?: "auto" | "column";
}

const MOST_MEMBERS = 5;
const MOST_FOLDERS = 4;
const R = 13;
const SPREAD = 23;

interface Geometry {
  orient: "row" | "column";
  w: number;
  h: number;
  /** Each avatar's centre, the "+N" last when there is one. */
  avatars: Point[];
  membersLabel: { at: Point; anchor: "start" | "middle" };
  node: Point;
  nodeName: { at: Point; anchor: "start" | "middle" };
  /** Members to group. */
  memberLink: string;
  /** Group to the trunk and the trunk (the group's own strokes), then one branch per chip. */
  groupLinks: string[];
  branches: string[];
  chips: Point[];
  more: Point;
  svgClass: string;
}

/** The row: members, group, folders, left to right on one line. */
function row(avatarCount: number, rows: number, hasMore: boolean): Geometry {
  const gap = 42;
  const top = 30;
  const ys = Array.from({ length: rows }, (_, i) => top + i * gap);
  const centre = ((ys[0] ?? top) + (ys[rows - 1] ?? top)) / 2;
  const mid = Math.max(58, centre);
  const shift = mid - centre;
  const chipYs = ys.map((y) => y + shift);
  const mx = 80;
  const span = (Math.max(1, avatarCount) - 1) * SPREAD;
  const avatars = Array.from({ length: avatarCount }, (_, i) => ({
    x: mx - span / 2 + i * SPREAD,
    y: mid,
  }));
  const membersRight = mx + span / 2 + R;
  const node = { x: 214, y: mid };
  const tx = 270;
  const cx = 300;
  const last = chipYs[rows - 1] ?? mid;
  const first = chipYs[0] ?? mid;
  const straight = rows === 1 && first === mid;
  return {
    orient: "row",
    w: 440,
    h: Math.max(mid + 64, last + (hasMore ? 44 : 28)),
    avatars,
    membersLabel: { at: { x: mx, y: mid + R + 20 }, anchor: "middle" },
    node,
    nodeName: { at: { x: node.x, y: mid + 23 + 17 }, anchor: "middle" },
    memberLink: through(
      { x: membersRight + 7, y: mid },
      { x: node.x - 28, y: mid },
    ),
    groupLinks: straight
      ? []
      : [
          through({ x: node.x + 28, y: mid }, { x: tx, y: mid }),
          through({ x: tx, y: first }, { x: tx, y: last }),
        ],
    branches: straight
      ? [through({ x: node.x + 28, y: mid }, { x: cx - 15, y: mid })]
      : chipYs.map((y) => through({ x: tx, y }, { x: cx - 15, y })),
    chips: chipYs.map((y) => ({ x: cx, y })),
    more: { x: cx - 15, y: last + 36 },
    svgClass: "max-w-[30rem]",
  };
}

/** The column: the members over the group, the folders hanging from it. */
function column(avatarCount: number, rows: number, hasMore: boolean): Geometry {
  const axis = 50;
  const ay = 26;
  const span = (Math.max(1, avatarCount) - 1) * SPREAD;
  // Centred over the axis while that fits, else from the left edge.
  const start = Math.max(R + 4, axis - span / 2);
  const avatars = Array.from({ length: avatarCount }, (_, i) => ({
    x: start + i * SPREAD,
    y: ay,
  }));
  const membersRight = start + span + R;
  const node = { x: axis, y: 104 };
  const top = 168;
  const chipYs = Array.from({ length: rows }, (_, i) => top + i * 42);
  const last = chipYs[rows - 1] ?? top;
  const cx = axis + 40;
  return {
    orient: "column",
    w: 300,
    h: last + (hasMore ? 44 : 26),
    avatars,
    membersLabel: { at: { x: membersRight + 12, y: ay - 1 }, anchor: "start" },
    node,
    nodeName: { at: { x: node.x + 40, y: node.y - 2 }, anchor: "start" },
    memberLink: through(
      { x: axis, y: ay + R + 6 },
      { x: axis, y: node.y - 23 },
    ),
    groupLinks: [through({ x: axis, y: node.y + 23 }, { x: axis, y: last })],
    branches: chipYs.map((y) => through({ x: axis, y }, { x: cx - 15, y })),
    chips: chipYs.map((y) => ({ x: cx, y })),
    more: { x: cx - 15, y: last + 36 },
    svgClass: "max-w-[22rem]",
  };
}

type DrawingModel = Pick<
  GroupPictureProps,
  | "group"
  | "members"
  | "membersLabel"
  | "membersLine"
  | "membersLinePending"
  | "folders"
  | "more"
  | "noFolders"
>;

const ORIGIN = { x: 0, y: 0 };

function Drawing({ g, model }: { g: Geometry; model: DrawingModel }) {
  const { group, members, folders } = model;
  const state = group.state ?? "present";
  const struck = state === "struck";
  const shown = members.slice(0, MOST_MEMBERS);
  const extra = members.length - shown.length;
  const drawnFolders = folders.slice(0, MOST_FOLDERS);
  const allMembersPending =
    shown.length > 0 && shown.every((m) => m.pending === true);
  const allFoldersPending =
    folders.length > 0 && folders.every((f) => f.pending === true);
  const nameAnchor = g.nodeName.anchor;
  const firstChip = g.chips[0] ?? ORIGIN;
  const chipName = (c: Point) => ({ x: c.x + 24, y: c.y - 1 });
  return (
    <svg
      viewBox={`0 0 ${String(g.w)} ${String(g.h)}`}
      data-orient={g.orient}
      focusable="false"
      className={cn(
        "mx-auto block h-auto w-full overflow-visible font-sans",
        g.svgClass,
      )}
    >
      <PictureLine
        d={g.memberLink}
        on={members.length > 0 && !struck}
        pending={allMembersPending}
      />
      {g.groupLinks.map((d) => (
        <PictureLine
          key={d}
          d={d}
          on={!struck && folders.length > 0}
          pending={allFoldersPending}
        />
      ))}
      {g.branches.map((d, i) => {
        const folder = drawnFolders[i];
        return (
          <PictureLine
            key={d}
            d={d}
            on={!struck && folder !== undefined}
            pending={folder?.pending === true}
            index={i}
          />
        );
      })}

      <g data-part="members">
        {shown.length === 0 ? (
          <EmptyRing at={g.avatars[0] ?? ORIGIN} r={R} />
        ) : (
          shown.map((m, i) => (
            <Avatar
              key={m.id}
              at={g.avatars[i] ?? ORIGIN}
              r={R}
              text={m.initials}
              pending={m.pending}
            />
          ))
        )}
        {extra > 0 ? (
          <Avatar
            at={g.avatars[shown.length] ?? ORIGIN}
            r={R}
            text={`+${String(extra)}`}
            more
          />
        ) : null}
        <PictureWords
          at={g.membersLabel.at}
          anchor={g.membersLabel.anchor}
          kind="label"
          tone={members.length === 0 ? "muted" : "plain"}
        >
          {model.membersLabel}
        </PictureWords>
        {model.membersLine ? (
          <PictureWords
            at={{ x: g.membersLabel.at.x, y: g.membersLabel.at.y + 14 }}
            anchor={g.membersLabel.anchor}
            kind="fact"
            tone={model.membersLinePending ? "pending" : "muted"}
          >
            {model.membersLine}
          </PictureWords>
        ) : null}
      </g>

      <g data-part="group" data-state={state}>
        <PlateNode
          at={g.node}
          w={56}
          h={46}
          icon="group"
          state={state === "present" ? "on" : state}
        />
        <PictureWords
          at={g.nodeName.at}
          anchor={nameAnchor}
          kind="name"
          tone={!group.name ? "placeholder" : "plain"}
        >
          {fit(group.name || (group.placeholder ?? ""), 16)}
        </PictureWords>
        {group.line ? (
          <PictureWords
            at={{ x: g.nodeName.at.x, y: g.nodeName.at.y + 14 }}
            anchor={nameAnchor}
            kind="fact"
          >
            {fit(group.line, g.orient === "row" ? 18 : 28)}
          </PictureWords>
        ) : null}
      </g>

      <g data-part="folders" className={struck ? "opacity-40" : undefined}>
        {drawnFolders.length === 0 ? (
          <>
            <Chip at={firstChip} icon="shared-folder" state="empty" />
            <PictureWords at={chipName(firstChip)} anchor="start" kind="fact">
              {model.noFolders}
            </PictureWords>
          </>
        ) : (
          drawnFolders.map((f, i) => {
            const at = g.chips[i] ?? ORIGIN;
            const name = chipName(at);
            return (
              <g
                key={f.id}
                data-part="folder"
                data-pending={f.pending || undefined}
              >
                <Chip
                  at={at}
                  icon="shared-folder"
                  state={f.pending ? "pending" : "on"}
                />
                <PictureWords at={name} anchor="start" kind="name">
                  {fit(f.name, 14)}
                </PictureWords>
                <PictureWords
                  at={{ x: name.x, y: name.y + 14 }}
                  anchor="start"
                  kind="fact"
                  tone={f.pending ? "pending" : "muted"}
                >
                  {f.level}
                </PictureWords>
              </g>
            );
          })
        )}
        {model.more && folders.length > MOST_FOLDERS ? (
          <PictureWords at={g.more} anchor="start" kind="fact">
            {model.more}
          </PictureWords>
        ) : null}
      </g>
    </svg>
  );
}

/**
 * Who a group lets in (redesign-users 1.2): the members, the group and the folders it opens with
 * their levels, left to right on one row; position carries who is in it and what it opens, and
 * straight connectors join only neighbours. Below 25rem of its own width it turns into a column
 * (members over the group, the folders hanging from it), so the words keep their size on a phone.
 * Changes not saved are dashed in the pending stroke; a connector draws along its length when its
 * cause turns it on (the first member added, the first folder given), crossfading under reduced
 * motion.
 *
 * Decorative (`aria-hidden`): the answer and the sections say everything it shows. Every word comes
 * in through props. JSX from props, never an SVG string (UI-2).
 */
function GroupPicture({
  group,
  members,
  membersLabel,
  membersLine,
  membersLinePending,
  folders,
  more,
  noFolders,
  layout = "auto",
  className,
  ...props
}: GroupPictureProps) {
  const model: DrawingModel = {
    group,
    members,
    membersLabel,
    membersLine,
    membersLinePending,
    folders,
    more,
    noFolders,
  };
  const avatarCount =
    Math.max(1, Math.min(members.length, MOST_MEMBERS)) +
    (members.length > MOST_MEMBERS ? 1 : 0);
  const rows = Math.max(1, Math.min(folders.length, MOST_FOLDERS));
  const hasMore = folders.length > MOST_FOLDERS;
  return (
    <div
      data-slot="group-picture"
      data-layout={layout}
      className={cn(groupPictureVariants({ layout }), className)}
      {...props}
      aria-hidden="true"
    >
      {layout === "auto" ? (
        <div className="hidden @min-[25rem]:block">
          <Drawing g={row(avatarCount, rows, hasMore)} model={model} />
        </div>
      ) : null}
      <div
        className={cn(
          "flex justify-center",
          layout === "auto" && "@min-[25rem]:hidden",
        )}
      >
        <Drawing g={column(avatarCount, rows, hasMore)} model={model} />
      </div>
    </div>
  );
}

export { GroupPicture };
export type {
  GroupPictureFolder,
  GroupPictureGroup,
  GroupPictureMember,
  GroupPictureProps,
};

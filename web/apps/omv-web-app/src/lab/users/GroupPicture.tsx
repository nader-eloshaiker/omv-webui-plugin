// SPDX-License-Identifier: GPL-3.0-or-later
// GroupPicture: who a group lets in (docs/design/redesign-users.md 1.2). The members, the group and the
// folders it opens with their levels, left to right on one row: position carries who is in it and what
// it opens; straight connectors join only neighbours and never cross. Below 25rem of its own width it
// turns into a column (members over the group, the folders hanging from it), so the words keep their
// size on a phone. Built in the style of the library's ReachPicture. Development only (UI-11).
//
// Decorative (aria-hidden): the answer and the sections say everything it shows. Every word comes in
// through props (UI-2).
import { Icon } from "@omv-webui/react-ui-components";
import {
  Avatar,
  Chip,
  EmptyRing,
  Link,
  PlateNode,
  Words,
} from "./groupDrawing.tsx";
import { fit, type Point, through } from "./groupGeometry.ts";

export interface GroupPictureMember {
  /** Stable for the person: "alex". */
  id: string;
  /** Drawn in the avatar: "al". */
  initials: string;
  /** Added and not saved yet: a dashed ring in the pending stroke. */
  pending?: boolean;
}

export interface GroupPictureFolder {
  id: string;
  name: string;
  /** Under the name: "read and change", "read only". */
  level: string;
  /** Given and not saved yet: the chip and its line dashed in the pending stroke. */
  pending?: boolean;
}

export interface GroupPictureProps {
  group: {
    /** Under the node: "family". Empty while the add form has no name: `placeholder` is drawn. */
    name: string;
    /** Under the name: the description. */
    line?: string;
    /** `new`: dashed, the name in the placeholder ink. `struck`: crossed out, as the delete dialog shows it. */
    state?: "present" | "new" | "struck";
    placeholder?: string;
  };
  /** In the order the page lists them. Up to five are drawn, then "+2". None: one dashed ring. */
  members: readonly GroupPictureMember[];
  /** Under the members: "3 people", "Nobody yet". */
  membersLabel: string;
  /** Under the label: "They stay on the NAS", "1 not saved yet". */
  membersLine?: string;
  membersLinePending?: boolean;
  /** Up to four are drawn, then `more`. None: one dashed folder and `noFolders`. */
  folders: readonly GroupPictureFolder[];
  /** "and 2 more". */
  more?: string;
  /** "No shared folders yet". */
  noFolders: string;
  /** `auto` (default): a row from 25rem of its width, a column below. `column`: always the column. */
  layout?: "auto" | "column";
}

const MOST_MEMBERS = 5;
const MOST_FOLDERS = 4;
const R = 13;
const SPREAD = 23;

interface Geometry {
  w: number;
  h: number;
  /** Each avatar's centre, the "+N" last when there is one. */
  avatars: Point[];
  membersRight: number;
  membersLabel: { at: Point; anchor: "start" | "middle" };
  node: Point;
  nodeName: { at: Point; anchor: "start" | "middle" };
  /** Members to group. */
  memberLink: string;
  /** Group to the trunk, the trunk, and each branch to a chip. */
  folderLinks: string[];
  chips: Point[];
  chipName: (c: Point) => Point;
  more: Point;
}

/** The row: members, group, folders, left to right on one line. */
function row(avatarCount: number, rows: number, hasMore: boolean): Geometry {
  const w = 440;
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
  const folderLinks =
    rows === 1 && first === mid
      ? [through({ x: node.x + 28, y: mid }, { x: cx - 15, y: mid })]
      : [
          through({ x: node.x + 28, y: mid }, { x: tx, y: mid }),
          through({ x: tx, y: first }, { x: tx, y: last }),
          ...chipYs.map((y) => through({ x: tx, y }, { x: cx - 15, y })),
        ];
  const h = Math.max(mid + 64, last + (hasMore ? 44 : 28));
  return {
    w,
    h,
    avatars,
    membersRight,
    membersLabel: { at: { x: mx, y: mid + R + 20 }, anchor: "middle" },
    node,
    nodeName: { at: { x: node.x, y: mid + 23 + 17 }, anchor: "middle" },
    memberLink: through(
      { x: membersRight + 7, y: mid },
      { x: node.x - 28, y: mid },
    ),
    folderLinks,
    chips: chipYs.map((y) => ({ x: cx, y })),
    chipName: (c) => ({ x: c.x + 24, y: c.y - 1 }),
    more: { x: cx - 15, y: last + 36 },
  };
}

/** The column: the members over the group, the folders hanging from it. */
function column(avatarCount: number, rows: number, hasMore: boolean): Geometry {
  const w = 300;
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
    w,
    h: last + (hasMore ? 44 : 26),
    avatars,
    membersRight,
    membersLabel: { at: { x: membersRight + 12, y: ay - 1 }, anchor: "start" },
    node,
    nodeName: { at: { x: node.x + 40, y: node.y - 2 }, anchor: "start" },
    memberLink: through(
      { x: axis, y: ay + R + 6 },
      { x: axis, y: node.y - 23 },
    ),
    folderLinks: [
      through({ x: axis, y: node.y + 23 }, { x: axis, y: last }),
      ...chipYs.map((y) => through({ x: axis, y }, { x: cx - 15, y })),
    ],
    chips: chipYs.map((y) => ({ x: cx, y })),
    chipName: (c) => ({ x: c.x + 24, y: c.y - 1 }),
    more: { x: cx - 15, y: last + 36 },
  };
}

function Drawing({
  g,
  model,
  orient,
}: {
  g: Geometry;
  model: GroupPictureProps;
  orient: "row" | "column";
}) {
  const { group, members, folders } = model;
  const state = group.state ?? "present";
  const struck = state === "struck";
  const shown = members.slice(0, MOST_MEMBERS);
  const extra = members.length - shown.length;
  const drawnFolders = folders.slice(0, MOST_FOLDERS);
  const nameAnchor = g.nodeName.anchor;
  const allPending = shown.length > 0 && shown.every((m) => m.pending);
  const labelLine = {
    x: g.membersLabel.at.x,
    y: g.membersLabel.at.y + 14,
  };
  return (
    <svg
      viewBox={`0 0 ${String(g.w)} ${String(g.h)}`}
      className="lg-svg"
      data-orient={orient}
      focusable="false"
    >
      <Link
        d={g.memberLink}
        on={members.length > 0 && !struck}
        pending={allPending}
      />
      {g.folderLinks.map((d, i) => {
        // The first strokes are the group's own (to the trunk, the trunk); then one per chip.
        const branch = g.folderLinks.length - g.chips.length;
        const folder = i >= branch ? drawnFolders[i - branch] : undefined;
        const on =
          !struck && folders.length > 0 && (i < branch || folder !== undefined);
        const pending =
          i < branch
            ? folders.length > 0 && folders.every((f) => f.pending)
            : folder?.pending === true;
        return <Link key={d} d={d} on={on} pending={pending} />;
      })}

      <g data-part="members">
        {shown.length === 0 ? (
          <EmptyRing at={g.avatars[0] ?? { x: 0, y: 0 }} r={R} />
        ) : (
          shown.map((m, i) => (
            <Avatar
              key={m.id}
              at={g.avatars[i] ?? { x: 0, y: 0 }}
              r={R}
              text={m.initials}
              pending={m.pending}
            />
          ))
        )}
        {extra > 0 ? (
          <Avatar
            at={g.avatars[shown.length] ?? { x: 0, y: 0 }}
            r={R}
            text={`+${String(extra)}`}
          />
        ) : null}
        <Words
          at={g.membersLabel.at}
          anchor={g.membersLabel.anchor}
          kind="label"
          tone={members.length === 0 ? "muted" : "plain"}
        >
          {model.membersLabel}
        </Words>
        {model.membersLine ? (
          <Words
            at={labelLine}
            anchor={g.membersLabel.anchor}
            kind="fact"
            tone={model.membersLinePending ? "pending" : "muted"}
          >
            {model.membersLine}
          </Words>
        ) : null}
      </g>

      <g data-part="group">
        <PlateNode
          at={g.node}
          w={56}
          h={46}
          icon="group"
          state={state === "present" ? "on" : state}
        />
        <Words
          at={g.nodeName.at}
          anchor={nameAnchor}
          kind="name"
          tone={state === "new" && !group.name ? "placeholder" : "plain"}
        >
          {fit(group.name || (group.placeholder ?? ""), 16)}
        </Words>
        {group.line ? (
          <Words
            at={{ x: g.nodeName.at.x, y: g.nodeName.at.y + 14 }}
            anchor={nameAnchor}
            kind="fact"
          >
            {fit(group.line, orient === "row" ? 18 : 28)}
          </Words>
        ) : null}
      </g>

      <g data-part="folders" className={struck ? "lg-faded" : undefined}>
        {drawnFolders.length === 0 ? (
          <>
            <Chip at={g.chips[0] ?? { x: 0, y: 0 }} state="empty">
              <Icon name="shared-folder" size={16} motion="none" />
            </Chip>
            <Words
              at={g.chipName(g.chips[0] ?? { x: 0, y: 0 })}
              anchor="start"
              kind="fact"
            >
              {model.noFolders}
            </Words>
          </>
        ) : (
          drawnFolders.map((f, i) => {
            const at = g.chips[i] ?? { x: 0, y: 0 };
            const name = g.chipName(at);
            return (
              <g key={f.id}>
                <Chip at={at} state={f.pending ? "pending" : "on"}>
                  <Icon name="shared-folder" size={16} motion="none" />
                </Chip>
                <Words at={name} anchor="start" kind="name">
                  {fit(f.name, 14)}
                </Words>
                <Words
                  at={{ x: name.x, y: name.y + 14 }}
                  anchor="start"
                  kind="fact"
                  tone={f.pending ? "pending" : "muted"}
                >
                  {f.level}
                </Words>
              </g>
            );
          })
        )}
        {model.more && folders.length > MOST_FOLDERS ? (
          <Words at={g.more} anchor="start" kind="fact">
            {model.more}
          </Words>
        ) : null}
      </g>
    </svg>
  );
}

export function GroupPicture(props: GroupPictureProps) {
  const shown = Math.min(props.members.length, MOST_MEMBERS);
  const avatarCount =
    Math.max(1, shown) + (props.members.length > MOST_MEMBERS ? 1 : 0);
  const rows = Math.max(1, Math.min(props.folders.length, MOST_FOLDERS));
  const hasMore = props.folders.length > MOST_FOLDERS;
  const layout = props.layout ?? "auto";
  return (
    <div className="lg-pic" data-layout={layout} aria-hidden="true">
      {layout === "auto" ? (
        <div className="lg-pic-row">
          <Drawing
            g={row(avatarCount, rows, hasMore)}
            model={props}
            orient="row"
          />
        </div>
      ) : null}
      <div className="lg-pic-column">
        <Drawing
          g={column(avatarCount, rows, hasMore)}
          model={props}
          orient="column"
        />
      </div>
    </div>
  );
}

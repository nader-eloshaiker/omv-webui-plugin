// SPDX-License-Identifier: GPL-3.0-or-later
// The outcome pictures (rethink spec 3.2, 7.4): the result drawn from the form's answers, in the map's
// language at a reduced size. Development only (UI-11); the library's LineageStrip will take these.
// Add a shared folder's picture is the library's ReachPicture (size small).
// Each line is two paths: a faint dashed track that is always there, and the drawn stroke
// (pathLength 1, dash offset 1 to 0) that draws along its length when the answer turns it on and
// retracts on the exit curve when it turns off. Reduced motion: lines and nodes crossfade.
// The picture is aria-hidden; the consequence summary says the same facts in words.
import type { CSSProperties, ReactNode } from "react";
import type { FormIconName } from "./FormIcon.tsx";
import { FormIcon } from "./FormIcon.tsx";
import { fit } from "./lineage.ts";
import type { Access } from "./model.ts";

export function Line({
  d,
  on,
  index = 0,
}: {
  d: string;
  on: boolean;
  /** Its place in a fan, for the stagger. */
  index?: number;
}) {
  return (
    <g className="lf-line" data-on={on || undefined}>
      <path className="lf-line-track" d={d} />
      <path
        className="lf-line-draw"
        d={d}
        pathLength={1}
        style={{ "--i": index } as CSSProperties}
      />
    </g>
  );
}

export function Node({
  x,
  y,
  w,
  h,
  icon,
  state,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  icon: FormIconName;
  /** "new": dashed until it has a name; "off": dashed and faint; "on": solid. */
  state: "new" | "off" | "on";
  children?: ReactNode;
}) {
  return (
    <g className="lf-node" data-state={state}>
      <rect
        className="lf-node-plate"
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={10}
      />
      <g transform={`translate(${x - 10} ${y - 10})`} className="lf-node-icon">
        <FormIcon name={icon} size={20} />
      </g>
      {children}
    </g>
  );
}

/**
 * The cut: a gap in the line with a mark in its status's stroke, and its words beside it (the Remove
 * dialog's kept picture; the library's ReachPicture draws its own).
 */
export function Cut({
  at,
  tone,
  words,
  place,
}: {
  at: { x: number; y: number };
  tone: "critical" | "muted";
  words: readonly string[];
  place: "above" | "right" | "left";
}) {
  const r = 7;
  const tx =
    place === "right" ? at.x + 14 : place === "left" ? at.x - 14 : at.x;
  const anchor =
    place === "right" ? "start" : place === "left" ? "end" : "middle";
  const first =
    place === "above" ? at.y - r - 22 - (words.length - 1) * 12 : at.y - 14;
  return (
    <g className="sh-cut" data-tone={tone}>
      <circle className="sh-cut-gap" cx={at.x} cy={at.y} r={r + 3} />
      <circle className="sh-cut-mark" cx={at.x} cy={at.y} r={r} />
      <path
        className="sh-cut-x"
        d={`M ${at.x - 3} ${at.y - 3} L ${at.x + 3} ${at.y + 3} M ${at.x + 3} ${at.y - 3} L ${at.x - 3} ${at.y + 3}`}
      />
      {words.map((word, i) => (
        <text
          key={word}
          className="sh-cut-word"
          x={tx}
          y={first + i * 12}
          textAnchor={anchor}
        >
          {word}
        </text>
      ))}
    </g>
  );
}

// ─── Add a person: person → groups → folders ─────────────────────────────────────────────────

export interface PersonPictureProps {
  name: string;
  admin: boolean;
  groups: { name: string; on: boolean; opens: string[] }[];
  folders: { name: string; access: Access; through: string | null }[];
}

const FOLDER_Y = [26, 66, 106, 146];
const LEVEL: Record<Access, string> = {
  rw: "read and change",
  ro: "read only",
  none: "no access",
};

export function PersonPicture({
  name,
  admin,
  groups,
  folders,
}: PersonPictureProps) {
  const groupY = (i: number) =>
    groups.length === 1 ? 86 : 50 + (i * 72) / Math.max(1, groups.length - 1);
  const folderY = (folder: string) => {
    const i = folders.findIndex((f) => f.name === folder);
    return FOLDER_Y[i] ?? 26;
  };
  return (
    <svg viewBox="0 0 360 184" className="lf-picture" aria-hidden="true">
      {groups.map((group, gi) => (
        <Line
          key={`p-${group.name}`}
          d={`M 62 86 C 92 86 92 ${groupY(gi)} 122 ${groupY(gi)}`}
          on={group.on}
        />
      ))}
      {groups.map((group, gi) =>
        group.opens.map((folder, fi) => (
          <Line
            key={`${group.name}-${folder}`}
            d={`M 178 ${groupY(gi)} C 204 ${groupY(gi)} 204 ${folderY(folder)} 230 ${folderY(folder)}`}
            on={group.on}
            index={fi + 1}
          />
        )),
      )}
      {folders.map((folder) =>
        folder.access !== "none" && folder.through === null ? (
          <Line
            key={`own-${folder.name}`}
            d={
              // Given to them alone: round the groups, from the person's top or foot.
              folderY(folder.name) < 86
                ? `M 58 70 C 110 -24 196 ${folderY(folder.name)} 230 ${folderY(folder.name)}`
                : `M 58 102 C 110 196 196 ${folderY(folder.name)} 230 ${folderY(folder.name)}`
            }
            on
          />
        ) : null,
      )}

      <Node
        x={36}
        y={86}
        w={52}
        h={44}
        icon={admin ? "administrator" : "person"}
        state={name ? "on" : "new"}
      />
      <text
        key={name ? "named" : "unnamed"}
        className="lf-pic-label lf-pic-name"
        data-new={name ? undefined : true}
        x={36}
        y={124}
      >
        {name ? fit(name, 12) : "Their name"}
      </text>
      {admin ? (
        <text className="lf-pic-fact" x={36} y={138}>
          administrator
        </text>
      ) : null}

      {groups.map((group, gi) => (
        <g key={group.name}>
          <Node
            x={150}
            y={groupY(gi)}
            w={52}
            h={34}
            icon="group"
            state={group.on ? "on" : "off"}
          />
          <text className="lf-pic-fact" x={150} y={groupY(gi) + 29}>
            {group.name}
          </text>
        </g>
      ))}

      {folders.map((folder) => (
        <g key={folder.name}>
          <Node
            x={246}
            y={folderY(folder.name)}
            w={32}
            h={28}
            icon="shared-folder"
            state={folder.access === "none" ? "off" : "on"}
          />
          <text
            className="lf-pic-label lf-pic-start"
            x={268}
            y={folderY(folder.name) - 2}
          >
            {folder.name}
          </text>
          <text
            key={folder.access}
            className="lf-pic-fact lf-pic-start lf-pic-level"
            data-level={folder.access}
            x={268}
            y={folderY(folder.name) + 11}
          >
            {LEVEL[folder.access]}
          </text>
        </g>
      ))}
    </svg>
  );
}

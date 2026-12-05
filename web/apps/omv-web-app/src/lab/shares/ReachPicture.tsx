// SPDX-License-Identifier: GPL-3.0-or-later
// The reach picture (docs/design/redesign-shares.md 1): the storage → the folder → the ways in → the
// people, with the line cut where the path stops and the break named over the cut. Grown from the add
// form's FolderPicture, in the same language (the lab's Line and Node). Two layouts from the same
// props: a row beside the answer, and a column on a narrow screen, so the words keep their size.
// aria-hidden: the answer and the sections say everything it shows. Development only (UI-11).
import type { CSSProperties } from "react";
import { Line, Node } from "../forms/LineageStrip.tsx";
import { fit } from "../forms/lineage.ts";

/** How a way in stands. */
export type WayState =
  /** Shared this way and working. */
  | "on"
  /** Not shared this way. */
  | "off"
  /** Set up, but the service is off for the whole NAS. */
  | "nasOff"
  /** Set up, the service is on, and it is not running. */
  | "notRunning"
  /** Saved and not applied yet. */
  | "pending";

/** Where the storage → folder line breaks (phase-5-shares 0.3), or null. */
export type FolderBreak = "notMounted" | "gone" | "missing" | "file" | null;

export interface ReachPictureProps {
  storage: { name: string; free: string | null };
  folder: string;
  smb: WayState;
  nfs: WayState;
  /** Who the NFS way lets in, under its word: "192.0.2.0/24". */
  nfsWho?: string;
  /** Who may open it, in the order the avatars show. */
  people: readonly string[];
  /** Under the count: "2 change, 1 reads". */
  peopleLine?: string;
  guest: boolean;
  broken?: FolderBreak;
  /** Access saved and not applied: the people's lines in the pending stroke. */
  accessPending?: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  w: number;
  h: number;
  storage: Box;
  folder: Box;
  smb: Box;
  nfs: Box;
  people: { x: number; y: number };
  orient: "row" | "column";
}

const ROW: Layout = {
  w: 470,
  h: 222,
  storage: { x: 44, y: 110, w: 64, h: 52 },
  folder: { x: 150, y: 110, w: 68, h: 56 },
  smb: { x: 284, y: 58, w: 52, h: 40 },
  nfs: { x: 284, y: 158, w: 52, h: 40 },
  people: { x: 410, y: 110 },
  orient: "row",
};

const COLUMN: Layout = {
  w: 300,
  h: 440,
  storage: { x: 150, y: 36, w: 64, h: 52 },
  folder: { x: 150, y: 140, w: 68, h: 56 },
  smb: { x: 74, y: 250, w: 52, h: 40 },
  nfs: { x: 226, y: 250, w: 52, h: 40 },
  people: { x: 150, y: 352 },
  orient: "column",
};

const AVATAR = 13;
const SPREAD = 23;

interface Path {
  d: string;
  /** The point halfway along it, where a break is drawn. */
  mid: { x: number; y: number };
  /** A point near its end, where it runs level, for a way's break. */
  near?: { x: number; y: number };
}

/** The cubic's point at t. */
function at(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - t;
  return (
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  );
}

/** A cubic from a to b, leaving and arriving along the layout's direction. */
function curve(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  orient: "row" | "column",
): Path {
  if (orient === "row") {
    const m = (ax + bx) / 2;
    return {
      d: `M ${ax} ${ay} C ${m} ${ay} ${m} ${by} ${bx} ${by}`,
      mid: { x: m, y: (ay + by) / 2 },
      near: { x: at(0.85, ax, m, m, bx), y: at(0.85, ay, ay, by, by) },
    };
  }
  const m = (ay + by) / 2;
  return {
    d: `M ${ax} ${ay} C ${ax} ${m} ${bx} ${m} ${bx} ${by}`,
    mid: { x: (ax + bx) / 2, y: m },
  };
}

function paths(l: Layout) {
  const { storage: s, folder: f, smb, nfs, people: p } = l;
  if (l.orient === "row") {
    const reach = p.x - SPREAD - AVATAR - 6;
    return {
      fs: curve(s.x + s.w / 2, s.y, f.x - f.w / 2, f.y, "row"),
      smb: curve(f.x + f.w / 2, f.y, smb.x - smb.w / 2, smb.y, "row"),
      nfs: curve(f.x + f.w / 2, f.y, nfs.x - nfs.w / 2, nfs.y, "row"),
      smbPeople: curve(smb.x + smb.w / 2, smb.y, reach, p.y, "row"),
      nfsPeople: curve(nfs.x + nfs.w / 2, nfs.y, reach, p.y, "row"),
    };
  }
  // In the column, the ways leave toward the people from their inner sides, so their words stay clear.
  const top = p.y - AVATAR - 6;
  return {
    fs: curve(s.x, s.y + s.h / 2, f.x, f.y - f.h / 2, "column"),
    smb: curve(f.x, f.y + f.h / 2, smb.x, smb.y - smb.h / 2, "column"),
    nfs: curve(f.x, f.y + f.h / 2, nfs.x, nfs.y - nfs.h / 2, "column"),
    smbPeople: {
      d: `M ${smb.x + smb.w / 2} ${smb.y} C ${p.x} ${smb.y} ${p.x} ${smb.y} ${p.x} ${top}`,
      mid: { x: p.x, y: smb.y },
    },
    nfsPeople: {
      d: `M ${nfs.x - nfs.w / 2} ${nfs.y} C ${p.x} ${nfs.y} ${p.x} ${nfs.y} ${p.x} ${top}`,
      mid: { x: p.x, y: nfs.y },
    },
  };
}

const BREAK_WORDS: Record<Exclude<FolderBreak, null>, readonly string[]> = {
  notMounted: ["Not", "mounted"],
  gone: ["Drive", "gone"],
  missing: ["Folder", "missing"],
  file: ["A file, not", "a folder"],
};

const WAY_WORDS: Partial<Record<WayState, readonly string[]>> = {
  nasOff: ["Off for the", "whole NAS"],
  notRunning: ["Not", "running"],
};

/** The cut: a gap in the line with a mark in its status's stroke, and its words beside it. */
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
          style={{ textAnchor: anchor }}
        >
          {word}
        </text>
      ))}
    </g>
  );
}

function wayNode(state: WayState): "on" | "off" {
  return state === "on" || state === "pending" ? "on" : "off";
}

function Drawing({ l, props }: { l: Layout; props: ReachPictureProps }) {
  const {
    storage,
    folder,
    smb,
    nfs,
    nfsWho,
    people,
    peopleLine,
    guest,
    broken = null,
    accessPending = false,
  } = props;
  const p = paths(l);
  const row = l.orient === "row";
  const cut = broken !== null;
  const smbReaches = smb === "on" || smb === "pending";
  const nfsReaches = nfs === "on" || nfs === "pending";
  const anyWay = smb !== "off" || nfs !== "off";
  const nobody = people.length === 0 && !guest;
  const shown = people.slice(0, 3);
  const { storage: sb, folder: fb, smb: smbBox, nfs: nfsBox, people: pp } = l;

  // Words under (row) or beside (column, storage and folder) each node.
  const sideX = (b: Box) => b.x + b.w / 2 + 12;
  const labelAt = (b: Box) =>
    row
      ? { x: b.x, y: b.y + b.h / 2 + 16, anchor: "middle" as const }
      : b === sb || b === fb
        ? { x: sideX(b), y: b.y - 2, anchor: "start" as const }
        : { x: b.x, y: b.y + b.h / 2 + 16, anchor: "middle" as const };
  const sLabel = labelAt(sb);
  const fLabel = labelAt(fb);

  return (
    <svg
      viewBox={`0 0 ${l.w} ${l.h}`}
      className="lf-picture sh-reach"
      data-orient={l.orient}
      aria-hidden="true"
    >
      <g className={cut ? "sh-after-cut" : undefined}>
        <g data-pending={smb === "pending" || undefined}>
          <Line d={p.smb.d} on={smb !== "off" && !cut && smb !== "nasOff"} />
          <Line
            d={p.smbPeople.d}
            on={smbReaches && !cut && (people.length > 0 || guest)}
          />
        </g>
        <g data-pending={nfs === "pending" || undefined}>
          <Line d={p.nfs.d} on={nfsReaches && !cut} index={1} />
          <Line
            d={p.nfsPeople.d}
            on={nfsReaches && !cut && (people.length > 0 || guest)}
            index={1}
          />
        </g>
      </g>
      <Line d={p.fs.d} on={!cut} />

      <Node
        x={sb.x}
        y={sb.y}
        w={sb.w}
        h={sb.h}
        icon="file-system"
        state={cut && broken === "gone" ? "off" : "on"}
      />
      <text
        className="lf-pic-label"
        x={sLabel.x}
        y={sLabel.y}
        style={{ textAnchor: sLabel.anchor }}
      >
        {fit(storage.name, 16)}
      </text>
      <text
        className="lf-pic-fact"
        x={sLabel.x}
        y={sLabel.y + 13}
        style={{ textAnchor: sLabel.anchor }}
      >
        {storage.free === null ? "Free space unknown" : `${storage.free} free`}
      </text>

      <g className={cut ? "sh-after-cut" : undefined}>
        <Node
          x={fb.x}
          y={fb.y}
          w={fb.w}
          h={fb.h}
          icon="shared-folder"
          state="on"
        />
        <text
          className="lf-pic-label sh-pic-folder"
          x={fLabel.x}
          y={fLabel.y}
          style={{ textAnchor: fLabel.anchor }}
        >
          {fit(folder, 16)}
        </text>
        {!anyWay ? (
          <text
            className="lf-pic-fact"
            x={fLabel.x}
            y={fLabel.y + 13}
            style={{ textAnchor: fLabel.anchor }}
          >
            No computer can open it
          </text>
        ) : null}

        <Node
          x={smbBox.x}
          y={smbBox.y}
          w={smbBox.w}
          h={smbBox.h}
          icon="smb"
          state={wayNode(smb)}
        />
        <text
          className="lf-pic-label"
          x={smbBox.x}
          y={smbBox.y + smbBox.h / 2 + 15}
        >
          Windows and Mac
        </text>
        <text
          className="lf-pic-fact"
          data-pending={smb === "pending" || undefined}
          x={smbBox.x}
          y={smbBox.y + smbBox.h / 2 + 28}
        >
          {smb === "off"
            ? "Not shared"
            : smb === "pending"
              ? "Not applied yet"
              : ""}
        </text>

        <Node
          x={nfsBox.x}
          y={nfsBox.y}
          w={nfsBox.w}
          h={nfsBox.h}
          icon="nfs"
          state={wayNode(nfs)}
        />
        <text
          className="lf-pic-label"
          x={nfsBox.x}
          y={nfsBox.y + nfsBox.h / 2 + 15}
        >
          Linux, players
        </text>
        <text
          className="lf-pic-fact"
          data-pending={nfs === "pending" || undefined}
          x={nfsBox.x}
          y={nfsBox.y + nfsBox.h / 2 + 28}
        >
          {nfs === "off"
            ? "Not shared"
            : nfs === "pending"
              ? "Not applied yet"
              : (nfsWho ?? "")}
        </text>

        <g
          className="lf-people"
          data-guest={guest || undefined}
          data-pending={accessPending || undefined}
        >
          {guest ? (
            <circle className="lf-guest-ring" cx={pp.x} cy={pp.y} r={40} />
          ) : null}
          {shown.length === 0 ? (
            <circle
              className="lf-avatar-ghost"
              data-nobody={nobody && anyWay ? true : undefined}
              cx={pp.x}
              cy={pp.y}
              r={AVATAR}
            />
          ) : null}
          {shown.map((person, i) => (
            <g
              key={person}
              className="lf-avatar"
              style={{ "--i": i } as CSSProperties}
              transform={`translate(${pp.x + (i - (shown.length - 1) / 2) * SPREAD} ${pp.y})`}
            >
              <circle r={AVATAR} />
              <text y={3.8}>{person.slice(0, 2)}</text>
            </g>
          ))}
          <text
            className="lf-pic-label"
            data-nobody={nobody && anyWay ? true : undefined}
            x={pp.x}
            y={pp.y + (guest ? 60 : 34)}
          >
            {people.length === 0
              ? guest
                ? "Anyone"
                : anyWay
                  ? "Nobody yet"
                  : "Nobody"
              : `${people.length} ${people.length === 1 ? "person" : "people"}`}
          </text>
          <text className="lf-pic-fact" x={pp.x} y={pp.y + (guest ? 73 : 47)}>
            {guest
              ? people.length === 0
                ? "on your network"
                : "and anyone on your network"
              : accessPending
                ? "Not applied yet"
                : (peopleLine ?? "")}
          </text>
        </g>
      </g>

      {cut ? (
        <Cut
          at={p.fs.mid}
          tone="critical"
          words={BREAK_WORDS[broken]}
          place={row ? "above" : "right"}
        />
      ) : null}
      {!cut && (smb === "nasOff" || smb === "notRunning") ? (
        <Cut
          at={row ? (p.smb.near ?? p.smb.mid) : p.smb.mid}
          tone={smb === "notRunning" ? "critical" : "muted"}
          words={WAY_WORDS[smb] ?? []}
          place="left"
        />
      ) : null}
    </svg>
  );
}

/** The picture in both layouts; CSS shows the row from 40rem of its container, the column below. */
export function ReachPicture(props: ReachPictureProps) {
  return (
    <div className="sh-reach-box">
      <div className="sh-reach-row">
        <Drawing l={ROW} props={props} />
      </div>
      <div className="sh-reach-column">
        <Drawing l={COLUMN} props={props} />
      </div>
    </div>
  );
}

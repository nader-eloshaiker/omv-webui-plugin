// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the access picture, what a person can open (docs/design/redesign-users.md 1.1). Built as
// the library's ReachPicture is, so it can move there: JSX SVG from props (UI-2), every word in
// through props, decorative (`aria-hidden`; the answer and the sections say everything it shows).
// Left to right: the person on their plate (the administrator and SSH badges on its corners), a trunk
// that joins the routes as a bracket, one node per route (their own access, then each group), and one
// straight line from each route to the tray of folders it decides. Position carries the relationship:
// a folder stands once, on the row of the route that decides it. Connectors join only neighbours and
// never cross. Development only (UI-11).
import { Icon } from "@omv-webui/react-ui-components";
import type { CSSProperties } from "react";
import { useState } from "react";
import "./people.css";
import { ACCESS_WORDS } from "./peoplePictureWords.ts";

/** A folder's level: read and change, read only, blocked (an own entry of 0), or no access (taken away). */
export type AccessLevel = "rw" | "ro" | "blocked" | "none";

export interface AccessPictureFolder {
  id: string;
  /** From the backend; cut short to fit, the page says it in full. */
  name: string;
  level: AccessLevel;
  /** Shared with guest access on: "and anyone on your network" under the level, in the warning label. */
  guests?: boolean;
  /** Changed and not saved: the chip dashed in the pending stroke. */
  pending?: boolean;
}

export interface AccessPictureRoute {
  /** Stable: "own", "group:family". */
  id: string;
  kind: "own" | "group";
  /** The group's name; ignored for `own`, which takes `words.own`. */
  name: string;
  /** The folders this route decides, in the order drawn. More than four: four, then "and N more". */
  folders: readonly AccessPictureFolder[];
  /** The group opens no shared folder at all (rather than none that another route does not decide). */
  opensNothing?: boolean;
  /** A route not saved yet (a group just switched on): its line and node in the pending stroke. */
  pending?: boolean;
}

export interface AccessPicturePerson {
  name: string;
  initials: string;
  admin?: boolean;
  ssh?: boolean;
  /** The administrator or SSH choice is changed and not saved: its badge dashed in the pending stroke. */
  adminPending?: boolean;
  sshPending?: boolean;
  /** `new`: not named yet (the add form), the plate dashed and the name in the placeholder ink. */
  state?: "present" | "new";
}

export interface AccessPictureWords {
  /** The own route's label, one or two lines: ["Their own", "access"]. */
  own: readonly string[];
  /** The same at the compact size: ["Own"]. */
  ownShort: readonly string[];
  levels: Readonly<Record<AccessLevel, string>>;
  /** Under a guest folder's level, one or two lines: ["and anyone on", "your network"]. */
  guests: readonly string[];
  /** A group row whose every folder another route decides. */
  nothingMore: string;
  /** A group that opens no shared folder. */
  opensNothing: string;
  /** No route opens anything. */
  nothingYet: string;
  more: (count: number) => string;
  admin: string;
  ssh: string;
}

interface AccessPictureProps {
  person: AccessPicturePerson;
  routes: readonly AccessPictureRoute[];
  words?: AccessPictureWords;
  /**
   * `large` (the default): beside a person's answer and in the add rail; it turns compact below 26rem
   * of its own width. `compact`: chips only, no level words.
   */
  size?: "large" | "compact";
  className?: string;
}

// ---- Geometry -----------------------------------------------------------------------------------

interface Geometry {
  w: number;
  plate: number;
  personX: number;
  avatar: number;
  trunkX: number;
  node: { x: number; w: number; h: number };
  tray: { x: number; w: number; pad: number; cols: number; gap: number };
  chip: { h: number; guestsExtra: number; levels: boolean; fit: number };
  rowGap: number;
  /** Below a route node's centre: its label's lines. */
  labelAt: number;
  labelStep: number;
  labelFit: number;
  nameFit: number;
  nameAt: number;
  lineStep: number;
  badge: number;
  className: string;
}

const LARGE: Geometry = {
  w: 480,
  plate: 68,
  personX: 46,
  avatar: 21,
  trunkX: 104,
  node: { x: 138, w: 48, h: 40 },
  tray: { x: 190, w: 286, pad: 10, cols: 2, gap: 6 },
  chip: { h: 32, guestsExtra: 26, levels: true, fit: 14 },
  rowGap: 16,
  labelAt: 34,
  labelStep: 12,
  labelFit: 10,
  nameFit: 14,
  nameAt: 16,
  lineStep: 14,
  badge: 11,
  className: "pa-large",
};

const COMPACT: Geometry = {
  w: 330,
  plate: 52,
  personX: 32,
  avatar: 16,
  trunkX: 74,
  node: { x: 96, w: 36, h: 30 },
  tray: { x: 126, w: 202, pad: 8, cols: 2, gap: 4 },
  chip: { h: 22, guestsExtra: 0, levels: false, fit: 10 },
  rowGap: 12,
  labelAt: 27,
  labelStep: 11,
  labelFit: 8,
  nameFit: 11,
  nameAt: 14,
  lineStep: 12,
  badge: 9,
  className: "pa-compact",
};

const MAX_CHIPS = 4;
const MORE_H = 16;
const EMPTY_TRAY_H = 34;

/** Text cut to fit: the picture is a sketch, the page's words say it in full. */
function fit(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : text;
}

interface PlacedChip {
  folder: AccessPictureFolder;
  x: number;
  y: number;
}

interface PlacedRoute {
  route: AccessPictureRoute;
  y: number;
  trayTop: number;
  trayH: number;
  chips: PlacedChip[];
  more: number;
  empty: boolean;
}

/** Where every route, tray and chip stands. */
function placeRoutes(
  g: Geometry,
  routes: readonly AccessPictureRoute[],
  ownLines: number,
): { placed: PlacedRoute[]; bottom: number } {
  let top = 6;
  const placed = routes.map((route) => {
    const shown = route.folders.slice(0, MAX_CHIPS);
    const more = route.folders.length - shown.length;
    const rows: AccessPictureFolder[][] = [];
    shown.forEach((f, i) => {
      const r = Math.floor(i / g.tray.cols);
      (rows[r] ??= []).push(f);
    });
    const rowH = rows.map((row) =>
      Math.max(
        ...row.map(
          (f) =>
            g.chip.h + (f.guests && g.chip.levels ? g.chip.guestsExtra : 0),
        ),
      ),
    );
    const empty = shown.length === 0;
    const trayH = empty
      ? EMPTY_TRAY_H
      : g.tray.pad * 2 +
        rowH.reduce((a, b) => a + b, 0) +
        g.tray.gap * (rows.length - 1) +
        (more > 0 ? MORE_H : 0);
    const lines = route.kind === "own" ? ownLines : 1;
    const below = Math.max(
      trayH / 2,
      g.labelAt + g.labelStep * (lines - 1) + 4,
    );
    const above = Math.max(trayH / 2, g.node.h / 2);
    const y = top + above;
    top = y + below + g.rowGap;
    const colW = (g.tray.w - g.tray.pad * 2) / g.tray.cols;
    const chips: PlacedChip[] = [];
    let rowTop = y - trayH / 2 + g.tray.pad;
    rows.forEach((row, r) => {
      row.forEach((folder, c) => {
        chips.push({
          folder,
          x: g.tray.x + g.tray.pad + c * colW,
          y: rowTop,
        });
      });
      rowTop += (rowH[r] ?? 0) + g.tray.gap;
    });
    return {
      route,
      y,
      trayTop: y - trayH / 2,
      trayH,
      chips,
      more,
      empty,
    };
  });
  return { placed, bottom: top - g.rowGap };
}

/** Room above the plate for the badges on its top corners. */
const BADGE_ROOM = 6;

// ---- Parts --------------------------------------------------------------------------------------

/** Which ids were there when the picture first drew: one added after it fans out. */
function useFresh(ids: readonly string[]) {
  const [first] = useState<ReadonlySet<string>>(() => new Set(ids));
  return (id: string) => !first.has(id);
}

/** A straight line: a faint dashed track always there, and the stroke over it when `on`. */
function Line({
  d,
  on,
  pending = false,
}: {
  d: string;
  on: boolean;
  pending?: boolean;
}) {
  return (
    <g
      className="pa-line"
      data-on={on || undefined}
      data-pending={pending || undefined}
    >
      <path className="pa-line-track" d={d} />
      {on ? <path className="pa-line-draw" d={d} pathLength={1} /> : null}
    </g>
  );
}

/** The shield: administrator of this NAS. In the ink stroke, a choice and not a fault. */
function ShieldMark({ r }: { r: number }) {
  const s = r / 12;
  return (
    <path
      className="pa-badge-mark"
      transform={`scale(${String(s)})`}
      d="M0 -7.5 L6 -5 V-0.5 C6 3.5 3.4 6.4 0 7.8 C-3.4 6.4 -6 3.5 -6 -0.5 V-5 Z M-2.6 0.2 L-0.6 2.2 L2.8 -1.6"
    />
  );
}

/** The terminal: may sign in over SSH. */
function TerminalMark({ r }: { r: number }) {
  const s = r / 12;
  return (
    <path
      className="pa-badge-mark"
      transform={`scale(${String(s)})`}
      d="M-6.5 -5.5 H6.5 V5.5 H-6.5 Z M-3.8 -2 L-1.2 0.4 L-3.8 2.8 M0.6 3 H3.8"
    />
  );
}

function Badge({
  x,
  y,
  r,
  kind,
  pending,
}: {
  x: number;
  y: number;
  r: number;
  kind: "admin" | "ssh";
  pending: boolean;
}) {
  return (
    <g
      className="pa-badge"
      data-kind={kind}
      data-pending={pending || undefined}
      transform={`translate(${String(x)} ${String(y)})`}
    >
      <circle className="pa-badge-cut" r={r + 2.5} />
      <circle className="pa-badge-disc" r={r} />
      {kind === "admin" ? <ShieldMark r={r} /> : <TerminalMark r={r} />}
    </g>
  );
}

function Chip({
  chip,
  g,
  words,
  index,
}: {
  chip: PlacedChip;
  g: Geometry;
  words: AccessPictureWords;
  index: number;
}) {
  const { folder, x, y } = chip;
  const icon = 16;
  const colW = (g.tray.w - g.tray.pad * 2) / g.tray.cols;
  const textX = x + icon + 6;
  const h =
    g.chip.h + (folder.guests && g.chip.levels ? g.chip.guestsExtra : 0);
  return (
    <g
      className="pa-chip"
      data-level={folder.level}
      data-pending={folder.pending || undefined}
      data-guests={folder.guests || undefined}
      // Its place in the fan, through the CSSOM (UI-1).
      style={{ "--i": index } as CSSProperties}
    >
      {folder.pending ? (
        <rect
          className="pa-chip-pending"
          x={x - 4}
          y={y - 3}
          width={colW - 2}
          height={h + 2}
          rx={6}
        />
      ) : null}
      <g
        className="pa-chip-icon"
        transform={`translate(${String(x)} ${String(y + (g.chip.levels ? 1 : 2))})`}
      >
        <Icon name="shared-folder" size={icon} motion="none" />
      </g>
      <text
        className="pa-chip-name"
        x={textX}
        y={y + (g.chip.levels ? 12 : 13)}
      >
        {fit(folder.name, g.chip.fit)}
      </text>
      {g.chip.levels ? (
        <>
          <text className="pa-chip-level" x={textX} y={y + 25}>
            {words.levels[folder.level]}
          </text>
          {folder.guests
            ? words.guests.map((line, i) => (
                <text
                  key={line}
                  className="pa-chip-guests"
                  x={textX}
                  y={y + 38 + i * 12}
                >
                  {line}
                </text>
              ))
            : null}
        </>
      ) : null}
    </g>
  );
}

function Drawing({
  g,
  person,
  routes,
  words,
}: {
  g: Geometry;
  person: AccessPicturePerson;
  routes: readonly AccessPictureRoute[];
  words: AccessPictureWords;
}) {
  const fresh = useFresh(routes.map((r) => r.id));
  const ownWords = g.chip.levels ? words.own : words.ownShort;
  const nothing = routes.every((r) => r.folders.length === 0 && !r.pending);
  const drawn: readonly AccessPictureRoute[] = nothing ? [] : routes;
  const half = g.plate / 2;
  // The plate and its corner badges need room above them: with one short route the routes alone
  // would put the person's centre too high, so everything moves down by the difference.
  const minY = 6 + half + BADGE_ROOM;
  const laid = placeRoutes(g, drawn, ownWords.length);
  const centre =
    laid.placed.length > 0
      ? ((laid.placed[0]?.y ?? 0) +
          (laid.placed[laid.placed.length - 1]?.y ?? 0)) /
        2
      : minY;
  const shift = Math.max(0, minY - centre);
  const placed = laid.placed.map((p) => ({
    ...p,
    y: p.y + shift,
    trayTop: p.trayTop + shift,
    chips: p.chips.map((c) => ({ ...c, y: c.y + shift })),
  }));
  const bottom = laid.bottom + shift;

  const first = placed[0];
  const last = placed[placed.length - 1];
  const nothingY = 6 + Math.max(half + BADGE_ROOM, EMPTY_TRAY_H / 2);
  const py = first && last ? (first.y + last.y) / 2 : nothingY;
  const nameY = py + half + g.nameAt;
  const facts = [
    person.admin ? words.admin : null,
    person.ssh ? words.ssh : null,
  ].filter((f): f is string => f !== null);
  const personBottom = nameY + facts.length * g.lineStep + 6;
  const h = Math.ceil(Math.max(bottom, personBottom, nothingY + half) + 4);
  const plateRight = g.personX + half;
  const nodeLeft = g.node.x - g.node.w / 2;
  const nodeRight = g.node.x + g.node.w / 2;
  const newPerson = person.state === "new";

  return (
    <svg
      viewBox={`0 0 ${String(g.w)} ${String(h)}`}
      className={`pa-svg ${g.className}`}
      focusable="false"
    >
      {nothing ? (
        <g className="pa-nothing">
          <Line
            d={`M ${String(plateRight)} ${String(py)} H ${String(g.tray.x)}`}
            on={false}
          />
          <rect
            className="pa-tray"
            data-empty="nothing"
            x={g.tray.x}
            y={py - EMPTY_TRAY_H / 2}
            width={g.chip.levels ? 150 : 120}
            height={EMPTY_TRAY_H}
            rx={10}
          />
          <g
            className="pa-chip-icon"
            data-empty
            transform={`translate(${String(g.tray.x + 10)} ${String(py - 8)})`}
          >
            <Icon name="shared-folder" size={16} motion="none" />
          </g>
          <text className="pa-nothing-word" x={g.tray.x + 32} y={py + 4}>
            {words.nothingYet}
          </text>
        </g>
      ) : null}

      {/* The trunk: one straight line out of the person, a bracket through the routes, a stub to each. */}
      {placed.length > 0 && first && last ? (
        <g className="pa-trunk">
          <Line
            d={`M ${String(plateRight)} ${String(py)} H ${String(placed.length === 1 ? nodeLeft : g.trunkX)}`}
            on
          />
          {placed.length > 1 ? (
            <Line
              d={`M ${String(g.trunkX)} ${String(first.y)} V ${String(last.y)}`}
              on
            />
          ) : null}
          {placed.length > 1
            ? placed.map((p) => (
                <g
                  key={p.route.id}
                  className={fresh(p.route.id) ? "pa-fresh" : undefined}
                >
                  <Line
                    d={`M ${String(g.trunkX)} ${String(p.y)} H ${String(nodeLeft)}`}
                    on
                    pending={p.route.pending}
                  />
                </g>
              ))
            : null}
        </g>
      ) : null}

      {placed.map((p) => {
        const isOwn = p.route.kind === "own";
        const label = isOwn ? ownWords : [fit(p.route.name, g.labelFit)];
        return (
          <g
            key={p.route.id}
            className={`pa-route${fresh(p.route.id) ? " pa-fresh" : ""}`}
            data-kind={p.route.kind}
            data-pending={p.route.pending || undefined}
          >
            <Line
              d={`M ${String(nodeRight)} ${String(p.y)} H ${String(g.tray.x)}`}
              on={!p.empty}
              pending={p.route.pending}
            />
            <rect
              className="pa-node"
              x={nodeLeft}
              y={p.y - g.node.h / 2}
              width={g.node.w}
              height={g.node.h}
              rx={9}
            />
            <g
              className="pa-node-icon"
              transform={`translate(${String(g.node.x - 10)} ${String(p.y - 10)})`}
            >
              <Icon name={isOwn ? "person" : "group"} size={20} motion="none" />
            </g>
            {label.map((line, i) => (
              <text
                key={line}
                className="pa-route-label"
                x={g.node.x}
                y={p.y + g.labelAt + i * g.labelStep}
              >
                {line}
              </text>
            ))}
            <rect
              className="pa-tray"
              data-empty={p.empty ? "more" : undefined}
              x={g.tray.x}
              y={p.trayTop}
              width={p.empty ? (g.chip.levels ? 132 : 110) : g.tray.w}
              height={p.trayH}
              rx={10}
            />
            {p.empty ? (
              <text className="pa-tray-word" x={g.tray.x + 12} y={p.y + 4}>
                {p.route.opensNothing ? words.opensNothing : words.nothingMore}
              </text>
            ) : null}
            {p.chips.map((c, i) => (
              <Chip key={c.folder.id} chip={c} g={g} words={words} index={i} />
            ))}
            {p.more > 0 ? (
              <text
                className="pa-tray-word"
                x={g.tray.x + g.tray.pad}
                y={p.trayTop + p.trayH - g.tray.pad - 2}
              >
                {words.more(p.more)}
              </text>
            ) : null}
          </g>
        );
      })}

      <g className="pa-person" data-new={newPerson || undefined}>
        <rect
          className="pa-plate"
          x={g.personX - half}
          y={py - half}
          width={g.plate}
          height={g.plate}
          rx={14}
        />
        <circle className="pa-avatar" cx={g.personX} cy={py} r={g.avatar} />
        <text
          className="pa-initials"
          x={g.personX}
          y={py + (g.chip.levels ? 4.5 : 4)}
        >
          {person.initials}
        </text>
        {person.admin ? (
          <Badge
            kind="admin"
            x={g.personX + half - 3}
            y={py - half + 3}
            r={g.badge}
            pending={person.adminPending === true}
          />
        ) : null}
        {person.ssh ? (
          <Badge
            kind="ssh"
            x={g.personX + half - 3}
            y={py + half - 3}
            r={g.badge}
            pending={person.sshPending === true}
          />
        ) : null}
        <text className="pa-person-name" x={g.personX} y={nameY}>
          {fit(person.name, g.nameFit)}
        </text>
        {facts.map((fact, i) => (
          <text
            key={fact}
            className="pa-person-fact"
            x={g.personX}
            y={nameY + (i + 1) * g.lineStep}
          >
            {fact}
          </text>
        ))}
      </g>
    </svg>
  );
}

/**
 * What a person can open (redesign-users 1.1): the person, the routes their access takes, and the
 * folders each route decides, with the level. Control of the NAS is a badge on the person: a shield
 * for administrator, a terminal for SSH. A route added after the first draw fans out: its line draws
 * and its folders follow along it; under reduced motion they crossfade.
 */
export function AccessPicture({
  person,
  routes,
  words = ACCESS_WORDS,
  size = "large",
  className,
}: AccessPictureProps) {
  return (
    <div
      className={`pa-picture${className ? ` ${className}` : ""}`}
      data-size={size}
      aria-hidden="true"
    >
      {size === "compact" ? (
        <Drawing g={COMPACT} person={person} routes={routes} words={words} />
      ) : (
        <>
          <div className="pa-wide">
            <Drawing g={LARGE} person={person} routes={routes} words={words} />
          </div>
          <div className="pa-narrow">
            <Drawing
              g={COMPACT}
              person={person}
              routes={routes}
              words={words}
            />
          </div>
        </>
      )}
    </div>
  );
}

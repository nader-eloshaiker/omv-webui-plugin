// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import { fit, type Point, through } from "../picture-parts/picture-geometry";
import { PictureLine } from "../picture-parts/picture-parts";
import { useFresh } from "../picture-parts/use-fresh";

/**
 * A folder's level on its route: read and change (`rw`), read only (`ro`), `blocked` (a person's own
 * entry stored as no access, which wins over their groups), or `none` (access being taken away).
 */
type AccessPictureLevel = "rw" | "ro" | "blocked" | "none";

interface AccessPictureFolder {
  /** Stable within its route: "Photos". */
  id: string;
  /** From the backend; cut short to fit, the page says it in full. */
  name: string;
  level: AccessPictureLevel;
  /** Shared with guest access on: `words.guests` under the level, in the warning label. */
  guests?: boolean;
  /** Changed and not saved: the chip dashed in the pending stroke. */
  pending?: boolean;
}

interface AccessPictureRoute {
  /** Stable: "own", "group:family". */
  id: string;
  /** The person's own access, or a group they are in. */
  kind: "own" | "group";
  /** The group's name; `own` takes `words.own` instead. */
  name: string;
  /**
   * The folders this route decides, in the order drawn: a folder stands once, on the route that
   * decides it. More than four: four, then `words.more`.
   */
  folders: readonly AccessPictureFolder[];
  /** The group opens no shared folder at all, rather than none another route does not decide. */
  opensNothing?: boolean;
  /** Not saved yet (a group just switched on): its line, node and tray in the pending stroke. */
  pending?: boolean;
}

interface AccessPicturePerson {
  /** From the backend; cut short to fit. */
  name: string;
  /** Drawn in the avatar: "al". Empty while the add form has no name. */
  initials: string;
  /** Administrator of the NAS: a shield badge on the plate's corner and `words.admin` under the name. */
  admin?: boolean;
  /** May sign in over SSH: a terminal badge and `words.ssh`. */
  ssh?: boolean;
  /** The administrator choice is changed and not saved: its badge dashed in the pending stroke. */
  adminPending?: boolean;
  /** The SSH choice is changed and not saved. */
  sshPending?: boolean;
  /** `new`: not named yet (the add form), the plate dashed and the name in the placeholder ink. */
  state?: "present" | "new";
}

/** Every word the picture draws. The library has no words of its own. */
interface AccessPictureWords {
  /** The own route's label, one or two lines: ["Their own", "access"]. */
  own: readonly string[];
  /** The same at the compact size: ["Own"]. */
  ownShort: readonly string[];
  /** Under each folder's name: "read and change", "read only", "blocked", "taken away". */
  levels: Readonly<Record<AccessPictureLevel, string>>;
  /** Under a guest folder's level, one or two lines: ["and anyone on", "your network"]. */
  guests: readonly string[];
  /** A group row whose every folder another route decides: "nothing more". */
  nothingMore: string;
  /** A group that opens no shared folder: "opens nothing yet". */
  opensNothing: string;
  /** No route opens anything: "Nothing yet". */
  nothingYet: string;
  /** After four folders on a route: (3) => "and 3 more". */
  more: (count: number) => string;
  /** Under the name of an administrator: "Administrator". */
  admin: string;
  /** Under the name of a person who may sign in over SSH: "SSH". */
  ssh: string;
}

const accessPictureVariants = cva("w-full min-w-0", {
  variants: {
    size: {
      // Wide from 26rem of its own width, compact below it, so the words keep their size.
      large: "@container",
      compact: "",
    },
  },
  defaultVariants: { size: "large" },
});

interface AccessPictureProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "aria-hidden"
> {
  person: AccessPicturePerson;
  /** Their own access first, then each group they are in, as the page lists them. */
  routes: readonly AccessPictureRoute[];
  words: AccessPictureWords;
  /**
   * `large` (the default): beside a person's answer and in the add rail; compact below 26rem of its
   * own width. `compact`: chips only, no level words, at a phone's width.
   */
  size?: "large" | "compact";
  /**
   * The routes have been read. Give it when they come from reads that can answer after the picture
   * first draws: while it is false, routes arriving are data and are simply there; from the render it
   * turns true, each route added fans out. Left out, the first non-empty list is taken as read.
   */
  routesRead?: boolean;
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
  /** The words' sizes at this geometry. */
  type: {
    label: string;
    chip: string;
    initials: string;
    name: string;
    fact: string;
  };
  svgClass: string;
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
  type: {
    label: "text-[11px]",
    chip: "text-[12px]",
    initials: "text-[13px]",
    name: "text-[12px]",
    fact: "text-[11px]",
  },
  svgClass: "max-w-[30rem]",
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
  type: {
    label: "text-[10px]",
    chip: "text-[11px]",
    initials: "text-[11px]",
    name: "text-[11px]",
    fact: "text-[10px]",
  },
  svgClass: "max-w-[22rem]",
};

const MAX_CHIPS = 4;
const MORE_H = 16;
const EMPTY_TRAY_H = 34;
/** Room above the plate for the badges on its top corners. */
const BADGE_ROOM = 6;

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

// ---- Parts --------------------------------------------------------------------------------------

/** The shield: administrator of this NAS. In the ink stroke, a choice and not a fault (users 0.3). */
const SHIELD =
  "M0 -7.5 L6 -5 V-0.5 C6 3.5 3.4 6.4 0 7.8 C-3.4 6.4 -6 3.5 -6 -0.5 V-5 Z M-2.6 0.2 L-0.6 2.2 L2.8 -1.6";
/** The terminal: may sign in over SSH. */
const TERMINAL =
  "M-6.5 -5.5 H6.5 V5.5 H-6.5 Z M-3.8 -2 L-1.2 0.4 L-3.8 2.8 M0.6 3 H3.8";

function Badge({
  at,
  r,
  kind,
  pending,
}: {
  at: Point;
  r: number;
  kind: "admin" | "ssh";
  pending: boolean;
}) {
  return (
    <g
      data-part={`badge-${kind}`}
      data-pending={pending || undefined}
      transform={`translate(${String(at.x)} ${String(at.y)})`}
    >
      {/* Cut out of the plate on the ground the picture stands on (a `Panel` names it in --ground). */}
      <circle r={r + 2.5} className="fill-[var(--ground,var(--theme-page))]" />
      <circle
        r={r}
        className={cn(
          "fill-art-surface stroke-[1.5]",
          pending
            ? "stroke-pending-stroke [stroke-dasharray:3_2]"
            : "stroke-foreground",
        )}
      />
      <path
        transform={`scale(${String(r / 12)})`}
        d={kind === "admin" ? SHIELD : TERMINAL}
        className="fill-none stroke-foreground stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
      />
    </g>
  );
}

const MUTED_LEVELS: ReadonlySet<AccessPictureLevel> = new Set([
  "blocked",
  "none",
]);

function Chip({
  chip,
  g,
  words,
  index,
  fresh,
  routePending,
}: {
  chip: PlacedChip;
  g: Geometry;
  words: AccessPictureWords;
  index: number;
  fresh: boolean;
  routePending: boolean;
}) {
  const { folder, x, y } = chip;
  const icon = 16;
  const colW = (g.tray.w - g.tray.pad * 2) / g.tray.cols;
  const textX = x + icon + 6;
  const h =
    g.chip.h + (folder.guests && g.chip.levels ? g.chip.guestsExtra : 0);
  const muted = MUTED_LEVELS.has(folder.level);
  return (
    <g
      data-part="folder"
      data-level={folder.level}
      data-pending={folder.pending || undefined}
      data-guests={folder.guests || undefined}
      className={
        fresh
          ? "origin-center animate-pop-in grow-box [animation-delay:calc(var(--duration-base)+var(--i,0)*var(--motion-stagger))]"
          : undefined
      }
      // Its place in the fan, through the CSSOM (UI-1).
      style={fresh ? ({ "--i": index } as React.CSSProperties) : undefined}
    >
      {/* A whole route not saved is marked on the route; a single folder changed, round its chip. */}
      {folder.pending && !routePending ? (
        <rect
          x={x - 4}
          y={y - 3}
          width={colW - 2}
          height={h + 2}
          rx={6}
          className="fill-none stroke-pending-stroke stroke-[1.25] [stroke-dasharray:4_3]"
        />
      ) : null}
      <g
        transform={`translate(${String(x)} ${String(y + (g.chip.levels ? 1 : 2))})`}
        className={muted ? "text-tertiary-foreground" : "text-foreground"}
      >
        <Icon name="shared-folder" size={icon} motion="none" />
      </g>
      <text
        x={textX}
        y={y + (g.chip.levels ? 12 : 13)}
        className={cn(
          g.type.chip,
          "font-semibold",
          muted
            ? "fill-muted-foreground line-through"
            : folder.guests && !g.chip.levels
              ? "fill-warning-label"
              : "fill-foreground",
        )}
      >
        {fit(folder.name, g.chip.fit)}
      </text>
      {g.chip.levels ? (
        <>
          <text
            x={textX}
            y={y + 25}
            className={cn(
              "text-[10.5px]",
              folder.pending
                ? "fill-pending-label font-semibold"
                : "fill-muted-foreground",
            )}
          >
            {words.levels[folder.level]}
          </text>
          {folder.guests
            ? words.guests.map((line, i) => (
                <text
                  key={`${String(i)}-${line}`}
                  x={textX}
                  y={y + 38 + i * 12}
                  className="fill-warning-label text-[10.5px]"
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

/** The parts of a route added after the first draw: they follow its line in. */
const FOLLOW = "animate-fade-in [animation-delay:var(--duration-fast)]";

type DrawingModel = Pick<
  AccessPictureProps,
  "person" | "routes" | "words" | "routesRead"
>;

function Drawing({ g, model }: { g: Geometry; model: DrawingModel }) {
  const { person, routes, words, routesRead } = model;
  const fresh = useFresh(
    routes.map((r) => r.id),
    routesRead,
  );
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
  const isNew = person.state === "new";

  return (
    <svg
      viewBox={`0 0 ${String(g.w)} ${String(h)}`}
      data-size={g === LARGE ? "large" : "compact"}
      focusable="false"
      className={cn(
        "mx-auto block h-auto w-full overflow-visible font-sans",
        g.svgClass,
      )}
    >
      {nothing ? (
        <g data-part="nothing-yet">
          <PictureLine
            d={through({ x: plateRight, y: py }, { x: g.tray.x, y: py })}
            on={false}
          />
          <rect
            x={g.tray.x}
            y={py - EMPTY_TRAY_H / 2}
            width={g.chip.levels ? 150 : 120}
            height={EMPTY_TRAY_H}
            rx={10}
            className="fill-transparent stroke-warning-stroke stroke-[1.25] [stroke-dasharray:4_3]"
          />
          <g
            transform={`translate(${String(g.tray.x + 10)} ${String(py - 8)})`}
            className="text-tertiary-foreground"
          >
            <Icon name="shared-folder" size={16} motion="none" />
          </g>
          <text
            x={g.tray.x + 32}
            y={py + 4}
            className="fill-warning-label text-[12px] font-semibold"
          >
            {words.nothingYet}
          </text>
        </g>
      ) : null}

      {/* The trunk: one straight line out of the person, a bracket through the routes, a stub to each. */}
      {first && last ? (
        <g data-part="trunk">
          <PictureLine
            d={through(
              { x: plateRight, y: py },
              { x: placed.length === 1 ? nodeLeft : g.trunkX, y: py },
            )}
            on
          />
          {placed.length > 1 ? (
            <PictureLine
              d={through(
                { x: g.trunkX, y: first.y },
                { x: g.trunkX, y: last.y },
              )}
              on
            />
          ) : null}
          {placed.length > 1
            ? placed.map((p) => (
                <PictureLine
                  key={p.route.id}
                  d={through({ x: g.trunkX, y: p.y }, { x: nodeLeft, y: p.y })}
                  on
                  pending={p.route.pending}
                  fresh={fresh(p.route.id)}
                />
              ))
            : null}
        </g>
      ) : null}

      {placed.map((p) => {
        const isOwn = p.route.kind === "own";
        const label = isOwn ? ownWords : [fit(p.route.name, g.labelFit)];
        const isFresh = fresh(p.route.id);
        const pending = p.route.pending === true;
        return (
          <g
            key={p.route.id}
            data-part="route"
            data-kind={p.route.kind}
            data-pending={pending || undefined}
          >
            <PictureLine
              d={through({ x: nodeRight, y: p.y }, { x: g.tray.x, y: p.y })}
              on={!p.empty}
              pending={pending}
              fresh={isFresh}
              index={1}
            />
            <g className={isFresh ? FOLLOW : undefined}>
              <rect
                x={nodeLeft}
                y={p.y - g.node.h / 2}
                width={g.node.w}
                height={g.node.h}
                rx={9}
                className={cn(
                  "fill-art-surface stroke-[1.5]",
                  pending
                    ? "stroke-pending-stroke [stroke-dasharray:5_4]"
                    : "stroke-art-line",
                )}
              />
              <g
                transform={`translate(${String(g.node.x - 10)} ${String(p.y - 10)})`}
                className="text-foreground"
              >
                <Icon
                  name={isOwn ? "person" : "group"}
                  size={20}
                  motion="none"
                />
              </g>
              {label.map((line, i) => (
                <text
                  key={`${String(i)}-${line}`}
                  x={g.node.x}
                  y={p.y + g.labelAt + i * g.labelStep}
                  textAnchor="middle"
                  className={cn(
                    g.type.label,
                    "font-semibold",
                    pending ? "fill-pending-label" : "fill-foreground",
                  )}
                >
                  {line}
                </text>
              ))}
              <rect
                data-part="tray"
                data-empty={p.empty || undefined}
                x={g.tray.x}
                y={p.trayTop}
                width={p.empty ? (g.chip.levels ? 132 : 110) : g.tray.w}
                height={p.trayH}
                rx={10}
                className={cn(
                  "stroke-[1.25]",
                  p.empty ? "fill-transparent" : "fill-art-surface",
                  pending
                    ? "stroke-pending-stroke [stroke-dasharray:5_4]"
                    : p.empty
                      ? "stroke-art-faint [stroke-dasharray:3_3]"
                      : "stroke-art-line",
                )}
              />
              {p.empty ? (
                <text
                  x={g.tray.x + 12}
                  y={p.y + 4}
                  className="fill-muted-foreground text-[11px]"
                >
                  {p.route.opensNothing
                    ? words.opensNothing
                    : words.nothingMore}
                </text>
              ) : null}
              {p.more > 0 ? (
                <text
                  x={g.tray.x + g.tray.pad}
                  y={p.trayTop + p.trayH - g.tray.pad - 2}
                  className="fill-muted-foreground text-[11px]"
                >
                  {words.more(p.more)}
                </text>
              ) : null}
            </g>
            {p.chips.map((c, i) => (
              <Chip
                key={c.folder.id}
                chip={c}
                g={g}
                words={words}
                index={i}
                fresh={isFresh}
                routePending={pending}
              />
            ))}
          </g>
        );
      })}

      <g data-part="person" data-new={isNew || undefined}>
        <rect
          x={g.personX - half}
          y={py - half}
          width={g.plate}
          height={g.plate}
          rx={14}
          className={cn(
            "stroke-[1.5]",
            isNew
              ? "fill-transparent stroke-tertiary-foreground [stroke-dasharray:5_4]"
              : "fill-art-surface stroke-art-line",
          )}
        />
        <circle
          cx={g.personX}
          cy={py}
          r={g.avatar}
          className={
            isNew
              ? "fill-transparent stroke-tertiary-foreground stroke-[1.25] [stroke-dasharray:3_3]"
              : "fill-muted-strong"
          }
        />
        <text
          x={g.personX}
          y={py + (g.chip.levels ? 4.5 : 4)}
          textAnchor="middle"
          className={cn(g.type.initials, "fill-foreground font-semibold")}
        >
          {person.initials}
        </text>
        {person.admin ? (
          <Badge
            kind="admin"
            at={{ x: g.personX + half - 3, y: py - half + 3 }}
            r={g.badge}
            pending={person.adminPending === true}
          />
        ) : null}
        {person.ssh ? (
          <Badge
            kind="ssh"
            at={{ x: g.personX + half - 3, y: py + half - 3 }}
            r={g.badge}
            pending={person.sshPending === true}
          />
        ) : null}
        <text
          x={g.personX}
          y={nameY}
          textAnchor="middle"
          className={cn(
            g.type.name,
            isNew
              ? "fill-tertiary-foreground font-medium"
              : "fill-foreground font-semibold",
          )}
        >
          {fit(person.name, g.nameFit)}
        </text>
        {facts.map((fact, i) => (
          <text
            key={fact}
            x={g.personX}
            y={nameY + (i + 1) * g.lineStep}
            textAnchor="middle"
            className={cn(g.type.fact, "fill-foreground")}
          >
            {fact}
          </text>
        ))}
      </g>
    </svg>
  );
}

/**
 * What a person can open (redesign-users 1.1): left to right, the person on their plate, the routes
 * their access takes (their own, then each group they are in) joined to the person by a bracket, and
 * on each route's row the folders it decides, with the level. A folder stands once, on the route that
 * decides it, so "why can sam open Photos?" is answered by its row. Control of the NAS is a badge on
 * the person, in the ink stroke: a shield for administrator, a terminal for SSH. A change not saved is
 * dashed in the pending stroke. A route added after the routes were read fans out: its line draws and
 * its folders pop in along it; under reduced motion they crossfade.
 *
 * Decorative (`aria-hidden`): the answer and the sections say everything it shows. Every word comes
 * in through props. JSX from props, never an SVG string (UI-2).
 */
function AccessPicture({
  person,
  routes,
  words,
  size = "large",
  routesRead,
  className,
  ...props
}: AccessPictureProps) {
  const model: DrawingModel = { person, routes, words, routesRead };
  return (
    <div
      data-slot="access-picture"
      data-size={size}
      className={cn(accessPictureVariants({ size }), className)}
      {...props}
      aria-hidden="true"
    >
      {size === "compact" ? (
        <Drawing g={COMPACT} model={model} />
      ) : (
        <>
          <div className="hidden @min-[26rem]:block">
            <Drawing g={LARGE} model={model} />
          </div>
          <div className="@min-[26rem]:hidden">
            <Drawing g={COMPACT} model={model} />
          </div>
        </>
      )}
    </div>
  );
}

export { AccessPicture };
export type {
  AccessPictureFolder,
  AccessPictureLevel,
  AccessPicturePerson,
  AccessPictureProps,
  AccessPictureRoute,
  AccessPictureWords,
};

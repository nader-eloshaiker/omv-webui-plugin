// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import type { IconName } from "../icon/icon-drawings";
import { animateElement, curveAt, durationAt } from "../motion/motion-tokens";
import { reducedMotionAt, useReducedMotion } from "../motion/reduced-motion";
import { useDrawPath } from "../motion/use-draw-path";
import { fit, STAGGER_MS } from "../picture-parts/picture-geometry";
import { Cut } from "../picture-parts/picture-parts";

/**
 * How a way in stands:
 * - `used`: shared this way, and it works.
 * - `notUsed`: not shared this way. Its node is dashed and faint, its lines are tracks only.
 * - `pending`: saved and not applied yet. Its lines are drawn in the pending stroke.
 * - `offForNas`: set up, but the service is off for the whole NAS. The line is cut with the muted
 *   mark, and `breakWords` are set over the cut.
 * - `notRunning`: the service is on and not running. The line is cut with the critical mark.
 */
type ReachWayState =
  "used" | "notUsed" | "pending" | "offForNas" | "notRunning";

/** The storage or the folder. */
interface ReachPictureNode {
  /** Under (or beside) the node: "Data drive", "Photos". Cut short to fit; the page says it in full. */
  name: string;
  /** Under the name: "1.4 TiB free", "No computer can open it". */
  line?: string;
  /**
   * `present` (the default) is drawn solid. `new` is dashed with the name in the placeholder ink,
   * until there is one ("Its name", "A drive"): the line to it is a track. `gone` (storage only) is
   * dashed and faint: the drive is not there.
   */
  state?: "present" | "new" | "gone";
}

/** One way in: Windows and Mac (`smb`) or Linux and media players (`nfs`). */
interface ReachPictureWay {
  /** Under its node: "Windows and Mac", "Linux, players". */
  label: string;
  state: ReachWayState;
  /** Under the label, at `size="large"`: "Not shared", "Not applied yet", "192.0.2.0/24". */
  line?: string;
  /** For `offForNas` and `notRunning`: the words over the cut, one or two lines: ["Not", "running"]. */
  breakWords?: readonly string[];
  /**
   * Files pass this way now: the folder is shared this way and its service is on and running. A
   * state, so it loops for as long as it holds (foundation 7.2, "Working connection"): documents ride
   * the way's route from the folder through the way to the people and back, on `FlowPicture`'s
   * cycle. Only with `state` `used` and someone to reach; never under reduced motion. Leave it out
   * where nothing passes yet (the add form's preview of a folder still to be made).
   */
  flowing?: boolean;
}

/** One person drawn in the people slot. */
interface ReachPictureAvatar {
  /** Stable for the person: "alex". */
  id: string;
  /** Drawn in the avatar: "al". */
  initials: string;
}

/** Who may open the folder. */
interface ReachPicturePeople {
  /** Up to three are drawn, in this order. None: an empty dashed ring. */
  avatars: readonly ReachPictureAvatar[];
  /** Under them: "3 people", "Nobody yet", "Anyone". */
  label: string;
  /** Under the label: "2 change, 1 reads", "and anyone on your network", "Not applied yet". */
  line?: string;
  /** Guest access is on: a dashed ring in the warning stroke round them. A choice, not a fault. */
  guest?: boolean;
  /**
   * Shared, and nobody may open it: the empty ring in the warning stroke and `label` in the warning
   * label. The lines to the people stay tracks.
   */
  nobody?: boolean;
  /** Access saved and not applied: the lines to the people in the pending stroke, `line` in the pending label. */
  pending?: boolean;
}

const reachPictureVariants = cva("w-full min-w-0", {
  variants: {
    size: {
      // A row from 25rem of its own width, a column below it, so the words keep their size.
      large: "@container",
      small: "",
    },
  },
  defaultVariants: { size: "large" },
});

interface ReachPictureProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "aria-hidden"
> {
  /** The storage the files are kept on, drawn with the file system icon. */
  storage: ReachPictureNode;
  /** The folder, drawn with the shared folder icon. `gone` does not apply. */
  folder: ReachPictureNode & { state?: "present" | "new" };
  /** Windows and Mac, drawn with the SMB service icon. */
  smb: ReachPictureWay;
  /** Linux and media players, drawn with the NFS service icon. */
  nfs: ReachPictureWay;
  people: ReachPicturePeople;
  /**
   * The path breaks between the storage and the folder (the drive is not mounted, is gone, the folder
   * is missing or is a file): the words over the cut, one or two lines: ["Not", "mounted"]. The line
   * is cut with the critical mark and everything after it is faded.
   */
  folderBreak?: readonly string[];
  /**
   * `large` (the default): a folder's page, beside its answer; a row from 25rem of its width and a
   * column below. `small`: the add form's rail, one compact row.
   */
  size?: "large" | "small";
  /**
   * The people who may open it have been read. Give it when they come from reads that can answer
   * after the picture first draws: while it is false, avatars arriving are data and are simply there;
   * from the render it turns true, each avatar added pops in, the first person given access to a
   * folder that had nobody too. Left out, the first non-empty list of avatars is taken as read.
   */
  peopleRead?: boolean;
  /**
   * Turn it true after a save that applies, or when the add form's run has made the folder: one
   * light runs once from the storage to the people. Turn it false before the next. Not under reduced
   * motion.
   */
  live?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface Box extends Point {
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
  people: Point;
  orient: "row" | "column";
  /** The avatar's radius, the distance between avatars and the guest ring's radius. */
  avatar: number;
  spread: number;
  ring: number;
  /** Space between the line's end and the first avatar. */
  reachGap: number;
  /** The words: their sizes, where they stand and how much of a name fits. */
  type: { label: string; fact: string; folder: string; avatar: string };
  nameGap: number;
  step: number;
  wayGap: number;
  /** The way's label as a label with its line under it (`large`), or as a fact alone (`small`). */
  wayLine: boolean;
  peopleGap: (guest: boolean) => number;
  /** How many characters of a name are drawn at most, before the measure below cuts it further. */
  fit: { storage: number; folder: number };
  /**
   * How wide, in the drawing's units, the storage's and the folder's words may be, so they never meet
   * each other or a way's words: measured once drawn, and cut short with "…" past it.
   */
  room: {
    storage: number;
    folder: number;
    storageLine: number;
    folderLine: number;
  };
  /**
   * The folder's line ("No computer can open it") on two lines, split at the space nearest its
   * middle, when it is longer than this many characters; so the storage and the folder stand close
   * enough for the ways' lines to keep their length.
   */
  wrapFolderLine: number;
  /**
   * In the row, the Linux way's break words go under its label, on the outer side of the fan: beside
   * its cut they would sit on the folder's words.
   */
  nfsBreakUnder: boolean;
  /**
   * How far, in the drawing's units, words may run past its left and right edges: the large sizes
   * stand on a plate with 16px of padding round them, the add rail's small size has none. Every word
   * is cut short to the room it has inside that.
   */
  bleed: number;
  svgClass: string;
}

const LARGE_TYPE = {
  label: "text-[12px]",
  fact: "text-[11px]",
  folder: "text-[13px]",
  avatar: "text-[10px]",
} as const;

// The storage and the folder stand far enough apart that their words, on the same baselines, keep a
// clear gutter at their longest ("Free space unknown" beside "No computer" over "can open it"); the
// ways stand far enough from the folder and the people that their lines pass clear of a way's label.
const ROW: Layout = {
  w: 480,
  h: 222,
  storage: { x: 44, y: 110, w: 64, h: 52 },
  folder: { x: 158, y: 110, w: 68, h: 56 },
  smb: { x: 290, y: 58, w: 52, h: 40 },
  nfs: { x: 290, y: 158, w: 52, h: 40 },
  people: { x: 420, y: 110 },
  orient: "row",
  avatar: 13,
  spread: 23,
  ring: 40,
  reachGap: 6,
  type: LARGE_TYPE,
  nameGap: 16,
  step: 13,
  wayGap: 15,
  wayLine: true,
  peopleGap: (guest) => (guest ? 60 : 34),
  fit: { storage: 16, folder: 16 },
  room: { storage: 96, folder: 100, storageLine: 112, folderLine: 84 },
  wrapFolderLine: 16,
  nfsBreakUnder: true,
  bleed: 16,
  svgClass: "max-w-[30rem]",
};

// The words stand to the right of the storage and the folder, so the axis sits left of the middle
// and the longest words still end inside the drawing.
const COLUMN: Layout = {
  ...ROW,
  w: 320,
  h: 440,
  storage: { x: 140, y: 36, w: 64, h: 52 },
  folder: { x: 140, y: 140, w: 68, h: 56 },
  smb: { x: 64, y: 250, w: 52, h: 40 },
  nfs: { x: 216, y: 250, w: 52, h: 40 },
  people: { x: 140, y: 352 },
  orient: "column",
  room: { storage: 128, folder: 128, storageLine: 132, folderLine: 132 },
  wrapFolderLine: Infinity,
  nfsBreakUnder: false,
  svgClass: "max-w-[22.5rem]",
};

/** The add form's rail: the approved add-folder prototype's geometry. */
const SMALL: Layout = {
  w: 340,
  h: 150,
  storage: { x: 34, y: 75, w: 52, h: 44 },
  folder: { x: 122, y: 75, w: 52, h: 44 },
  // The ways midway between the folder and the people (205, the approved drawing had 214), and their
  // words at the height where the four lines either side are furthest apart (wayGap 19), so no line
  // touches "Windows and Mac".
  smb: { x: 205, y: 42, w: 44, h: 34 },
  nfs: { x: 205, y: 108, w: 44, h: 34 },
  people: { x: 300, y: 75 },
  orient: "row",
  avatar: 13,
  spread: 23,
  ring: 42,
  reachGap: 2,
  type: {
    label: "text-[11px]",
    fact: "text-[10px]",
    folder: "text-[11px]",
    avatar: "text-[9px]",
  },
  nameGap: 15,
  step: 14,
  wayGap: 19,
  wayLine: false,
  peopleGap: () => 37,
  fit: { storage: 12, folder: 14 },
  room: {
    storage: 80,
    folder: 88,
    storageLine: Infinity,
    folderLine: Infinity,
  },
  wrapFolderLine: Infinity,
  nfsBreakUnder: false,
  bleed: 0,
  svgClass: "max-w-[26.25rem]",
};

/** One stroke: from `start`, the segment `seg`; its middle and a point near its end, for a cut. */
interface Path {
  start: Point;
  seg: string;
  mid: Point;
  near: Point;
}

const draw = (p: Path) =>
  `M ${String(p.start.x)} ${String(p.start.y)} ${p.seg}`;

/** The cubic's coordinate at t. */
function at(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const u = 1 - t;
  return (
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  );
}

/** A cubic from a to b, leaving and arriving along the layout's direction. */
function curve(a: Point, b: Point, orient: "row" | "column"): Path {
  if (orient === "row") {
    const m = (a.x + b.x) / 2;
    return {
      start: a,
      seg: `C ${String(m)} ${String(a.y)} ${String(m)} ${String(b.y)} ${String(b.x)} ${String(b.y)}`,
      mid: { x: m, y: (a.y + b.y) / 2 },
      near: { x: at(0.85, a.x, m, m, b.x), y: at(0.85, a.y, a.y, b.y, b.y) },
    };
  }
  const m = (a.y + b.y) / 2;
  return {
    start: a,
    seg: `C ${String(a.x)} ${String(m)} ${String(b.x)} ${String(m)} ${String(b.x)} ${String(b.y)}`,
    mid: { x: (a.x + b.x) / 2, y: m },
    near: { x: at(0.85, a.x, a.x, b.x, b.x), y: at(0.85, a.y, m, m, b.y) },
  };
}

function paths(l: Layout) {
  const { storage: s, folder: f, smb, nfs, people: p } = l;
  if (l.orient === "row") {
    const reach = p.x - l.spread - l.avatar - l.reachGap;
    return {
      fs: curve(
        { x: s.x + s.w / 2, y: s.y },
        { x: f.x - f.w / 2, y: f.y },
        "row",
      ),
      smb: curve(
        { x: f.x + f.w / 2, y: f.y },
        { x: smb.x - smb.w / 2, y: smb.y },
        "row",
      ),
      nfs: curve(
        { x: f.x + f.w / 2, y: f.y },
        { x: nfs.x - nfs.w / 2, y: nfs.y },
        "row",
      ),
      smbPeople: curve(
        { x: smb.x + smb.w / 2, y: smb.y },
        { x: reach, y: p.y },
        "row",
      ),
      nfsPeople: curve(
        { x: nfs.x + nfs.w / 2, y: nfs.y },
        { x: reach, y: p.y },
        "row",
      ),
    };
  }
  // In the column the ways leave toward the people from their inner sides, so their words stay clear.
  const top = p.y - l.avatar - 6;
  const inward = (from: Point): Path => ({
    start: from,
    seg: `C ${String(p.x)} ${String(from.y)} ${String(p.x)} ${String(from.y)} ${String(p.x)} ${String(top)}`,
    mid: { x: p.x, y: from.y },
    near: { x: p.x, y: from.y },
  });
  return {
    fs: curve(
      { x: s.x, y: s.y + s.h / 2 },
      { x: f.x, y: f.y - f.h / 2 },
      "column",
    ),
    smb: curve(
      { x: f.x, y: f.y + f.h / 2 },
      { x: smb.x, y: smb.y - smb.h / 2 },
      "column",
    ),
    nfs: curve(
      { x: f.x, y: f.y + f.h / 2 },
      { x: nfs.x, y: nfs.y - nfs.h / 2 },
      "column",
    ),
    smbPeople: inward({ x: smb.x + smb.w / 2, y: smb.y }),
    nfsPeople: inward({ x: nfs.x - nfs.w / 2, y: nfs.y }),
  };
}

/** `text` as one line, or as two split at the space nearest its middle when longer than `max`. */
function wrap(text: string, max: number): string[] {
  const chars = Array.from(text);
  if (chars.length <= max) {
    return [text];
  }
  const middle = chars.length / 2;
  let at = -1;
  chars.forEach((c, i) => {
    if (c === " " && (at < 0 || Math.abs(i - middle) < Math.abs(at - middle))) {
      at = i;
    }
  });
  return at < 0
    ? [text]
    : [chars.slice(0, at).join(""), chars.slice(at + 1).join("")];
}

/**
 * A line: a faint dashed track that is always there, and the stroke drawn along its length when its
 * cause turns it on, retracted on the exit curve when it turns off; on the first render it is simply
 * there. Reduced motion: it crossfades (`useDrawPath`).
 */
function Line({
  d,
  on,
  pending = false,
  index = 0,
}: {
  d: string;
  on: boolean;
  pending?: boolean;
  index?: number;
}) {
  const stroke = useDrawPath<SVGPathElement>(on, {
    delay: on ? index * STAGGER_MS : 0,
  });
  return (
    <g data-part="line" data-on={on || undefined}>
      <path
        d={d}
        className="fill-none stroke-art-faint stroke-[1.5] [stroke-dasharray:2_4]"
      />
      <path
        ref={stroke}
        d={d}
        pathLength={1}
        // The first frame, before the effect sets the same through the CSSOM.
        strokeDasharray={1}
        strokeDashoffset={on ? 0 : 1}
        data-pending={pending || undefined}
        className={cn(
          "fill-none stroke-2 transition-[stroke] duration-base",
          // Round ends only while on: retracted, the dash left at the path's end has no length,
          // and a round cap would draw it as a dot.
          on && "[stroke-linecap:round]",
          pending ? "stroke-pending-stroke" : "stroke-art-path",
        )}
      />
    </g>
  );
}

/**
 * The working connection's motion (foundation 7.2), as `FlowPicture` draws it on its cable (css-ui-style
 * src/flow-picture.css), along a way's curved route: one lane each way like traffic, the way there
 * above the line and the way back below it (beside it in the column), two documents on each. Each
 * packet eases out of the folder and into the people over the first 40% of its cycle, fading in and
 * out at the ends, and is unseen for the rest; the lane back runs on a longer cycle, so the two never
 * fall in step, and each packet sets off at its own point of it. The same cycles, offsets and curve
 * as the cable's packets.
 *
 * SVG's own motion along a path (`animateMotion`): CSS can move a thing along a curve only through
 * `offset-path`, which Safari does not apply to SVG elements. No style is set (UI-1). Drawn before the
 * nodes, so a packet passes under the way's plate. Under reduced motion the caller draws none, and the
 * classes hide them too.
 */
const PACKET_LANES = [
  { way: "there", cycle: 4.2, starts: [-0.3, -1.4] },
  { way: "back", cycle: 5.3, starts: [-2.2, -4.1] },
] as const;
/** `ease-in-out`, the cable packets' curve, on each step of a cycle. */
const EASE_IN_OUT = "0.42 0 0.58 1";

function Packets({ d, orient }: { d: string; orient: "row" | "column" }) {
  return (
    <g
      data-part="packets"
      className="text-area motion-reduce:hidden in-data-[motion=reduced]:hidden"
    >
      {PACKET_LANES.map((lane) => {
        // Close beside the line, so a document clears the way's words under its plate.
        const side = lane.way === "there" ? -5 : 5;
        const offset =
          orient === "row" ? `0 ${String(side)}` : `${String(side)} 0`;
        return (
          <g
            key={lane.way}
            data-way={lane.way}
            transform={`translate(${offset})`}
          >
            {lane.starts.map((start) => {
              const timing = {
                dur: `${String(lane.cycle)}s`,
                begin: `${String(start)}s`,
                repeatCount: "indefinite",
                calcMode: "spline",
              } as const;
              return (
                <g key={start} data-part="packet" opacity={0}>
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0;0"
                    keyTimes="0;0.05;0.35;0.4;1"
                    keySplines={Array(4).fill(EASE_IN_OUT).join(";")}
                    {...timing}
                  />
                  <animateMotion
                    path={d}
                    keyPoints={lane.way === "there" ? "0;1;1" : "1;0;0"}
                    keyTimes="0;0.4;1"
                    keySplines={`${EASE_IN_OUT};0 0 1 1`}
                    {...timing}
                  />
                  {/* FlowPicture's document at its size (14 for 10), its corner folded, centred
                      on the route. */}
                  <g transform="translate(-7 -7) scale(1.4)">
                    <path d="M2 0.5h4V3h2.5v6.5H2z" fill="currentColor" />
                    <path
                      d="M6 0.5 8.5 3H6z"
                      fill="currentColor"
                      opacity="0.45"
                    />
                  </g>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

/** A node: its plate and its icon. `new` dashed until named; `off` dashed and faint. */
function Node({
  box,
  icon,
  state,
}: {
  box: Box;
  icon: IconName;
  state: "on" | "new" | "off";
}) {
  return (
    <g data-part="node" data-state={state}>
      <rect
        x={box.x - box.w / 2}
        y={box.y - box.h / 2}
        width={box.w}
        height={box.h}
        rx={10}
        className={cn(
          "stroke-[1.5] transition-[fill,stroke,opacity] duration-base",
          state === "on" && "fill-art-surface stroke-art-line",
          state === "new" &&
            "fill-transparent stroke-tertiary-foreground [stroke-dasharray:5_4]",
          state === "off" &&
            "fill-transparent stroke-art-faint [stroke-dasharray:3_3]",
        )}
      />
      <g
        transform={`translate(${String(box.x - 10)} ${String(box.y - 10)})`}
        className={cn(
          "transition-colors duration-base",
          state === "on" ? "text-foreground" : "text-tertiary-foreground",
        )}
      >
        <Icon name={icon} size={20} motion="none" />
      </g>
    </g>
  );
}

type Tone =
  "plain" | "muted" | "pending" | "warning" | "critical" | "placeholder";

const TONE: Record<Tone, string> = {
  critical: "fill-critical-label",
  plain: "fill-foreground",
  muted: "fill-muted-foreground",
  pending: "fill-pending-label font-semibold",
  warning: "fill-warning-label",
  placeholder: "fill-tertiary-foreground font-medium",
};

/**
 * Cuts `text` short until it is no wider than `room` once drawn: a name with wide letters can run
 * past its neighbour's words at any character count. Measured in the drawing's own units, so the
 * answer holds at every width the drawing is shown at; measured again when the drawing is shown
 * (the row and the column swap at 25rem) and when the bundled fonts have loaded. Where nothing can be
 * measured (a hidden drawing, a test DOM), `chars` alone cuts it.
 */
function useFitted(
  text: string,
  chars: number,
  room: number,
): [React.RefObject<SVGTextElement | null>, string] {
  const ref = React.useRef<SVGTextElement>(null);
  const start = Math.min(chars, Array.from(text).length);
  const [cut, setCut] = React.useState<{ text: string; max: number } | null>(
    null,
  );
  const max = cut !== null && cut.text === text ? cut.max : start;
  const [measure, setMeasure] = React.useState(0);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (
      !node ||
      room === Infinity ||
      typeof node.getComputedTextLength !== "function"
    ) {
      return;
    }
    const width = node.getComputedTextLength();
    if (width <= room || max <= 2) {
      return;
    }
    const next = Math.max(
      2,
      Math.min(max - 1, Math.floor((max * room) / width)),
    );
    setCut({ text, max: next });
  }, [text, max, room, measure]);

  React.useEffect(() => {
    const node = ref.current;
    if (!node || room === Infinity) {
      return undefined;
    }
    // Measure afresh (from the whole text) when the drawing is shown or the fonts arrive.
    const again = () => {
      setCut(null);
      setMeasure((n) => n + 1);
    };
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        again();
      }
    });
    const svg = node.ownerSVGElement;
    let shown = svg !== null && svg.getBoundingClientRect().width > 0;
    const observer =
      svg !== null && typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            const now = svg.getBoundingClientRect().width > 0;
            if (now && !shown) {
              again();
            }
            shown = now;
          })
        : null;
    if (svg !== null) {
      observer?.observe(svg);
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [room]);

  return [ref, fit(text, max)];
}

/** The drawing's width and how far words may run past its edges (`Layout.bleed`). */
const EdgeContext = React.createContext({ w: Infinity, bleed: 0 });

/** The most a word anchored at `x` may be wide and still end inside the drawing's edges. */
function edgeRoom(
  x: number,
  anchor: "start" | "middle" | "end",
  edge: { w: number; bleed: number },
): number {
  const left = x + edge.bleed;
  const right = edge.w + edge.bleed - x;
  return anchor === "middle"
    ? 2 * Math.min(left, right)
    : anchor === "start"
      ? right
      : left;
}

/**
 * One line of words in the drawing, cut short to `room` and to the room it has before the drawing's
 * edge.
 */
function Words({
  at: point,
  anchor = "middle",
  className,
  tone,
  room = Infinity,
  chars = Infinity,
  children,
}: {
  at: Point;
  anchor?: "start" | "middle" | "end";
  className: string;
  tone: Tone;
  room?: number;
  chars?: number;
  children: string;
}) {
  const edge = React.use(EdgeContext);
  const [ref, shown] = useFitted(
    children,
    chars,
    Math.min(room, edgeRoom(point.x, anchor, edge)),
  );
  return (
    <text
      ref={ref}
      x={point.x}
      y={point.y}
      textAnchor={anchor}
      className={cn(className, TONE[tone])}
    >
      {shown}
    </text>
  );
}

/**
 * The one light (foundation 7.4, "It is live"): when `go` turns true it runs once along `path`, over
 * one glide. Nothing under reduced motion: the system's, the preference or a reduced scope.
 */
function useLight(go: boolean) {
  const ref = React.useRef<SVGPathElement>(null);
  const reduced = useReducedMotion();
  const reducedRef = React.useRef(reduced);
  React.useEffect(() => {
    reducedRef.current = reduced;
  });
  React.useEffect(() => {
    const node = ref.current;
    if (!go || !node || reducedRef.current || reducedMotionAt(node)) {
      return undefined;
    }
    const duration = durationAt(node, "--duration-glide");
    if (duration <= 0) {
      return undefined;
    }
    const animation = animateElement(
      node,
      [
        { strokeDashoffset: 0.14, opacity: 1 },
        { strokeDashoffset: -0.9, opacity: 1, offset: 0.92 },
        { strokeDashoffset: -1, opacity: 0 },
      ],
      { duration, easing: curveAt(node, "--ease-standard") },
    );
    return () => {
      animation?.cancel();
    };
  }, [go]);
  return ref;
}

/**
 * Whether an avatar pops in: a person given access is a change the person made; people read while the
 * page opens are data arriving. So the people the picture holds once they are read (`peopleRead`, or
 * without it the first non-empty list) are simply there, and only one added after them pops in.
 */
function usePopsIn(
  avatars: readonly ReachPictureAvatar[],
  peopleRead: boolean | undefined,
) {
  const ids = avatars.map((a) => a.id);
  const read = peopleRead ?? ids.length > 0;
  const [first, setFirst] = React.useState<ReadonlySet<string> | null>(() =>
    read ? new Set(ids) : null,
  );
  if (first === null && read) {
    // Settled during this render, before anything is drawn with the pop.
    setFirst(new Set(ids));
  }
  return (id: string) => first !== null && !first.has(id);
}

type DrawingModel = Pick<
  ReachPictureProps,
  | "storage"
  | "folder"
  | "smb"
  | "nfs"
  | "people"
  | "folderBreak"
  | "peopleRead"
  | "live"
>;

const reaches = (way: ReachPictureWay) =>
  way.state === "used" || way.state === "pending";

function Drawing({ l, model }: { l: Layout; model: DrawingModel }) {
  const {
    storage,
    folder,
    smb,
    nfs,
    people,
    folderBreak,
    peopleRead,
    live = false,
  } = model;
  const p = paths(l);
  const row = l.orient === "row";
  const cut = folderBreak !== undefined;
  const storageState = storage.state ?? "present";
  const anyone =
    people.nobody !== true &&
    (people.avatars.length > 0 || people.guest === true);
  const shown = people.avatars.slice(0, 3);
  const { storage: sb, folder: fb, smb: smbBox, nfs: nfsBox, people: pp } = l;
  const lightWay = reaches(smb) ? "smb" : reaches(nfs) ? "nfs" : null;
  const light = useLight(live);
  const popsIn = usePopsIn(people.avatars, peopleRead);
  const reduced = useReducedMotion();

  // Storage and folder: their words under the node in a row, on the same two baselines, beside it in
  // the column.
  const under = Math.max(sb.y + sb.h / 2, fb.y + fb.h / 2) + l.nameGap;
  const nameAt = (b: Box) =>
    row
      ? { x: b.x, y: under, anchor: "middle" as const }
      : { x: b.x + b.w / 2 + 12, y: b.y - 2, anchor: "start" as const };
  const sName = nameAt(sb);
  const fName = nameAt(fb);
  const after = cut ? "opacity-40" : undefined;

  const isCut = (w: ReachPictureWay) =>
    !cut && (w.state === "offForNas" || w.state === "notRunning");
  // The Linux way's break words under its label in the row (`nfsBreakUnder`), in the cut's ink.
  const breakUnder = (w: ReachPictureWay, key: "smb" | "nfs") =>
    key === "nfs" && l.nfsBreakUnder && isCut(w) ? (w.breakWords ?? []) : [];

  const way = (
    w: ReachPictureWay,
    box: Box,
    icon: IconName,
    key: "smb" | "nfs",
  ) => {
    const breakLines = breakUnder(w, key);
    const first = box.y + box.h / 2 + l.wayGap;
    return (
      <g key={key} data-part={`way-${key}`}>
        <Node box={box} icon={icon} state={reaches(w) ? "on" : "off"} />
        {l.wayLine ? (
          <>
            <Words
              at={{ x: box.x, y: first }}
              className={cn(l.type.label, "font-semibold")}
              tone="plain"
            >
              {w.label}
            </Words>
            {breakLines.length > 0 ? (
              <Words
                at={{ x: box.x, y: first + l.step }}
                className={cn(l.type.fact, "font-semibold")}
                tone={w.state === "notRunning" ? "critical" : "muted"}
              >
                {breakLines.join(" ")}
              </Words>
            ) : w.line ? (
              <Words
                at={{ x: box.x, y: first + l.step }}
                className={l.type.fact}
                tone={w.state === "pending" ? "pending" : "muted"}
              >
                {w.line}
              </Words>
            ) : null}
          </>
        ) : (
          <Words
            at={{ x: box.x, y: box.y + box.h / 2 + l.wayGap }}
            className={l.type.fact}
            tone="muted"
          >
            {w.label}
          </Words>
        )}
      </g>
    );
  };

  const wayCut = (
    w: ReachPictureWay,
    path: Path,
    key: "smb" | "nfs",
    side: "left" | "right",
  ) =>
    isCut(w) ? (
      <Cut
        at={row ? path.near : path.mid}
        tone={w.state === "notRunning" ? "critical" : "muted"}
        words={breakUnder(w, key).length > 0 ? [] : (w.breakWords ?? [])}
        place={row ? "left" : side}
      />
    ) : null;

  // One stroke from the storage to the people through the way that reaches them; it crosses each
  // node under its plate, so the light seems to pass through.
  const join = (path: Path) =>
    `L ${String(path.start.x)} ${String(path.start.y)} ${path.seg}`;
  const lightPath =
    lightWay === null || cut
      ? null
      : lightWay === "smb"
        ? `${draw(p.fs)} ${join(p.smb)} ${join(p.smbPeople)}`
        : `${draw(p.fs)} ${join(p.nfs)} ${join(p.nfsPeople)}`;

  // The ways whose files pass now: from the folder, through the way, to the people (`flowing`).
  const flows = (w: ReachPictureWay) =>
    w.flowing === true && w.state === "used" && !cut && anyone && !reduced;
  const flowPaths = [
    flows(smb) ? `${draw(p.smb)} ${join(p.smbPeople)}` : null,
    flows(nfs) ? `${draw(p.nfs)} ${join(p.nfsPeople)}` : null,
  ];

  const peopleLabelY = pp.y + l.peopleGap(people.guest === true);
  const edge = { w: l.w, bleed: l.bleed };

  return (
    <EdgeContext value={edge}>
      <svg
        viewBox={`0 0 ${String(l.w)} ${String(l.h)}`}
        data-orient={l.orient}
        focusable="false"
        className={cn(
          "mx-auto block h-auto w-full overflow-visible font-sans",
          l.svgClass,
        )}
      >
        <g className={after}>
          <Line
            d={draw(p.smb)}
            on={!cut && smb.state !== "notUsed" && smb.state !== "offForNas"}
            pending={smb.state === "pending"}
          />
          <Line
            d={draw(p.smbPeople)}
            on={!cut && reaches(smb) && anyone}
            pending={smb.state === "pending" || people.pending === true}
          />
          <Line
            d={draw(p.nfs)}
            on={!cut && nfs.state !== "notUsed" && nfs.state !== "offForNas"}
            pending={nfs.state === "pending"}
            index={1}
          />
          <Line
            d={draw(p.nfsPeople)}
            on={!cut && reaches(nfs) && anyone}
            pending={nfs.state === "pending" || people.pending === true}
            index={1}
          />
        </g>
        <Line d={draw(p.fs)} on={!cut && storageState === "present"} />
        {lightPath === null ? null : (
          <path
            ref={light}
            data-part="light"
            d={lightPath}
            pathLength={1}
            className="fill-none stroke-trace stroke-4 opacity-0 [stroke-dasharray:0.14_1] [stroke-dashoffset:0.14] [stroke-linecap:round]"
          />
        )}
        {flowPaths.map((d, i) =>
          d === null ? null : (
            <Packets key={i === 0 ? "smb" : "nfs"} d={d} orient={l.orient} />
          ),
        )}

        <Node
          box={sb}
          icon="file-system"
          state={
            storageState === "present"
              ? "on"
              : storageState === "new"
                ? "new"
                : "off"
          }
        />
        <Words
          at={sName}
          anchor={sName.anchor}
          className={cn(l.type.label, "font-semibold")}
          tone={storageState === "new" ? "placeholder" : "plain"}
          chars={l.fit.storage}
          room={l.room.storage}
        >
          {storage.name}
        </Words>
        {storage.line ? (
          <Words
            at={{ x: sName.x, y: sName.y + l.step }}
            anchor={sName.anchor}
            className={l.type.fact}
            tone="muted"
            room={l.room.storageLine}
          >
            {storage.line}
          </Words>
        ) : null}

        <g className={after}>
          <Node
            box={fb}
            icon="shared-folder"
            state={folder.state === "new" ? "new" : "on"}
          />
          <Words
            at={fName}
            anchor={fName.anchor}
            className={cn(l.type.folder, "font-semibold")}
            tone={folder.state === "new" ? "placeholder" : "plain"}
            chars={l.fit.folder}
            room={l.room.folder}
          >
            {folder.name}
          </Words>
          {folder.line
            ? wrap(folder.line, l.wrapFolderLine).map((line, i) => (
                <Words
                  key={`${String(i)}-${line}`}
                  at={{ x: fName.x, y: fName.y + l.step * (i + 1) }}
                  anchor={fName.anchor}
                  className={l.type.fact}
                  tone="muted"
                  room={l.room.folderLine}
                >
                  {line}
                </Words>
              ))
            : null}

          {way(smb, smbBox, "service-smb", "smb")}
          {way(nfs, nfsBox, "service-nfs", "nfs")}

          <g
            data-part="people"
            data-guest={people.guest || undefined}
            data-nobody={people.nobody || undefined}
            data-pending={people.pending || undefined}
          >
            {people.guest ? (
              <circle
                cx={pp.x}
                cy={pp.y}
                r={l.ring}
                className="fill-none stroke-warning-stroke stroke-[1.5] [stroke-dasharray:4_3]"
              />
            ) : null}
            {shown.length === 0 ? (
              <circle
                cx={pp.x}
                cy={pp.y}
                r={l.avatar}
                className={cn(
                  "fill-none [stroke-dasharray:3_3]",
                  people.nobody
                    ? "stroke-warning-stroke stroke-[1.5]"
                    : "stroke-art-faint stroke-1",
                )}
              />
            ) : null}
            {shown.map((avatar, i) => (
              <g
                key={avatar.id}
                transform={`translate(${String(pp.x + (i - (shown.length - 1) / 2) * l.spread)} ${String(pp.y)})`}
              >
                <g
                  data-part="avatar"
                  className={
                    popsIn(avatar.id)
                      ? "origin-center animate-pop-in grow-box [animation-delay:calc(var(--i,0)*var(--motion-stagger))]"
                      : undefined
                  }
                  // The avatar's place in the stagger, through the CSSOM (UI-1).
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <circle
                    r={l.avatar}
                    className="fill-muted-strong stroke-page stroke-2"
                  />
                  <text
                    y={3.8}
                    textAnchor="middle"
                    className={cn(
                      l.type.avatar,
                      "fill-foreground font-semibold",
                    )}
                  >
                    {avatar.initials}
                  </text>
                </g>
              </g>
            ))}
            <Words
              at={{ x: pp.x, y: peopleLabelY }}
              className={cn(l.type.label, "font-semibold")}
              tone={people.nobody ? "warning" : "plain"}
            >
              {people.label}
            </Words>
            {people.line ? (
              <Words
                at={{ x: pp.x, y: peopleLabelY + l.step }}
                className={l.type.fact}
                tone={people.pending ? "pending" : "muted"}
              >
                {people.line}
              </Words>
            ) : null}
          </g>
        </g>

        {cut ? (
          <Cut
            at={p.fs.mid}
            tone="critical"
            words={folderBreak}
            place={row ? "above" : "right"}
          />
        ) : null}
        {wayCut(smb, p.smb, "smb", "left")}
        {wayCut(nfs, p.nfs, "nfs", "right")}
      </svg>
    </EdgeContext>
  );
}

/**
 * Can my computers open it (redesign-shares 1): the storage the files are kept on, the folder, the two
 * ways in and the people who may open it, left to right, joined by lines. Where the path stops, the
 * line is cut at that place and the break is named over the cut; everything a computer cannot reach
 * is faded. Lines draw along their length when a switch or a save turns them on, and after a save
 * that applies one light runs once from the storage to the people (`live`); while a way carries files
 * (`flowing`), documents ride its route both ways, as on `FlowPicture`'s cable. Under reduced motion
 * the lines crossfade, the light does not run and no document rides.
 *
 * Decorative (`aria-hidden`): the answer and the sections say everything it shows. Every word comes
 * in through props. JSX from props, never an SVG string (UI-2).
 */
function ReachPicture({
  storage,
  folder,
  smb,
  nfs,
  people,
  folderBreak,
  size = "large",
  peopleRead,
  live = false,
  className,
  ...props
}: ReachPictureProps) {
  const model: DrawingModel = {
    storage,
    folder,
    smb,
    nfs,
    people,
    folderBreak,
    peopleRead,
    live,
  };
  return (
    <div
      data-slot="reach-picture"
      data-size={size}
      className={cn(reachPictureVariants({ size }), className)}
      {...props}
      aria-hidden="true"
    >
      {size === "small" ? (
        <Drawing l={SMALL} model={model} />
      ) : (
        <>
          <div className="hidden @min-[25rem]:block">
            <Drawing l={ROW} model={model} />
          </div>
          <div className="flex justify-center @min-[25rem]:hidden">
            <Drawing l={COLUMN} model={model} />
          </div>
        </>
      )}
    </div>
  );
}

export { ReachPicture };
export type {
  ReachPictureAvatar,
  ReachPictureNode,
  ReachPicturePeople,
  ReachPictureProps,
  ReachPictureWay,
  ReachWayState,
};

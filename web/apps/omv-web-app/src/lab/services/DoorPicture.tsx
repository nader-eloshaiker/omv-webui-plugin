// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the door picture (docs/design/redesign-services.md 1.1), what a service lets in. Left to
// right: the computers that knock, the door (the service) with its state, and what it lets them reach:
// shared folders, or for SSH the people who may sign in. Where the door is shut the line is cut at the
// door and says why. Drawn with the reach picture's parts so the shares, users and services pages read
// as one family; it moves into the library at the build (12). Development only (UI-11).
//
// Decorative (`aria-hidden`): the page's answer and sections say everything it shows. JSX from props,
// never an SVG string (UI-2); every colour is a theme token in services.css, never an attribute or a
// style string (UI-1).
import type { IconName } from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import {
  Avatar,
  Chip,
  fit,
  PictureLine,
  PictureWords,
  PlateNode,
  type Point,
  through,
} from "./pictureParts.ts";
import { halves } from "./words.ts";

export type DoorKind = "smb" | "nfs" | "rsync" | "ssh";

/**
 * How the door stands:
 * - `running`: on and running; the line runs through it.
 * - `off`: turned off. The door dashed, the line cut with the muted mark.
 * - `notRunning`: on, not running. The line cut with the critical mark, all after it faded.
 * - `blocked`: SSH, the firewall blocks it for every computer. Cut with the warning mark.
 * - `nobody`: SSH, both ways of signing in off. Both gates dashed, cut with the warning mark.
 */
export type DoorState = "running" | "off" | "notRunning" | "blocked" | "nobody";

/** One thing the door lets through: a shared folder, or (SSH) a person. */
export interface DoorItem {
  id: string;
  /** The folder's or person's name. */
  name: string;
  /** Under the name, large size only: "3 people", "192.0.2.0/24", "Read only". */
  word?: string;
  /** The word in the warning label: "Anyone on your network", "Any computer". */
  warn?: boolean;
  /** A small lock on the chip: a name and password are asked (the rsync server). */
  lock?: boolean;
  /** Saved and not applied, or a change not saved: the chip and its line in the pending stroke. */
  pending?: boolean;
  /** SSH: the person's initials on their avatar. */
  initials?: string;
  /** SSH: the root account, which may sign in with a password; drawn in the warning stroke. */
  root?: boolean;
}

export interface DoorPictureProps {
  kind: DoorKind;
  /** Under the computers that knock, one or two lines: ["Windows and Mac", "computers"]. */
  knock: readonly string[];
  /** The door's name under it: "SMB", "NFS", "rsync", "SSH". */
  door: string;
  /** Under the name: "Port 22". */
  port?: string;
  state: DoorState;
  /** The state under the door: "Running", "Off", "Not running", "Blocked by the firewall". */
  stateWord: string;
  /** Over the cut (not SSH, whose words stand under the door): ["Off"], ["Not", "running"]. */
  cutWords?: readonly string[];
  /** Saved and not applied: every line in the pending stroke, `stateWord` in the pending ink. */
  pending?: boolean;
  /** A fact of the door on the knock line, in the warning label: "Not encrypted". */
  lineWord?: string;
  items: readonly DoorItem[];
  /** After the rows drawn: "and 2 more". */
  more?: string;
  /** Nothing comes through: one dashed chip with these words in the warning label. */
  emptyWord?: string;
  /** SSH: the two ways of signing in, solid when allowed. */
  gates?: { key: boolean; password: boolean };
  /** SSH: the gates' words. */
  gateWords?: { key: string; password: string };
  /** `large` beside the answer; `compact` (no words under the chips) at 390px. */
  size?: "large" | "compact";
  /** Raise it after a save that applies: one light runs once from the computers to what they reach. */
  light?: number;
}

const KNOCK_ICON: Record<DoorKind, IconName> = {
  smb: "service-smb",
  nfs: "service-nfs",
  rsync: "nas",
  ssh: "service-ssh",
};

/** A door in its frame, on a 24 grid: ajar (light through it) when open, its leaf closed when shut. */
function DoorGlyph({ at, open }: { at: Point; open: boolean }) {
  const s = 28 / 24;
  return (
    <g
      className="ld-door-glyph"
      transform={`translate(${String(at.x - 14)} ${String(at.y - 14)}) scale(${String(s)})`}
    >
      {open ? (
        <>
          <rect className="ld-plane" x={5} y={3} width={14} height={18} />
          <path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18" />
          <path className="ld-leaf" d="M5 3.4l6.5 1.8v16.6L5 21Z" />
          <circle cx={9.8} cy={13.4} r={0.9} className="ld-knob" />
        </>
      ) : (
        <>
          <path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18" />
          <path className="ld-leaf-shut" d="M7.5 21V5.5h9V21" />
          <circle cx={14.2} cy={13.4} r={0.9} className="ld-knob" />
        </>
      )}
    </g>
  );
}

/** The door's plate, larger than the others; dashed and faint while the door is off. */
function DoorNode({
  at,
  open,
  off,
}: {
  at: Point;
  open: boolean;
  off: boolean;
}) {
  const w = 80;
  const h = 70;
  return (
    <g data-part="door" data-off={off || undefined} className="ld-door">
      <rect
        x={at.x - w / 2}
        y={at.y - h / 2}
        width={w}
        height={h}
        rx={14}
        className="ld-door-plate"
      />
      <DoorGlyph at={at} open={open} />
    </g>
  );
}

/** A cut in the line: the ground, the ring and the cross, in its status's stroke. */
function DoorCut({
  at,
  tone,
  words = [],
}: {
  at: Point;
  tone: "critical" | "warning" | "muted";
  words?: readonly string[];
}) {
  const { x, y } = at;
  const first = y - 7 - 22 - (words.length - 1) * 12;
  return (
    <g data-part="cut" className="ld-cut" data-tone={tone}>
      <circle cx={x} cy={y} r={10} className="ld-cut-gap" />
      <circle cx={x} cy={y} r={7} className="ld-cut-ring" />
      <path
        d={`M ${String(x - 3)} ${String(y - 3)} L ${String(x + 3)} ${String(y + 3)} M ${String(x + 3)} ${String(y - 3)} L ${String(x - 3)} ${String(y + 3)}`}
        className="ld-cut-x"
      />
      {words.map((word, i) => (
        <text
          key={`${String(i)}-${word}`}
          x={x}
          y={first + i * 12}
          textAnchor="middle"
          className="ld-cut-word"
        >
          {word}
        </text>
      ))}
    </g>
  );
}

/** The small lock on a chip's corner: a name and password are asked. */
function Lock({ at }: { at: Point }) {
  const { x, y } = at;
  return (
    <g data-part="lock" className="ld-lock">
      <circle cx={x} cy={y} r={7.5} className="ld-lock-ground" />
      <rect x={x - 3.5} y={y - 1} width={7} height={5.5} rx={1.2} />
      <path
        d={`M ${String(x - 2)} ${String(y - 1)} V ${String(y - 2.6)} A 2 2 0 0 1 ${String(x + 2)} ${String(y - 2.6)} V ${String(y - 1)}`}
      />
    </g>
  );
}

type StateTone = "ok" | "muted" | "critical" | "warning" | "pending";

/** The status mark before the state word: the shape says it as well as the colour. */
function StateMark({ at, tone }: { at: Point; tone: StateTone }) {
  const { x, y } = at;
  const p = (d: string) => <path d={d} />;
  return (
    <g className="ld-state-mark" data-tone={tone}>
      {tone === "warning" ? (
        p(
          `M ${String(x)} ${String(y - 5.5)} L ${String(x + 6)} ${String(y + 5)} L ${String(x - 6)} ${String(y + 5)} Z`,
        )
      ) : (
        <circle cx={x} cy={y} r={5.5} />
      )}
      {tone === "ok"
        ? p(
            `M ${String(x - 2.5)} ${String(y)} L ${String(x - 0.6)} ${String(y + 2)} L ${String(x + 2.6)} ${String(y - 2)}`,
          )
        : null}
      {tone === "critical"
        ? p(
            `M ${String(x - 2)} ${String(y - 2)} L ${String(x + 2)} ${String(y + 2)} M ${String(x + 2)} ${String(y - 2)} L ${String(x - 2)} ${String(y + 2)}`,
          )
        : null}
      {tone === "muted"
        ? p(`M ${String(x - 2.5)} ${String(y)} H ${String(x + 2.5)}`)
        : null}
      {tone === "warning"
        ? p(`M ${String(x)} ${String(y - 1.5)} V ${String(y + 1.5)}`)
        : null}
      {tone === "pending"
        ? p(
            `M ${String(x)} ${String(y - 2.6)} V ${String(y)} L ${String(x + 2)} ${String(y + 1.4)}`,
          )
        : null}
    </g>
  );
}

/** The state under the door, its mark before it; centred as one line by an estimate of its width. */
function StateLine({
  at,
  tone,
  children,
}: {
  at: Point;
  tone: StateTone;
  children: string;
}) {
  const width = Array.from(children).length * 6.3 + 16;
  const x0 = at.x - width / 2;
  return (
    <g data-part="state" className="ld-state" data-tone={tone}>
      <StateMark at={{ x: x0 + 5.5, y: at.y - 4 }} tone={tone} />
      <text x={x0 + 16} y={at.y} className="ld-state-word">
        {children}
      </text>
    </g>
  );
}

/** An SSH gate: a short plate with its word, solid when that way of signing in is allowed. */
function Gate({ at, open, word }: { at: Point; open: boolean; word: string }) {
  const w = 66;
  const h = 24;
  return (
    <g data-part="gate" className="ld-gate" data-open={open || undefined}>
      <rect
        x={at.x - w / 2}
        y={at.y - h / 2}
        width={w}
        height={h}
        rx={7}
        className="ld-gate-plate"
      />
      <text x={at.x} y={at.y + 4} textAnchor="middle" className="ld-gate-word">
        {word}
      </text>
    </g>
  );
}

const MOST = 4;

export function DoorPicture({
  kind,
  knock,
  door,
  port,
  state,
  stateWord,
  cutWords = [],
  pending = false,
  lineWord,
  items,
  more,
  emptyWord,
  gates = { key: true, password: true },
  gateWords = { key: "Key", password: "Password" },
  size = "large",
  light = 0,
}: DoorPictureProps) {
  const ssh = kind === "ssh";
  const large = size === "large";
  const pitch = large ? 46 : 34;
  // Columns: the computers, (SSH: the fork, the gates, the merge), the door, the bracket, the chips.
  const col = ssh
    ? { k: 40, kw: 56, f: 82, g: 124, m: 166, d: 236, b: 304, c: 324, t: 344 }
    : { k: 46, kw: 64, f: 0, g: 0, m: 0, d: 214, b: 298, c: 322, t: 346 };
  const width = large ? 480 : ssh ? 420 : 424;

  const shown = items.slice(0, MOST);
  const empty = shown.length === 0;
  const rows = Math.max(1, shown.length);
  let ys = Array.from({ length: rows }, (_, i) => 34 + i * pitch);
  const minMid = ssh ? 60 : 54;
  const rawMid = ((ys[0] ?? 34) + (ys[rows - 1] ?? 34)) / 2;
  if (rawMid < minMid) {
    ys = ys.map((y) => y + minMid - rawMid);
  }
  const first = ys[0] ?? minMid;
  const last = ys[rows - 1] ?? minMid;
  const mid = (first + last) / 2;

  const reach = state === "running";
  const lineOn = reach || pending;
  const off = state === "off";
  const cutTone =
    state === "off"
      ? "muted"
      : state === "notRunning"
        ? "critical"
        : state === "running"
          ? null
          : "warning";
  const stateTone: StateTone = pending
    ? "pending"
    : state === "running"
      ? "ok"
      : state === "off"
        ? "muted"
        : state === "notRunning"
          ? "critical"
          : "warning";
  const faded = state === "notRunning" || state === "blocked";

  const dl = col.d - 40;
  const dr = col.d + 40;
  const chipLeft = col.c - 18;
  const doorWordsY = mid + 35 + 17;
  const portY = doorWordsY + 14;
  const stateY = (port ? portY : doorWordsY) + 16;
  const knockH = ssh ? 48 : 52;
  const hasMore = items.length > MOST && more !== undefined;
  const wordsUnder = large && shown.some((i) => i.word);
  const height = Math.max(
    stateY + 10,
    mid + knockH / 2 + 18 + (knock.length - 1) * 13 + 8,
    last + (wordsUnder ? 26 : 16) + (hasMore ? 22 : 0),
  );

  const g1 = mid - 26;
  const g2 = mid + 26;
  const anyGate = gates.key || gates.password;

  // The stretch from the computers to the door.
  const knockLines: ReactNode = ssh ? (
    <>
      <PictureLine
        d={through({ x: col.k + col.kw / 2, y: mid }, { x: col.f, y: mid })}
        on={!off}
        pending={pending}
      />
      <PictureLine
        d={through({ x: col.f, y: g1 }, { x: col.f, y: g2 })}
        on={!off}
        pending={pending}
      />
      {(
        [
          [g1, gates.key],
          [g2, gates.password],
        ] as const
      ).map(([y, open], i) => (
        <g key={y}>
          <PictureLine
            d={through({ x: col.f, y }, { x: col.g - 33, y })}
            on={!off && open}
            pending={pending}
            index={i}
          />
          <PictureLine
            d={through({ x: col.g + 33, y }, { x: col.m, y })}
            on={!off && open}
            pending={pending}
            index={i + 1}
          />
        </g>
      ))}
      <PictureLine
        d={through({ x: col.m, y: g1 }, { x: col.m, y: g2 })}
        on={!off && anyGate}
        pending={pending}
      />
      <PictureLine
        d={through({ x: col.m, y: mid }, { x: dl, y: mid })}
        on={lineOn && anyGate}
        pending={pending}
        index={2}
      />
    </>
  ) : (
    <PictureLine
      d={through({ x: col.k + col.kw / 2, y: mid }, { x: dl, y: mid })}
      on={lineOn}
      pending={pending}
    />
  );

  const cutAt: Point = ssh
    ? { x: (col.m + dl) / 2, y: mid }
    : { x: (col.k + col.kw / 2 + dl) / 2, y: mid };

  // The light: from the computers, through the door, to the first thing it reaches.
  const gateY = gates.key ? g1 : g2;
  const lightPath = ssh
    ? through(
        { x: col.k + col.kw / 2, y: mid },
        { x: col.f, y: mid },
        { x: col.f, y: gateY },
        { x: col.m, y: gateY },
        { x: col.m, y: mid },
        { x: col.b, y: mid },
        { x: col.b, y: first },
        { x: col.c - 14, y: first },
      )
    : through(
        { x: col.k + col.kw / 2, y: mid },
        { x: col.b, y: mid },
        { x: col.b, y: first },
        { x: chipLeft, y: first },
      );

  return (
    <div
      className="ld-picture"
      data-size={size}
      data-state={state}
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${String(width)} ${String(Math.ceil(height))}`}
        focusable="false"
      >
        {knockLines}
        <g className="ld-after" data-faded={faded || undefined}>
          <PictureLine
            d={through({ x: dr, y: mid }, { x: col.b, y: mid })}
            on={lineOn && (!ssh || anyGate)}
            pending={pending}
            index={3}
          />
          {rows > 1 ? (
            <PictureLine
              d={through({ x: col.b, y: first }, { x: col.b, y: last })}
              on={lineOn && (!ssh || anyGate)}
              pending={pending}
              index={4}
            />
          ) : null}
          {ys.map((y, i) => (
            <PictureLine
              key={y}
              d={through(
                { x: col.b, y },
                { x: ssh ? col.c - 14 : chipLeft, y },
              )}
              on={lineOn && !empty && (!ssh || anyGate)}
              pending={pending || (shown[i]?.pending ?? false)}
              index={5 + i}
            />
          ))}
        </g>

        {light > 0 && reach ? (
          <path key={light} d={lightPath} pathLength={1} className="ld-light" />
        ) : null}

        <PlateNode
          at={{ x: col.k, y: mid }}
          w={col.kw}
          h={knockH}
          icon={KNOCK_ICON[kind]}
          state="on"
        />
        {knock.map((line, i) => (
          <PictureWords
            key={line}
            at={{ x: col.k, y: mid + knockH / 2 + 16 + i * 13 }}
            kind={i === 0 ? "label" : "fact"}
            tone={i === 0 ? "plain" : "muted"}
          >
            {line}
          </PictureWords>
        ))}

        {ssh ? (
          <>
            <Gate
              at={{ x: col.g, y: g1 }}
              open={!off && gates.key}
              word={gateWords.key}
            />
            <Gate
              at={{ x: col.g, y: g2 }}
              open={!off && gates.password}
              word={gateWords.password}
            />
          </>
        ) : null}

        {lineWord && lineOn && !ssh ? (
          <PictureWords
            at={{ x: cutAt.x, y: mid - 9 }}
            kind="fact"
            tone="warning"
          >
            {lineWord}
          </PictureWords>
        ) : null}

        <DoorNode at={{ x: col.d, y: mid }} open={reach || pending} off={off} />
        <PictureWords at={{ x: col.d, y: doorWordsY }} kind="name">
          {door}
        </PictureWords>
        {port ? (
          <PictureWords at={{ x: col.d, y: portY }} kind="fact">
            {port}
          </PictureWords>
        ) : null}
        <StateLine at={{ x: col.d, y: stateY }} tone={stateTone}>
          {stateWord}
        </StateLine>

        <g className="ld-after" data-faded={faded || undefined}>
          {empty ? (
            <g className="ld-row" data-open>
              {ssh ? (
                <circle
                  cx={col.c}
                  cy={first}
                  r={13}
                  className="ld-ghost-avatar"
                />
              ) : (
                <Chip
                  at={{ x: col.c, y: first }}
                  icon="shared-folder"
                  size="large"
                  state="empty"
                />
              )}
              {emptyWord
                ? (large ? [emptyWord] : halves(emptyWord)).map(
                    (part, i, all) => (
                      <PictureWords
                        key={part}
                        at={{
                          x: col.t,
                          y: first + 4 + (i - (all.length - 1) / 2) * 14,
                        }}
                        kind="label"
                        anchor="start"
                        tone="warning"
                      >
                        {fit(part, large ? 26 : 13)}
                      </PictureWords>
                    ),
                  )
                : null}
            </g>
          ) : null}
          {shown.map((item, i) => {
            const y = ys[i] ?? first;
            const withWord = large && item.word;
            return (
              <g
                key={item.id}
                className="ld-row"
                data-open={reach || pending || undefined}
              >
                {ssh ? (
                  <>
                    {item.root ? (
                      <circle
                        cx={col.c}
                        cy={y}
                        r={16.5}
                        className="ld-root-ring"
                      />
                    ) : null}
                    <Avatar
                      at={{ x: col.c, y }}
                      r={13}
                      text={item.initials ?? item.name.slice(0, 2)}
                      pending={item.pending}
                    />
                  </>
                ) : (
                  <Chip
                    at={{ x: col.c, y }}
                    icon="shared-folder"
                    size="large"
                    state={
                      off ? "off" : item.pending || pending ? "pending" : "on"
                    }
                  />
                )}
                {item.lock ? <Lock at={{ x: col.c + 17, y: y + 12 }} /> : null}
                <PictureWords
                  at={{ x: col.t, y: withWord ? y - 2 : y + 4 }}
                  kind="name"
                  anchor="start"
                  tone={item.root ? "warning" : "plain"}
                >
                  {fit(item.name, large ? 16 : 12)}
                </PictureWords>
                {withWord ? (
                  <PictureWords
                    at={{ x: col.t, y: y + 12 }}
                    kind="fact"
                    anchor="start"
                    tone={item.warn ? "warning" : "muted"}
                  >
                    {fit(item.word ?? "", 24)}
                  </PictureWords>
                ) : null}
              </g>
            );
          })}
          {hasMore ? (
            <PictureWords
              at={{ x: chipLeft, y: last + (wordsUnder ? 38 : 30) }}
              kind="fact"
              anchor="start"
            >
              {more}
            </PictureWords>
          ) : null}
        </g>

        {cutTone ? (
          <DoorCut at={cutAt} tone={cutTone} words={ssh ? [] : cutWords} />
        ) : null}
      </svg>
    </div>
  );
}

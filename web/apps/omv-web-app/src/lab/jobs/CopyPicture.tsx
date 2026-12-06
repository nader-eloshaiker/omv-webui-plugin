// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: CopyPicture, what a copy job does (docs/design/redesign-services.md 1.2). The source and
// the destination, each on a plate; one straight line between them with the arrow at the
// destination; the schedule in a clock chip on the line and how it signs in under it; and under the
// destination what happens to files that are only there. `size="row"` is one line for the list (it
// replaces CopyDirection); `size="large"` is a job's page and the add form's rail, and stacks
// vertically when its container is narrow (a container query in jobs.css chooses the drawing).
//
// The lines and plates are the outcome pictures' parts (forms/LineageStrip: Line, Node, Cut), as the
// shares and users prototypes draw with them, so the families read as one. JSX from props, never an
// SVG string (UI-2); every colour is a token through a class in jobs.css (UI-1). Decorative and
// aria-hidden: the answer and the summary say the same in words, with "from" and "to". At rest
// nothing moves; while the job runs here a file travels along the line, one at a time. Reduced
// motion: a static "Running" on the chip instead. Development only (UI-11).
import { Icon } from "@omv-webui/react-ui-components";
import { Cut, Line, Node } from "../forms/LineageStrip.tsx";
import {
  ClockGlyph,
  ComputerGlyph,
  CopyJobIcon,
  FileGlyph,
  WarnGlyph,
} from "./glyphs.tsx";

export interface CopyPictureSide {
  /** `new`: not chosen yet in the add form; its words are the placeholder. */
  kind: "folder" | "computer" | "new";
  /** A folder's name, the other computer's host, or the placeholder. */
  name: string;
  /** "on Data drive", or the folder on the other computer. */
  line?: string;
  broken?: "gone" | "notMounted";
}

/**
 * `on` copies on its schedule; `manual` only when started here and `trial` trial runs only, both
 * dashed; `pending` saved and not applied, in the pending stroke; `running` in this session;
 * `unlinked` the delete dialog's picture, the line struck and both ends kept.
 */
export type CopyState =
  "on" | "manual" | "trial" | "pending" | "running" | "unlinked";

export interface CopyPictureProps {
  size: "row" | "large";
  from: CopyPictureSide;
  to: CopyPictureSide;
  /** Services 0.7's words: "Every Sunday at 01:00", "Only when started here". */
  when: string;
  /** "over SSH, with example-key"; none within the NAS. */
  how?: string | null;
  state: CopyState;
  deletes: boolean;
  /** After a trial: the files it listed for deletion, struck once each up to five, then the count. */
  deleteCount?: number;
  removesSource?: boolean;
  /** The row's direction sentence, for screen readers. */
  sentence?: string;
}

// ---- Words fitted to the drawing --------------------------------------------------------------

/** A long host or path loses its middle, so both ends stay readable. */
function middle(text: string, max: number): string {
  if (text.length <= max) {
    return text;
  }
  const head = Math.ceil((max - 1) / 2);
  const tail = max - 1 - head;
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`;
}

/** The chip's words on one line, or two split at the space nearest the middle. */
function wrap(text: string, max: number): string[] {
  if (text.length <= max) {
    return [text];
  }
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i += 1) {
    if (
      text[i] === " " &&
      (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))
    ) {
      best = i;
    }
  }
  return best < 0 ? [text] : [text.slice(0, best), text.slice(best + 1)];
}

/** Inter at 11px semibold averages about 6.1px a character; the chip is sized from that. */
const chipWidth = (lines: readonly string[]) =>
  Math.round(Math.max(...lines.map((l) => l.length)) * 6.1 + 36);

// ---- The row (the list) -----------------------------------------------------------------------

function RowGlyph({ side }: { side: CopyPictureSide }) {
  if (side.kind === "computer") {
    return (
      <svg viewBox="0 0 20 20" width={16} height={16} className="lzj-row-glyph">
        <ComputerGlyph />
      </svg>
    );
  }
  return (
    <span className="lzj-row-glyph">
      <Icon name="shared-folder" size={16} motion="none" />
    </span>
  );
}

function CopyRow({
  from,
  to,
  state,
  sentence,
}: Pick<CopyPictureProps, "from" | "to" | "state" | "sentence">) {
  const broken = from.broken ? 9 : to.broken ? 31 : null;
  return (
    <span className="lzj-row" data-state={state}>
      {sentence ? <span className="sr-only">{sentence}</span> : null}
      <span className="lzj-row-side" aria-hidden="true">
        <RowGlyph side={from} />
        <span
          className="lzj-row-name"
          data-broken={from.broken ? true : undefined}
        >
          {from.name}
        </span>
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 44 12"
        width={44}
        height={12}
        className="lzj-row-arrow"
      >
        <path className="lzj-row-line" d="M2 6H39" />
        <path className="lzj-row-head" d="M35 2.5 39.5 6 35 9.5" />
        {state === "running" ? (
          <path className="lzj-row-travel" d="M2 6H37" pathLength={1} />
        ) : null}
        {broken === null ? null : (
          <g className="lzj-row-cut">
            <circle cx={broken} cy={6} r={4.5} />
            <path
              d={`M${String(broken - 2)} 4 ${String(broken + 2)} 8M${String(broken + 2)} 4 ${String(broken - 2)} 8`}
            />
          </g>
        )}
      </svg>
      <span className="lzj-row-side" aria-hidden="true">
        <RowGlyph side={to} />
        <span
          className="lzj-row-name"
          data-broken={to.broken ? true : undefined}
        >
          {to.name}
        </span>
      </span>
    </span>
  );
}

// ---- The large picture ------------------------------------------------------------------------

interface Geometry {
  /** The drawing's width. */
  w: number;
  orient: "across" | "down";
}

const ACROSS: Geometry = { w: 420, orient: "across" };
const DOWN: Geometry = { w: 300, orient: "down" };

const PLATE = { w: 64, h: 52 };

const BROKEN_WORD = { gone: "Folder gone", notMounted: "Not mounted" };

/** The side's words under its plate: the name, and the drive or the folder on the computer. */
function SideWords({
  side,
  x,
  y,
}: {
  side: CopyPictureSide;
  x: number;
  y: number;
}) {
  const fresh = side.kind === "new";
  return (
    <>
      <text
        className="lzj-name"
        data-mono={side.kind === "computer" || undefined}
        data-new={fresh || undefined}
        data-broken={side.broken ? true : undefined}
        x={x}
        y={y}
      >
        {side.kind === "computer"
          ? middle(side.name, 20)
          : middle(side.name, 18)}
      </text>
      {side.line ? (
        <text
          className="lzj-fact"
          data-mono={side.kind === "computer" || undefined}
          x={x}
          y={y + 15}
        >
          {middle(side.line, 22)}
        </text>
      ) : null}
    </>
  );
}

function Plate({
  side,
  x,
  y,
}: {
  side: CopyPictureSide;
  x: number;
  y: number;
}) {
  if (side.kind === "computer") {
    return (
      <g className="lf-node" data-state={side.broken ? "off" : "on"}>
        <rect
          className="lf-node-plate"
          x={x - PLATE.w / 2}
          y={y - PLATE.h / 2}
          width={PLATE.w}
          height={PLATE.h}
          rx={10}
        />
        <g className="lf-node-icon">
          <ComputerGlyph x={x - 10} y={y - 10} />
        </g>
      </g>
    );
  }
  return (
    <Node
      x={x}
      y={y}
      w={PLATE.w}
      h={PLATE.h}
      icon="shared-folder"
      state={side.kind === "new" ? "new" : side.broken ? "off" : "on"}
    />
  );
}

/** Files only at one side: standing, struck, or struck once per listed deletion. */
function Files({
  x,
  y,
  count,
  struck,
  words,
  tone,
}: {
  x: number;
  y: number;
  count: number;
  struck: boolean;
  words: readonly [string, string];
  tone: "plain" | "warning";
}) {
  const shown = Math.min(count, 5);
  const more = count - shown;
  const step = 15;
  const width = shown * 12 + (shown - 1) * 3 + (more > 0 ? 22 : 0);
  const left = x - width / 2;
  return (
    <g className="lzj-files" data-tone={tone}>
      {Array.from({ length: shown }, (_, i) => (
        <FileGlyph key={i} x={left + i * step} y={y} struck={struck} />
      ))}
      {more > 0 ? (
        <text className="lzj-files-more" x={left + shown * step + 2} y={y + 11}>
          {`+${String(more)}`}
        </text>
      ) : null}
      <text className="lzj-fact" x={x} y={y + 30}>
        {words[0]}
      </text>
      <text className="lzj-files-word" x={x} y={y + 44}>
        {words[1]}
      </text>
    </g>
  );
}

function Chip({
  x,
  y,
  when,
  state,
}: {
  x: number;
  y: number;
  when: string;
  state: CopyState;
}) {
  const lines = wrap(state === "trial" ? "Trial runs only" : when, 24);
  const running = state === "running";
  const w = Math.max(chipWidth(lines), running ? chipWidth(["Running"]) : 0);
  const h = lines.length === 1 ? 22 : 34;
  const left = x - w / 2;
  const top = y - h / 2;
  return (
    <g className="lzj-chip" data-state={state}>
      <rect
        className="lzj-chip-plate"
        x={left}
        y={top}
        width={w}
        height={h}
        rx={6}
      />
      <g className="lzj-chip-icon">
        {state === "trial" ? (
          <WarnGlyph x={left + 9} y={y - 6} />
        ) : (
          <ClockGlyph x={left + 9} y={y - 6} />
        )}
      </g>
      <g className="lzj-chip-when">
        {lines.map((line, i) => (
          <text
            key={line}
            className="lzj-chip-word"
            x={left + 27}
            y={lines.length === 1 ? y + 4 : y - 2.5 + i * 13}
          >
            {line}
          </text>
        ))}
      </g>
      {running ? (
        <text className="lzj-chip-word lzj-chip-run" x={left + 27} y={y + 4}>
          Running
        </text>
      ) : null}
    </g>
  );
}

/** The connector, its arrowhead and its state, between two points on one axis. */
function Way({
  d,
  head,
  state,
  ready,
}: {
  d: string;
  head: string;
  state: CopyState;
  ready: boolean;
}) {
  const dashed = state === "manual" || state === "trial";
  return (
    <g className="lzj-way" data-state={state} data-ready={ready || undefined}>
      {dashed ? (
        <path className="lzj-line-dashed" d={d} />
      ) : (
        <Line d={d} on={ready} />
      )}
      {state === "pending" ? <path className="lzj-line-pending" d={d} /> : null}
      <path className="lzj-head" d={head} />
    </g>
  );
}

function Large({
  g,
  from,
  to,
  when,
  how,
  state,
  deletes,
  deleteCount,
  removesSource,
}: Omit<CopyPictureProps, "size" | "sentence"> & { g: Geometry }) {
  const ready = from.kind !== "new" && to.kind !== "new";
  const fromNas = from.kind === "folder";
  const toNas = to.kind === "folder";
  const listed = deleteCount !== undefined && deleteCount > 0;
  const struck = deletes && (deleteCount === undefined || listed);
  const destFiles = (y: number, x: number) =>
    to.kind === "new" ? null : (
      <Files
        x={x}
        y={y}
        count={listed ? deleteCount : 2}
        struck={struck}
        tone={struck ? "warning" : "plain"}
        words={[
          "Files only there:",
          deleteCount !== undefined
            ? deleteCount === 0
              ? "none would be deleted"
              : `${String(deleteCount)} would be deleted`
            : deletes
              ? "deleted"
              : "kept",
        ]}
      />
    );
  const sourceFiles = (y: number, x: number) =>
    removesSource ? (
      <Files
        x={x}
        y={y}
        count={2}
        struck
        tone="warning"
        words={["Removed here", "after copying"]}
      />
    ) : null;
  const travel = state === "running";
  const unlinked = state === "unlinked";

  if (g.orient === "across") {
    const srcX = 64;
    const dstX = 356;
    const y = 58;
    const from0 = 104;
    const to0 = 316;
    const chipH = wrap(when, 24).length === 1 ? 22 : 34;
    const filesY = 134;
    const height = removesSource || to.kind !== "new" ? 188 : 130;
    return (
      <svg
        viewBox={`0 0 ${String(g.w)} ${String(height)}`}
        className="lzj-picture lzj-across"
        aria-hidden="true"
      >
        {fromNas ? (
          <text className="lzj-nas" x={srcX} y={16}>
            This NAS
          </text>
        ) : null}
        {toNas ? (
          <text className="lzj-nas" x={dstX} y={16}>
            This NAS
          </text>
        ) : null}
        <Way
          d={`M ${String(from0)} ${String(y)} H ${String(to0)}`}
          head={`M ${String(to0 - 8)} ${String(y - 6)} L ${String(to0)} ${String(y)} L ${String(to0 - 8)} ${String(y + 6)}`}
          state={state}
          ready={ready}
        />
        {travel ? (
          <g className="lzj-travel lzj-travel-across">
            <FileGlyph x={from0} y={y - 7} />
          </g>
        ) : null}
        {unlinked ? (
          <Cut
            at={{ x: 210, y }}
            tone="muted"
            words={["No more copies"]}
            place="above"
          />
        ) : (
          <Chip x={210} y={y} when={when} state={state} />
        )}
        {how && !unlinked ? (
          <text className="lzj-fact" x={210} y={y + chipH / 2 + 15}>
            {how}
          </text>
        ) : null}
        <Plate side={from} x={srcX} y={y} />
        <Plate side={to} x={dstX} y={y} />
        <SideWords side={from} x={srcX} y={106} />
        <SideWords side={to} x={dstX} y={106} />
        {sourceFiles(filesY, srcX)}
        {destFiles(filesY, dstX)}
        {from.broken ? (
          <g className="sh-cut" data-tone="critical">
            <Cut
              at={{ x: from0 + 8, y }}
              tone="critical"
              words={[]}
              place="above"
            />
            <text
              className="sh-cut-word"
              x={from0}
              y={y - 22}
              textAnchor="start"
            >
              {BROKEN_WORD[from.broken]}
            </text>
          </g>
        ) : null}
        {to.broken ? (
          <g className="sh-cut" data-tone="critical">
            <Cut
              at={{ x: to0 - 18, y }}
              tone="critical"
              words={[]}
              place="above"
            />
            <text
              className="sh-cut-word"
              x={to0 - 10}
              y={y - 22}
              textAnchor="end"
            >
              {BROKEN_WORD[to.broken]}
            </text>
          </g>
        ) : null}
      </svg>
    );
  }

  // Down: the source above, the line downward, the destination below.
  const x = 150;
  const srcY = 56;
  let cursor = 119;
  const srcFilesY = cursor + 13;
  if (removesSource) {
    cursor = srcFilesY + 44;
  }
  const ys = cursor + 16;
  const ye = ys + 124;
  const mid = (ys + ye) / 2 - 8;
  const chipH = wrap(when, 24).length === 1 ? 22 : 34;
  const dstY = ye + 34;
  const dstFilesY = dstY + 48 + 15 + 13;
  const height = to.kind === "new" ? dstY + 70 : dstFilesY + 52;
  const howWidth = how ? Math.round(how.length * 5.7 + 12) : 0;
  return (
    <svg
      viewBox={`0 0 ${String(g.w)} ${String(height)}`}
      className="lzj-picture lzj-down"
      aria-hidden="true"
    >
      {fromNas ? (
        <text className="lzj-nas" x={x} y={16}>
          This NAS
        </text>
      ) : null}
      <Way
        d={`M ${String(x)} ${String(ys)} V ${String(ye)}`}
        head={`M ${String(x - 6)} ${String(ye - 8)} L ${String(x)} ${String(ye)} L ${String(x + 6)} ${String(ye - 8)}`}
        state={state}
        ready={ready}
      />
      {travel ? (
        <g className="lzj-travel lzj-travel-down">
          <FileGlyph x={x - 6} y={ys} />
        </g>
      ) : null}
      {unlinked ? (
        <Cut
          at={{ x, y: mid }}
          tone="muted"
          words={["No more copies"]}
          place="right"
        />
      ) : (
        <Chip x={x} y={mid} when={when} state={state} />
      )}
      {how && !unlinked ? (
        <g>
          <rect
            className="lzj-ground"
            x={x - howWidth / 2}
            y={mid + chipH / 2 + 4}
            width={howWidth}
            height={16}
          />
          <text className="lzj-fact" x={x} y={mid + chipH / 2 + 16}>
            {how}
          </text>
        </g>
      ) : null}
      <Plate side={from} x={x} y={srcY} />
      <SideWords side={from} x={x} y={104} />
      {sourceFiles(srcFilesY, x)}
      <Plate side={to} x={x} y={dstY} />
      {toNas ? (
        <text className="lzj-nas lzj-nas-side" x={x + 42} y={dstY + 4}>
          This NAS
        </text>
      ) : null}
      <SideWords side={to} x={x} y={dstY + 48} />
      {destFiles(dstFilesY, x)}
      {from.broken ? (
        <Cut
          at={{ x, y: ys + 12 }}
          tone="critical"
          words={[BROKEN_WORD[from.broken]]}
          place="right"
        />
      ) : null}
      {to.broken ? (
        <Cut
          at={{ x, y: ye - 20 }}
          tone="critical"
          words={[BROKEN_WORD[to.broken]]}
          place="right"
        />
      ) : null}
    </svg>
  );
}

export function CopyPicture(props: CopyPictureProps) {
  if (props.size === "row") {
    return (
      <CopyRow
        from={props.from}
        to={props.to}
        state={props.state}
        sentence={props.sentence}
      />
    );
  }
  return (
    <div className="lzj-copy" data-state={props.state}>
      <Large g={ACROSS} {...props} />
      <Large g={DOWN} {...props} />
    </div>
  );
}

/** No job yet (redesign 7): a ghost folder, the way, a ghost drive. Nothing moves. */
export function GhostCopyPicture() {
  return (
    <svg viewBox="0 0 230 96" className="lzj-ghost" aria-hidden="true">
      <rect
        className="lzj-ghost-plate"
        x={8}
        y={20}
        width={64}
        height={56}
        rx={10}
      />
      <g className="lzj-ghost-icon" transform="translate(30 38)">
        <Icon name="shared-folder" size={20} motion="none" />
      </g>
      <path className="lzj-ghost-line" d="M 80 48 H 146" />
      <path
        className="lzj-ghost-line lzj-ghost-head"
        d="M 140 42 L 147 48 L 140 54"
      />
      <rect
        className="lzj-ghost-plate"
        x={158}
        y={20}
        width={64}
        height={56}
        rx={10}
      />
      <g className="lzj-ghost-icon" transform="translate(180 38)">
        <Icon name="file-system" size={20} motion="none" />
      </g>
    </svg>
  );
}

/** The copy job icon on its plate, before a title. */
export function CopyJobPlate() {
  return (
    <span className="lzp-plate" aria-hidden="true">
      <CopyJobIcon size={24} />
    </span>
  );
}

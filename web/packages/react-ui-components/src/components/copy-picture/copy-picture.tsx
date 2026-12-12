// SPDX-License-Identifier: GPL-3.0-or-later
import { CircleX, Monitor, TriangleAlert } from "lucide-react";
import type * as React from "react";
import { Fragment } from "react";
import { cn } from "../../utils";
import { FlowPicture } from "../flow-picture/flow-picture";
import { Icon } from "../icon/icon";

// What a copy job does (redesign-services 1.2), in the family of the service pages' picture
// (owner, 2026-12-10): the source and the destination joined by a line the files go along, in the
// reading direction and mirrored in right-to-left. It carries no words of its own: every name, the
// schedule and every label come in as props from the app, and are rendered as text (UI-2).
//
//   - `size="row"`: one line for a list, the source, an arrow and the destination. Nothing else.
//   - `size="large"`: a job's page and the add form's rail: the library's FlowPicture, with the words
//     under the line (when it runs), "This NAS" under this NAS's side, and what happens to files
//     that are only at the destination. Narrower than its full width (24rem, so at 390 px) it stacks:
//     the source above, the line downward, the destination below.
//
// States: `on` (waits for its time: at rest nothing moves), `off` (the line dashed), `pending` (saved,
// not applied: the line in the pending stroke) and `running` (a run in this session: the files travel
// along the line until it ends, the only state that loops; visual foundation 7.2). A side that
// cannot be reached cuts the line at its end with the critical mark. Under reduced motion nothing
// moves (css-ui-style src/copy-picture.css). One image to assistive technology, named by `label`.

type CopyPictureState = "on" | "off" | "pending" | "running";

interface CopyPictureSide {
  /** A shared folder on this NAS, or another computer. */
  kind: "folder" | "computer";
  /**
   * The folder's name, or the other computer's host. Text from the backend: rendered as text,
   * isolated (`<bdi>`), and broken only after a dot or a slash when it does not fit.
   */
  name: React.ReactNode;
  /** It cannot be reached (gone, or its file system is not mounted): the line is cut at its end. */
  broken?: boolean;
}

interface CopyPictureOnlyThere {
  /** Files that are only at the destination: kept, or deleted by the job. */
  files: "kept" | "deleted";
  /** The words for it: "Files only there: kept". */
  label: React.ReactNode;
}

interface CopyPictureProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "role"
> {
  size: "row" | "large";
  from: CopyPictureSide;
  to: CopyPictureSide;
  /** Defaults to `on`. */
  state?: CopyPictureState;
  /** The whole picture as one sentence: "Photos is copied to backup.example.org". */
  label: string;
  /** Large: the words under the line, when it runs: "Every Sunday at 01:00", "Off", "Running". */
  when?: React.ReactNode;
  /** Large: the words for a side that cannot be reached, said in place of `when`: "Folder gone". */
  brokenLabel?: React.ReactNode;
  /**
   * Large: the small label under this NAS's side, "This NAS", so the direction reads without knowing
   * push and pull. Shown only when one side is another computer.
   */
  nasLabel?: React.ReactNode;
  /** Large: what happens to files that are only at the destination, under it. */
  onlyThere?: CopyPictureOnlyThere;
}

const sideIcon = (side: Pick<CopyPictureSide, "kind">, size: 16 | 24) =>
  side.kind === "computer" ? (
    <Monitor aria-hidden="true" />
  ) : (
    <Icon name="shared-folder" size={size} motion="none" />
  );

// ---- The row ------------------------------------------------------------------------------------

/** The cut mark on the row's arrow: a ring and a cross, the line stopping short of it. */
function RowCut({ cx }: { cx: number }) {
  return (
    <g data-part="cut" className="stroke-critical-stroke">
      <circle cx={cx} cy={6} r={4} fill="none" strokeWidth={1.5} />
      <path
        d={`M${String(cx - 1.75)} 4.25 ${String(cx + 1.75)} 7.75M${String(cx + 1.75)} 4.25 ${String(cx - 1.75)} 7.75`}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </g>
  );
}

function RowSide({ side }: { side: CopyPictureSide }) {
  return (
    <span data-part="side" className="inline-flex min-w-0 items-center gap-1.5">
      <span className="inline-flex shrink-0 text-muted-foreground [&_svg]:size-4">
        {sideIcon(side, 16)}
      </span>
      <span
        data-part="name"
        className={cn(
          "min-w-0 font-medium [overflow-wrap:anywhere]",
          side.broken ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {breakable(side.name)}
      </span>
    </span>
  );
}

/** Where the line runs between the two ends of the row's arrow, leaving room for a cut. */
function rowLine(from: boolean, to: boolean): string {
  const start = from ? 12.5 : 2;
  return to ? `M${String(start)} 6H26.5M35.5 6H39` : `M${String(start)} 6H39`;
}

function CopyRow({
  from,
  to,
  state,
  label,
  className,
  ...props
}: Omit<
  CopyPictureProps,
  "size" | "when" | "brokenLabel" | "nasLabel" | "onlyThere"
> & {
  state: CopyPictureState;
}) {
  return (
    <div
      data-slot="copy-picture"
      data-size="row"
      data-state={state}
      role="img"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm",
        className,
      )}
      {...props}
    >
      <RowSide side={from} />
      {/* The arrow stays with the destination when the line wraps, so the second line reads "→ to". */}
      <span className="inline-flex min-w-0 items-center gap-2">
        <svg
          aria-hidden="true"
          viewBox="0 0 44 12"
          width={44}
          height={12}
          fill="none"
          className="shrink-0 overflow-visible rtl:-scale-x-100"
        >
          <path
            data-part="line"
            d={rowLine(from.broken === true, to.broken === true)}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeDasharray={
              state === "off"
                ? "3 3.5"
                : state === "pending"
                  ? "4 3"
                  : undefined
            }
            className={
              state === "pending" ? "stroke-pending-stroke" : "stroke-art-line"
            }
          />
          <path
            data-part="head"
            d="M35 2.5 39.5 6 35 9.5"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={
              state === "pending" ? "stroke-pending-stroke" : "stroke-art-line"
            }
          />
          {state === "running" ? (
            <path
              data-part="travel"
              d="M2 6H37"
              pathLength={1}
              strokeWidth={3}
              strokeLinecap="round"
              className="stroke-trace"
            />
          ) : null}
          {from.broken ? <RowCut cx={7.5} /> : null}
          {to.broken ? <RowCut cx={31} /> : null}
        </svg>
        <RowSide side={to} />
      </span>
    </div>
  );
}

// ---- The large picture --------------------------------------------------------------------------

/** What happens to files only at the destination: two small files, standing or struck through. */
function OnlyThere({ onlyThere }: { onlyThere: CopyPictureOnlyThere }) {
  const deleted = onlyThere.files === "deleted";
  return (
    <span
      data-part="only-there"
      data-files={onlyThere.files}
      className={cn(
        "inline-flex items-center gap-1.5 text-caption",
        deleted
          ? "font-semibold text-warning-label"
          : "text-tertiary-foreground",
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 14"
        width={20}
        height={14}
        fill="none"
        strokeWidth={1.4}
        strokeLinejoin="round"
        className={cn(
          "shrink-0",
          deleted ? "stroke-warning-stroke" : "stroke-art-line",
        )}
      >
        <path d="M1.5 1.5h4.5l2 2v9h-6.5z" />
        <path d="M11.5 1.5h4.5l2 2v9h-6.5z" />
        {deleted ? (
          <path
            data-part="strike"
            d="M0.5 12.5 19.5 1.5"
            strokeLinecap="round"
          />
        ) : null}
      </svg>
      {deleted ? (
        <TriangleAlert
          aria-hidden="true"
          className="size-3.5 shrink-0 text-warning-stroke"
        />
      ) : null}
      <span>{onlyThere.label}</span>
    </span>
  );
}

/** The words under the line: when it runs, or why it cannot. */
function JoinWords({
  broken,
  brokenLabel,
  when,
  state,
}: {
  broken: boolean;
  brokenLabel: React.ReactNode;
  when: React.ReactNode;
  state: CopyPictureState;
}) {
  if (broken && brokenLabel) {
    return (
      <span
        data-part="when"
        data-tone="critical"
        className="inline-flex items-center gap-1 font-semibold text-critical-label"
      >
        <CircleX
          aria-hidden="true"
          className="size-3.5 shrink-0 text-critical-stroke"
        />
        {brokenLabel}
      </span>
    );
  }
  if (!when) {
    return null;
  }
  return (
    <span
      data-part="when"
      className={state === "pending" ? "text-pending-label" : undefined}
    >
      {when}
    </span>
  );
}

/**
 * A host name or a path may break after each dot or slash. The large picture's name column is
 * narrow, and "backup.example.org" broken anywhere reads as "backup.exa mple.org". Text stays text.
 * A name given as text is isolated here (`<bdi>`), so a right-to-left name keeps its order.
 */
function breakable(name: React.ReactNode): React.ReactNode {
  if (typeof name !== "string") {
    return name;
  }
  return <bdi dir="auto">{withBreaks(name)}</bdi>;
}

function withBreaks(name: string): React.ReactNode {
  if (!/[./]/u.test(name)) {
    return name;
  }
  // Each part is named by where it starts in the name, which never changes for that name.
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const part of name.split(/(?<=[./])/u)) {
    const start = at;
    at += part.length;
    out.push(
      <Fragment key={start}>
        {part}
        {at < name.length ? <wbr /> : null}
      </Fragment>,
    );
  }
  return out;
}

/** A side's words: its name, and "This NAS" under it when asked. */
function SideWords({
  side,
  nasLabel,
}: {
  side: CopyPictureSide;
  nasLabel: React.ReactNode;
}) {
  return (
    <>
      <span data-part="side-name" className="block">
        {breakable(side.name)}
      </span>
      {nasLabel ? (
        <span
          data-part="nas"
          className="block text-caption font-normal text-tertiary-foreground"
        >
          {nasLabel}
        </span>
      ) : null}
    </>
  );
}

/**
 * The line's look by state, on FlowPicture's own parts: dashed while off, in the pending stroke
 * while not applied. Arbitrary variants, so they sit in the utilities layer with FlowPicture's own
 * classes and win by specificity; no inline style (UI-1).
 */
const LINE_LOOK: Record<CopyPictureState, string> = {
  on: "",
  running: "",
  off: "[&_[data-part=cable]]:h-0 [&_[data-part=cable]]:rounded-none [&_[data-part=cable]]:border-t-[3px] [&_[data-part=cable]]:border-dashed [&_[data-part=cable]]:border-current [&_[data-part=cable]]:bg-transparent",
  pending:
    "[&_[data-part=cable]]:h-0 [&_[data-part=cable]]:rounded-none [&_[data-part=cable]]:border-t-[3px] [&_[data-part=cable]]:border-dashed [&_[data-part=cable]]:border-current [&_[data-part=cable]]:bg-transparent [&_[data-part=link]]:text-pending-stroke",
};

/** The stacked picture's line, downward: dashed while off, pending stroke, cut at a broken end. */
function DownLine({
  state,
  from,
  to,
  ghost,
}: {
  state: CopyPictureState;
  from: boolean;
  to: boolean;
  ghost: boolean;
}) {
  const ink = ghost
    ? "stroke-art-faint"
    : state === "pending"
      ? "stroke-pending-stroke"
      : "stroke-art-line";
  const top = from ? 14 : 3;
  const line = to
    ? `M12 ${String(top)}V36M12 44.5V53`
    : `M12 ${String(top)}V53`;
  return (
    <svg
      viewBox="0 0 24 60"
      width={24}
      height={60}
      fill="none"
      className="shrink-0 overflow-visible"
    >
      <path
        data-part="line"
        d={line}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray={
          ghost
            ? undefined
            : state === "off"
              ? "4 5"
              : state === "pending"
                ? "5 4"
                : undefined
        }
        className={ink}
      />
      <path
        data-part="head"
        d="M7 49 12 55 17 49"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={ink}
      />
      {state === "running" && !ghost ? (
        <path
          data-part="travel"
          d="M12 3V52"
          pathLength={1}
          strokeWidth={4}
          strokeLinecap="round"
          className="stroke-trace"
        />
      ) : null}
      {from ? (
        <g data-part="cut" className="stroke-critical-stroke">
          <circle cx={12} cy={8} r={5} strokeWidth={1.75} />
          <path
            d="M9.75 5.75 14.25 10.25M14.25 5.75 9.75 10.25"
            strokeWidth={1.75}
            strokeLinecap="round"
          />
        </g>
      ) : null}
      {to ? (
        <g data-part="cut" className="stroke-critical-stroke">
          <circle cx={12} cy={40.25} r={4.25} strokeWidth={1.75} />
          <path
            d="M10.25 38.5 13.75 42M13.75 38.5 10.25 42"
            strokeWidth={1.75}
            strokeLinecap="round"
          />
        </g>
      ) : null}
    </svg>
  );
}

function StackSide({
  side,
  nasLabel,
  onlyThere,
  ghost,
}: {
  side: CopyPictureSide;
  nasLabel: React.ReactNode;
  onlyThere?: CopyPictureOnlyThere;
  ghost: boolean;
}) {
  const current = side.kind === "folder" && !side.broken && !ghost;
  return (
    <span data-part="step" className="flex min-w-0 items-center gap-3">
      <span
        data-part="device"
        data-current={current || undefined}
        className={cn(
          "grid size-12 shrink-0 place-items-center [&_svg]:size-11 [&_svg]:[stroke-width:1.25]",
          current ? "text-area" : "text-muted-foreground",
        )}
      >
        {sideIcon(side, 24)}
      </span>
      {ghost ? null : (
        <span className="flex min-w-0 flex-col gap-0.5 text-sm leading-tight font-medium text-muted-foreground [overflow-wrap:anywhere]">
          <SideWords side={side} nasLabel={nasLabel} />
          {onlyThere ? <OnlyThere onlyThere={onlyThere} /> : null}
        </span>
      )}
    </span>
  );
}

function CopyLarge({
  from,
  to,
  state,
  label,
  when,
  brokenLabel,
  nasLabel,
  onlyThere,
  ghost = false,
  className,
  ...props
}: Omit<CopyPictureProps, "size"> & {
  state: CopyPictureState;
  ghost?: boolean;
}) {
  const oneRemote = (from.kind === "computer") !== (to.kind === "computer");
  const nasOf = (side: CopyPictureSide) =>
    oneRemote && side.kind === "folder" ? nasLabel : null;
  const broken = from.broken === true || to.broken === true;
  const join = ghost ? null : (
    <JoinWords
      broken={broken}
      brokenLabel={brokenLabel}
      when={when}
      state={state}
    />
  );
  const live =
    ghost || state === "off" || state === "pending" || broken
      ? false
      : state === "running"
        ? true
        : undefined;
  const step = (side: CopyPictureSide, id: string) => ({
    id,
    icon: sideIcon(side, 24),
    name: ghost ? "" : <SideWords side={side} nasLabel={nasOf(side)} />,
    current: side.kind === "folder" && !side.broken && !ghost,
  });
  return (
    <div
      data-slot="copy-picture"
      data-size="large"
      data-state={ghost ? "ghost" : state}
      role={ghost ? undefined : "img"}
      aria-label={ghost ? undefined : label}
      aria-hidden={ghost ? true : undefined}
      className={cn("@container w-full max-w-96 min-w-0", className)}
      {...props}
    >
      {/* Wide: the cable picture, its marks under the sides. */}
      <div
        data-part="wide"
        aria-hidden="true"
        className={cn(
          "hidden flex-col gap-1 @min-[24rem]:flex",
          ghost ? undefined : LINE_LOOK[state],
        )}
      >
        <FlowPicture
          label=""
          steps={[step(from, "from"), step(to, "to")]}
          joins={[join]}
          carries="files"
          live={live}
        />
        {onlyThere && !ghost ? (
          <span className="flex justify-end">
            <OnlyThere onlyThere={onlyThere} />
          </span>
        ) : null}
      </div>
      {/* Narrow: stacked, the source above, the line downward, the destination below. */}
      <div
        data-part="stack"
        aria-hidden="true"
        className="flex flex-col items-start @min-[24rem]:hidden"
      >
        <StackSide side={from} nasLabel={nasOf(from)} ghost={ghost} />
        <span className="flex min-w-0 items-center gap-3 ps-3">
          <DownLine
            state={state}
            from={from.broken === true}
            to={to.broken === true}
            ghost={ghost}
          />
          {join ? (
            <span className="text-caption leading-tight text-tertiary-foreground">
              {join}
            </span>
          ) : null}
        </span>
        <StackSide
          side={to}
          nasLabel={nasOf(to)}
          onlyThere={onlyThere}
          ghost={ghost}
        />
      </div>
    </div>
  );
}

/** What a copy job does: its source, the way the files go and its destination. */
function CopyPicture({
  size,
  state = "on",
  when,
  brokenLabel,
  nasLabel,
  onlyThere,
  ...props
}: CopyPictureProps) {
  if (size === "row") {
    return <CopyRow state={state} {...props} />;
  }
  return (
    <CopyLarge
      state={state}
      when={when}
      brokenLabel={brokenLabel}
      nasLabel={nasLabel}
      onlyThere={onlyThere}
      {...props}
    />
  );
}

/**
 * No job yet: two faint shared folders and a still line, with no words. Decorative: the words beside
 * it say what is missing.
 */
function CopyGhostPicture({
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "role">) {
  return (
    <CopyLarge
      ghost
      state="off"
      label=""
      from={{ kind: "folder", name: "" }}
      to={{ kind: "folder", name: "" }}
      className={className}
      {...props}
    />
  );
}

export { CopyGhostPicture, CopyPicture };
export type {
  CopyPictureOnlyThere,
  CopyPictureProps,
  CopyPictureSide,
  CopyPictureState,
};

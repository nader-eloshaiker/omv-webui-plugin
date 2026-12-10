// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: CopyPicture, what a copy job does (docs/design/redesign-services.md 1.2), drawn in the
// family of the service pages' picture (owner, 2026-12-10): the library's FlowPicture, standing on the
// page with no plate. The source and the destination are joined by a cable, and the word under the
// cable says when the job runs. Packets travel the cable only while a run is going (a state that
// holds loops); at any other time the picture is still. The picture keeps only what matters: the two
// sides, when, and a warning mark under a side whose files the job deletes. How it signs in and the
// paths stay on the page, not on the picture.
//
// `size="row"` is the list's one line (source, arrow, destination). `size="large"` is a job's page,
// the add form's rail and the dialogs. JSX from props, never an SVG string (UI-2); every colour is a
// token through a class in jobs.css or the library (UI-1). The large picture is one image to
// assistive technology, named by a sentence built from the same facts. Development only (UI-11).
import { FlowPicture, Icon } from "@atrium-ui/react-ui-components";
import { CircleX, Monitor, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export interface CopyPictureSide {
  /** `new`: not chosen yet in the add form; its words are the placeholder. */
  kind: "folder" | "computer" | "new";
  /** A folder's name, the other computer's host, or the placeholder. */
  name: string;
  broken?: "gone" | "notMounted";
}

/**
 * `on` copies on its schedule; `manual` only when started here; `trial` trial runs only; `pending`
 * saved and not applied (its schedule in the pending ink); `running` a run in this session (the only state that moves); `unlinked`
 * the delete dialog's picture, both ends kept and nothing between them.
 */
export type CopyState =
  "on" | "manual" | "trial" | "pending" | "running" | "unlinked";

export interface CopyPictureProps {
  size: "row" | "large";
  from: CopyPictureSide;
  to: CopyPictureSide;
  /** Services 0.7's words: "Every Sunday at 01:00", "Only when started here". */
  when: string;
  state: CopyState;
  deletes: boolean;
  /** After a trial: how many files it listed for deletion. */
  deleteCount?: number;
  removesSource?: boolean;
  /** The direction in words, for screen readers. */
  sentence?: string;
}

const BROKEN_WORD = { gone: "Folder gone", notMounted: "Not mounted" };

// ---- The row (the list) -----------------------------------------------------------------------

function RowGlyph({ side }: { side: CopyPictureSide }) {
  return (
    <span className="lzj-row-glyph">
      {side.kind === "computer" ? (
        <Monitor className="size-4" />
      ) : (
        <Icon name="shared-folder" size={16} motion="none" />
      )}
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

// ---- The large picture --------------------------------------------------------------------------

/** A host breaks after its dots, never inside a word: "backup." "example." "org". */
function hostName(host: string): ReactNode {
  const parts = host.split(".");
  return parts.map((part, i) => (
    <span key={`${String(i)}-${part}`}>
      {part}
      {i < parts.length - 1 ? (
        <>
          .<wbr />
        </>
      ) : null}
    </span>
  ));
}

function step(side: CopyPictureSide, id: string) {
  return {
    id,
    icon:
      side.kind === "computer" ? (
        <Monitor />
      ) : (
        <Icon name="shared-folder" size={24} motion="none" />
      ),
    name: side.kind === "computer" ? hostName(side.name) : side.name,
    // The folder on this NAS is the thing the page is about, in the area's colour.
    current: side.kind === "folder" && !side.broken,
  };
}

/** The words under the cable: when it runs, or the one thing that stops it. */
function JoinWords({
  state,
  when,
  broken,
}: {
  state: CopyState;
  when: string;
  broken?: "gone" | "notMounted";
}) {
  if (broken) {
    return (
      <span className="lzj-join" data-tone="critical">
        <CircleX aria-hidden="true" />
        {BROKEN_WORD[broken]}
      </span>
    );
  }
  switch (state) {
    case "running":
      return <span className="lzj-join">Copying now</span>;
    case "trial":
      return (
        <span className="lzj-join" data-tone="warning">
          <TriangleAlert aria-hidden="true" />
          Trial runs only
        </span>
      );
    case "pending":
      // The schedule it will have, in the pending ink: the status beside the picture says "Not
      // applied yet", so the cable does not say it again.
      return <span className="lzj-join lzs-pending">{when}</span>;
    case "unlinked":
      return <span className="lzj-join">No more copies</span>;
    default:
      return <span className="lzj-join">{when}</span>;
  }
}

/** What the picture says, as one sentence for assistive technology. */
function labelOf(p: CopyPictureProps, deletesWord: string | null): string {
  const base =
    p.sentence ?? `${p.from.name} is copied to ${p.to.name}, ${p.when}`;
  const now =
    p.state === "running"
      ? "Copying now."
      : p.state === "trial"
        ? "Trial runs only."
        : p.state === "pending"
          ? "Not applied yet."
          : p.state === "unlinked"
            ? "No more copies."
            : `${p.when}.`;
  return [
    base.replace(/\.?$/u, "."),
    now,
    deletesWord ? `${deletesWord}.` : "",
    p.removesSource ? "Removes the copied files from the source." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function Large(p: CopyPictureProps) {
  const listed = p.deleteCount;
  const deletesWord =
    listed !== undefined
      ? listed === 0
        ? null
        : `${String(listed)} would be deleted there`
      : p.deletes && p.state !== "unlinked"
        ? "Deletes files there"
        : null;
  const marks = deletesWord !== null || p.removesSource === true;
  return (
    <div className="lzj-copy" data-state={p.state}>
      <FlowPicture
        label={labelOf(p, deletesWord)}
        steps={[step(p.from, "from"), step(p.to, "to")]}
        joins={[
          <JoinWords
            key="when"
            state={p.state}
            when={p.when}
            broken={p.from.broken ?? p.to.broken}
          />,
        ]}
        carries="files"
        // Running loops; a job that is on and waiting for its time reads as ready (one packet as
        // the picture arrives), never as off; not applied yet or unlinked lies still.
        live={
          p.state === "running"
            ? true
            : p.state === "pending" || p.state === "unlinked"
              ? false
              : undefined
        }
      />
      {marks ? (
        <div className="lzj-marks" aria-hidden="true">
          {p.removesSource ? (
            <span className="lzj-mark" data-end="start">
              <TriangleAlert />
              Removes files here
            </span>
          ) : null}
          {deletesWord ? (
            <span className="lzj-mark" data-end="end">
              <TriangleAlert />
              {deletesWord}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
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
  return <Large {...props} />;
}

/** No job yet: two faint folders and a still cable. Decorative; the words beside it say it. */
export function EmptyCopyPicture() {
  return (
    <div className="lzj-copy lzj-empty-picture" aria-hidden="true">
      <FlowPicture
        label=""
        steps={[
          {
            id: "from",
            icon: <Icon name="shared-folder" size={24} motion="none" />,
            name: "",
          },
          {
            id: "to",
            icon: <Icon name="shared-folder" size={24} motion="none" />,
            name: "",
          },
        ]}
        live={false}
      />
    </div>
  );
}

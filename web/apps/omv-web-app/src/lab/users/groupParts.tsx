// SPDX-License-Identifier: GPL-3.0-or-later
// Pieces the group and home folder prototypes share (redesign-users 5 to 8). Development only
// (UI-11): every button only changes the page's state or shows a note; nothing is read or written
// (UI-4). Layout lives in groups.css and the ZFS and shares prototypes' stylesheets, since the lab's
// files are not a Tailwind source.
import { Button, Switch } from "@omv-webui/react-ui-components";
import { type ReactNode, useId } from "react";
import { initials, READ_AT } from "./groupData.ts";

export type Note = (text: string) => void;

/** "Read at" and Refresh, beside a list's summary or under a page's answer. */
export function ReadAt({ what, onNote }: { what: string; onNote: Note }) {
  return (
    <p className="lzp-read-at">
      <span>Read at {READ_AT}.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onNote(`Reads ${what} again.`);
        }}
      >
        Refresh
      </Button>
    </p>
  );
}

/** Up to `most` round avatars, overlapping, then "+2". Decorative: the names are said beside them. */
export function AvatarStack({
  names,
  most = 4,
}: {
  names: readonly string[];
  most?: number;
}) {
  const shown = names.slice(0, most);
  const extra = names.length - shown.length;
  return (
    <span className="lg-stack" aria-hidden="true">
      {shown.map((n) => (
        <span key={n} className="lg-stack-avatar">
          {initials(n)}
        </span>
      ))}
      {extra > 0 ? (
        <span className="lg-stack-avatar" data-more>
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

/** A section heading's pending mark: saved, and waiting for Apply. */
export function PendingMark() {
  return <span className="lzs-pending lzs-heading-mark">Not applied yet</span>;
}

export interface SwitchRow {
  id: string;
  name: string;
  line?: ReactNode;
  on: boolean;
  /** The signed-in person: "You" after the name, as on the Users list. */
  you?: boolean;
  /** The saved state: the row is changed while `on` differs from it. */
  initial: boolean;
  /** Why it cannot be changed here: the switch stays focusable, its reason is said. */
  unavailable?: ReactNode;
}

/**
 * People as rows with one switch each (redesign-users 6.2, rethink 3.11): the avatar, the name, one
 * line, and a switch named for what it does ("In family"). A changed row says "Changed" beside the
 * name, as the people picker's rows do, so the choices stay in line down the list.
 */
export function SwitchRows({
  label,
  rows,
  switchLabel,
  rowLabel,
  onChange,
}: {
  label: string;
  rows: readonly SwitchRow[];
  /** The switch's words beside it: "In family". */
  switchLabel: string;
  /** Each switch's name: (name) => "alex is in family". */
  rowLabel: (name: string) => string;
  onChange: (id: string, on: boolean) => void;
}) {
  return (
    <ul className="lg-rows" aria-label={label}>
      {rows.map((row) => (
        <SwitchRowItem
          key={row.id}
          row={row}
          switchLabel={switchLabel}
          rowLabel={rowLabel}
          onChange={onChange}
        />
      ))}
    </ul>
  );
}

function SwitchRowItem({
  row,
  switchLabel,
  rowLabel,
  onChange,
}: {
  row: SwitchRow;
  switchLabel: string;
  rowLabel: (name: string) => string;
  onChange: (id: string, on: boolean) => void;
}) {
  const id = useId();
  const changed = row.on !== row.initial;
  const described = [
    row.line ? `${id}-line` : "",
    row.unavailable ? `${id}-why` : "",
    changed ? `${id}-changed` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <li
      className="lg-row"
      data-changed={changed || undefined}
      data-off={!row.on || undefined}
    >
      <span className="lg-row-avatar" aria-hidden="true">
        {initials(row.name)}
      </span>
      <span className="lg-row-words">
        <span className="lg-row-head">
          <span className="lg-row-name" dir="auto">
            {row.name}
          </span>
          {row.you ? <span className="lg-row-you">You</span> : null}
          {changed ? (
            <span id={`${id}-changed`} className="lg-row-changed">
              Changed
            </span>
          ) : null}
        </span>
        {row.line ? (
          <span id={`${id}-line`} className="lg-row-line">
            {row.line}
          </span>
        ) : null}
        {row.unavailable ? (
          <span id={`${id}-why`} className="lg-row-why">
            {row.unavailable}
          </span>
        ) : null}
      </span>
      <span className="lg-row-switch">
        <Switch
          checked={row.on}
          aria-label={rowLabel(row.name)}
          aria-describedby={described || undefined}
          aria-disabled={row.unavailable ? true : undefined}
          onCheckedChange={(on) => {
            if (!row.unavailable) {
              onChange(row.id, on);
            }
          }}
        />
        <span aria-hidden="true">{switchLabel}</span>
      </span>
    </li>
  );
}

/** A delete or turn-off row (the shares page's form): its icon, title, sentence, blocker and button. */
export function ActRow({
  icon,
  title,
  line,
  blocked,
  button,
  onPress,
  warn,
}: {
  icon: ReactNode;
  title: string;
  line: ReactNode;
  blocked?: string | null;
  button: string;
  onPress: () => void;
  warn?: boolean;
}) {
  const whyId = useId();
  return (
    <div className="lzs-gone-row" data-warn={warn || undefined}>
      <span className="lzs-gone-icon">{icon}</span>
      <span>
        <span className="lzs-gone-title">{title}</span>
        <p className="lzs-gone-line">{line}</p>
        {blocked ? (
          <p id={whyId} className="lzs-blocked">
            {blocked}
          </p>
        ) : null}
      </span>
      <Button
        variant="neutral"
        aria-disabled={blocked ? true : undefined}
        aria-describedby={blocked ? whyId : undefined}
        onClick={() => {
          if (!blocked) {
            onPress();
          }
        }}
      >
        {button}
      </Button>
    </div>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import {
  PickerMarkView,
  PickerName,
  type PickerMark,
  type PickerNameLink,
} from "../people-picker/picker-parts";
import {
  hasContent,
  PICKER_LIST_CLASS,
  pickerRowClass,
} from "../people-picker/picker-row";
import { Switch } from "../switch/switch";

/** What leads a row: a person's initials in a round avatar, or an icon of the set on its plate. */
type SwitchPickerMark = PickerMark;

/**
 * One item with one switch. Its name may be a link to its page (a group's name on a person's page):
 * `href`, or `render` with the router's link element. Without either it is text.
 */
interface SwitchPickerRow extends PickerNameLink {
  /** Stable and unique across the picker: "family", "alex". */
  id: string;
  /** From the backend, shown in its own direction and never cut short: "family", "alex". */
  name: string;
  /** After the name, in the secondary ink: "You" for the signed-in person. */
  nameNote?: React.ReactNode;
  /** One line under the name: what a group opens ("Opens Photos and Music"), a person's description. */
  line?: React.ReactNode;
  /** `{ icon: "group" }` for a group; `{ initials: "al" }` for a person. */
  mark: SwitchPickerMark;
  /** On now, saved or changed here. */
  checked: boolean;
  /** The saved state. The row is changed while `checked` differs from it, unless `changed` is given. */
  initialChecked?: boolean;
  /** Whether the row is changed, when the app decides it rather than `initialChecked`. */
  changed?: boolean;
  /**
   * Why this row cannot be changed here ("This is alex's main group, set outside this interface."):
   * shown under its line and given as the switch's description. The switch stays focusable
   * (`aria-disabled`), so the reason is heard when it is reached, and pressing it changes nothing.
   */
  unavailableReason?: React.ReactNode;
}

interface SwitchPickerProps extends Omit<
  React.ComponentProps<"ul">,
  "children" | "onChange" | "aria-label"
> {
  /** The list's name: "Groups alex is in", "Who is in family". */
  "aria-label": string;
  /** In the order the app gives (natural order of name). */
  rows: readonly SwitchPickerRow[];
  /** One row's switch changed. A change, not a save. */
  onChange: (id: string, checked: boolean) => void;
  /** The words beside each switch, named for what it does: (name) => "In family". */
  switchLabel: (name: string) => string;
  /**
   * Each switch's accessible name, when the words beside it do not tell the rows apart (people on a
   * group's page all say "In family"). It starts with those words (WCAG 2.5.3):
   * (name) => "In family: alex". Without it the switch is named by the words beside it.
   */
  rowLabel?: (name: string) => string;
  /** The neutral word beside a changed row's name: "Changed". */
  changedLabel: React.ReactNode;
  /** The choice is refused: the list's rules in the critical stroke. */
  invalid?: boolean;
}

function isChanged(row: SwitchPickerRow) {
  return (
    row.changed ??
    (row.initialChecked !== undefined && row.initialChecked !== row.checked)
  );
}

function SwitchRow({
  row,
  switchLabel,
  rowLabel,
  changedLabel,
  onChange,
}: {
  row: SwitchPickerRow;
  switchLabel: (name: string) => string;
  rowLabel?: (name: string) => string;
  changedLabel: React.ReactNode;
  onChange: (id: string, checked: boolean) => void;
}) {
  const id = React.useId();
  const lineId = `${id}-line`;
  const reasonId = `${id}-reason`;
  const changedId = `${id}-changed`;
  const changed = isChanged(row);
  const unavailable = hasContent(row.unavailableReason);
  const hasLine = hasContent(row.line);
  const describedBy =
    [
      hasLine ? lineId : null,
      unavailable ? reasonId : null,
      changed ? changedId : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <li
      data-slot="switch-picker-row"
      data-row=""
      data-changed={changed || undefined}
      data-checked={row.checked || undefined}
      data-unavailable={unavailable || undefined}
      className={pickerRowClass(changed)}
    >
      <PickerMarkView mark={row.mark} />
      <span className="flex min-w-0 flex-col">
        {/* The word "Changed" beside the name, so the switches stay in line down the list. */}
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <PickerName
            name={row.name}
            link={row}
            muted={!row.checked}
            slot="switch-picker-name"
          />
          {hasContent(row.nameNote) ? (
            <span className="text-sm text-muted-foreground">
              {row.nameNote}
            </span>
          ) : null}
          {changed ? (
            <span
              id={changedId}
              data-slot="switch-picker-changed"
              className="text-sm font-medium text-muted-foreground"
            >
              {changedLabel}
            </span>
          ) : null}
        </span>
        {hasLine ? (
          <span
            id={lineId}
            className="text-sm [overflow-wrap:anywhere] text-muted-foreground"
          >
            {row.line}
          </span>
        ) : null}
        {unavailable ? (
          <span id={reasonId} className="text-sm text-foreground">
            {row.unavailableReason}
          </span>
        ) : null}
      </span>
      {/* The words name the switch, and pressing them presses it. */}
      <label
        data-slot="row-control"
        className="flex min-h-control-sm cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-foreground @max-[32.5rem]:col-start-2 has-aria-disabled:cursor-not-allowed"
      >
        <Switch
          checked={row.checked}
          aria-label={rowLabel?.(row.name)}
          aria-describedby={describedBy}
          aria-disabled={unavailable || undefined}
          onCheckedChange={(checked) => {
            if (!unavailable && checked !== row.checked) {
              onChange(row.id, checked);
            }
          }}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        />
        <span dir="auto">{switchLabel(row.name)}</span>
      </label>
    </li>
  );
}

/**
 * Items as rows with one switch each (redesign-users 3.4 and 6.2, rethink 3.11): the groups on a
 * person's page ("In family"), the people on a group's page. Each row has its icon or initials, the
 * name (text, or a link to its page), one line under it and the switch with its words; a changed row
 * shows the word "Changed" and the control edge, as the people picker's rows do. A row that cannot be
 * changed says why and keeps its switch focusable.
 *
 * Controlled: the app holds every row's state and saves; every word comes in through props. For many
 * rows with a search and a "Show" filter, the app filters `rows` above it.
 */
function SwitchPicker({
  "aria-label": ariaLabel,
  rows,
  onChange,
  switchLabel,
  rowLabel,
  changedLabel,
  invalid = false,
  className,
  ...props
}: SwitchPickerProps) {
  return (
    <ul
      data-slot="switch-picker"
      data-invalid={invalid || undefined}
      aria-label={ariaLabel}
      className={cn(PICKER_LIST_CLASS, className)}
      {...props}
    >
      {rows.map((row) => (
        <SwitchRow
          key={row.id}
          row={row}
          switchLabel={switchLabel}
          rowLabel={rowLabel}
          changedLabel={changedLabel}
          onChange={onChange}
        />
      ))}
    </ul>
  );
}

export { SwitchPicker };
export type { SwitchPickerMark, SwitchPickerProps, SwitchPickerRow };

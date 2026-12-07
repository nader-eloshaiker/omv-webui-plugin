// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import {
  SegmentedChoice,
  type SegmentedChoiceOption,
} from "../segmented-choice/segmented-choice";
import {
  PickerMarkView,
  PickerName,
  type PickerMark,
  type PickerNameLink,
} from "./picker-parts";
import { hasContent, PICKER_LIST_CLASS, pickerRowClass } from "./picker-row";

/** What leads a row: a person's initials in a round avatar, or an icon of the set on its plate. */
type PeoplePickerMark = PickerMark;

/**
 * A row's name may be a link to its page (a folder's name in a person's access rows, redesign-users
 * 3.3): `href`, or `render` with the router's link element. Without either it is text.
 */
interface PeoplePickerRow<V extends string = string> extends PickerNameLink {
  /** Stable and unique across the picker: "group:family", "user:alex". */
  id: string;
  /** From the backend, shown in its own direction and never cut short: "alex", "family". */
  name: string;
  /**
   * One line under the name: who is in a group ("family: alex, sam, robin"), a person's description,
   * or what reaches them another way ("Also gets Read and change through family").
   */
  line?: React.ReactNode;
  /** `{ initials: "al" }` for a person; `{ icon: "group" }` for a group. */
  mark: PeoplePickerMark;
  /** The value shown now, saved or changed here. */
  value: V;
  /** The saved value. The row is changed while `value` differs from it, unless `changed` is given. */
  initialValue?: V;
  /** Whether the row is changed, when the app decides it rather than `initialValue`. */
  changed?: boolean;
  /**
   * The values this row offers, in the order of `options`, when not the picker's `normalValues`: a
   * value that can be kept but not chosen anew (Blocked) is offered only on a row that holds it.
   */
  allowedValues?: readonly V[];
  /** Why this row cannot be changed now ("Saving…"): shown under its line, and its choice unavailable. */
  unavailableReason?: React.ReactNode;
}

interface PeoplePickerProps<V extends string = string> extends Omit<
  React.ComponentProps<"ul">,
  "children" | "onChange" | "aria-label"
> {
  /** The list's name: "People and groups". */
  "aria-label": string;
  /** Every value the picker knows, with its words, in the order they are drawn. */
  options: readonly SegmentedChoiceOption<V>[];
  /** The values offered on every row. Defaults to every value of `options`. */
  normalValues?: readonly V[];
  /**
   * The values that count as having access. A row holding any other value has its name in the
   * secondary ink. Without it every name is in the body ink.
   */
  accessValues?: readonly V[];
  /** In the order the app gives: groups first, then people, each by name. */
  rows: readonly PeoplePickerRow<V>[];
  /** One row's choice changed. A change, not a save. */
  onChange: (id: string, value: V) => void;
  /** Each row's choice is named by this: (name) => "Access for alex". */
  rowLabel: (name: string) => string;
  /** The neutral word beside a changed row's name: "Changed". */
  changedLabel: React.ReactNode;
  /**
   * The values the keys 1, 2, 3… choose on a focused row, in order. Defaults to `normalValues`. A key
   * whose value the row does not offer does nothing.
   */
  keyValues?: readonly V[];
  /** Who can open it is refused (nobody chosen while shared): the list's rules in the critical stroke. */
  invalid?: boolean;
}

function isChanged<V extends string>(row: PeoplePickerRow<V>) {
  return (
    row.changed ??
    (row.initialValue !== undefined && row.initialValue !== row.value)
  );
}

interface PickerRowProps<V extends string> {
  row: PeoplePickerRow<V>;
  options: readonly SegmentedChoiceOption<V>[];
  allowed: readonly V[];
  keyValues: readonly V[];
  withAccess: boolean;
  rowLabel: (name: string) => string;
  changedLabel: React.ReactNode;
  onChange: (id: string, value: V) => void;
}

function PickerRow<V extends string>({
  row,
  options,
  allowed,
  keyValues,
  withAccess,
  rowLabel,
  changedLabel,
  onChange,
}: PickerRowProps<V>) {
  const id = React.useId();
  const lineId = `${id}-line`;
  const reasonId = `${id}-reason`;
  const changedId = `${id}-changed`;
  const changed = isChanged(row);
  const unavailable = hasContent(row.unavailableReason);
  const hasLine = hasContent(row.line);
  const rowOptions = options.filter((option) => allowed.includes(option.value));
  // The keys this row answers: the n-th of `keyValues`, when the row offers that value.
  const keys = keyValues
    .map((value, i) => (allowed.includes(value) ? String(i + 1) : null))
    .filter((key): key is string => key !== null && Number(key) <= 9);
  const describedBy =
    [
      hasLine ? lineId : null,
      unavailable ? reasonId : null,
      changed ? changedId : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      unavailable ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !/^[1-9]$/u.test(event.key)
    ) {
      return;
    }
    const value = keyValues[Number(event.key) - 1];
    if (value === undefined || !allowed.includes(value)) {
      return;
    }
    event.preventDefault();
    if (value !== row.value) {
      onChange(row.id, value);
    }
  };

  return (
    <li
      data-slot="people-picker-row"
      data-row=""
      data-changed={changed || undefined}
      data-unavailable={unavailable || undefined}
      className={pickerRowClass(changed)}
    >
      <PickerMarkView mark={row.mark} />
      <span className="flex min-w-0 flex-col">
        {/* The word "Changed" beside the name, so the choices stay in line down the list. */}
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <PickerName
            name={row.name}
            link={row}
            muted={!withAccess}
            slot="people-picker-name"
          />
          {changed ? (
            <span
              id={changedId}
              data-slot="people-picker-changed"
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
      <div
        data-slot="row-control"
        className="flex min-w-0 @max-[32.5rem]:col-span-full"
      >
        <SegmentedChoice<V>
          size="sm"
          options={rowOptions}
          value={row.value}
          onValueChange={(value) => {
            onChange(row.id, value);
          }}
          onKeyDown={onKeyDown}
          aria-label={rowLabel(row.name)}
          aria-describedby={describedBy}
          aria-keyshortcuts={
            keys.length > 0 && !unavailable ? keys.join(" ") : undefined
          }
          disabled={unavailable}
          className="min-w-0 flex-1"
        />
      </div>
    </li>
  );
}

/**
 * Who can open it, as rows (redesign-shares 3.3): groups first, each saying who is in it, then people,
 * each with an avatar, the name (text, or a link to its page with `href` or `render`), one line and
 * one segmented choice of access. Blocked is offered only
 * on a row that holds it (`allowedValues`). A changed row shows the word "Changed" and the control
 * edge. Keys 1, 2, 3 on a focused row choose the first, second and third of `keyValues`.
 *
 * Controlled: the app holds every row's value and saves; every word comes in through props. For many
 * people and groups, with search and "Set all shown to", use `AccessGrid`.
 */
function PeoplePicker<V extends string = string>({
  "aria-label": ariaLabel,
  options,
  normalValues,
  accessValues,
  rows,
  onChange,
  rowLabel,
  changedLabel,
  keyValues,
  invalid = false,
  className,
  ...props
}: PeoplePickerProps<V>) {
  const normal = normalValues ?? options.map((option) => option.value);
  const keys = keyValues ?? normal;
  return (
    <ul
      data-slot="people-picker"
      data-invalid={invalid || undefined}
      aria-label={ariaLabel}
      className={cn(PICKER_LIST_CLASS, className)}
      {...props}
    >
      {rows.map((row) => (
        <PickerRow<V>
          key={row.id}
          row={row}
          options={options}
          allowed={row.allowedValues ?? normal}
          keyValues={keys}
          withAccess={
            accessValues === undefined || accessValues.includes(row.value)
          }
          rowLabel={rowLabel}
          changedLabel={changedLabel}
          onChange={onChange}
        />
      ))}
    </ul>
  );
}

export { PeoplePicker };
export type { PeoplePickerMark, PeoplePickerProps, PeoplePickerRow };

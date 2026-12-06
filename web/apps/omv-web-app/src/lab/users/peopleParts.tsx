// SPDX-License-Identifier: GPL-3.0-or-later
// Parts the person's page and Add a person share (docs/design/redesign-users.md 3.4, 4): the group
// choices as rows, each saying what the group opens, with one switch "In family". A changed row shows
// the word "Changed" and the control edge, as the people picker's rows do. Development only (UI-11).
import { Icon, Switch } from "@omv-webui/react-ui-components";
import { useId } from "react";
import "./people.css";

export interface GroupSwitchRow {
  name: string;
  /** "Opens Photos and Music", "Opens no shared folder yet". */
  line: string;
  on: boolean;
  /** The saved value; the row is changed while `on` differs. Left out in the add form. */
  saved?: boolean;
}

function Row({
  row,
  onChange,
  onOpen,
}: {
  row: GroupSwitchRow;
  onChange: (on: boolean) => void;
  onOpen?: () => void;
}) {
  const id = useId();
  const changed = row.saved !== undefined && row.saved !== row.on;
  return (
    <li className="pg-row" data-changed={changed || undefined}>
      <span className="pg-mark" aria-hidden="true">
        <Icon name="group" size={20} motion="none" />
      </span>
      <span className="pg-words">
        <span className="pg-name-line">
          {onOpen ? (
            <button type="button" className="pg-name pg-link" onClick={onOpen}>
              {row.name}
            </button>
          ) : (
            <span className="pg-name">{row.name}</span>
          )}
          {changed ? (
            <span id={`${id}-changed`} className="pg-changed">
              Changed
            </span>
          ) : null}
        </span>
        <span id={`${id}-line`} className="pg-line">
          {row.line}
        </span>
      </span>
      <label className="pg-switch">
        <Switch
          checked={row.on}
          onCheckedChange={onChange}
          aria-describedby={changed ? `${id}-line ${id}-changed` : `${id}-line`}
        />
        <span>In {row.name}</span>
      </label>
    </li>
  );
}

export function GroupSwitchRows({
  label,
  rows,
  onChange,
  onOpen,
}: {
  label: string;
  rows: readonly GroupSwitchRow[];
  onChange: (group: string, on: boolean) => void;
  onOpen?: (group: string) => void;
}) {
  return (
    <ul className="pg-rows" aria-label={label}>
      {rows.map((row) => (
        <Row
          key={row.name}
          row={row}
          onChange={(on) => {
            onChange(row.name, on);
          }}
          onOpen={
            onOpen
              ? () => {
                  onOpen(row.name);
                }
              : undefined
          }
        />
      ))}
    </ul>
  );
}

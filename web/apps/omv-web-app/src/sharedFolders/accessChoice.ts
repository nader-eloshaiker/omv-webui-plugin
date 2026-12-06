// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" as three cards and the rows under them (redesign-shares 3.3, 4): what each card
// sets the rows to, which card a set of rows matches, and the rows' values as the access grid's
// choices. Pure, for the add form now and the folder page when it adopts ShareAccessChoice.
//
// The cards set the people's rows; group rows start at No access under every card:
// - "Everyone here can read and change files": every person at Read and change;
// - "Everyone can read; some can change": every person at Read only, the reader raises some;
// - "Only the people I choose": nobody, the reader chooses.
// The rows are what is saved (0.4's mapping: No access is no entry). The web administrator's row is
// never counted or set (OMV refuses it, accessModel).
import {
  givesAccess,
  type Access,
  type AccessModel,
  type AccessRow,
  type Choices,
} from "./accessModel.ts";

export type WhoPreset = "everyone" | "readSome" | "chosen";

export const WHO_PRESETS = ["everyone", "readSome", "chosen"] as const;

/** At most this many people open the form at "Everyone here can read and change files" (rethink 3.4). */
export const EVERYONE_UP_TO = 10;

/** More people and groups than this open the rows as the table (3.3). */
export const TABLE_FROM = 12;

/** The people who may be given access: the person rows, without the web administrator's. */
export const peopleRows = (model: AccessModel): AccessRow[] =>
  model.rows.filter((r) => r.kind === "user" && !r.admin);

/** The card the form opens at: everyone with ten people or fewer, otherwise nobody chosen. */
export const defaultWho = (model: AccessModel): WhoPreset =>
  peopleRows(model).length <= EVERYONE_UP_TO ? "everyone" : "chosen";

/** Whether the rows open as the table rather than the picker. */
export const opensAsTable = (model: AccessModel): boolean =>
  model.rows.filter((r) => !r.admin).length > TABLE_FROM;

/** What a card sets a row to. */
export function presetValue(who: WhoPreset, row: AccessRow): Access {
  if (row.kind !== "user" || row.admin) {
    return "none";
  }
  return who === "everyone" ? "rw" : who === "readSome" ? "ro" : "none";
}

/** A row's value: the reader's own choice, else what the card sets. */
export const rowValue = (
  who: WhoPreset,
  picked: Readonly<Record<string, Access>>,
  row: AccessRow,
): Access => picked[row.id] ?? presetValue(who, row);

/**
 * The rows as the access grid's choices for a new folder (nothing stored): every row that gives
 * access or is Blocked; a row at No access has no choice, so it holds its stored "none".
 */
export function choicesOf(
  model: AccessModel,
  who: WhoPreset,
  picked: Readonly<Record<string, Access>>,
): Record<string, Access> {
  const out: Record<string, Access> = {};
  for (const row of model.rows) {
    if (row.admin) {
      continue;
    }
    const value = rowValue(who, picked, row);
    if (value !== row.stored) {
      out[row.id] = value;
    }
  }
  return out;
}

/**
 * The reader's own choices once the grid changed them: every row's value as the grid now shows it,
 * so the card's base no longer matters.
 */
export function pickedFromGrid(
  model: AccessModel,
  choices: Choices,
): Record<string, Access> {
  const out: Record<string, Access> = {};
  for (const row of model.rows) {
    if (!row.admin) {
      out[row.id] = choices[row.id] ?? row.stored;
    }
  }
  return out;
}

/**
 * The card after the reader changed a row: "Everyone here" stays only while every person reads and
 * changes and no group is set; otherwise it becomes "Only the people I choose". The other two cards
 * stay as chosen: the rows are what is saved.
 */
export function whoAfterEdit(
  model: AccessModel,
  who: WhoPreset,
  picked: Readonly<Record<string, Access>>,
): WhoPreset {
  if (who !== "everyone") {
    return who;
  }
  const still = model.rows.every(
    (r) => r.admin || rowValue(who, picked, r) === presetValue("everyone", r),
  );
  return still ? "everyone" : "chosen";
}

/** Whether any row lets someone in (0.9's check for sharing with Windows and Mac, guest access off). */
export const anyAccess = (
  model: AccessModel,
  who: WhoPreset,
  picked: Readonly<Record<string, Access>>,
): boolean =>
  model.rows.some((r) => !r.admin && givesAccess(rowValue(who, picked, r)));

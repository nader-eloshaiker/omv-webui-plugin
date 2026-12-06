// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" as three cards and the rows under them (redesign-shares 3.3, 4), the one model of
// the add form and a folder's page: "Everyone here can read and change files", "Everyone can read;
// some can change", "Only the people I choose". The rows are the access grid's choices against what
// the folder stores (accessModel; a new folder stores nothing), and the rows are what is saved
// (privilegesToSave). Pure.
//
// - Opening, the card the rows match is chosen; rows that match neither of the first two choose the
//   third. A new folder opens at "Everyone here" with ten people or fewer, else nobody chosen.
// - A card sets the people's rows and leaves the groups as they are: Everyone here, every person at
//   Read and change; Everyone can read, every person at least Read only, those who change files keep
//   it unless every person does; Only the people I choose, every person back to what is stored, so a
//   new folder has nobody chosen and a folder its own rows.
// - The card stays chosen while the rows still fit it; once they do not, the card they match is shown.
// - The web administrator's row is never counted or set (OMV refuses it, accessModel).
import {
  givesAccess,
  valueOf,
  withChoice,
  type Access,
  type AccessModel,
  type AccessRow,
  type Choices,
} from "./accessModel.ts";

export type WhoPreset = "everyone" | "readSome" | "chosen";

/** At most this many people open a new folder at "Everyone here can read and change files" (rethink 3.4). */
export const EVERYONE_UP_TO = 10;

/** More people and groups than this open the rows as the table (3.3). */
export const TABLE_FROM = 12;

/** The people who may be given access: the person rows, without the web administrator's. */
export const peopleRows = (model: AccessModel): AccessRow[] =>
  model.rows.filter((r) => r.kind === "user" && !r.admin);

/** The rows the picker draws: every person and group but the web administrator (0.4). */
export const pickerRows = (model: AccessModel): AccessRow[] =>
  model.rows.filter((r) => !r.admin);

/** How many people the first card means: "That is all 6 people who use this NAS." */
export const peopleCount = (model: AccessModel): number =>
  peopleRows(model).length;

/** The card a new folder opens at: everyone with ten people or fewer, otherwise nobody chosen. */
export const defaultWho = (model: AccessModel): WhoPreset =>
  peopleCount(model) <= EVERYONE_UP_TO ? "everyone" : "chosen";

/** Whether the rows open as the table rather than the picker. */
export const opensAsTable = (model: AccessModel): boolean =>
  pickerRows(model).length > TABLE_FROM;

/** The card the rows match now. With nobody on the NAS, the third. */
export function presetOf(model: AccessModel, choices: Choices): WhoPreset {
  const own = peopleRows(model).map((r) => valueOf(r, choices));
  if (own.length === 0) {
    return "chosen";
  }
  if (own.every((v) => v === "rw")) {
    return "everyone";
  }
  if (own.every((v) => v === "rw" || v === "ro") && own.includes("rw")) {
    return "readSome";
  }
  return "chosen";
}

/** Whether the rows still fit a card the reader chose: the third always does. */
export function fitsPreset(
  model: AccessModel,
  choices: Choices,
  preset: WhoPreset,
): boolean {
  const own = peopleRows(model).map((r) => valueOf(r, choices));
  switch (preset) {
    case "everyone":
      return own.length > 0 && own.every((v) => v === "rw");
    case "readSome":
      return own.length > 0 && own.every((v) => v === "rw" || v === "ro");
    case "chosen":
      return true;
  }
}

/** The card shown: the one last chosen while the rows fit it, else the one they match. */
export const shownPreset = (
  model: AccessModel,
  choices: Choices,
  chosen: WhoPreset,
): WhoPreset =>
  fitsPreset(model, choices, chosen) ? chosen : presetOf(model, choices);

/** The choices after a card is chosen. Groups are left as they are. */
export function applyPreset(
  model: AccessModel,
  choices: Choices,
  preset: WhoPreset,
): Record<string, Access> {
  const people = peopleRows(model);
  const allChange = people.every((r) => valueOf(r, choices) === "rw");
  let next: Record<string, Access> = { ...choices };
  for (const row of people) {
    const value: Access =
      preset === "everyone"
        ? "rw"
        : preset === "readSome"
          ? !allChange && valueOf(row, choices) === "rw"
            ? "rw"
            : "ro"
          : row.stored;
    next = withChoice(model, next, [row.id], value);
  }
  return next;
}

/** A new folder's rows as the form opens (rethink 3.4): what its default card sets. */
export const initialChoices = (model: AccessModel): Record<string, Access> =>
  applyPreset(model, {}, defaultWho(model));

/** Whether any row lets someone in (0.9's check for sharing with Windows and Mac, guest access off). */
export const anyAccess = (model: AccessModel, choices: Choices): boolean =>
  pickerRows(model).some((r) => givesAccess(valueOf(r, choices)));

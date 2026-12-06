// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it" as three cards (redesign-shares 3.3, the add form's question): "Everyone here can
// read and change files", "Everyone can read; some can change", "Only the people I choose". The card
// that matches the rows is chosen; rows that match neither of the first two choose the third. Choosing
// a card changes the rows below it, and the rows are what is saved (privilegesToSave). Pure.
//
// The cards speak of people: a card sets each person's own row and leaves groups as they are, so a
// group's entry is never dropped by a card. The web administrator's row is never changed (0.4).
import {
  valueOf,
  withChoice,
  type Access,
  type AccessModel,
  type Choices,
} from "./accessModel.ts";

export type AccessPreset = "everyone" | "readSome" | "chosen";

const people = (model: AccessModel) =>
  model.rows.filter((r) => r.kind === "user" && !r.admin);

/** How many people the first card means: "That is all 6 people who use this NAS." */
export const peopleCount = (model: AccessModel): number => people(model).length;

/** The card the rows match now. With nobody on the NAS, the third. */
export function presetOf(model: AccessModel, choices: Choices): AccessPreset {
  const own = people(model).map((r) => valueOf(r, choices));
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

/**
 * The choices after a card is chosen: everyone Read and change; everyone at least Read only (those
 * who change files keep it); or, for the third, the rows as they are, so the reader picks.
 */
export function applyPreset(
  model: AccessModel,
  choices: Choices,
  preset: AccessPreset,
): Record<string, Access> {
  if (preset === "chosen") {
    return { ...choices };
  }
  let next: Record<string, Access> = { ...choices };
  for (const row of people(model)) {
    const value =
      preset === "everyone" || valueOf(row, next) === "rw" ? "rw" : "ro";
    next = withChoice(model, next, [row.id], value);
  }
  return next;
}

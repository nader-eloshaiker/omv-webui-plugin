// SPDX-License-Identifier: GPL-3.0-or-later
// A job's page as one form (redesign-services 8.4, 8.5): what the reader changed against the job as
// stored, each change named for the save bar, and what the save needs (services 6): only When, email
// or the note is a save to the band; a side, the direction or deletion turned on needs a trial run
// first ("Save and try it"); deletion turned off is a save with its line. Pure, so every rule is
// tested by itself.
import {
  changeNeed,
  type ChangeNeed,
  type JobChoices,
  type SideChoice,
} from "./jobModel.ts";

/** One change on the page, in the order the page shows them. */
export type JobChange =
  "from" | "to" | "deletesOn" | "deletesOff" | "when" | "email" | "note";

export interface JobPageChanges extends ChangeNeed {
  changes: JobChange[];
}

/** A value as compared: JSON with its keys sorted, so the order a control wrote them in is ignored. */
function stable(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stable).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

const sameSide = (a: SideChoice, b: SideChoice) => stable(a) === stable(b);

/** What changed between the stored job and the page's choices, and what saving it needs. */
export function jobPageChanges(
  before: JobChoices,
  now: JobChoices,
  extraoptions: string | undefined,
): JobPageChanges {
  const changes: JobChange[] = [];
  if (!sameSide(before.from, now.from)) {
    changes.push("from");
  }
  if (!sameSide(before.to, now.to)) {
    changes.push("to");
  }
  if (now.deletes !== before.deletes) {
    changes.push(now.deletes ? "deletesOn" : "deletesOff");
  }
  if (stable(before.schedule) !== stable(now.schedule)) {
    changes.push("when");
  }
  if (before.sendemail !== now.sendemail) {
    changes.push("email");
  }
  if (before.comment !== now.comment) {
    changes.push("note");
  }
  return { ...changeNeed(before, now, extraoptions), changes };
}

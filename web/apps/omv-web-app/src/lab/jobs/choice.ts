// SPDX-License-Identifier: GPL-3.0-or-later
// A copy job's side while it is chosen (redesign-services 8.4, 9), and the side it makes. Development
// only (UI-11).
import type { ComputerSide, Side } from "./data.ts";

/** A side while it is being chosen: which kind, the folder if chosen, the other computer's fields. */
export interface SideChoice {
  kind: "folder" | "computer";
  folder: string | null;
  remote: ComputerSide;
}

export const EMPTY_REMOTE: ComputerSide = {
  kind: "computer",
  host: "",
  path: "",
  via: "ssh",
  user: "",
  port: 22,
  key: "example-key",
};

export function choiceOf(side: Side): SideChoice {
  return side.kind === "folder"
    ? { kind: "folder", folder: side.folder, remote: EMPTY_REMOTE }
    : { kind: "computer", folder: null, remote: side };
}

/** The side the choice makes, or null while something it needs is missing. */
export function sideOfChoice(choice: SideChoice): Side | null {
  if (choice.kind === "folder") {
    return choice.folder === null
      ? null
      : { kind: "folder", folder: choice.folder };
  }
  const r = choice.remote;
  return r.host.trim() && r.path.trim() ? r : null;
}

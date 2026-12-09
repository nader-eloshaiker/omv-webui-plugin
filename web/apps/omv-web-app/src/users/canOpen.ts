// SPDX-License-Identifier: GPL-3.0-or-later
// What each person can open, for the Users list's "Can open" column and its "Cannot open anything"
// filter (redesign-users 2 and 9, point 3; journal 2026-12-06): from each folder's stored entries
// (ShareMgmt.getList's `privileges`) and the group lists, with no read per person. The rule is the
// shares list's (accessModel.ts letsIn): a 0 for the person or any of their groups refuses, else their
// own entry or a group's 7 or 5 lets them in. So this list and the Shared folders list's "Who can open
// it" always agree. Guest access is not counted: it lets in anyone, not a person. Pure.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  letsIn,
  storedByAccount,
  type PeopleIndex,
} from "../sharedFolders/accessModel.ts";
import { byName } from "./usersList.ts";

/**
 * The names of the folders each listed person can open, in natural order, by person. Each folder's
 * entries are joined once, so 140 folders and 1,000 people stay cheap.
 */
export function foldersEachCanOpen(
  folders: readonly Pick<SharedFolder, "name" | "privileges">[],
  index: PeopleIndex,
): Map<string, string[]> {
  const opens = new Map<string, string[]>(
    index.people.map((p) => [p.name, []]),
  );
  const sorted = [...folders].sort((a, b) => byName(a.name, b.name));
  for (const folder of sorted) {
    const stored = storedByAccount(folder.privileges);
    if (stored.own.size === 0 && stored.viaGroup.size === 0) {
      continue;
    }
    for (const person of index.people) {
      if (letsIn(stored, person)) {
        opens.get(person.name)?.push(folder.name);
      }
    }
  }
  return opens;
}

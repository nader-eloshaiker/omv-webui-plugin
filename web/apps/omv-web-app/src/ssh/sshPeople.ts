// SPDX-License-Identifier: GPL-3.0-or-later
// Who can sign in over SSH, for the SSH page's "Who can sign in" (docs/design/redesign-services.md 6;
// phase 5 users design 13.2): the account part of 0.3 only (in `_ssh` or `root`), from
// UserMgmt.getUserList, in natural order, at most five shown and how many more (0.2). Pure.
import type { UserAccount } from "@atrium-ui/react-api-omv/generated";
import { naturalCompare } from "../format/format.ts";
import { sshAllowed } from "../users/userModel.ts";

/** At most this many users are shown as rows (0.2). */
export const NAMED = 5;

export function sshPeople(users: readonly UserAccount[]): {
  /** The first five, in natural order of their names. */
  shown: UserAccount[];
  /** How many more can sign in. */
  more: number;
  /** How many can sign in in all. */
  count: number;
} {
  const allowed = users
    .filter(sshAllowed)
    .sort((a, b) => naturalCompare(a.name, b.name));
  return {
    shown: allowed.slice(0, NAMED),
    more: Math.max(0, allowed.length - NAMED),
    count: allowed.length,
  };
}

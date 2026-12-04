// SPDX-License-Identifier: GPL-3.0-or-later
// An array's disks in one line of a list (docs/design/redesign-raid.md 2, the Disks column): the small
// array picture, then the words that say the same ("2 of 2 working, 1 spare"). The picture is
// decorative (aria-hidden); the words carry every fact. When the line is narrow the words go under the
// picture rather than squeezing it.
import type { ReactNode } from "react";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";
import { ArrayPicture } from "./ArrayPicture.tsx";

export function ArrayDisksLine({
  level,
  members,
  children,
}: {
  level: KnownLevel;
  members: readonly PictureMember[];
  /** The counts in words, formatted by the caller: "2 of 2 working, 1 spare". */
  children: ReactNode;
}) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-line">
      <ArrayPicture level={level} members={members} size="small" />
      <span className="min-w-0 text-sm">{children}</span>
    </span>
  );
}

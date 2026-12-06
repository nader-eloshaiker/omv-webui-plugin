// SPDX-License-Identifier: GPL-3.0-or-later
// A group's members as overlapping round avatars (redesign-users 5): up to four, then "+2". Each ring
// is the surface colour, so the avatars stay apart where they overlap. Decorative: the names are said
// beside it.
import { inertBidi } from "../../format/isolate.ts";
import { initials } from "../../sharedFolders/folderReach.ts";

const AVATAR =
  "-ms-1.5 grid size-7 place-items-center rounded-full border-2 border-surface bg-muted-strong text-xs font-semibold";

export function AvatarStack({
  names,
  most = 4,
}: {
  names: readonly string[];
  most?: number;
}) {
  const shown = names.slice(0, most);
  const extra = names.length - shown.length;
  return (
    <span aria-hidden="true" className="inline-flex ps-1.5">
      {shown.map((name) => (
        <span key={name} className={`${AVATAR} text-foreground`}>
          {initials(inertBidi(name))}
        </span>
      ))}
      {extra > 0 ? (
        <span className={`${AVATAR} text-muted-foreground tabular-nums`}>
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

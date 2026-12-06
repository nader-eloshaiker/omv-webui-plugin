// SPDX-License-Identifier: GPL-3.0-or-later
// A person's initials in a round avatar (redesign-users 2, 5), as the people picker draws a person's
// row. Decorative: the name is always said beside it. The initials are the stored name's first two
// letters with any bidirectional control shown as "�" (UI-2, format/isolate.ts).
import { inertBidi } from "../../format/isolate.ts";
import { initials } from "../../sharedFolders/folderReach.ts";

export function PersonAvatar({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-8 flex-none place-items-center rounded-full bg-muted-strong text-xs font-semibold text-foreground ${className}`}
    >
      {initials(inertBidi(name))}
    </span>
  );
}

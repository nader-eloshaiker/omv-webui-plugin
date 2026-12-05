// SPDX-License-Identifier: GPL-3.0-or-later
// The snapshot line on its muted plate (redesign-zfs 5.2, 10): at its own size in a strip that scrolls
// sideways on a narrow screen and opens at its right end, where Now and the newest point are. The strip
// runs right to left only so it opens there; the line inside runs left to right.
import type { ComponentProps } from "react";
import { SnapshotLine } from "./SnapshotLine.tsx";

export function SnapshotStrip(props: ComponentProps<typeof SnapshotLine>) {
  return (
    <div className="w-fit max-w-full rounded-lg bg-muted px-6 pt-5 pb-4 max-sm:px-3 max-sm:pt-4 max-sm:pb-3.5">
      <div
        dir="rtl"
        className="max-w-full overflow-x-auto [scrollbar-width:thin]"
      >
        <div
          dir="ltr"
          className="w-max [&_[data-slot=snapshot-line]]:max-w-none"
        >
          <SnapshotLine {...props} />
        </div>
      </div>
    </div>
  );
}

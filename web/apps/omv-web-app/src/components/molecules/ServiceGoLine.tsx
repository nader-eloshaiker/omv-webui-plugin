// SPDX-License-Identifier: GPL-3.0-or-later
// A line that goes to another page from a service page, with its icon on a muted tile (docs/design/
// redesign-services.md 3, "See which computers are connected now"). The link is the page's own
// router link.
import type { ReactNode } from "react";

export function ServiceGoLine({
  icon,
  children,
}: {
  /** A decorative icon, 20px. */
  icon: ReactNode;
  /** The link. */
  children: ReactNode;
}) {
  return (
    <p className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="grid size-9 flex-none place-items-center rounded-md bg-muted-strong text-muted-foreground"
      >
        {icon}
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

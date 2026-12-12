// SPDX-License-Identifier: GPL-3.0-or-later
// A line in the warning shape on a service page (docs/design/redesign-services.md 2.1, 2.4): the
// warning icon, then a few words in the warning label. For what must not be missed: guest access
// on a share, and what a change cuts in the save bar.
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function ServiceWarnLine({
  children,
  id,
}: {
  children: ReactNode;
  id?: string;
}) {
  return (
    <p
      id={id}
      className="flex max-w-prose items-start gap-1.5 text-sm font-medium text-warning-label"
    >
      <TriangleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-warning-stroke"
      />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

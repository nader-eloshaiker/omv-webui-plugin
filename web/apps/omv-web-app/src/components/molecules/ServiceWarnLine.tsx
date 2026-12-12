// SPDX-License-Identifier: GPL-3.0-or-later
// A line in the warning shape on a service page (docs/design/redesign-services.md 2.1, 2.4): the
// warning icon, then a few words in the warning label. For what must not be missed: guest access
// on a share, and what a change cuts in the save bar. `plain` is the warning shape on the neutral
// surface (redesign-services 5, "Not encrypted"): the words in the body ink, a glyph of the page's
// own in place of the warning icon where one says it better (the open lock).
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function ServiceWarnLine({
  children,
  id,
  icon,
  plain = false,
}: {
  children: ReactNode;
  id?: string;
  /** A decorative 16px glyph in place of the warning icon. */
  icon?: ReactNode;
  /** The words in the body ink rather than the warning label. */
  plain?: boolean;
}) {
  return (
    <p
      id={id}
      className={`flex max-w-prose items-start gap-1.5 text-sm font-medium ${plain ? "text-foreground" : "text-warning-label"}`}
    >
      {icon === undefined ? (
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warning-stroke"
        />
      ) : (
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex size-4 shrink-0 text-warning-stroke [&_svg]:size-4"
        >
          {icon}
        </span>
      )}
      <span className="min-w-0">{children}</span>
    </p>
  );
}

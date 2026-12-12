// SPDX-License-Identifier: GPL-3.0-or-later
// Nothing shared yet on a service page (docs/design/redesign-services.md 2.2): a faint folder drawn as
// a dashed outline, a few words and the add action, never an empty state centred in a void. Where the
// section lists users (SSH's "Who can sign in", 6), a faint person stands in its place. The drawing
// stands on the page with no plate (visual foundation 9); it is decorative, the words say it.
import type { ReactNode } from "react";

const GHOST =
  "fill-none stroke-tertiary-foreground stroke-[1.5] [stroke-dasharray:4_4] [stroke-linecap:round] [stroke-linejoin:round]";

export function ServiceNothingYet({
  title,
  action,
  drawing = "folder",
}: {
  title: string;
  /** The add action, in the accent. */
  action?: ReactNode;
  /** What is missing: a shared folder (the default) or a user. */
  drawing?: "folder" | "person";
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <svg
        aria-hidden="true"
        viewBox="0 0 96 80"
        width={96}
        height={80}
        className="block flex-none"
      >
        {drawing === "person" ? (
          <>
            <circle cx={48} cy={30} r={13} className={GHOST} />
            <path d="M24 70a24 24 0 0 1 48 0" className={GHOST} />
          </>
        ) : (
          <path
            d="M14 18H38L45 25H82a4 4 0 0 1 4 4V62a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4Z"
            className={GHOST}
          />
        )}
      </svg>
      <div className="flex min-w-0 flex-col items-start gap-pair">
        <p className="font-medium text-foreground">{title}</p>
        {action}
      </div>
    </div>
  );
}

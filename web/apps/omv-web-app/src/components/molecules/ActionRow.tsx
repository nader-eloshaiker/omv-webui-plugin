// SPDX-License-Identifier: GPL-3.0-or-later
// One action as a settings row (redesign-users 3.6, 3.9; the shares page's "Remove or delete" rows):
// its icon with no tile (RowIcon), its title and one line of what it does, the reason it cannot be done now
// under the line when there is one, and its button at the end (under the words below 640px). The
// button is the caller's, so it keeps its own ref, its dialog and its unavailable state. The row
// opens nothing, so it has no hover.
import { RowIcon } from "@omv-webui/react-ui-components";
import type { ReactElement, ReactNode } from "react";

export function ActionRow({
  icon,
  title,
  line,
  blocked = null,
  blockedId,
  action = null,
}: {
  /** One icon, lucide or the custom set, with no size of its own: the row sets it. */
  icon: ReactElement;
  title: ReactNode;
  line: ReactNode;
  /** Why the action cannot be done now; the button names it with aria-describedby. */
  blocked?: ReactNode;
  blockedId?: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid max-w-[48rem] grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center">
      <RowIcon size="lg">{icon}</RowIcon>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-foreground [overflow-wrap:anywhere]">
          {title}
        </span>
        <div className="max-w-prose text-sm text-muted-foreground">{line}</div>
        {blocked === null ? null : (
          <div id={blockedId} className="mt-1 text-sm text-foreground">
            {blocked}
          </div>
        )}
      </div>
      {action === null ? null : (
        <div className="col-start-2 sm:col-start-3">{action}</div>
      )}
    </div>
  );
}

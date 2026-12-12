// SPDX-License-Identifier: GPL-3.0-or-later
// A service page's answer (docs/design/redesign-services.md 2.1): the status in a word or two, then
// the one count that matters ("On  4 folders shared"), the pending mark while this session's change
// waits for Apply, and under it the lines that must not be missed (a warning). The state is said
// once, here; the switch and the picture do not repeat it in words.
import { StatusLabel, type Status } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { PendingMark } from "../atoms/PendingMark.tsx";

export function ServiceAnswer({
  status,
  word,
  children,
  pending = false,
  after,
}: {
  status: Status;
  /** The status's word: "On", "Off", "Not running". */
  word: string;
  /** The one count or fact that matters. */
  children?: ReactNode;
  /** This session saved a change here that is not applied yet. */
  pending?: boolean;
  /** Lines under it that must not be missed. */
  after?: ReactNode;
}) {
  return (
    <div role="status" className="flex min-w-0 flex-col gap-line">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body">
        <StatusLabel status={status}>{word}</StatusLabel>
        {children ? <span className="text-foreground">{children}</span> : null}
        {pending ? <PendingMark /> : null}
      </p>
      {after}
    </div>
  );
}

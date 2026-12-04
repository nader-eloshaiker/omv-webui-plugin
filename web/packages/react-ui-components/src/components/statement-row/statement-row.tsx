// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

interface StatementRowProps extends React.ComponentProps<"p"> {
  /** The thing's icon at 20, before the words. Decorative: the words say what it is. */
  icon?: React.ReactNode;
  /**
   * "Change", as a `plain` small `Button`, only when there is something to change to (rethink 3.3).
   * Leave it out when the answer is fixed ("Combined disks use BTRFS").
   */
  action?: React.ReactNode;
}

/**
 * A choice of one, stated rather than asked (rethink 3.3): "Files are kept on **Data drive**". A
 * sentence on the page ground with the thing's icon; nothing to choose, so nothing boxed. The words
 * are the children, with the object in `strong`.
 */
function StatementRow({
  icon,
  action,
  className,
  children,
  ...props
}: StatementRowProps) {
  return (
    <p
      data-slot="statement-row"
      className={cn(
        "flex flex-wrap items-start gap-x-2.5 gap-y-1 text-foreground",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="flex shrink-0 pt-px text-muted-foreground"
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-48 flex-1 [overflow-wrap:anywhere]">
        {children}
      </span>
      {action ? (
        <span className="-my-0.5 shrink-0 text-sm text-muted-foreground">
          {action}
        </span>
      ) : null}
    </p>
  );
}

export { StatementRow };
export type { StatementRowProps };

// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";

interface FormHeaderProps extends Omit<
  React.ComponentProps<"header">,
  "title"
> {
  /** The task, as the page's `h1`: "Add storage", "Add a shared folder". Never the parent page. */
  title: React.ReactNode;
  /** One sentence on what it makes, under the title: "Turn a disk into space for shared folders." */
  line: React.ReactNode;
  /**
   * The way back, above the title: a `Breadcrumbs` holding the parent page's one `BreadcrumbItem`
   * ("File systems"). A single level needs no trail and no separator glyph.
   */
  parent?: React.ReactNode;
  /**
   * The object's icon (rethink 5), drawn on its plate before the title: an `Icon` of the set at 24,
   * with the create mark for a form that makes one. Decorative: the title says what it is.
   */
  icon?: React.ReactNode;
}

/**
 * The top of a form (rethink 3.1): the parent page's link, then the task as the title with the
 * object's icon on its plate, and one line on what it makes. No eyebrow, no step count.
 */
function FormHeader({
  title,
  line,
  parent,
  icon,
  className,
  ...props
}: FormHeaderProps) {
  return (
    <header
      data-slot="form-header"
      className={cn("flex min-w-0 flex-col gap-2.5", className)}
      {...props}
    >
      {parent}
      <div className="flex min-w-0 items-center gap-3.5">
        {icon ? (
          <span
            data-slot="form-header-plate"
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-control bg-muted-strong text-foreground"
          >
            {icon}
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col">
          <h1 className="text-title [overflow-wrap:anywhere] text-foreground">
            {title}
          </h1>
          <p className="mt-0.5 text-muted-foreground">{line}</p>
        </div>
      </div>
    </header>
  );
}

export { FormHeader };
export type { FormHeaderProps };

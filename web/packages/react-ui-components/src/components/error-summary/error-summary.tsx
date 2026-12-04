// SPDX-License-Identifier: GPL-3.0-or-later
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { assignRef } from "../chart-model/use-element-width";

/** One thing to fix, and where it is. */
interface ErrorSummaryProblem {
  /** Stable for the problem: its key, and what `onGo` is given. */
  id: string;
  /** How to fix it, as a sentence: "Choose a disk." The same words as the field's own error. */
  message: React.ReactNode;
  /**
   * The id of the control to move focus to. Without `onGo`, pressing the link focuses it and
   * brings it into view.
   */
  fieldId?: string;
}

interface ErrorSummaryProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "title"
> {
  /** The count in words, translated with its plural: "There is 1 thing to fix." */
  title: React.ReactNode;
  problems: readonly ErrorSummaryProblem[];
  /**
   * Each press of the primary that found problems: 1, 2, 3… The summary takes focus and is
   * announced (`role="alert"`) once per press. 0 before the first press: nothing is shown.
   */
  attempt: number;
  /**
   * Moves focus to the problem's field, for a field that `fieldId` cannot reach (the first enabled
   * card of a choice). Without it, the link focuses `fieldId`.
   */
  onGo?: (id: string) => void;
}

/**
 * The error summary (rethink 3.8): shown after a press of the primary finds problems, at the top of
 * the rail (above the questions on a narrow page). It takes focus and is announced once per press,
 * and each problem is a link that moves focus to its field, where the same message stands under it
 * (style guide 5.3). The primary stays available: a disabled button hides the reason.
 */
function ErrorSummary({
  title,
  problems,
  attempt,
  onGo,
  className,
  ref: forwardedRef,
  ...props
}: ErrorSummaryProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (attempt > 0) {
      ref.current?.focus();
    }
  }, [attempt]);
  if (attempt === 0 || problems.length === 0) {
    return null;
  }
  const go = (problem: ErrorSummaryProblem) => {
    if (onGo) {
      onGo(problem.id);
      return;
    }
    const field = problem.fieldId
      ? document.getElementById(problem.fieldId)
      : null;
    if (field) {
      field.focus();
      field.scrollIntoView?.({ block: "nearest" });
    }
  };
  return (
    <div
      // A new press is a new alert, announced again.
      key={attempt}
      ref={(node) => {
        ref.current = node;
        assignRef(forwardedRef, node);
      }}
      tabIndex={-1}
      role="alert"
      data-slot="error-summary"
      className={cn(
        "rounded-control border border-critical-stroke px-4 py-3 compact:px-3 compact:py-2",
        className,
      )}
      {...props}
    >
      <p className="mb-1.5 flex items-center gap-2 font-semibold text-critical-label">
        <CircleAlert
          aria-hidden="true"
          className="size-4 shrink-0 text-critical-stroke"
        />
        {title}
      </p>
      <ul className="m-0 flex flex-col gap-1 ps-6">
        {problems.map((problem) => (
          <li key={problem.id}>
            <button
              type="button"
              data-slot="error-summary-link"
              className="cursor-pointer rounded-sm text-start text-foreground underline underline-offset-2 hover:no-underline"
              onClick={() => {
                go(problem);
              }}
            >
              {problem.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { ErrorSummary };
export type { ErrorSummaryProblem, ErrorSummaryProps };

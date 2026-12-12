// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { Button } from "../button/button";
import { FormLayoutContext } from "../form-layout/form-layout-context";

/** Whether the keyboard has a Command key: the shortcut is then shown as Cmd Enter. */
function applePlatform() {
  if (typeof navigator === "undefined") {
    return false;
  }
  const hinted = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData?.platform;
  return /Mac|iPhone|iPad|iPod/u.test(hinted ?? navigator.platform);
}

function subscribeNever() {
  return () => undefined;
}

const barClass = cva("min-w-0", {
  variants: {
    placement: {
      // The rail's last block: the two buttons.
      rail: "flex flex-wrap items-center gap-2",
      // The sticky bar under the rail's width: the first sentence and Review, the buttons under them.
      bar: "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2",
    },
  },
  defaultVariants: { placement: "rail" },
});

interface ActionBarProps extends Omit<React.ComponentProps<"div">, "children"> {
  /**
   * The act, a verb and its object, in the accent: "Erase sdd and add storage", "Create Photos".
   * While the object has no name, the general one: "Add storage".
   */
  primaryLabel: React.ReactNode;
  onPrimary: () => void;
  /**
   * A second way to do the act, in the neutral look between the primary and Cancel: "Save and turn
   * on" beside "Save and try it". The shortcut stays the primary's.
   */
  secondaryLabel?: React.ReactNode;
  onSecondary?: () => void;
  /** "Cancel". */
  cancelLabel: React.ReactNode;
  onCancel: () => void;
  /**
   * The shortcut as the keyboard shows it, in the button: `{ apple: "⌘ Enter", other: "Ctrl Enter" }`.
   * The bar handles it inside a `FormLayout` whether or not it is shown.
   */
  shortcut?: { apple: React.ReactNode; other: React.ReactNode };
  /**
   * The act is running (rethink 3.7 "saving"): the primary shows the spinner and keeps its focus,
   * both buttons ignore presses, and so does the shortcut.
   */
  pending?: boolean;
  /** `rail` beside the questions (the default), or `bar` for the sticky bar of a narrow page. */
  placement?: "rail" | "bar";
  /** `bar` only: the summary's first sentence, cut to one line. */
  summary?: React.ReactNode;
  /** `bar` only: "Review", which opens the full summary as a sheet (`FormReviewSheet`). */
  reviewLabel?: React.ReactNode;
  onReview?: () => void;
}

/**
 * The form's action bar (rethink 3.7, 3.10): the primary in the accent `action` tokens, with its
 * keyboard shortcut shown in it, and Cancel beside it. Inside a `FormLayout`, Ctrl Enter (Cmd Enter)
 * from anywhere in the form presses the primary, as a click would. The primary stays available while
 * there are problems: pressing it shows the error summary (rethink 3.8).
 *
 * With `placement="bar"` it is the content of the layout's sticky bar: the first sentence of the
 * summary and Review on one line, the buttons under them, the primary taking the width.
 */
function ActionBar({
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  cancelLabel,
  onCancel,
  shortcut,
  pending = false,
  placement = "rail",
  summary,
  reviewLabel,
  onReview,
  className,
  ...props
}: ActionBarProps) {
  const layout = React.use(FormLayoutContext);
  // The platform does not change while the page is open; the server's answer is "not a Mac".
  const apple = React.useSyncExternalStore(
    subscribeNever,
    applePlatform,
    () => false,
  );

  // The shortcut presses what a click would, with the latest props.
  const pressRef = React.useRef<() => void>(() => undefined);
  React.useEffect(() => {
    pressRef.current = () => {
      if (!pending) {
        onPrimary();
      }
    };
  });
  React.useEffect(() => {
    if (!layout) {
      return;
    }
    return layout.registerPrimary(() => {
      pressRef.current();
    });
  }, [layout]);

  const bar = placement === "bar";
  const second = Boolean(secondaryLabel && onSecondary);
  // In the bar the buttons take the width. With a second way, each starts at its own width, so on a
  // phone Cancel goes to the next line rather than every label breaking over two.
  const grow = bar ? (second ? "flex-[1_1_auto]" : "flex-1") : undefined;
  const buttons = (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2",
        bar && "col-span-full",
      )}
    >
      <Button
        data-slot="action-bar-primary"
        variant="primary"
        size="lg"
        loading={pending}
        // Never wider than its column: a long label ("Erase sdb and replace the missing disk") wraps
        // in the rail as it does in the bar, rather than running past the column's edge.
        className={cn("max-w-full", grow)}
        onClick={onPrimary}
        aria-keyshortcuts="Control+Enter Meta+Enter"
      >
        <span className="min-w-0">{primaryLabel}</span>
        {shortcut ? (
          <kbd
            aria-hidden="true"
            className={cn(
              // The keys in the button's own text colour, so they meet 4.5:1 on the accent; only the
              // keycap's edge is faded.
              "ms-1.5 rounded-sm border border-current/45 px-1.5 font-mono text-xs font-normal",
              bar && "max-[30rem]:hidden",
            )}
          >
            {apple ? shortcut.apple : shortcut.other}
          </kbd>
        ) : null}
      </Button>
      {second ? (
        <Button
          data-slot="action-bar-secondary"
          variant="neutral"
          size="lg"
          disabled={pending}
          className={cn("max-w-full", grow)}
          onClick={onSecondary}
        >
          <span className="min-w-0">{secondaryLabel}</span>
        </Button>
      ) : null}
      <Button variant="ghost" size="lg" disabled={pending} onClick={onCancel}>
        {cancelLabel}
      </Button>
    </div>
  );
  return (
    <div
      data-slot="action-bar"
      data-placement={placement}
      className={cn(barClass({ placement }), className)}
      {...props}
    >
      {bar ? (
        <>
          <p className="truncate text-sm text-muted-foreground">{summary}</p>
          {reviewLabel && onReview ? (
            <button
              type="button"
              data-slot="action-bar-review"
              className="cursor-pointer rounded-sm px-1.5 py-0.5 text-sm font-medium text-link underline underline-offset-2 hover:no-underline"
              onClick={onReview}
            >
              {reviewLabel}
            </button>
          ) : null}
        </>
      ) : null}
      {buttons}
    </div>
  );
}

export { ActionBar };
export type { ActionBarProps };

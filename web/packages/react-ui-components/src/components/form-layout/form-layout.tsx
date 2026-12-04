// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../utils";
import { assignRef } from "../chart-model/use-element-width";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../dialog/dialog";
import { FormColumn } from "../field/field";
import {
  FormLayoutContext,
  isPrimaryShortcut,
  type FormLayoutContextValue,
} from "./form-layout-context";

const layoutClass = cva("grid min-w-0", {
  variants: {
    wide: {
      // The questions at a readable measure, the rail in the width that was empty (rethink 3.1).
      true: "grid-cols-[minmax(0,40rem)_minmax(20rem,25rem)] items-start gap-14 compact:gap-10",
      false: "grid-cols-[minmax(0,1fr)] gap-8 compact:gap-6",
    },
  },
  defaultVariants: { wide: true },
});

const railClass = cva("flex min-w-0 flex-col gap-4 compact:gap-3", {
  variants: {
    wide: {
      // Beside the questions, under the top bar; on a short screen it scrolls inside itself, its
      // action bar held at its foot on the page's own ground, so the button stays reachable.
      true:
        "sticky top-19 max-h-[calc(100dvh-5.75rem)] overflow-y-auto overscroll-contain compact:top-17 compact:max-h-[calc(100dvh-5.25rem)] " +
        "[&>[data-slot=action-bar]]:sticky [&>[data-slot=action-bar]]:bottom-0 [&>[data-slot=action-bar]]:border-t [&>[data-slot=action-bar]]:border-border [&>[data-slot=action-bar]]:bg-page [&>[data-slot=action-bar]]:pt-4 [&>[data-slot=action-bar]]:pb-1",
      // After the questions, apart by a hairline: a summary, not a card (style guide 10, rule 7).
      false: "border-t border-border pt-6 compact:pt-4",
    },
  },
  defaultVariants: { wide: true },
});

interface FormLayoutProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  /** From `useFormLayoutWide` on the same ref: the rail beside the questions, or under them. */
  wide: boolean;
  /**
   * The run has started: the questions stay on the page, read-only (`inert`) and dimmed, while the
   * rail shows the steps (rethink 3.9).
   */
  busy?: boolean;
  /** The questions: `FormSection`s, in the person's order. */
  questions: React.ReactNode;
  /**
   * The outcome rail: the picture, the error summary (when wide), "What this does" with its
   * `ConsequenceList`, and the `ActionBar` (when wide). While running, the steps instead.
   */
  rail: React.ReactNode;
  /** Names the rail for assistive technology: "What this does". */
  railLabel: string;
  /**
   * Under the rail's width only: the `ActionBar` with `placement="bar"`, held at the bottom of the
   * viewport. Leave it out while running.
   */
  bar?: React.ReactNode;
}

/**
 * The form pattern's page (rethink 3.1, 3.7): the questions on the left capped at 640px, the outcome
 * rail on the right, sticky. Under the rail's width (`wide` false) the rail follows the questions and
 * the `bar` sticks to the bottom of the viewport. The page keeps the bar's height: it stays in the
 * flow at the layout's end, every control in the questions keeps the bar's height as its scroll
 * margin, and a control that takes focus under the bar is brought above it, so the bar never covers
 * a focused control (WCAG 2.4.11).
 *
 * Ctrl Enter (Cmd Enter on a Mac) anywhere inside presses the `ActionBar`'s primary (rethink 3.10).
 * Pass a `ref` and give the same ref to `useFormLayoutWide`.
 */
function FormLayout({
  wide,
  busy = false,
  questions,
  rail,
  railLabel,
  bar,
  className,
  ref,
  onKeyDown,
  ...props
}: FormLayoutProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const barRef = React.useRef<HTMLDivElement | null>(null);
  const primaryRef = React.useRef<(() => void) | null>(null);
  const context = React.useMemo<FormLayoutContextValue>(
    () => ({
      registerPrimary: (press) => {
        primaryRef.current = press;
        return () => {
          if (primaryRef.current === press) {
            primaryRef.current = null;
          }
        };
      },
    }),
    [],
  );
  const showBar = !wide && bar !== undefined && bar !== null;

  // The bar's height, as the questions' scroll margin: through the CSSOM, never a style attribute.
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const node = barRef.current;
    if (!root) {
      return;
    }
    if (!showBar || !node || typeof ResizeObserver === "undefined") {
      root.style.removeProperty("--form-bar-height");
      return;
    }
    const observer = new ResizeObserver(() => {
      root.style.setProperty(
        "--form-bar-height",
        `${String(Math.ceil(node.getBoundingClientRect().height))}px`,
      );
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [showBar]);

  return (
    <FormLayoutContext value={context}>
      <div
        ref={(node) => {
          rootRef.current = node;
          assignRef(ref, node);
        }}
        data-slot="form-layout"
        data-wide={wide || undefined}
        data-busy={busy || undefined}
        className={cn(layoutClass({ wide }), className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // Only from the page's own parts: a dialog opened from the form is portalled outside it.
          if (
            !event.defaultPrevented &&
            isPrimaryShortcut(event) &&
            primaryRef.current &&
            event.currentTarget.contains(event.target as Node)
          ) {
            event.preventDefault();
            primaryRef.current();
          }
        }}
        {...props}
      >
        <FormColumn
          data-slot="form-layout-questions"
          inert={busy || undefined}
          className={cn(
            "@container [&_*]:scroll-mb-[calc(var(--form-bar-height,0px)+1rem)]",
            "transition-opacity duration-base ease-standard",
            busy && "text-muted-foreground opacity-60",
            // Above the questions on a narrow page, the error summary stands a little apart.
            !wide && "[&_[data-slot=error-summary]]:mb-5",
          )}
          onFocus={(event) => {
            const target = event.target;
            const barNode = barRef.current;
            if (!showBar || !barNode || !(target instanceof HTMLElement)) {
              return;
            }
            const covered =
              target.getBoundingClientRect().bottom >
              barNode.getBoundingClientRect().top;
            if (covered) {
              target.scrollIntoView?.({ block: "nearest" });
            }
          }}
        >
          {questions}
        </FormColumn>
        <aside
          data-slot="form-layout-rail"
          aria-label={railLabel}
          className={railClass({ wide })}
        >
          {rail}
        </aside>
        {showBar ? (
          <div
            ref={barRef}
            data-slot="form-layout-bar"
            className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-floating"
          >
            {bar}
          </div>
        ) : null}
      </div>
    </FormLayoutContext>
  );
}

interface FormReviewSheetProps extends Omit<
  React.ComponentProps<typeof DialogContent>,
  "title"
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "What this does". */
  title: React.ReactNode;
}

/**
 * The full summary on a narrow screen (rethink 3.7: "Review opens the full summary as a sheet"): the
 * picture, the `ConsequenceList` and an `ActionBar`, in a modal dialog. Pressing the primary in it
 * closes it first.
 */
function FormReviewSheet({
  open,
  onOpenChange,
  title,
  className,
  children,
  ...props
}: FormReviewSheetProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="form-review-sheet"
        className={cn("gap-3.5", className)}
        {...props}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export { FormLayout, FormReviewSheet };
export type { FormLayoutProps, FormReviewSheetProps };

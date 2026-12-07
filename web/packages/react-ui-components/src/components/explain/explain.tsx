// SPDX-License-Identifier: GPL-3.0-or-later
import { Popover } from "@base-ui/react/popover";
import { Info } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { useUiWords } from "../ui-provider/ui-words";

// An explanation kept out of the way (owner, 2026-12-07): a sentence that helps the first few times
// and then only takes space. The page shows a small (i) beside the thing it explains; pointing at it
// or pressing it opens the sentence in a bubble, and Escape or a press elsewhere closes it. Nothing on
// the page moves. The sentence also stays in the page for assistive technology (`ExplainText`), so a
// screen reader hears it in reading order without opening anything.

const panelClass = cn(
  "flex w-max max-w-[min(22rem,calc(100vw-2rem))] flex-col gap-1.5 rounded-control surface-popover px-3.5 py-3",
  "text-start text-sm/relaxed text-popover-foreground outline-hidden origin-(--transform-origin) [&_p]:m-0",
  "transition-[opacity,scale,translate] duration-fast ease-enter",
  "data-starting-style:scale-90 data-starting-style:opacity-0 data-starting-style:-translate-y-0.5",
  "data-ending-style:opacity-0 data-ending-style:ease-exit",
);

const triggerClass = cn(
  "group/explain relative inline-grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-link",
  "transition-[color,background-color,scale] duration-fast ease-standard",
  "hover:bg-selected hover:text-selected-label active:scale-95",
  "data-popup-open:bg-selected data-popup-open:text-selected-label",
  "[&_svg]:size-[1.0625rem] [&_svg]:transition-transform [&_svg]:duration-base [&_svg]:ease-settle",
  "hover:[&_svg]:scale-110 data-popup-open:[&_svg]:scale-110",
);

interface ExplainProps {
  /** The explanation: one or two plain sentences, links allowed. */
  children: React.ReactNode;
  /**
   * The id of the element that names what is explained ("Port"): the button reads "More about
   * Port". Left out, it reads `label`, or "More information".
   */
  nameId?: string;
  /** The button's whole name, when there is no element to point at. */
  label?: string;
  className?: string;
}

/** The (i) beside a heading or a label that shows its explanation in a bubble. */
function Explain({ children, nameId, label, className }: ExplainProps) {
  const words = useUiWords();
  const aboutId = `explain-${React.useId().replace(/[^\w-]/g, "")}`;
  const named = label
    ? { "aria-label": label }
    : nameId
      ? { "aria-labelledby": `${aboutId} ${nameId}` }
      : { "aria-label": words.explainMore };
  return (
    <Popover.Root>
      <Popover.Trigger
        data-slot="explain"
        openOnHover
        delay={250}
        closeDelay={150}
        className={cn(triggerClass, className)}
        {...named}
      >
        {!label && nameId ? (
          <span id={aboutId} hidden>
            {words.explainAbout}
          </span>
        ) : null}
        <Info aria-hidden="true" strokeWidth={2.25} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="start"
          alignOffset={-10}
          sideOffset={8}
          className="z-50"
        >
          <Popover.Popup data-slot="explain-panel" className={panelClass}>
            {/* The arrow is the popover's own ground and edge: its two outer sides are edged, its
                inner half covers the popover's edge where it joins, so the two read as one shape. */}
            <Popover.Arrow className="size-3 data-[side=bottom]:-top-1.5 data-[side=top]:-bottom-1.5">
              <span className="block size-3 rotate-45 rounded-[2px] border-popover-border bg-popover in-data-[side=bottom]:border-s in-data-[side=bottom]:border-t in-data-[side=top]:border-e in-data-[side=top]:border-b" />
            </Popover.Arrow>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * The explanation where it stands in reading order, for assistive technology only: what the (i)
 * shows on screen. Give it `id` to point a control's `aria-describedby` at it.
 */
function ExplainText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="explain-text"
      className={cn("sr-only", className)}
      {...props}
    />
  );
}

export { Explain, ExplainText };
export type { ExplainProps };

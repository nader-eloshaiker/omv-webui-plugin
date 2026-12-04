// SPDX-License-Identifier: GPL-3.0-or-later
import { TriangleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { LeavingItem } from "../leaving-item/leaving-item";
import { useLeavingItems } from "../leaving-item/use-leaving-items";

/** One fact of the summary. */
interface Consequence {
  /** Stable while the sentence means the same thing ("made", "loss", "effect"): its key. */
  id: string;
  /** The sentence as plain text. When it changes, the words crossfade. */
  words: string;
  /** The sentence as shown, with the object names in `strong`. Defaults to `words`. */
  content?: React.ReactNode;
  /**
   * `warning` for data that is lost ("Erases sdd: …"): the warning shape and the warning label
   * (rethink 3.7), the one place a form shows a status colour, because the loss is real.
   */
  tone?: "default" | "warning";
  /** The 16px icon at the sentence's start. A `warning` sentence always takes the warning shape. */
  icon?: React.ReactNode;
  /** Beside the sentence: a `CopyButton` for an address it gives. */
  action?: React.ReactNode;
}

interface ConsequenceListProps extends Omit<
  React.ComponentProps<"ul">,
  "children"
> {
  /**
   * The facts in their order (rethink 3.7): the loss first, what is made, who gets it, how it is
   * reached, side effects on the whole NAS, and when it takes effect, always last.
   */
  items: readonly Consequence[];
  /** Names the list: "What pressing the button does". */
  "aria-label": string;
}

/**
 * The live consequence summary (rethink 3.7): one fact per line, each with its icon, generated from
 * the form's answers. What is there when the page opens is simply there. Afterwards, in answer to the
 * person, a new sentence fades in, a removed one leaves and gives up its height (`LeavingItem`), and a
 * changed one crossfades its words.
 */
function ConsequenceList({ items, className, ...props }: ConsequenceListProps) {
  const { entries, left } = useLeavingItems(items, (item) => item.id);
  // The sentences and their words as the page opened with them: those never animate in.
  const [opened] = React.useState(
    () =>
      new Set(items.flatMap((item) => [item.id, `${item.id}|${item.words}`])),
  );
  return (
    <ul
      data-slot="consequence-list"
      className={cn(
        "m-0 flex list-none flex-col gap-3 p-0 [--leave-gap:0.75rem] compact:gap-2 compact:[--leave-gap:0.5rem]",
        className,
      )}
      {...props}
    >
      {entries.map(({ key, item, leaving }) => {
        const warning = item.tone === "warning";
        return (
          <LeavingItem
            key={key}
            leaving={leaving}
            onLeft={() => {
              left(key);
            }}
            data-tone={item.tone ?? "default"}
            className={cn(!opened.has(key) && "animate-fade-in")}
          >
            <div className="grid grid-cols-[1.125rem_minmax(0,1fr)_auto] items-start gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  "flex pt-[3px] [&_svg]:size-4",
                  warning ? "text-warning-stroke" : "text-muted-foreground",
                )}
              >
                {warning ? <TriangleAlert /> : item.icon}
              </span>
              <span
                key={item.words}
                className={cn(
                  "[overflow-wrap:anywhere] [&_strong]:font-semibold [&_strong]:text-foreground",
                  warning && "font-medium text-warning-label",
                  !opened.has(`${item.id}|${item.words}`) && "animate-fade-in",
                )}
              >
                {item.content ?? item.words}
              </span>
              {item.action ? (
                <span className="-my-1 flex">{item.action}</span>
              ) : null}
            </div>
          </LeavingItem>
        );
      })}
    </ul>
  );
}

export { ConsequenceList };
export type { Consequence, ConsequenceListProps };

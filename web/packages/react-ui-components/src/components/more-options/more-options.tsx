// SPDX-License-Identifier: GPL-3.0-or-later
import * as React from "react";
import { cn } from "../../utils";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
} from "../disclosure/disclosure";

interface MoreOptionsProps extends Omit<
  React.ComponentProps<typeof Disclosure>,
  "children"
> {
  /** Named for what is inside (rethink 3.5): "More options: tags, warning level". */
  label: React.ReactNode;
  /** How many of the options inside are not at their default. */
  changed?: number;
  /**
   * Said right after the label while `changed` is more than 0, with its own leading punctuation:
   * ", 1 changed". Translated as one phrase; the count is found in it and glides in when it changes.
   */
  changedLabel?: string;
  /** The rarely set fields, indented under the trigger. */
  children: React.ReactNode;
}

/** The phrase with its count set apart, so the number alone moves when it changes. */
function Changed({
  phrase,
  count,
  opened,
}: {
  phrase: string;
  count: number;
  /** The count the page opened with. */
  opened: number;
}) {
  const digits = String(count);
  const at = phrase.indexOf(digits);
  if (at < 0) {
    return <>{phrase}</>;
  }
  return (
    <>
      {phrase.slice(0, at)}
      <span
        key={digits}
        data-slot="more-options-count"
        // Only a change moves: the count the page opened with is simply there.
        data-arrived={count !== opened || undefined}
      >
        {digits}
      </span>
      {phrase.slice(at + digits.length)}
    </>
  );
}

/**
 * The pro options of one question (rethink 3.5): a disclosure at the end of the section it belongs
 * to, named for its contents, that says when it hides a change ("More options: tags, warning level,
 * 1 changed"). Nothing that can surprise is hidden in it: a consequence of what is set inside goes
 * in the summary as well. `open` / `onOpenChange` as `Disclosure`, so a form can remember it open.
 */
function MoreOptions({
  label,
  changed = 0,
  changedLabel,
  className,
  children,
  ...props
}: MoreOptionsProps) {
  const [opened] = React.useState(changed);
  return (
    <Disclosure data-slot="more-options" className={cn(className)} {...props}>
      <DisclosureTrigger>
        {label}
        {changed > 0 && changedLabel ? (
          <span className="font-semibold">
            <Changed phrase={changedLabel} count={changed} opened={opened} />
          </span>
        ) : null}
      </DisclosureTrigger>
      <DisclosurePanel>
        <div className="flex flex-col gap-4 py-1 ps-6">{children}</div>
      </DisclosurePanel>
    </Disclosure>
  );
}

export { MoreOptions };
export type { MoreOptionsProps };

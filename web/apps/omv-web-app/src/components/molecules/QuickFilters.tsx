// SPDX-License-Identifier: GPL-3.0-or-later
// A list's quick filters (rethink 4.6; redesign-shares 2): the few states people filter by, as words
// with their counts. A radio group with one tab stop: the arrow keys move and choose, Home and End go
// to the ends. The chosen one is in the selection ink and medium weight with the selection mark under
// it, so it is never colour alone; the count is plain secondary text after the word, never a badge,
// and a filter for a problem keeps its status icon before the word while it counts any.
import { StatusIcon } from "@atrium-ui/react-ui-components";
import { useRef, type KeyboardEvent } from "react";
import { filterKeyTarget } from "../../shell/filterKeyTarget.ts";

export interface QuickFilterOption<V extends string> {
  value: V;
  label: string;
  count: number;
  /** A filter for a problem state: its status icon before the word, while its count is not 0. */
  status?: "critical" | "warning";
}

export function QuickFilters<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  /** The group's accessible name: "Show". */
  label: string;
  value: V;
  options: readonly QuickFilterOption<V>[];
  onChange: (value: V) => void;
}) {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const rtl = event.currentTarget.closest("[dir=rtl]") !== null;
    const target = filterKeyTarget(event.key, i, options.length, rtl);
    const option = target === null ? undefined : options[target];
    if (target === null || option === undefined) {
      return;
    }
    event.preventDefault();
    onChange(option.value);
    buttonsRef.current[target]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex max-w-full flex-wrap items-stretch gap-x-1 gap-y-0.5"
    >
      {options.map((option, i) => {
        const chosen = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonsRef.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={chosen}
            tabIndex={chosen ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, i)}
            className={
              "relative inline-flex min-h-control-sm flex-none cursor-pointer items-center gap-1.5 rounded-sm px-2 text-sm whitespace-nowrap transition-colors duration-fast " +
              (chosen
                ? "font-medium text-selected-label after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-selected-mark"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            {option.status !== undefined && option.count > 0 ? (
              <StatusIcon status={option.status} className="size-4" />
            ) : null}
            <span>{option.label}</span>
            <span className="font-regular text-muted-foreground tabular-nums">
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

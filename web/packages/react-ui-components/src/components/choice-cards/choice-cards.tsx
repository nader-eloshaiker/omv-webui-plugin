// SPDX-License-Identifier: GPL-3.0-or-later
import { Checkbox } from "@base-ui/react/checkbox";
import { CheckboxGroup } from "@base-ui/react/checkbox-group";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cva } from "class-variance-authority";
import { TriangleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";

interface ChoiceCardsContextValue {
  type: "radio" | "checkbox";
  isChecked: (value: string) => boolean;
}

const ChoiceCardsContext = React.createContext<ChoiceCardsContextValue | null>(
  null,
);

interface ChoiceCardsBaseProps {
  /** Names the choice for assistive technology when no visible heading does: "Disk to use". */
  "aria-label"?: string;
  /** Or the id of the visible words that name it (a `FormSection`'s question). */
  "aria-labelledby"?: string;
  /** Ids of the lines that describe the whole choice, such as its error under the list. */
  "aria-describedby"?: string;
  /** The choice was refused (an error summary points here): its outer edges turn critical. */
  invalid?: boolean;
  /** Identifies the value when a form is submitted. */
  name?: string;
  className?: string;
  /**
   * The `ChoiceCard`s in reading order, or `ChoiceCardGroup` sections of them ("Empty", "Holds
   * something: erased if you choose it"). Four cards in a group at most (rethink 3.6).
   */
  children: React.ReactNode;
}

interface ChoiceCardsRadioProps<V extends string> extends ChoiceCardsBaseProps {
  /** One of a few (the default): a radio group, one tab stop, the arrow keys move and choose. */
  type?: "radio";
  /** The chosen card's value, or null before anything is chosen. */
  value: V | null;
  onValueChange: (value: V) => void;
}

interface ChoiceCardsCheckboxProps<
  V extends string,
> extends ChoiceCardsBaseProps {
  /** Several at once: each card a checkbox, its own tab stop, Space ticks it. */
  type: "checkbox";
  value: readonly V[];
  onValueChange: (value: V[]) => void;
}

type ChoiceCardsProps<V extends string = string> =
  ChoiceCardsRadioProps<V> | ChoiceCardsCheckboxProps<V>;

const listClass =
  "flex min-w-0 flex-col border-y border-border [[data-invalid]_&]:border-critical-stroke";

function isGroup(node: React.ReactNode) {
  return React.isValidElement(node) && node.type === ChoiceCardGroup;
}

/**
 * A choice with consequences (rethink 3.6): format, how disks are combined, which disk, an access
 * preset. Not a row of same-shaped tiles: the options read down as a list, one per row with its
 * control at the start, rows apart by a hairline, the chosen one on the selection ground (Sky, never
 * the accent). On Base UI's RadioGroup (`type="radio"`, the default: one tab stop, arrows move and
 * choose) or CheckboxGroup (`type="checkbox"`). An unavailable card stays in the list, readable, with
 * its reason in place of its line.
 */
function ChoiceCards<V extends string = string>(props: ChoiceCardsProps<V>) {
  const {
    "aria-label": ariaLabel,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    invalid = false,
    name,
    className,
    children,
  } = props;
  const grouped = React.Children.toArray(children).some(isGroup);
  const body = grouped ? (
    children
  ) : (
    <div data-slot="choice-card-list" className={listClass}>
      {children}
    </div>
  );
  const rootClass = cn(
    "flex min-w-0 flex-col gap-4.5 compact:gap-3.5",
    className,
  );
  const shared = {
    "data-slot": "choice-cards",
    "data-invalid": invalid || undefined,
    "aria-label": ariaLabel,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
    className: rootClass,
  };
  if (props.type === "checkbox") {
    const chosen = props.value;
    const onValueChange = props.onValueChange;
    return (
      <ChoiceCardsContext
        value={{
          type: "checkbox",
          isChecked: (value) => chosen.includes(value as V),
        }}
      >
        <CheckboxGroup
          {...shared}
          value={[...chosen]}
          onValueChange={(next: string[]) => onValueChange(next as V[])}
        >
          {body}
        </CheckboxGroup>
      </ChoiceCardsContext>
    );
  }
  const chosen = props.value;
  const onValueChange = props.onValueChange;
  return (
    <ChoiceCardsContext
      value={{ type: "radio", isChecked: (value) => value === chosen }}
    >
      <RadioGroup
        {...shared}
        name={name}
        value={chosen}
        onValueChange={(next) => onValueChange(next as V)}
      >
        {body}
      </RadioGroup>
    </ChoiceCardsContext>
  );
}

interface ChoiceCardGroupProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  /** The section's short heading, always visible: "Empty", "RAID arrays". It names the section. */
  heading: React.ReactNode;
  /** The section's cards. Leave out a section that has none rather than render it empty. */
  children: React.ReactNode;
}

/**
 * A headed section of a `ChoiceCards` (redesign-add-storage 1.3: "Empty", "RAID arrays", "Holds
 * something: erased if you choose it"): a `group` named by its heading. It only labels: a radio
 * choice stays one tab stop and the arrows run on from one section into the next.
 */
function ChoiceCardGroup({
  heading,
  className,
  children,
  ...props
}: ChoiceCardGroupProps) {
  const id = React.useId();
  return (
    <div
      role="group"
      data-slot="choice-card-group"
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
      {...props}
    >
      <p
        id={id}
        className="text-sm font-semibold [overflow-wrap:anywhere] text-muted-foreground"
      >
        {heading}
      </p>
      <div data-slot="choice-card-list" className={listClass}>
        {children}
      </div>
    </div>
  );
}

const cardClass = cva(
  "relative grid cursor-pointer gap-x-3 border-t border-border px-2.5 py-3 text-foreground first:border-t-0 compact:py-2 " +
    "transition-colors duration-fast ease-standard hover:bg-muted " +
    "data-checked:bg-selected " +
    // The card draws the focus ring of the control inside it, inside its own edge.
    "has-[[data-slot=choice-card-control]:focus-visible]:outline-2 has-[[data-slot=choice-card-control]:focus-visible]:-outline-offset-2 has-[[data-slot=choice-card-control]:focus-visible]:outline-focus-ring " +
    "data-unavailable:cursor-not-allowed data-unavailable:text-muted-foreground data-unavailable:hover:bg-transparent",
  {
    variants: {
      // Which columns the card has: the control, a picture at the start, the words, a glyph at the end.
      shape: {
        plain: "grid-cols-[1.125rem_minmax(0,1fr)] items-start",
        glyph: "grid-cols-[1.125rem_minmax(0,1fr)_auto] items-start",
        picture:
          "grid-cols-[1.125rem_2.75rem_minmax(0,1fr)] items-center gap-x-3.5",
        both: "grid-cols-[1.125rem_2.75rem_minmax(0,1fr)_auto] items-center gap-x-3.5",
      },
    },
    defaultVariants: { shape: "plain" },
  },
);

const titleClass = cva("font-semibold [overflow-wrap:anywhere]", {
  variants: {
    // `large` for things told apart by a figure first: a drive's size.
    size: {
      base: "text-base",
      large: "text-lg tabular-nums",
    },
  },
  defaultVariants: { size: "base" },
});

const termClass = cva("font-medium", {
  variants: {
    size: {
      base: "text-xs text-tertiary-foreground",
      large: "text-base text-muted-foreground",
    },
  },
  defaultVariants: { size: "base" },
});

interface ChoiceCardProps extends Omit<
  React.ComponentProps<"label">,
  "title" | "children"
> {
  value: string;
  /** What the choice is: "Mirror", "Standard", "8.0 GiB". It names the control. */
  title: React.ReactNode;
  /** The technical term, after the title in secondary text (N5): "RAID 1", "EXT4", "hard disk". */
  term?: React.ReactNode;
  /** `large` sets the title at the size step, for a drive told apart by its size first. */
  titleSize?: "base" | "large";
  /** What it means for the person, one line under the title. Replaced by `unavailable` when set. */
  line?: React.ReactNode;
  /** A fact in tabular figures under the line, where it helps: "412 GiB free of 931 GiB". */
  fact?: React.ReactNode;
  /** A usage bar under the fact, 0 to 1: filled, never outlined (style guide 5.6). */
  used?: number;
  /**
   * What the choice risks, in the warning shape and the warning label: "One failing disk loses
   * everything." The one place a choice shows a status colour, because the loss is real.
   */
  warning?: React.ReactNode;
  /** The word for the one recommended card ("Recommended"), in secondary text. One card at most. */
  recommended?: React.ReactNode;
  /**
   * Why it cannot be chosen now: "Choose 2 more disks." The card stays visible and readable, its
   * reason in place of its line, and it cannot be chosen (rethink 3.6).
   */
  unavailable?: React.ReactNode;
  /** A drawing at the card's start: the disk drawn as its kind (`DrivePicture` at `tile`). */
  picture?: React.ReactNode;
  /** A small drawing at the card's end that shows the choice: how disks are combined. */
  glyph?: React.ReactNode;
  /** More about the thing, under the line at body size: a drive's model, device and serial number. */
  children?: React.ReactNode;
}

/**
 * One card of a `ChoiceCards`. The whole card is the control's label; the title names it, the rest
 * describes it. Decorative drawings (`picture`, `glyph`) are hidden from assistive technology.
 */
function ChoiceCard({
  value,
  title,
  term,
  titleSize = "base",
  line,
  fact,
  used,
  warning,
  recommended,
  unavailable,
  picture,
  glyph,
  className,
  children,
  ...props
}: ChoiceCardProps) {
  const context = React.use(ChoiceCardsContext);
  if (!context) {
    throw new Error("ChoiceCard must be inside ChoiceCards.");
  }
  const id = React.useId();
  const titleId = `${id}-title`;
  const lineId = `${id}-line`;
  const moreId = `${id}-more`;
  const checked = context.isChecked(value);
  const blocked = unavailable !== undefined && unavailable !== null;
  const shownLine = blocked ? unavailable : line;
  const hasMore =
    !blocked &&
    (Boolean(children) ||
      fact !== undefined ||
      used !== undefined ||
      Boolean(warning));
  const describedBy =
    [shownLine ? lineId : null, hasMore ? moreId : null]
      .filter(Boolean)
      .join(" ") || undefined;
  const shape =
    picture && glyph ? "both" : picture ? "picture" : glyph ? "glyph" : "plain";
  const control =
    context.type === "checkbox" ? (
      <Checkbox.Root
        data-slot="choice-card-control"
        value={value}
        disabled={blocked}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        className={cn(
          "relative inline-flex size-4.5 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-input bg-surface text-selected-mark-foreground outline-hidden",
          "transition-[background-color,border-color] duration-fast ease-standard",
          "data-checked:border-selected-mark data-checked:bg-selected-mark",
          "data-disabled:border-dashed data-disabled:bg-transparent",
        )}
      >
        <Checkbox.Indicator
          keepMounted
          className="flex data-unchecked:invisible"
          render={(indicatorProps, state) => (
            <span {...indicatorProps}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-3.5 fill-none stroke-current stroke-[2.4]"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  d="m5 12.5 4.5 4.5L19 7.5"
                  pathLength={1}
                  strokeDasharray={1}
                  className={cn(
                    "transition-[stroke-dashoffset] duration-base ease-standard",
                    state.checked
                      ? "[stroke-dashoffset:0]"
                      : "[stroke-dashoffset:1]",
                  )}
                />
              </svg>
            </span>
          )}
        />
      </Checkbox.Root>
    ) : (
      <Radio.Root
        data-slot="choice-card-control"
        value={value}
        disabled={blocked}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        className={cn(
          "relative inline-flex size-4.5 shrink-0 rounded-full border-[1.5px] border-input bg-surface outline-hidden",
          "transition-[border-color] duration-fast ease-standard",
          "data-checked:border-selected-mark",
          "data-disabled:border-dashed data-disabled:bg-transparent",
        )}
      >
        <Radio.Indicator
          keepMounted
          className="absolute inset-[3px] rounded-full bg-selected-mark transition-[scale] duration-fast ease-settle data-unchecked:scale-0"
        />
      </Radio.Root>
    );
  return (
    <label
      data-slot="choice-card"
      data-checked={checked || undefined}
      data-unavailable={blocked || undefined}
      className={cn(cardClass({ shape }), className)}
      {...props}
    >
      <span
        className={cn(
          "flex h-[1lh] items-center",
          picture ? "self-center" : "self-start",
        )}
      >
        {control}
      </span>
      {picture ? (
        <span
          aria-hidden="true"
          className="flex min-h-14 items-center justify-center text-muted-foreground"
        >
          {picture}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          id={titleId}
          className={cn(
            titleClass({ size: titleSize }),
            checked && "text-selected-label",
            blocked && "text-muted-foreground",
          )}
        >
          {title}
          {term ? (
            <>
              {" "}
              <span className={termClass({ size: titleSize })}>{term}</span>
            </>
          ) : null}
        </span>
        {shownLine ? (
          <span
            id={lineId}
            className={cn(
              "[overflow-wrap:anywhere]",
              titleSize === "large"
                ? "text-base text-foreground"
                : "text-sm text-muted-foreground",
              blocked && "text-sm text-muted-foreground",
            )}
          >
            {shownLine}
          </span>
        ) : null}
        <span id={moreId} className="contents">
          {children && !blocked ? (
            <span className="flex min-w-0 flex-col gap-0.5">{children}</span>
          ) : null}
          {fact !== undefined && !blocked ? (
            <span className="mt-1 text-sm text-foreground tabular-nums">
              {fact}
            </span>
          ) : null}
          {used !== undefined && !blocked ? (
            <span
              aria-hidden="true"
              className="mt-1 block h-1.5 w-[min(100%,16rem)] overflow-hidden rounded-full bg-usage-empty"
            >
              <span
                className="block h-full w-[calc(var(--v,0)*100%)] rounded-[inherit] bg-usage"
                style={
                  {
                    "--v": Math.min(1, Math.max(0, used)),
                  } as React.CSSProperties
                }
              />
            </span>
          ) : null}
          {warning && !blocked ? (
            <span className="mt-0.5 flex items-start gap-1.5 text-sm font-medium text-warning-label">
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-warning-stroke"
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {warning}
              </span>
            </span>
          ) : null}
          {recommended ? (
            <span className="text-sm text-muted-foreground">{recommended}</span>
          ) : null}
        </span>
      </span>
      {glyph ? (
        <span
          aria-hidden="true"
          className={cn("flex self-center ps-2", blocked && "opacity-50")}
        >
          {glyph}
        </span>
      ) : null}
    </label>
  );
}

export { ChoiceCard, ChoiceCardGroup, ChoiceCards };
export type { ChoiceCardGroupProps, ChoiceCardProps, ChoiceCardsProps };

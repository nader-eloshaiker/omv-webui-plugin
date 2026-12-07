// SPDX-License-Identifier: GPL-3.0-or-later
import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import { CircleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "../../utils";
import { Explain } from "../explain/explain";
import { useUiWords } from "../ui-provider/ui-words";
import {
  controlClass,
  type FieldWidth,
  fieldWidthClass,
} from "./control-class";

/*
 * A field's hint is tucked behind an (i) beside its label (owner, 2026-12-07): it helps the first few
 * times and then only takes space. The hint tells the field it exists, the label draws the (i) that
 * shows it, and the hint stays in the page for assistive technology, linked to the control as before.
 * A field with no `FieldLabel` (a fieldset's legend names it) keeps its hint in view, and so does a
 * hint marked `visible`: one that changes with the value, or that the reader must not miss.
 */
interface HintSlot {
  hint: React.ReactNode;
  setHint: (hint: React.ReactNode) => void;
  labelled: boolean;
  setLabelled: (labelled: boolean) => void;
}

const HintSlotContext = React.createContext<HintSlot | null>(null);

/**
 * One form field: label above, control, hint, error. On Base UI's Field, which links the label to the
 * control and the hint and error to it through `aria-describedby`; nothing here wires that by hand.
 * Pass `invalid` from the form library when the value has been checked and refused.
 */
function Field({
  className,
  children,
  ...props
}: React.ComponentProps<typeof BaseField.Root>) {
  const [hint, setHint] = React.useState<React.ReactNode>(null);
  const [labelled, setLabelled] = React.useState(false);
  const slot = React.useMemo(
    () => ({ hint, setHint, labelled, setLabelled }),
    [hint, labelled],
  );
  return (
    <BaseField.Root
      data-slot="field"
      className={cn("flex flex-col gap-1", className)}
      {...props}
    >
      <HintSlotContext value={slot}>{children}</HintSlotContext>
    </BaseField.Root>
  );
}

/** The label's own words, without the marks inside it ("Required"), for the (i)'s name. */
function plainWords(children: React.ReactNode): string | undefined {
  const parts: readonly unknown[] = Array.isArray(children)
    ? children
    : [children];
  const words = parts
    .filter((part) => typeof part === "string" || typeof part === "number")
    .join("")
    .trim();
  return words === "" ? undefined : words;
}

/** The label, always visible, above the control; with a hint, the (i) that shows it beside it. */
function FieldLabel({
  className,
  children,
  explainName,
  ...props
}: React.ComponentProps<typeof BaseField.Label> & {
  /**
   * The words of the label when it holds more than words (a checkbox): the (i) is named "More about"
   * and these words. Its own `aria-label`, so the label names the control alone.
   */
  explainName?: string;
}) {
  const words = useUiWords();
  const slot = React.use(HintSlotContext);
  const setLabelled = slot?.setLabelled;
  React.useLayoutEffect(() => {
    if (!setLabelled) {
      return;
    }
    setLabelled(true);
    return () => {
      setLabelled(false);
    };
  }, [setLabelled]);
  const hint = slot?.hint;
  const label = (
    <BaseField.Label
      data-slot="field-label"
      className={cn(
        "text-base font-medium text-foreground data-disabled:text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </BaseField.Label>
  );
  if (!hint) {
    return label;
  }
  const name = explainName ?? plainWords(children);
  return (
    <div
      data-slot="field-label-row"
      className="flex w-fit max-w-full items-start gap-1"
    >
      {label}
      <Explain
        label={name ? `${words.explainAbout} ${name}` : words.explainMore}
        className="-my-px"
      >
        {hint}
      </Explain>
    </div>
  );
}

/** The required marker, in words (style guide 5.3): put it inside the label, e.g. "Required". */
function FieldRequired({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="field-required"
      className={cn("ms-1.5 font-regular text-muted-foreground", className)}
      {...props}
    />
  );
}

interface FieldWidthProps {
  /**
   * How wide the field is, by what it holds (owner decision 5): `name` for a name or a password,
   * `number` for a number with its unit beside it, `address` for an IPv4 address, `wide` for an
   * IPv6 or email address, `code` for a short code, date or time; `full` (the default) only for free
   * text, descriptions, paths and lists. Never wider than its column.
   */
  width?: FieldWidth;
}

/** A text input inside a Field, as wide as what it holds. */
function FieldControl({
  className,
  width,
  ...props
}: Omit<React.ComponentProps<typeof BaseField.Control>, "width"> &
  FieldWidthProps) {
  return (
    <BaseField.Control
      data-slot="field-control"
      data-width={width ?? "full"}
      className={cn(controlClass, fieldWidthClass({ width }), className)}
      {...props}
    />
  );
}

/**
 * What the setting does, in plain words. Tucked behind the label's (i) and kept for assistive
 * technology; `visible` keeps it in view below the control (a hint that changes with the value).
 */
function FieldHint({
  className,
  visible = false,
  children,
  ...props
}: React.ComponentProps<typeof BaseField.Description> & {
  /** Keep it in view below the control instead of behind the (i). */
  visible?: boolean;
}) {
  const slot = React.use(HintSlotContext);
  const setHint = slot?.setHint;
  const content = children as React.ReactNode;
  React.useLayoutEffect(() => {
    if (!setHint || visible) {
      return;
    }
    setHint(content ?? null);
    return () => {
      setHint(null);
    };
  }, [setHint, content, visible]);
  const tucked = slot !== null && slot.labelled && !visible;
  return (
    <BaseField.Description
      data-slot="field-hint"
      data-tucked={tucked || undefined}
      className={cn(
        tucked ? "sr-only" : "text-sm text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </BaseField.Description>
  );
}

/**
 * How to fix the value, with an icon so the error is not colour alone. Shown whenever it is rendered
 * (the form library decides when); `match` is forwarded for Base UI's own validity checks.
 */
function FieldError({
  className,
  children,
  match = true,
  ...props
}: React.ComponentProps<typeof BaseField.Error>) {
  return (
    <BaseField.Error
      data-slot="field-error"
      match={match}
      className={cn(
        "flex items-start gap-1.5 text-sm text-critical-label",
        className,
      )}
      {...props}
    >
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
      />
      <span>{children}</span>
    </BaseField.Error>
  );
}

/** A text input outside a Field (a table search box). Give it an accessible name. */
function Input({
  className,
  width,
  ...props
}: Omit<React.ComponentProps<typeof BaseInput>, "width"> & FieldWidthProps) {
  return (
    <BaseInput
      data-slot="input"
      data-width={width ?? "full"}
      className={cn(controlClass, fieldWidthClass({ width }), className)}
      {...props}
    />
  );
}

/**
 * A form's column of questions, capped at a readable measure (640px, owner decision 5): fields
 * inside it are as wide as what they hold, and even free text never runs the page's width.
 */
function FormColumn({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="form-column"
      className={cn("flex w-full max-w-160 min-w-0 flex-col gap-5", className)}
      {...props}
    />
  );
}

export {
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FieldRequired,
  FormColumn,
  Input,
};
export type { FieldWidth, FieldWidthProps };

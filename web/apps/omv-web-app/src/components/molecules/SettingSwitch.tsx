// SPDX-License-Identifier: GPL-3.0-or-later
// One settings row (foundation 11; redesign-shares 3.4, 3.5): its label and one line of what it does
// on the left, the switch on the right, and what turning it on or off would cost under the line, in the
// warning shape on the neutral surface (a choice, not a fault: nothing that can surprise is hidden).
// The switch is named by the label and described by the line and the warning, so a screen reader hears
// the consequence when it reaches the switch. A switch that cannot be used now stays focusable with its
// reason as its line (`unavailable`). Changing it changes the page's draft; the save bar saves it.
import { Switch } from "@omv-webui/react-ui-components";
import { TriangleAlert } from "lucide-react";
import { useId, type ReactNode, type Ref } from "react";

export function SettingSwitch({
  label,
  hint,
  warning,
  checked,
  onCheckedChange,
  unavailable,
  switchRef,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  /** Its consequence, in the warning shape. */
  warning?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Why it cannot be changed now; shown in place of the line. */
  unavailable?: ReactNode;
  switchRef?: Ref<HTMLElement>;
  /** More under the words: a field the setting opens, a link. */
  children?: ReactNode;
}) {
  const id = useId();
  const lineId = `${id}-line`;
  const warnId = `${id}-warn`;
  const line = unavailable ?? hint;
  const describedBy =
    [line === undefined ? null : lineId, warning ? warnId : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border py-3.5 first:border-t-0 first:pt-0">
      <div className="flex min-w-0 max-w-prose flex-col gap-0.5">
        <label htmlFor={id} className="font-medium text-foreground">
          {label}
        </label>
        {line === undefined ? null : (
          <div id={lineId} className="text-sm text-muted-foreground">
            {line}
          </div>
        )}
        {warning ? (
          <p
            id={warnId}
            className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warning-label"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-warning-stroke"
            />
            <span className="min-w-0">{warning}</span>
          </p>
        ) : null}
        {children}
      </div>
      <Switch
        id={id}
        ref={switchRef}
        aria-describedby={describedBy}
        checked={checked}
        disabled={unavailable !== undefined}
        onCheckedChange={(next) => onCheckedChange(next)}
      />
    </div>
  );
}

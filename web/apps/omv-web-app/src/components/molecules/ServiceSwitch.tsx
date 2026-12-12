// SPDX-License-Identifier: GPL-3.0-or-later
// A service's switch (docs/design/redesign-services.md 2.1): a short label and the switch with its On
// or Off beside it. Changing it is a change counted by the page's save bar, not a write; what turning
// it off cuts is said by the bar when it is about to happen. A switch that cannot be turned on now is
// unavailable, with its reason under it (the NAS's name too long for SMB), which describes it.
import { Switch } from "@atrium-ui/react-ui-components";
import { useId, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";

export function ServiceSwitch({
  label,
  checked,
  onCheckedChange,
  changed = false,
  unavailable,
  switchRef,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** It differs from what is stored: a change in the save bar. */
  changed?: boolean;
  /** Why it cannot be changed now; the switch is unavailable and described by it. */
  unavailable?: ReactNode;
  switchRef?: Ref<HTMLElement>;
}) {
  const { t } = useTranslation();
  const id = useId();
  const whyId = `${id}-why`;
  return (
    <div className="flex min-w-0 flex-col gap-line">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor={id} className="font-semibold text-foreground">
          {label}
        </label>
        <span className="inline-flex items-center gap-2">
          <Switch
            id={id}
            ref={switchRef}
            aria-describedby={unavailable === undefined ? undefined : whyId}
            checked={checked}
            disabled={unavailable !== undefined}
            onCheckedChange={(next) => onCheckedChange(next)}
          />
          <span
            aria-hidden="true"
            data-changed={changed || undefined}
            className="text-sm font-semibold text-muted-foreground data-changed:text-foreground"
          >
            {checked ? t("services.switch.on") : t("services.switch.off")}
          </span>
        </span>
      </div>
      {unavailable === undefined ? null : (
        <p id={whyId} className="max-w-prose text-sm text-muted-foreground">
          {unavailable}
        </p>
      )}
    </div>
  );
}

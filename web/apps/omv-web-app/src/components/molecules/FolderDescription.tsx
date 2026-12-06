// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's description in its Details (redesign-shares 3.6; phase 5 shares design 2.6, D12):
// "Edit" turns the value into a field, counted by the page's save bar with every other change (3.7);
// "Done" closes the field and keeps the change; Escape puts the stored description back. The save bar
// writes it first, with the folder's row read just before (0.10). Over 255 characters the field says
// so and the bar refuses. Server text as text (UI-2).
import {
  Button,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
} from "@omv-webui/react-ui-components";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { descriptionProblem } from "../../sharedFolders/nameRules.ts";

export function FolderDescription({
  stored,
  value,
  onChange,
  saving,
}: {
  /** The description as stored. */
  stored: string;
  /** The description as typed; null while unchanged. */
  value: string | null;
  onChange: (value: string | null) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const shown = value ?? stored;
  const changed = value !== null && value !== stored;
  const problem = descriptionProblem(shown);

  if (editing) {
    const close = () => {
      setEditing(false);
      requestAnimationFrame(() => editRef.current?.focus());
    };
    return (
      <div className="flex flex-col items-start gap-2">
        <Field
          invalid={problem === null ? undefined : true}
          className="w-full max-w-md"
        >
          <FieldLabel className="sr-only">
            {t("sharedFolder.description.label")}
          </FieldLabel>
          <FieldControl
            autoFocus
            value={shown}
            dir="auto"
            autoComplete="off"
            disabled={saving}
            onValueChange={(next) => onChange(next === stored ? null : next)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onChange(null);
                close();
              } else if (event.key === "Enter") {
                event.preventDefault();
                close();
              }
            }}
          />
          {problem === null ? null : (
            <FieldError match>{t(problem.key)}</FieldError>
          )}
        </Field>
        <p className="text-sm text-muted-foreground">
          {t("sharedFolder.description.hint")}
        </p>
        <Button variant="neutral" size="sm" onClick={close}>
          {t("sharedFolder.page.details.descriptionDone")}
        </Button>
      </div>
    );
  }
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-3">
        {shown === "" ? (
          <span className="text-muted-foreground">
            {t("sharedFolder.fact.descriptionNone")}
          </span>
        ) : (
          <bdi dir="auto" className="[overflow-wrap:anywhere]">
            {inertBidi(shown)}
          </bdi>
        )}
        <Button
          ref={editRef}
          variant="neutral"
          size="sm"
          disabled={saving}
          focusableWhenDisabled
          onClick={() => setEditing(true)}
        >
          {t("sharedFolder.page.details.descriptionEdit")}
        </Button>
      </span>
      {changed ? (
        <span className="text-sm text-muted-foreground">
          {t("sharedFolder.page.details.descriptionChanged")}
        </span>
      ) : null}
    </span>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// "Who may connect" in the Rsync server's folder dialog (docs/design/redesign-services.md 5; services
// design 0.4, 10.2 field 6), as cards like the ones on a folder's page: "Any computer with the name and
// password" first while a name and password are asked, then "One computer" and "Computers on one
// network", with the address or network field under the cards while one of those is chosen. A wide
// network carries its warning on its card. A value set in the classic interface that is none of these
// is shown as it is stored, with no card chosen, until the reader chooses one. Why the folder's own
// access settings do not apply waits behind the heading's (i).
//
// Controlled: the dialog holds the value (ClientValue, clientRules.ts) and says what is wrong.
// Everything from the server is text (UI-2).
import {
  ChoiceCard,
  ChoiceCards,
  Explain,
  ExplainText,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
} from "@atrium-ui/react-ui-components";
import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import type { ClientChoice, ClientValue } from "../../services/clientRules.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";

type Card = Exclude<ClientChoice, "any">;

export function RsyncWhoChoice({
  value,
  onChange,
  onBlur,
  ask,
  stored,
  warning,
  error,
  fieldError,
  readOnly = false,
}: {
  value: ClientValue;
  onChange: (value: ClientValue) => void;
  /** The address or network field was left: the moment to check it. */
  onBlur: () => void;
  /** A name and password are asked: "Any computer with the name and password" is offered. */
  ask: boolean;
  /** A value set in the classic interface, shown while no card is chosen. */
  stored?: string;
  /** The risk of the network chosen (a wide one), on its card. */
  warning?: ReactNode;
  /** What is wrong with the choice as a whole, under the cards. */
  error?: ReactNode;
  /** What is wrong with the address or network typed, under its field. */
  fieldError?: ReactNode;
  /** While the dialog saves, the field takes no typing. */
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const headId = `${id}-head`;
  const storedId = `${id}-stored`;
  const errorId = `${id}-error`;
  const chosen: Card | null =
    value.choice === "any" || (value.choice === "anyWithPassword" && !ask)
      ? null
      : value.choice;
  const typed = chosen === "one" || chosen === "network";
  const showStored = chosen === null && stored !== undefined;
  const describedBy =
    [showStored ? storedId : null, error ? errorId : null]
      .filter((x) => x !== null)
      .join(" ") || undefined;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="inline-flex items-center gap-1 font-semibold text-foreground">
        <span id={headId}>{t("module.who")}</span>
        <Explain nameId={headId}>{t("module.whoAbout")}</Explain>
        <ExplainText>{t("module.whoAbout")}</ExplainText>
      </p>
      {showStored ? (
        <p id={storedId} className="max-w-prose text-sm text-muted-foreground">
          <Trans
            i18nKey="module.client.classicValue"
            components={{ value: <IdentifierText value={inertBidi(stored)} /> }}
          />
        </p>
      ) : null}
      <ChoiceCards<Card>
        aria-labelledby={headId}
        aria-describedby={describedBy}
        value={chosen}
        invalid={error !== undefined}
        onValueChange={(choice) => onChange({ choice, text: value.text })}
      >
        {ask ? (
          <ChoiceCard
            value="anyWithPassword"
            title={t("rsyncd.who.anyWithPassword")}
            line={t("module.client.anyWithPasswordHint")}
          />
        ) : null}
        <ChoiceCard
          value="one"
          title={t("module.client.one")}
          line={t("module.client.oneHint")}
        />
        <ChoiceCard
          value="network"
          title={t("module.client.network")}
          line={t("module.client.networkHint")}
          warning={chosen === "network" ? warning : undefined}
        />
      </ChoiceCards>
      {error ? (
        <p
          id={errorId}
          className="flex items-start gap-1.5 text-sm text-critical-label"
        >
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-critical-stroke"
          />
          <span>{error}</span>
        </p>
      ) : null}
      {typed ? (
        <Field
          key={chosen}
          invalid={fieldError ? true : undefined}
          className="max-w-sm"
        >
          <FieldLabel>
            {chosen === "one"
              ? t("module.client.oneField")
              : t("module.client.networkField")}
          </FieldLabel>
          <FieldControl
            value={value.text}
            onValueChange={(text) => onChange({ choice: chosen, text })}
            onBlur={onBlur}
            placeholder={chosen === "one" ? "192.0.2.10" : "192.0.2.0/24"}
            readOnly={readOnly}
            dir="ltr"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="font-mono"
          />
          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
        </Field>
      ) : null}
    </div>
  );
}

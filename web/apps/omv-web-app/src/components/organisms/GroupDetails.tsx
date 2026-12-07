// SPDX-License-Identifier: GPL-3.0-or-later
// A group's Details (redesign-users 6.4; phase 5 users design 9.2, 9.3): the description as a field the
// save bar counts (users 0.6's rules: at most 65 characters, no colon or line break, said under the
// field as it is typed), "Why can't I rename family?", and the technical details (the group number).
// The description is written with the members, in the one setGroup of the save (6.5). Server text as
// text (UI-2).
import type { UserGroup } from "@omv-webui/react-api-omv/generated";
import {
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  PageSection,
} from "@omv-webui/react-ui-components";
import { IdCard } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { descriptionProblem } from "../../users/nameRules.ts";
import { PendingMark } from "../atoms/PendingMark.tsx";

export function GroupDetails({
  id,
  group,
  description,
  onDescriptionChange,
  pending,
  saving,
  fieldId,
}: {
  id: string;
  group: UserGroup;
  /** The description as typed; null while unchanged. */
  description: string | null;
  onDescriptionChange: (value: string | null) => void;
  /** This session saved the description and it is not applied (users 0.4). */
  pending: boolean;
  saving: boolean;
  /** The field's id, for the save bar's error summary. */
  fieldId: string;
}) {
  const { t } = useTranslation();
  const stored = group.comment ?? "";
  const shown = description ?? stored;
  const problem = descriptionProblem(shown);
  return (
    <PageSection
      id={id}
      heading={t("group.page.details.title")}
      icon={<IdCard />}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      <div className="flex max-w-[44rem] min-w-0 flex-col gap-group">
        <Field
          invalid={problem === null ? undefined : true}
          className="w-full max-w-md"
        >
          <FieldLabel>{t("group.description.label")}</FieldLabel>
          <FieldControl
            id={fieldId}
            value={shown}
            dir="auto"
            autoComplete="off"
            disabled={saving}
            onValueChange={(next) =>
              onDescriptionChange(next === stored ? null : next)
            }
          />
          <FieldHint>{t("group.description.hint")}</FieldHint>
          {problem === null ? null : (
            <FieldError match>
              {problem.key === "tooLong"
                ? t("person.details.descriptionTooLong")
                : t("person.details.descriptionChars")}
            </FieldError>
          )}
        </Field>
        <div className="flex flex-col gap-1">
          <Disclosure>
            <DisclosureTrigger>
              {t("group.rename.why", { group: isolateName(group.name) })}
            </DisclosureTrigger>
            <DisclosurePanel>
              <p className="max-w-prose text-sm text-muted-foreground">
                {t("group.rename.body")}
              </p>
            </DisclosurePanel>
          </Disclosure>
          <Disclosure>
            <DisclosureTrigger>{t("group.fact.technical")}</DisclosureTrigger>
            <DisclosurePanel>
              <FactList>
                <FactListItem>
                  <FactListLabel>{t("group.fact.number")}</FactListLabel>
                  <FactListValue className="tabular-nums">
                    {group.gid === undefined ? "" : String(group.gid)}
                  </FactListValue>
                </FactListItem>
              </FactList>
            </DisclosurePanel>
          </Disclosure>
        </div>
      </div>
    </PageSection>
  );
}

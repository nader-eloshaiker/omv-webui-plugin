// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it" on a shared folder's page (redesign-shares 3.3; phase 5 shares design 3, 0.4): the
// add form's question with the same pieces, so a folder is changed with what it was made with. Three
// cards (accessPresets: the card that matches the rows is chosen; choosing one changes the rows), then
// the people picker: groups first, each saying who is in it, then people, each with one segmented
// control. "Show as a table" switches to the built AccessGrid (search, Show, "Set all shown to") for
// many accounts; more than 12 people and groups open as the table.
//
// The rows are the page's draft: a change here is counted by the save bar, which saves it with the
// rest (3.7). When the save is refused because nobody may open a folder shared with Windows and Mac
// computers (7.3), the save bar marks this section as an error summary marks a field: the critical
// rule, one line, and the picker's rules in the critical stroke. Nothing is chosen for the reader.
import type { SharedFolder } from "@omv-webui/react-api-omv/generated";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  PageSection,
  PeoplePicker,
  Skeleton,
  type PeoplePickerRow,
} from "@omv-webui/react-ui-components";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { useState, type Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  allowedValues,
  groupLine,
  valueOf,
  type Access,
  type AccessModel,
  type AccessRow,
  type Choices,
} from "../../sharedFolders/accessModel.ts";
import {
  applyPreset,
  peopleCount,
  presetOf,
  type AccessPreset,
} from "../../sharedFolders/accessPresets.ts";
import { initials, whoCanOpen } from "../../sharedFolders/folderReach.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { UsersDeletedNote } from "../molecules/UsersDeletedNote.tsx";
import { AccessGridSection } from "./AccessGridSection.tsx";

/** More people and groups than this open as the table (3.3). */
const TABLE_FROM = 13;

const ACCESS_VALUES: readonly Access[] = ["rw", "ro", "none", "blocked"];

/** The people and groups a picker row is drawn for: everyone but the web administrator (0.4). */
const pickerRows = (model: AccessModel) => model.rows.filter((r) => !r.admin);

export function FolderAccessSection({
  id,
  folder,
  model,
  failed,
  choices,
  onChoicesChange,
  pending,
  flagged,
  guests,
  onGoToGuest,
  saving,
  focusRef,
}: {
  id: string;
  folder: SharedFolder;
  /** The access join on the stored entries the rows were changed on; undefined while read. */
  model: AccessModel | undefined;
  /** The people or the groups could not be read. */
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  choices: Choices;
  onChoicesChange: (choices: Record<string, Access>) => void;
  /** This session saved access and it is not applied yet (0.8). */
  pending: boolean;
  /** The save was refused: nobody may open it while it is shared (7.3). */
  flagged: boolean;
  /** Guest access is on, as the page now has it. */
  guests: boolean;
  /** "Change it under Windows and Mac". */
  onGoToGuest: () => void;
  saving: boolean;
  /** Where focus goes when the page points here. */
  focusRef?: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  const rows = model === undefined ? [] : pickerRows(model);
  const [asTable, setAsTable] = useState<boolean | null>(null);
  const table = asTable ?? rows.length >= TABLE_FROM;
  const [picked, setPicked] = useState<AccessPreset | null>(null);

  const accessWord = (access: Access) => t(`sharedFolder.page.who.${access}`);
  const change = (next: Record<string, Access>) => {
    setPicked(null);
    onChoicesChange(next);
  };

  let body;
  if (failed !== null) {
    body = (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("access.loadFailed")}
      </ReadFailed>
    );
  } else if (model === undefined) {
    body = (
      <div role="status" aria-busy="true" className="flex flex-col gap-pair">
        <span className="sr-only">{t("access.loading")}</span>
        <Skeleton shape="block" className="h-36 w-full max-w-[44rem]" />
        <Skeleton shape="block" className="h-40 w-full max-w-[44rem]" />
      </div>
    );
  } else if (rows.every((r) => r.kind !== "user")) {
    // Nobody on the NAS yet apart from the administrator: the grid says so and links to adding one.
    body = (
      <AccessGridSection
        label={t("sharedFolder.page.who.picker")}
        model={model}
        choices={choices}
        onChoicesChange={change}
        saving={saving}
      />
    );
  } else {
    const people = peopleCount(model);
    const preset = picked ?? presetOf(model, choices);
    const opening = whoCanOpen(model, choices).names.length;
    const line = (row: AccessRow) => {
      if (row.kind === "group") {
        const members = model.rows
          .filter((r) => r.kind === "user" && r.groups.includes(row.name))
          .map((r) => isolateName(r.name));
        return members.length === 0
          ? t("sharedFolder.page.who.groupEmpty", {
              group: isolateName(row.name),
            })
          : t("sharedFolder.page.who.groupLine", {
              group: isolateName(row.name),
              members: new Intl.ListFormat(undefined, {
                style: "long",
                type: "conjunction",
              }).format(members),
            });
      }
      const via = groupLine(row, model, choices);
      if (via === null) {
        return row.description === "" ? undefined : inertBidi(row.description);
      }
      switch (via.kind) {
        case "viaGroup":
          return t("sharedFolder.page.who.through", {
            access: accessWord(via.access),
            group: isolateName(via.group),
          });
        case "blockedVia":
          return t("sharedFolder.page.who.blockedVia", {
            group: isolateName(via.group),
          });
        case "groupBlocks":
          return t("sharedFolder.page.who.blockedByGroup", {
            group: isolateName(via.group),
          });
      }
    };
    const pickerRowsShown: PeoplePickerRow<Access>[] = rows.map((row) => ({
      id: row.id,
      name: inertBidi(row.name),
      mark:
        row.kind === "group"
          ? { icon: "group" as const }
          : { initials: initials(inertBidi(row.name)) },
      line: line(row),
      value: valueOf(row, choices),
      initialValue: row.stored,
      allowedValues: allowedValues(row),
      unavailableReason: saving
        ? t("sharedFolder.page.save.saving")
        : undefined,
    }));
    body = (
      <>
        <ChoiceCards<AccessPreset>
          aria-label={t("sharedFolder.page.who.cards")}
          value={preset}
          invalid={flagged}
          onValueChange={(next) => {
            setPicked(next);
            onChoicesChange(applyPreset(model, choices, next));
          }}
        >
          <ChoiceCard
            value="everyone"
            title={t("sharedFolder.page.who.everyone")}
            line={t("sharedFolder.page.who.everyoneLine", { count: people })}
          />
          <ChoiceCard
            value="readSome"
            title={t("sharedFolder.page.who.readSome")}
            line={t("sharedFolder.page.who.readSomeLine")}
          />
          <ChoiceCard
            value="chosen"
            title={t("sharedFolder.page.who.chosen")}
            line={t("sharedFolder.page.who.chosenLine")}
          />
        </ChoiceCards>
        <div className="flex flex-col gap-2.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-semibold text-foreground">
              {t("sharedFolder.page.who.picker")}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {t("sharedFolder.page.who.count", {
                count: opening,
                total: people,
              })}
            </span>
          </p>
          {table ? (
            <AccessGridSection
              label={t("sharedFolder.page.who.picker")}
              model={model}
              choices={choices}
              onChoicesChange={change}
              saving={saving}
            />
          ) : (
            <PeoplePicker<Access>
              aria-label={t("sharedFolder.page.who.picker")}
              options={ACCESS_VALUES.map((value) => ({
                value,
                label: accessWord(value),
              }))}
              normalValues={["rw", "ro", "none"]}
              accessValues={["rw", "ro"]}
              rows={pickerRowsShown}
              invalid={flagged}
              rowLabel={(name) =>
                t("access.rowLabel", { name: isolateName(name) })
              }
              changedLabel={t("access.changed")}
              onChange={(rowId, value) => {
                const row = rows.find((r) => r.id === rowId);
                if (row === undefined) {
                  return;
                }
                const next = Object.fromEntries(
                  Object.entries(choices).filter(([key]) => key !== rowId),
                );
                if (value !== row.stored) {
                  next[rowId] = value;
                }
                change(next);
              }}
            />
          )}
          <div>
            <Button
              variant="neutral"
              size="sm"
              onClick={() => setAsTable(!table)}
            >
              {table
                ? t("sharedFolder.page.who.asRows")
                : t("sharedFolder.page.who.asTable")}
            </Button>
          </div>
        </div>
      </>
    );
  }

  const stale = model?.stale ?? [];
  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.who.title")}
      besideHeading={pending ? <PendingMark /> : undefined}
    >
      <div
        ref={focusRef}
        tabIndex={-1}
        data-flagged={flagged || undefined}
        className={`flex max-w-[44rem] min-w-0 flex-col gap-group outline-hidden ${flagged ? "border-s-4 border-critical-stroke ps-4" : ""}`}
      >
        {flagged ? (
          <p className="flex items-start gap-2 font-medium text-critical-label">
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-critical-stroke"
            />
            <span>
              <Trans
                i18nKey="sharedFolder.page.who.flag"
                components={{ folder: <FolderNameText value={folder.name} /> }}
              />
            </span>
          </p>
        ) : null}
        {body}
        {guests ? (
          <p className="flex items-start gap-2 text-sm text-foreground">
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-warning-stroke"
            />
            <span>
              {t("sharedFolder.page.who.guestLine")}{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={onGoToGuest}
              >
                {t("sharedFolder.page.who.guestLink")}
              </button>
            </span>
          </p>
        ) : null}
        {stale.length > 0 ? (
          <p className="max-w-prose text-sm">
            {t("access.stale", {
              count: stale.length,
              names: stale.map((e) => isolateName(e.name)).join(", "),
            })}
            <UsersDeletedNote entries={stale} />
          </p>
        ) : null}
        <Disclosure>
          <DisclosureTrigger>
            {t("sharedFolder.page.who.why")}
          </DisclosureTrigger>
          <DisclosurePanel>
            <p className="max-w-prose text-sm text-muted-foreground">
              {t("access.network")}{" "}
              <ExternalLink
                href={CLASSIC.sharedFolders}
                newTabLabel={t("app.newTab")}
              >
                {t("access.networkLink")}
              </ExternalLink>
            </p>
          </DisclosurePanel>
        </Disclosure>
      </div>
    </PageSection>
  );
}

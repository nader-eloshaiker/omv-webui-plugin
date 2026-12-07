// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" (redesign-shares 3.3, 4), one component for the add form and a folder's page, so a
// folder is changed with what it was made with: three cards, "Everyone here can read and change
// files", "Everyone can read files, and some can change them" and "Only the people I choose" (accessChoice: the card
// that matches the rows is chosen; choosing one changes the rows), then the rows: the library's
// PeoplePicker (groups first, each saying who is in it, then people, each with one choice of Read and
// change, Read only or No access, Blocked only on a row that stores it; "Changed" on a changed row;
// keys 1 to 3 on a focused row), or the access table ("Show as a table", AccessGrid's search, Show and
// "Set all shown to") for many accounts: more than 12 people and groups open as the table. Under them
// the guest line when guest access is on, and the entries for accounts no longer listed.
//
// Controlled: the caller holds the choices against what the folder stores (accessModel) and saves
// them; this keeps only the card last chosen and whether the rows show as the table. A new folder
// stores nothing, so there the first card is recommended, its rows are not drawn (every person reads
// and changes), and a row is "Changed" against what its card set rather than against what is stored.
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  PeoplePicker,
  type PeoplePickerRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import {
  applyPreset,
  opensAsTable,
  peopleCount,
  pickerRows,
  presetOf,
  shownPreset,
  type WhoPreset,
} from "../../sharedFolders/accessChoice.ts";
import {
  ACCESS_VALUES,
  allowedValues,
  GIVES_ACCESS,
  groupLine,
  NORMAL_ACCESS,
  valueOf,
  withChoice,
  type Access,
  type AccessModel,
  type AccessRow,
  type Choices,
} from "../../sharedFolders/accessModel.ts";
import { initials, whoCanOpen } from "../../sharedFolders/folderReach.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { UsersDeletedNote } from "../molecules/UsersDeletedNote.tsx";
import { AccessGridSection } from "./AccessGridSection.tsx";

export function ShareAccessChoice({
  model,
  choices,
  onChoicesChange,
  newFolder = false,
  labelledBy,
  invalid = false,
  error,
  errorId,
  cardsRef,
  guests = false,
  onGoToGuest,
  saving = false,
}: {
  model: AccessModel;
  /** The rows as the reader set them, against what is stored (accessModel's `Choices`). */
  choices: Choices;
  onChoicesChange: (choices: Record<string, Access>) => void;
  /** A folder being made: nothing is stored yet (the add form). */
  newFolder?: boolean;
  /** The id of the question that names the cards; without it they are named "Who can open it". */
  labelledBy?: string;
  /** Nobody can open it while that is refused (0.9, 7.3): the cards and rows take the critical edge. */
  invalid?: boolean;
  /** The refusal's words, under the rows. */
  error?: ReactNode;
  errorId?: string;
  /** The cards' wrapper, for the error summary to move focus to the chosen card. */
  cardsRef?: Ref<HTMLDivElement>;
  /** Guest access is on: No access does not keep anyone out (3.3, item 4). */
  guests?: boolean;
  /** "Change it under Windows and Mac", where the page has that section. */
  onGoToGuest?: () => void;
  /** A save is running: every row is unavailable and says so. */
  saving?: boolean;
}) {
  const { t } = useTranslation();
  // The card last chosen, and what the rows were when it was: a new folder's "Changed" is against it.
  const [chosen, setChosen] = useState<{ card: WhoPreset; base: Choices }>(
    () => ({ card: presetOf(model, choices), base: choices }),
  );
  const [asTable, setAsTable] = useState<boolean | null>(null);
  const table = asTable ?? opensAsTable(model);
  const rows = pickerRows(model);
  const people = peopleCount(model);
  const card = shownPreset(model, choices, chosen.card);
  const accessWord = (access: Access) => t(`shareWho.${access}`);

  const line = (row: AccessRow): ReactNode => {
    if (row.kind === "group") {
      const members = model.rows
        .filter((r) => r.kind === "user" && r.groups.includes(row.name))
        .map((r) => isolateName(r.name));
      return members.length === 0
        ? t("shareWho.groupEmpty", { group: isolateName(row.name) })
        : t("shareWho.groupLine", {
            group: isolateName(row.name),
            members: members.join(", "),
          });
    }
    const via = groupLine(row, model, choices);
    if (via === null) {
      return row.description === "" ? undefined : inertBidi(row.description);
    }
    switch (via.kind) {
      case "viaGroup":
        return t("shareWho.through", {
          access: accessWord(via.access),
          group: isolateName(via.group),
        });
      case "blockedVia":
        return t("shareWho.blockedVia", { group: isolateName(via.group) });
      case "groupBlocks":
        return t("shareWho.blockedByGroup", { group: isolateName(via.group) });
    }
  };

  const pickerRowsShown: PeoplePickerRow<Access>[] = rows.map((row) => {
    const value = valueOf(row, choices);
    return {
      id: row.id,
      name: inertBidi(row.name),
      mark:
        row.kind === "group"
          ? { icon: "group" as const }
          : { initials: initials(inertBidi(row.name)) },
      line: line(row),
      value,
      initialValue: row.stored,
      changed: newFolder ? value !== valueOf(row, chosen.base) : undefined,
      allowedValues: allowedValues(row),
      unavailableReason: saving ? t("access.saving") : undefined,
    };
  });

  const chooseCard = (next: WhoPreset) => {
    const applied = applyPreset(model, choices, next);
    setChosen({ card: next, base: applied });
    onChoicesChange(applied);
  };

  const noAccounts = rows.length === 0;
  const noPeople = people === 0;
  const showRows = !noAccounts && !(newFolder && card === "everyone");
  const stale = model.stale;

  return (
    <div className="flex min-w-0 flex-col gap-group">
      {noPeople ? null : (
        <div ref={cardsRef}>
          <ChoiceCards<WhoPreset>
            aria-label={
              labelledBy === undefined ? t("shareWho.cards") : undefined
            }
            aria-labelledby={labelledBy}
            aria-describedby={invalid && errorId ? errorId : undefined}
            invalid={invalid}
            value={card}
            onValueChange={chooseCard}
          >
            <ChoiceCard
              value="everyone"
              title={t("shareWho.everyone")}
              line={t("shareWho.everyoneLine", { count: people })}
              recommended={newFolder ? t("shareWho.recommended") : undefined}
            />
            <ChoiceCard
              value="readSome"
              title={t("shareWho.readSome")}
              line={t("shareWho.readSomeLine")}
            />
            <ChoiceCard
              value="chosen"
              title={t("shareWho.chosen")}
              line={t("shareWho.chosenLine")}
            />
          </ChoiceCards>
        </div>
      )}
      {noAccounts ? (
        <p className="max-w-prose text-sm">
          {t("access.empty")}{" "}
          <Link to="/usermgmt/users/add" className={routerLinkClass}>
            {t("access.emptyLink")}
          </Link>
        </p>
      ) : null}
      {showRows ? (
        <div className="flex min-w-0 flex-col gap-pair">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-semibold text-foreground">
              {card === "readSome"
                ? t("shareWho.headChange")
                : t("shareWho.headChosen")}
            </span>
            {noPeople ? null : (
              <span className="text-sm text-muted-foreground tabular-nums">
                {t("shareWho.count", {
                  count: whoCanOpen(model, choices).names.length,
                  total: people,
                })}
              </span>
            )}
          </p>
          {table ? (
            <AccessGridSection
              label={t("shareWho.list")}
              model={model}
              choices={choices}
              onChoicesChange={onChoicesChange}
              saving={saving}
            />
          ) : (
            <PeoplePicker<Access>
              aria-label={t("shareWho.list")}
              options={ACCESS_VALUES.map((value) => ({
                value,
                label: accessWord(value),
              }))}
              normalValues={NORMAL_ACCESS}
              accessValues={GIVES_ACCESS}
              rows={pickerRowsShown}
              invalid={invalid}
              rowLabel={(name) =>
                t("access.rowLabel", { name: isolateName(name) })
              }
              changedLabel={t("access.changed")}
              onChange={(id, value) => {
                onChoicesChange(withChoice(model, choices, [id], value));
              }}
            />
          )}
          <div>
            <Button
              variant="neutral"
              size="sm"
              onClick={() => {
                setAsTable(!table);
              }}
            >
              {table ? t("shareWho.asRows") : t("shareWho.asTable")}
            </Button>
          </div>
        </div>
      ) : null}
      {invalid && error ? (
        <p
          id={errorId}
          className="text-sm font-medium text-critical-label"
          data-slot="field-error"
        >
          {error}
        </p>
      ) : null}
      {guests ? (
        <p className="flex max-w-prose items-start gap-2 text-sm text-foreground">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning-stroke"
          />
          <span>
            {t("shareWho.guestLine")}
            {onGoToGuest ? (
              <>
                {" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={onGoToGuest}
                >
                  {t("shareWho.guestLink")}
                </button>
              </>
            ) : null}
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
    </div>
  );
}

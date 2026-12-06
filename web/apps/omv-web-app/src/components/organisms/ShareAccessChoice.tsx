// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" (redesign-shares 3.3, 4): three cards, "Everyone here can read and change files",
// "Everyone can read; some can change" and "Only the people I choose", and under the last two the rows
// they set: the library's PeoplePicker (groups first, each saying who is in it, then people, each with
// one choice of Read and change, Read only or No access), or the access table ("Show as a table") for
// many accounts. A card sets the rows; the rows are what is saved (accessChoice.ts). Built for the
// add form and meant for a folder's page too: it holds no state of its own beyond what it is given.
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  PeoplePicker,
  type PeoplePickerRow,
  type SegmentedChoiceOption,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import {
  choicesOf,
  peopleRows,
  pickedFromGrid,
  presetValue,
  rowValue,
  whoAfterEdit,
  type WhoPreset,
} from "../../sharedFolders/accessChoice.ts";
import {
  effectiveAccess,
  groupLine,
  type Access,
  type AccessModel,
  type AccessRow,
} from "../../sharedFolders/accessModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { AccessGridSection } from "./AccessGridSection.tsx";

export interface ShareAccessValue {
  who: WhoPreset;
  picked: Readonly<Record<string, Access>>;
  table: boolean;
}

const NORMAL: readonly Access[] = ["rw", "ro", "none"];
const WITH_ACCESS: readonly Access[] = ["rw", "ro"];

export function ShareAccessChoice({
  model,
  value,
  onChange,
  labelledBy,
  invalid = false,
  error,
  errorId,
  cardsRef,
  guests = false,
}: {
  model: AccessModel;
  value: ShareAccessValue;
  onChange: (value: ShareAccessValue) => void;
  /** The id of the question that names the cards. */
  labelledBy?: string;
  /** Nobody can open it while that is refused (0.9): the cards and rows take the critical edge. */
  invalid?: boolean;
  /** The refusal's words, under the rows. */
  error?: ReactNode;
  errorId?: string;
  /** The cards' wrapper, for the error summary to move focus to the chosen card. */
  cardsRef?: Ref<HTMLDivElement>;
  /** Guest access is on: No access does not keep anyone out (3.3, item 4). */
  guests?: boolean;
}) {
  const { t } = useTranslation();
  const { who, picked, table } = value;
  const people = peopleRows(model);
  const choices = choicesOf(model, who, picked);
  const withAccess = people.filter(
    (r) => effectiveAccess(r, model, choices) !== "none",
  ).length;
  const accessWord = (access: Access) => t(`addShare.who.${access}`);

  const options: SegmentedChoiceOption<Access>[] = [
    { value: "rw", label: accessWord("rw") },
    { value: "ro", label: accessWord("ro") },
    { value: "none", label: accessWord("none") },
    { value: "blocked", label: accessWord("blocked") },
  ];

  const members = (group: string) =>
    people.filter((p) => p.groups.includes(group)).map((p) => p.name);

  const line = (row: AccessRow): ReactNode => {
    if (row.kind === "group") {
      const names = members(row.name);
      return names.length === 0
        ? t("addShare.who.groupEmpty")
        : t("addShare.who.groupLine", {
            members: names.map(isolateName).join(", "),
          });
    }
    const via = groupLine(row, model, choices);
    if (via?.kind === "viaGroup") {
      return t("addShare.who.viaGroup", {
        access: accessWord(via.access),
        group: isolateName(via.group),
      });
    }
    return row.description === "" ? undefined : inertBidi(row.description);
  };

  const rows: PeoplePickerRow<Access>[] = model.rows
    .filter((r) => !r.admin)
    .map((row) => {
      const own = picked[row.id];
      return {
        id: row.id,
        name: inertBidi(row.name),
        mark:
          row.kind === "group"
            ? { icon: "group" as const }
            : { initials: row.name.slice(0, 2) },
        line: line(row),
        value: rowValue(who, picked, row),
        changed: own !== undefined && own !== presetValue(who, row),
      };
    });

  const change = (next: Readonly<Record<string, Access>>) => {
    onChange({ who: whoAfterEdit(model, who, next), picked: next, table });
  };

  const noAccounts = rows.length === 0;
  const showRows = who !== "everyone" && !noAccounts;

  return (
    <div className="flex min-w-0 flex-col gap-group">
      <div ref={cardsRef}>
        <ChoiceCards<WhoPreset>
          aria-labelledby={labelledBy}
          aria-describedby={invalid && errorId ? errorId : undefined}
          invalid={invalid && !showRows}
          value={who}
          onValueChange={(next) => {
            onChange({ who: next, picked: {}, table });
          }}
        >
          <ChoiceCard
            value="everyone"
            title={t("addShare.who.everyone")}
            line={t("addShare.who.everyoneLine", { count: people.length })}
            recommended={t("addShare.who.recommended")}
          />
          <ChoiceCard
            value="readSome"
            title={t("addShare.who.readSome")}
            line={t("addShare.who.readSomeLine")}
          />
          <ChoiceCard
            value="chosen"
            title={t("addShare.who.chosen")}
            line={t("addShare.who.chosenLine")}
          />
        </ChoiceCards>
      </div>
      {noAccounts ? (
        <p className="max-w-prose text-sm">
          {t("addShare.who.noPeople")}{" "}
          <Link to="/usermgmt/users/add" className={routerLinkClass}>
            {t("addShare.who.addPerson")}
          </Link>
        </p>
      ) : null}
      {showRows ? (
        <div className="flex min-w-0 flex-col gap-pair">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-semibold text-foreground">
              {who === "readSome"
                ? t("addShare.who.headChange")
                : t("addShare.who.headChosen")}
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {t("addShare.who.count", {
                count: withAccess,
                total: people.length,
              })}
            </span>
          </p>
          {table ? (
            <AccessGridSection
              label={t("addShare.who.list")}
              model={model}
              choices={choices}
              onChoicesChange={(next) => {
                change(pickedFromGrid(model, next));
              }}
            />
          ) : (
            <PeoplePicker<Access>
              aria-label={t("addShare.who.list")}
              options={options}
              normalValues={NORMAL}
              accessValues={WITH_ACCESS}
              rows={rows}
              invalid={invalid}
              rowLabel={(name) => t("addShare.who.rowLabel", { name })}
              changedLabel={t("addShare.who.changed")}
              onChange={(id, next) => {
                change({ ...picked, [id]: next });
              }}
            />
          )}
          <div>
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                onChange({ who, picked, table: !table });
              }}
            >
              {table ? t("addShare.who.showList") : t("addShare.who.showTable")}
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
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("addShare.who.guests")}
        </p>
      ) : null}
    </div>
  );
}

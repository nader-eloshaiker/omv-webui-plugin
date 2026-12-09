// SPDX-License-Identifier: GPL-3.0-or-later
// The shared folders one person may open (redesign-users 3.3, 4), the same rows on a person's page and
// in "Add a person": the shares page's access pieces turned round, one row per shared folder in natural
// order, with one choice for the person's own entry (Read and change, Read only, No access; Blocked only
// on a row that stores it), "Changed" on a changed row, keys 1 to 3 on a focused row. The line under the
// name says the route a group gives (personAccess.folderLine), else the folder's description or its
// storage; then the guest warning, and the row's refusal when the save was refused for it. A folder that
// cannot be reached shows its state; its choice still works. "Show as a table" switches to the access
// table (search, Show, "Set all shown to"); more than 12 folders open as the table.
//
// Controlled: the caller holds the choices (the page's draft, the form's answers) and saves them.
// Server text as text (UI-2).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  AccessGrid,
  Button,
  PeoplePicker,
  type PeoplePickerRow,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import {
  ACCESS_VALUES,
  GIVES_ACCESS,
  NORMAL_ACCESS,
  type Access,
} from "../../sharedFolders/accessModel.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { FOLDER_SECTIONS } from "../../sharedFolders/folderPage.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { statusView } from "../../sharedFolders/table.ts";
import {
  folderLine,
  guestsOpen,
  ownValue,
  type AccessState,
  type PersonFolder,
} from "../../users/personAccess.ts";
import { FolderStatus } from "../atoms/FolderStatus.tsx";

/** More folders than this open as the table (3.3, item 3). */
export const ROWS_AS_TABLE_ABOVE = 12;

export function PersonFolderRows({
  name,
  folders,
  fileSystems,
  state,
  initialOf,
  onChange,
  onChangeMany,
  flagged = [],
  saving = false,
  links = true,
  listRef,
}: {
  /** The person's name as stored, or as typed so far in "Add a person". */
  name: string;
  folders: readonly PersonFolder[];
  /** For "On Data drive" under a folder without a description; leave out while unread. */
  fileSystems: readonly ConfiguredFilesystem[] | undefined;
  /** The person's own choices and their groups, as the page or the form now shows them. */
  state: AccessState;
  /** What a row is "Changed" against: what is stored, or No access for a new person. */
  initialOf: (folder: PersonFolder) => Access;
  onChange: (uuid: string, value: Access) => void;
  /** "Set all shown to" in the table. */
  onChangeMany: (uuids: readonly string[], value: Access) => void;
  /** The folders the save was refused for (users 0.10): their rows say so. */
  flagged?: readonly string[];
  /** True while a write runs (the rows say "Saving..."); a string is another reason they are read only. */
  saving?: boolean | string;
  /** Each folder's name is a link to its page (a person's page; not the add form). */
  links?: boolean;
  /** The rows' list, where "Choose shared folders" moves focus. */
  listRef?: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const [asTable, setAsTable] = useState<boolean | null>(null);
  const table = asTable ?? folders.length > ROWS_AS_TABLE_ABOVE;
  const shownName = isolateName(name);
  const accessWord = (access: Access) => t(`shareWho.${access}`);

  /** The route line, or the folder's description, or where it is kept. */
  const firstLine = (f: PersonFolder): string | undefined => {
    const line = folderLine(f, name, state);
    if (line !== null) {
      switch (line.kind) {
        case "through":
          return t("personPage.open.through", {
            access: accessWord(line.access),
            group: isolateName(line.group),
          });
        case "blockedThrough":
          return t("personPage.open.blockedThrough", {
            group: isolateName(line.group),
            name: shownName,
          });
        case "blockedOwn":
          return t("personPage.open.blockedOwn", {
            group: isolateName(line.group),
          });
      }
    }
    if (f.folder.comment !== "") {
      return inertBidi(f.folder.comment);
    }
    const fs =
      fileSystems === undefined ? undefined : folderFs(f.folder, fileSystems);
    return fs === undefined
      ? undefined
      : t("personPage.open.on", {
          fs: inertBidi(fsWords.nameOf(shownFsName(fs))),
        });
  };

  const notes = (f: PersonFolder): ReactNode[] => {
    const out: ReactNode[] = [];
    if (statusView(f.folder.status).pill !== "ok") {
      out.push(<FolderStatus key="state" status={f.folder.status} />);
    }
    if (guestsOpen(f)) {
      out.push(
        <span
          key="guests"
          className="flex items-start gap-1.5 text-warning-label"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning-stroke"
          />
          <span>{t("personPage.open.guests")}</span>
        </span>,
      );
    }
    if (flagged.includes(f.folder.uuid)) {
      out.push(
        <span
          key="flag"
          className="flex items-start gap-1.5 font-medium text-critical-label"
        >
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-critical-stroke"
          />
          <span>
            {t("personPage.open.flag", {
              name: shownName,
              folder: isolateName(f.folder.name),
            })}
          </span>
        </span>,
      );
    }
    return out;
  };

  const linkTo = (folder: SharedFolder) =>
    links && isFolderAddress(folder.uuid) ? (
      <Link
        to="/storage/shared-folders/$folder"
        params={{ folder: folder.uuid }}
        hash={FOLDER_SECTIONS.who}
      />
    ) : undefined;

  const allowed = (f: PersonFolder): readonly Access[] =>
    initialOf(f) === "blocked" ? ACCESS_VALUES : NORMAL_ACCESS;
  const options = ACCESS_VALUES.map((value) => ({
    value,
    label: accessWord(value),
  }));
  const savingReason =
    saving === true
      ? t("access.saving")
      : saving === false
        ? undefined
        : saving;

  const pickerRows: PeoplePickerRow<Access>[] = folders.map((f) => {
    const first = firstLine(f);
    const more = notes(f);
    return {
      id: f.folder.uuid,
      name: inertBidi(f.folder.name),
      mark: { icon: "shared-folder" },
      render: linkTo(f.folder),
      line:
        first === undefined && more.length === 0 ? undefined : (
          <span className="flex flex-col gap-1">
            {first === undefined ? null : <span>{first}</span>}
            {more}
          </span>
        ),
      value: ownValue(f, name, state.choices),
      initialValue: initialOf(f),
      allowedValues: allowed(f),
      unavailableReason: savingReason,
    };
  });

  return (
    <div
      ref={listRef}
      tabIndex={-1}
      className="flex min-w-0 flex-col gap-pair outline-hidden"
    >
      {table ? (
        <AccessGrid<Access>
          aria-label={t("personPage.open.list", { name: shownName })}
          columns={{
            name: t("personPage.open.colFolder"),
            kind: t("personPage.open.colSharing"),
            access: t("access.col.access"),
          }}
          options={options}
          normalValues={NORMAL_ACCESS}
          accessValues={GIVES_ACCESS}
          rows={folders.map((f) => {
            const first = firstLine(f);
            const more = notes(f);
            const lines = [...(first === undefined ? [] : [first]), ...more];
            const uuid = f.folder.uuid;
            return {
              id: uuid,
              name: inertBidi(f.folder.name),
              notes: lines.length === 0 ? undefined : lines,
              nameLink:
                links && isFolderAddress(uuid)
                  ? {
                      "aria-label": t("personPage.open.openFolder", {
                        folder: inertBidi(f.folder.name),
                      }),
                      render: (props: {
                        "aria-label": string;
                        className: string;
                        children: ReactNode;
                      }) => (
                        <Link
                          to="/storage/shared-folders/$folder"
                          params={{ folder: uuid }}
                          hash={FOLDER_SECTIONS.who}
                          {...props}
                        />
                      ),
                    }
                  : undefined,
              kind:
                f.share === undefined ? (
                  <span>{t("personAccess.notShared")}</span>
                ) : (
                  <span>{t("sharedFolders.sharing.smb")}</span>
                ),
              value: ownValue(f, name, state.choices),
              initialValue: initialOf(f),
              allowedValues: allowed(f),
              refusal: flagged.includes(uuid)
                ? t("personPage.open.flag", {
                    name: shownName,
                    folder: isolateName(f.folder.name),
                  })
                : undefined,
            };
          })}
          onChange={(uuid, value) => onChange(uuid, value)}
          onSetAll={(uuids, value) => onChangeMany(uuids, value)}
          rowLabel={(folder) =>
            t("personPage.open.rowLabel", { folder: isolateName(folder) })
          }
          changedLabel={t("access.changed")}
          search={{
            label: t("personPage.open.search"),
            clearLabel: t("access.clearSearch"),
          }}
          show={{
            label: t("access.show.label"),
            all: t("personPage.open.showAll"),
            withAccess: t("access.show.withAccess"),
            changed: t("access.show.changed"),
          }}
          setAll={{
            label: t("access.setAll"),
            applyLabel: (n) => t("access.setAllApply", { count: n }),
          }}
          countText={(shown, total) =>
            t("personPage.open.tableCount", { shown, total })
          }
          filteredEmpty={{
            message: (search) => t("personPage.open.filtered", { search }),
            clearLabel: t("access.clearSearch"),
          }}
          pagination={{
            "aria-label": t("personPage.open.search"),
            pageSizeLabel: t("table.pageSize"),
            previous: {
              label: t("table.previous"),
              unavailableReason: t("table.firstPageReason"),
            },
            next: {
              label: t("table.next"),
              unavailableReason: t("table.lastPageReason"),
            },
            range: (first, last, shown) =>
              t("table.range", { from: first, to: last, total: shown }),
          }}
          empty={{ message: t("personPage.open.empty") }}
          saving={
            savingReason === undefined ? undefined : { label: savingReason }
          }
        />
      ) : (
        <PeoplePicker<Access>
          aria-label={t("personPage.open.list", { name: shownName })}
          options={options}
          normalValues={NORMAL_ACCESS}
          keyValues={NORMAL_ACCESS}
          accessValues={GIVES_ACCESS}
          rows={pickerRows}
          invalid={flagged.length > 0}
          rowLabel={(folder) =>
            t("personPage.open.rowLabel", { folder: isolateName(folder) })
          }
          changedLabel={t("access.changed")}
          onChange={(uuid, value) => onChange(uuid, value)}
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
  );
}

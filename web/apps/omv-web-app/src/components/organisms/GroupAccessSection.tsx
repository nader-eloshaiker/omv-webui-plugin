// SPDX-License-Identifier: GPL-3.0-or-later
// "What family can open" (redesign-users 6.3, 7 question 3; phase 5 users design 9.5, 0.10): one row
// per shared folder with the group's own entry, as a person's page shows a folder (3.3): the folder
// icon, its name as a link to its page, a line (its description, else the drive it is on), and the
// choice of Read and change, Read only or No access (Blocked only on a row that stores it). Under the
// line: users 9.5's sentence naming the members who also have an entry of their own (each gets the
// most their routes give, and a block on any keeps them out: the access model's rule), that guests
// can open it anyway, and that it cannot be reached now. "Show as a table" switches to the access
// table, with its search, Show and "Set all shown to"; more than 12 folders open as the table. A change
// is not a save: the page's save bar saves it (6.5), and the add form's run writes it (users 10). When
// the save is refused because a folder would be left with nobody (0.10), the save bar points here:
// the critical line and the rows' rules in the critical stroke. Controlled; server text as text (UI-2).
import type { ConfiguredFilesystem } from "@omv-webui/react-api-omv/generated";
import {
  AccessGrid,
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  Icon,
  PageSection,
  PeoplePicker,
  Skeleton,
  StatusIcon,
  type PeoplePickerRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { CircleAlert } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { membersWithOwnChoice } from "../../groups/groupDraft.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  ACCESS_VALUES,
  GIVES_ACCESS,
  NORMAL_ACCESS,
  type Access,
} from "../../sharedFolders/accessModel.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  folderAllowed,
  folderValue,
  guestsToo,
  type FolderChoices,
  type FolderRow,
} from "../../users/accessByAccount.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

/** More folders than this open as the table (as a folder's access rows do). */
const TABLE_FROM = 12;

const list = (items: readonly string[]) =>
  new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(
    items,
  );

export interface GroupAccessRead {
  /** The rows; undefined while the folders, people or groups are read. */
  rows: FolderRow[] | undefined;
  /** A read failed: its error and Try again. */
  failed: { error: unknown; onRetry: () => void; retrying: boolean } | null;
  /** The file systems, for the drive each folder is on; undefined when not read. */
  fileSystems: readonly ConfiguredFilesystem[] | undefined;
}

/** The rows, or the table, and their read's states, without the section around them. */
export function GroupAccessPicker({
  group,
  read,
  choices,
  onChange,
  members,
  invalid = false,
  saving = false,
  form = false,
  label,
}: {
  /** The group's name, or the name typed so far in the add form ("" before one). */
  group: string;
  read: GroupAccessRead;
  choices: FolderChoices;
  /** Rows changed: by folder UUID. */
  onChange: (ids: readonly string[], value: Access) => void;
  /** Who is in it now: the 9.5 line names those with their own entry. */
  members: readonly string[];
  invalid?: boolean;
  saving?: boolean;
  /** In the add form: nothing is saved yet, so no row is marked as changed. */
  form?: boolean;
  label: string;
}) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const [asTable, setAsTable] = useState<boolean | null>(null);
  const { rows, failed, fileSystems } = read;

  if (failed !== null) {
    return (
      <ReadFailed
        error={failed.error}
        retrying={failed.retrying}
        onRetry={failed.onRetry}
      >
        {t("personAccess.loadFailed")}
      </ReadFailed>
    );
  }
  if (rows === undefined) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-pair">
        <span className="sr-only">{t("personAccess.loading")}</span>
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="text-sm">
        {t("personAccess.empty")}{" "}
        <Link to="/storage/shared-folders/add" className={routerLinkClass}>
          {t("personAccess.emptyLink")}
        </Link>
      </p>
    );
  }

  const name = group === "" ? t("group.page.who.thisGroup") : group;
  const lineOf = (r: FolderRow): string => {
    if (r.folder.comment !== "") {
      return inertBidi(r.folder.comment);
    }
    const fs =
      fileSystems === undefined ? undefined : folderFs(r.folder, fileSystems);
    return fs === undefined
      ? ""
      : t("group.page.open.onDrive", { drive: fsWords.nameText(fs) });
  };
  const notes = (r: FolderRow): { key: string; node: ReactNode }[] => {
    const out: { key: string; node: ReactNode }[] = [];
    if (r.folder.status !== "OK") {
      out.push({
        key: "notOk",
        node: (
          <span className="inline-flex items-center gap-1.5 text-critical-label">
            <StatusIcon status="critical" className="size-4" />
            {t("group.page.open.notOk")}
          </span>
        ),
      });
    }
    const own = membersWithOwnChoice(r, members);
    if (own.length > 0) {
      out.push({
        key: "own",
        node: t("group.page.open.own", {
          count: own.length,
          names: list(own.map(isolateName)),
        }),
      });
    }
    if (guestsToo(r)) {
      out.push({ key: "guests", node: t("personAccess.guests") });
    }
    return out;
  };
  const link = (uuid: string) =>
    isFolderAddress(uuid) ? (
      <Link
        to="/storage/shared-folders/$folder"
        params={{ folder: uuid }}
        hash="folder-access"
      />
    ) : undefined;

  const table = asTable ?? rows.length > TABLE_FROM;
  const options = ACCESS_VALUES.map((value) => ({
    value,
    label: t(`shareWho.${value}`),
  }));
  const rowLabel = (folder: string) =>
    t("group.page.open.rowLabel", {
      group: isolateName(name),
      folder: isolateName(folder),
    });

  const pickerRows = rows.map((r): PeoplePickerRow<Access> => {
    const line = lineOf(r);
    const lines = [
      ...(line === "" ? [] : [{ key: "line", node: line }]),
      ...notes(r),
    ];
    const render = link(r.folder.uuid);
    return {
      id: r.id,
      name: inertBidi(r.folder.name),
      mark: { icon: "shared-folder" },
      ...(lines.length === 0
        ? {}
        : {
            line: (
              <span className="flex flex-col gap-0.5">
                {lines.map((l) => (
                  <span key={l.key}>{l.node}</span>
                ))}
              </span>
            ),
          }),
      value: folderValue(r, choices),
      initialValue: form ? folderValue(r, choices) : r.row.stored,
      allowedValues: folderAllowed(r),
      ...(saving ? { unavailableReason: t("common.saving") } : {}),
      ...(render === undefined ? {} : { render }),
    };
  });

  const gridRows = rows.map((r) => {
    const uuid = r.folder.uuid;
    const lines = notes(r);
    const description = lineOf(r);
    return {
      id: r.id,
      name: inertBidi(r.folder.name),
      ...(description === "" ? {} : { description }),
      ...(lines.length === 0 ? {} : { notes: lines.map((l) => l.node) }),
      ...(isFolderAddress(uuid)
        ? {
            nameLink: {
              "aria-label": t("personAccess.open", {
                folder: inertBidi(r.folder.name),
              }),
              render: (props: {
                "aria-label": string;
                className: string;
                children: ReactNode;
              }) => (
                <Link
                  to="/storage/shared-folders/$folder"
                  params={{ folder: uuid }}
                  hash="folder-access"
                  {...props}
                />
              ),
            },
          }
        : {}),
      kind:
        r.share === undefined
          ? t("personAccess.notShared")
          : t(
              r.share.enable
                ? "sharedFolders.sharing.smb"
                : "sharedFolders.sharing.smbOff",
            ),
      value: folderValue(r, choices),
      initialValue: form ? folderValue(r, choices) : r.row.stored,
      allowedValues: folderAllowed(r),
    };
  });

  return (
    <div className="flex min-w-0 flex-col gap-pair">
      {table ? (
        <AccessGrid<Access>
          aria-label={label}
          columns={{
            name: t("personAccess.col.folder"),
            kind: t("personAccess.col.sharing"),
            access: t("access.col.access"),
          }}
          options={options}
          normalValues={NORMAL_ACCESS}
          accessValues={GIVES_ACCESS}
          rows={gridRows}
          onChange={(rowId, value) => onChange([rowId], value)}
          onSetAll={(ids, value) => onChange(ids, value)}
          rowLabel={rowLabel}
          changedLabel={t("access.changed")}
          search={{
            label: t("personAccess.search"),
            clearLabel: t("access.clearSearch"),
          }}
          show={{
            label: t("access.show.label"),
            all: t("personAccess.show.all"),
            withAccess: t("access.show.withAccess"),
            changed: t("access.show.changed"),
          }}
          setAll={{
            label: t("access.setAll"),
            applyLabel: (n) => t("access.setAllApply", { count: n }),
          }}
          countText={(shownCount, total) =>
            t("personAccess.count", { shown: shownCount, total })
          }
          filteredEmpty={{
            message: (search) => t("personAccess.filtered", { search }),
            clearLabel: t("access.clearSearch"),
          }}
          pagination={{
            "aria-label": t("personAccess.search"),
            pageSizeLabel: t("table.pageSize"),
            previous: {
              label: t("table.previous"),
              unavailableReason: t("table.firstPageReason"),
            },
            next: {
              label: t("table.next"),
              unavailableReason: t("table.lastPageReason"),
            },
            range: (first, last, shownCount) =>
              t("table.range", { from: first, to: last, total: shownCount }),
          }}
          empty={{ message: t("personAccess.empty") }}
          saving={saving ? { label: t("access.saving") } : undefined}
        />
      ) : (
        <div className="max-w-[44rem]">
          <PeoplePicker<Access>
            aria-label={label}
            options={options}
            normalValues={NORMAL_ACCESS}
            accessValues={GIVES_ACCESS}
            rows={pickerRows}
            invalid={invalid}
            rowLabel={rowLabel}
            changedLabel={t("access.changed")}
            onChange={(id, value) => onChange([id], value)}
          />
        </div>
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

/** "What family can open" on a group's page, with the pending mark (users 0.4) and the refusal. */
export function GroupAccessSection({
  id,
  group,
  read,
  choices,
  onChange,
  members,
  pending,
  flagged,
  saving,
  focusRef,
}: {
  id: string;
  group: string;
  read: GroupAccessRead;
  choices: FolderChoices;
  onChange: (ids: readonly string[], value: Access) => void;
  members: readonly string[];
  pending: boolean;
  /** The save was refused: this folder would be left with nobody (0.10). */
  flagged: string | null;
  saving: boolean;
  focusRef?: Ref<HTMLDivElement>;
}) {
  const { t } = useTranslation();
  const g = isolateName(group);
  return (
    <PageSection
      id={id}
      heading={t("group.page.open.title", { group: g })}
      icon={<Icon name="shared-folder" size={20} />}
      besideHeading={pending ? <PendingMark /> : undefined}
      lead={t("group.page.open.intro", { group: g })}
    >
      <div
        ref={focusRef}
        id={`${id}-rows`}
        tabIndex={-1}
        data-flagged={flagged === null ? undefined : true}
        className="flex min-w-0 flex-col gap-group outline-hidden"
      >
        {flagged === null ? null : (
          <p className="flex max-w-prose items-start gap-2 font-medium text-critical-label">
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-critical-stroke"
            />
            <span>
              <Trans
                i18nKey="group.page.open.flag"
                values={{ group: g }}
                components={{ folder: <FolderNameText value={flagged} /> }}
              />
            </span>
          </p>
        )}
        <GroupAccessPicker
          group={group}
          read={read}
          choices={choices}
          onChange={onChange}
          members={members}
          invalid={flagged !== null}
          saving={saving}
          label={t("group.page.open.title", { group: g })}
        />
        <Disclosure>
          <DisclosureTrigger>{t("group.page.open.why")}</DisclosureTrigger>
          <DisclosurePanel>
            <p className="max-w-prose text-sm text-muted-foreground">
              {t("group.page.open.whyBody")}{" "}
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

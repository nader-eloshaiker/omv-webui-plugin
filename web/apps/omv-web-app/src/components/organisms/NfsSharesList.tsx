// SPDX-License-Identifier: GPL-3.0-or-later
// The NFS page's shared folders (docs/design/redesign-services.md 4), grouped by folder: a deleted
// folder first, then by name. Each folder's row opens its page (the whole row) and carries its
// addresses to copy (identity values, shown at once: style guide 11.0); under it one row per entry, as
// a folder's page draws them (NfsEntryRow): the reach glyph, who it lets in, its access as a segmented
// control and Remove, both changes in the page's save bar. An entry added from "Share a folder…" is a
// new row marked as not saved, with its access and "Do not add". Server text is text (UI-2); an
// address is text to copy, never a link (UI-3).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Icon,
  List,
  ListRow,
  RowControl,
  RowIcon,
  SegmentedChoice,
} from "@atrium-ui/react-ui-components";
import { Fragment } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useNfsWords } from "../../hooks/useNfsWords.ts";
import { classifyStored } from "../../services/clientRules.ts";
import { entryClient, type AccessChoice } from "../../services/nfsModel.ts";
import type {
  NfsAddedEntry,
  NfsFolderGroup,
  NfsPageDraft,
} from "../../services/nfsPage.ts";
import { reachClient } from "../../sharedFolders/nfsReach.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { NfsAddressList } from "../molecules/NfsAddressList.tsx";
import { NfsClientWords } from "../molecules/NfsClientWords.tsx";
import { NfsEntryRow } from "../molecules/NfsEntryRow.tsx";
import { NfsReachGlyph } from "../molecules/NfsReachGlyph.tsx";

export function NfsSharesList({
  groups,
  hostname,
  versions,
  foldersFailed,
  fsOf,
  draft,
  onDraftChange,
  homeNetwork,
  saving,
  pendingFolder,
}: {
  groups: readonly NfsFolderGroup[];
  /** The NAS's name as the shell shows it; undefined until read. */
  hostname: string | undefined;
  versions: readonly string[];
  /** The shared folders could not be read: no folder is named or linked. */
  foldersFailed: boolean;
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
  draft: NfsPageDraft;
  onDraftChange: (next: (draft: NfsPageDraft) => NfsPageDraft) => void;
  homeNetwork: string | null;
  saving: boolean;
  /** This session saved the folder's entries and they wait for Apply. */
  pendingFolder: (folderUuid: string) => boolean;
}) {
  const { t } = useTranslation();
  const words = useNfsWords();
  return (
    <List aria-label={t("nfs.shared.title")} className="max-w-[56rem]">
      {groups.map((group) => (
        <Fragment key={group.folderUuid}>
          <FolderRow
            group={group}
            hostname={hostname}
            versions={versions}
            foldersFailed={foldersFailed}
            fs={group.folder === undefined ? undefined : fsOf(group.folder)}
            pending={pendingFolder(group.folderUuid)}
          />
          {group.entries.map((entry) => (
            <NfsEntryRow
              key={entry.uuid}
              entry={entry}
              folderName={group.name}
              removed={draft.removed.includes(entry.uuid)}
              access={draft.access[entry.uuid]}
              saving={saving}
              ruled={false}
              className="sm:ps-12"
              onAccess={(access) =>
                onDraftChange((d) => ({
                  ...d,
                  access: { ...d.access, [entry.uuid]: access },
                }))
              }
              onRemove={(remove) =>
                onDraftChange((d) => ({
                  ...d,
                  removed: remove
                    ? [...d.removed, entry.uuid]
                    : d.removed.filter((u) => u !== entry.uuid),
                }))
              }
              clientWords={words.short(entryClient(entry))}
            />
          ))}
          {group.added.map((entry) => (
            <AddedRow
              key={entry.key}
              entry={entry}
              homeNetwork={homeNetwork}
              saving={saving}
              onAccess={(access) =>
                onDraftChange((d) => ({
                  ...d,
                  added: d.added.map((a) =>
                    a.key === entry.key ? { ...a, access } : a,
                  ),
                }))
              }
              onDrop={() =>
                onDraftChange((d) => ({
                  ...d,
                  added: d.added.filter((a) => a.key !== entry.key),
                }))
              }
            />
          ))}
        </Fragment>
      ))}
    </List>
  );
}

/** A folder's row: its name opens its page; its addresses to copy once a computer is let in. */
function FolderRow({
  group,
  hostname,
  versions,
  foldersFailed,
  fs,
  pending,
}: {
  group: NfsFolderGroup;
  hostname: string | undefined;
  versions: readonly string[];
  foldersFailed: boolean;
  fs: ConfiguredFilesystem | undefined;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const { folder } = group;
  const addresses =
    hostname !== undefined &&
    folder !== undefined &&
    group.entries.length > 0 ? (
      <RowControl className="min-w-0 max-w-full text-sm">
        <NfsAddressList
          hostname={hostname}
          folder={folder.name}
          versions={versions}
        />
      </RowControl>
    ) : null;
  return (
    <ListRow className="flex-wrap gap-y-2 pt-4">
      <RowIcon>
        <Icon name="shared-folder" size={24} motion="none" />
      </RowIcon>
      <span className="flex min-w-0 flex-[1_1_12rem] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {foldersFailed ? (
            <span className="font-medium">{t("nfs.shared.unreadFolder")}</span>
          ) : group.gone ? (
            <span className="font-medium">{t("nfs.shared.gone")}</span>
          ) : (
            <FolderLink uuid={folder?.uuid} name={group.name} row />
          )}
          {pending ? <PendingMark /> : null}
        </span>
        {folder === undefined ? null : (
          <span className="max-w-[22rem] text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {folder.comment === "" ? (
              <Trans
                i18nKey="sharedFolders.onDrive"
                components={{
                  fs: <FsNameSlot fs={fs} fallback={folder.device} />,
                }}
              />
            ) : (
              <span dir="auto">{inertBidi(folder.comment)}</span>
            )}
          </span>
        )}
      </span>
      {addresses}
    </ListRow>
  );
}

/** An entry added on this page and not saved yet. */
function AddedRow({
  entry,
  homeNetwork,
  saving,
  onAccess,
  onDrop,
}: {
  entry: NfsAddedEntry;
  homeNetwork: string | null;
  saving: boolean;
  onAccess: (access: AccessChoice) => void;
  onDrop: () => void;
}) {
  const { t } = useTranslation();
  const words = useNfsWords();
  const client = reachClient(entry, homeNetwork);
  const stored = classifyStored(client ?? "", "any");
  const any = entry.reach === "any";
  return (
    <li className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 py-3 sm:grid-cols-[44px_minmax(0,1fr)_auto] sm:ps-12">
      <NfsReachGlyph reach={entry.reach} />
      <span className="flex min-w-0 flex-col">
        <span
          className={`font-medium [overflow-wrap:anywhere] ${any ? "text-warning-label" : "text-foreground"}`}
        >
          <NfsClientWords client={stored} />
        </span>
        <span className="text-sm font-semibold text-pending-label">
          {t("nfs.shared.new")}
        </span>
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
        <SegmentedChoice<AccessChoice>
          size="sm"
          aria-label={t("sharedFolder.page.nfs.accessFor", {
            who: words.short(stored),
          })}
          options={[
            { value: "rw", label: t("nfsReach.rw") },
            { value: "ro", label: t("nfsReach.ro") },
          ]}
          value={entry.access}
          disabled={saving}
          onValueChange={onAccess}
        />
        <Button variant="neutral" size="sm" disabled={saving} onClick={onDrop}>
          {t("nfs.shared.notAdd")}
        </Button>
      </span>
    </li>
  );
}

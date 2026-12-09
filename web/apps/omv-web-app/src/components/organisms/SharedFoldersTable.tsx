// SPDX-License-Identifier: GPL-3.0-or-later
// The Shared folders list's table (redesign-shares 2; phase 5 shares design 1): which folders are
// shared, how computers reach them, who can open them, and is any broken. Above it the toolbar: Add a
// shared folder, the search, the quick filters and "Technical columns". One table, problems first and
// then by name, grouped by storage when two or more are shown, 25 rows a page. Each row: the folder
// (linked to its page) with its description or its storage under it; its status, the worse of the
// folder's and its file system's (0.3), with why; how computers reach it; who can open it; its storage
// with a space bar; and a menu: Open, the two addresses to copy, and the two ways to delete it, which
// open the delete dialog its page uses. Narrower than 40rem it stacks (style guide 5.2).
//
// The table's page, filter, search and columns live in memory for the session (tableStore.ts), never
// in the address (UI-4). Everything from the server is text (UI-2); an address is text to copy, never
// a link (UI-3).
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  CopyButton,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Icon,
  Identifier,
  InlineAlert,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  PairStack,
  RowControl,
  RowIcon,
  RowLink,
  SearchField,
  SegmentBar,
  ServerMessage,
  Skeleton,
  StatusLabel,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  TableToolbar,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Copy, Ellipsis, FolderMinus, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { fsState, fsUsage } from "../../filesystems/fsModel.ts";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { inertBidi } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import { recheckFolderServices } from "../../hooks/useFolderServiceReads.ts";
import { useShareDeleteCheck } from "../../hooks/useShareDeleteCheck.tsx";
import type { DeleteWay } from "../../sharedFolders/deleteRun.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { shareAddresses } from "../../sharedFolders/smbModel.ts";
import {
  clampPage,
  filterCounts,
  matchesFilter,
  matchesSearch,
  middleTruncate,
  orderRows,
  PAGE_SIZES,
  pageCount,
  pageOfGroups,
  rangeOf,
  type FolderGroup,
  type FolderItem,
  type QuickFilter,
  type Reach,
  type WhoCanOpen,
} from "../../sharedFolders/table.ts";
import {
  sharedFoldersTable,
  useTableState,
} from "../../sharedFolders/tableStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { FsNameView } from "../atoms/FsNameView.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { QuickFilters } from "../molecules/QuickFilters.tsx";
import { ShareDeleteDialog } from "./ShareDeleteDialog.tsx";

const store = sharedFoldersTable;

/** Shown only when the table stacks: wide, the reason sits under the status word. */
const STACKED_ONLY = "@min-[40rem]:hidden";

/** Stacked, the space bar's figures go under it: beside it they need more than a phone has. */
const SPACE_CELL =
  "[&_[data-slot=segment-bar]]:flex-wrap [&_[data-slot=segment-bar]]:gap-y-1";

/** Full paths in the technical column are cut in their middle past this many characters. */
const PATH_CHARS = 36;

interface Props {
  /** Every folder, as the page made them; undefined until the list is read. */
  items: readonly FolderItem[] | undefined;
  /** The list could not be read and there is nothing to show. */
  failed: boolean;
  error: unknown;
  refreshing: boolean;
  onRetry: () => void;
  /** SMB.getShareList failed: the line above the table, with its own Try again. */
  shares: {
    failed: boolean;
    error: unknown;
    retrying: boolean;
    onRetry: () => void;
  };
  /** The NAS's name, for the addresses; undefined until read. */
  hostname: string | undefined;
  /** This session changed the folder and the change is not applied (0.8). */
  isPending: (uuid: string) => boolean;
  /** A folder was removed or deleted here: read everything again. */
  onChanged: () => void;
}

export function SharedFoldersTable({
  items,
  failed,
  error,
  refreshing,
  onRetry,
  shares,
  hostname,
  isPending,
  onChanged,
}: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const checkDelete = useShareDeleteCheck();
  const state = useTableState();
  const searchRef = useRef<HTMLInputElement>(null);
  const triggersRef = useRef(new Map<string, HTMLButtonElement>());
  const [deleting, setDeleting] = useState<{
    folder: SharedFolder;
    way: DeleteWay;
  } | null>(null);
  const [copyShown, setCopyShown] = useState<{
    title: string;
    text: string;
    label: string;
  } | null>(null);

  const all = items ?? [];
  const counts = filterCounts(all);
  const visible = all.filter(
    (item) =>
      matchesFilter(item, state.filter) && matchesSearch(item, state.search),
  );
  const { grouped, groups } = orderRows(visible);
  const page = clampPage(state.page, visible.length, state.pageSize);
  const shown = pageOfGroups(groups, page, state.pageSize);
  const columns = 7 + (state.technical ? 2 : 0);
  const firstLoad = items === undefined && !failed;
  const searching = state.search.trim() !== "";

  const filterLabel = (filter: QuickFilter) =>
    t(`sharedFolders.filter.${filter}`);
  const showAll = () => {
    store.set({ search: "", filter: "all", page: 0 });
    searchRef.current?.focus();
  };

  const copy = async (
    text: string,
    folder: string,
    kind: "windows" | "mac",
  ) => {
    try {
      const clipboard = navigator.clipboard as Clipboard | undefined;
      if (!window.isSecureContext || !clipboard) {
        throw new Error("no clipboard");
      }
      await clipboard.writeText(text);
      toast.show({
        title: t(`sharedFolders.copied.${kind}`, { folder: inertBidi(folder) }),
      });
    } catch {
      // No clipboard here (a page over plain HTTP): the address to select, with the copy button's
      // own way of offering it.
      setCopyShown({
        title: t(`sharedFolders.copyDialog.${kind}`, {
          folder: inertBidi(folder),
        }),
        text,
        label: t(
          kind === "windows"
            ? "sharedFolder.copyWindows"
            : "sharedFolder.copyMac",
          { folder: inertBidi(folder) },
        ),
      });
    }
  };

  let body: ReactNode;
  if (firstLoad) {
    body = (
      <TableBody>
        <TableSkeletonRows rows={4} columns={columns} />
      </TableBody>
    );
  } else if (items === undefined) {
    body = (
      <TableBody>
        <TableStateRow colSpan={columns}>
          <EmptyState
            variant="error"
            serverMessage={
              isRpcError(error)
                ? { label: t("app.serverMessage"), text: error.message }
                : undefined
            }
            action={
              <Button variant="neutral" loading={refreshing} onClick={onRetry}>
                {t("common.tryAgain")}
              </Button>
            }
          >
            {t("sharedFolders.loadFailed")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else if (visible.length === 0) {
    const filtered = state.filter !== "all";
    const words = filtered
      ? searching
        ? t("sharedFolders.noMatch.both", {
            filter: filterLabel(state.filter),
            search: state.search.trim(),
          })
        : t("sharedFolders.noMatch.filter", {
            filter: filterLabel(state.filter),
          })
      : t("sharedFolders.noMatch.search", { search: state.search.trim() });
    body = (
      <TableBody>
        <TableStateRow colSpan={columns}>
          <EmptyState
            variant="filtered"
            action={
              <Button variant="neutral" size="sm" onClick={showAll}>
                {t("sharedFolders.noMatch.showAll")}
              </Button>
            }
          >
            {words}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else {
    body = shown.map((group) => (
      <TableBody key={group.key}>
        {grouped ? <GroupHeading group={group} colSpan={columns} /> : null}
        {group.items.map((item) => (
          <FolderRow
            key={item.folder.uuid}
            item={item}
            technical={state.technical}
            pending={isPending(item.folder.uuid)}
            menu={
              <RowMenu
                item={item}
                hostname={hostname}
                triggerRef={(el) => {
                  if (el === null) {
                    triggersRef.current.delete(item.folder.uuid);
                  } else {
                    triggersRef.current.set(item.folder.uuid, el);
                  }
                }}
                onCopy={(text, kind) => void copy(text, item.folder.name, kind)}
                onDelete={(way) => setDeleting({ folder: item.folder, way })}
              />
            }
          />
        ))}
      </TableBody>
    ));
  }

  const range = rangeOf(page, state.pageSize, visible.length);

  return (
    <PairStack>
      <TableToolbar
        aria-label={t("sharedFolders.toolbar")}
        className="flex-wrap items-center gap-x-4 gap-y-2"
      >
        <Link
          to="/storage/shared-folders/add"
          className={buttonClass({ variant: "primary" })}
        >
          <Icon name="shared-folder" mark="create" size={16} />
          {t("sharedFolders.add")}
        </Link>
        {all.length === 0 ? null : (
          <>
            <SearchField
              ref={searchRef}
              size="sm"
              label={
                <span className="sr-only">{t("sharedFolders.search")}</span>
              }
              placeholder={t("sharedFolders.searchPlaceholder")}
              clearLabel={t("sharedFolders.clearSearch")}
              value={state.search}
              onValueChange={(search) => store.set({ search, page: 0 })}
              className="max-w-xs min-w-48 flex-[1_1_12rem]"
            />
            <QuickFilters
              label={t("sharedFolders.filter.label")}
              value={state.filter}
              onChange={(filter) => store.set({ filter, page: 0 })}
              options={[
                {
                  value: "all",
                  label: filterLabel("all"),
                  count: counts.all,
                },
                {
                  value: "unreachable",
                  label: filterLabel("unreachable"),
                  count: counts.unreachable,
                  status: "critical",
                },
                {
                  value: "shared",
                  label: filterLabel("shared"),
                  count: counts.shared,
                },
                {
                  value: "notShared",
                  label: filterLabel("notShared"),
                  count: counts.notShared,
                },
              ]}
            />
            <label className="ms-auto inline-flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
              <Switch
                checked={state.technical}
                onCheckedChange={(technical) => store.set({ technical })}
              />
              {t("sharedFolders.technical")}
            </label>
          </>
        )}
      </TableToolbar>

      {shares.failed ? (
        <InlineAlert
          tone="critical"
          title={t("sharedFolders.sharing.loadFailed")}
        >
          {isRpcError(shares.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {shares.error.message}
            </ServerMessage>
          ) : null}
          <p>
            <Button
              variant="neutral"
              size="sm"
              loading={shares.retrying}
              onClick={shares.onRetry}
            >
              {t("common.tryAgain")}
            </Button>
          </p>
        </InlineAlert>
      ) : null}

      <Table
        aria-label={t("sharedFolders.tableLabel")}
        frameLabel={t("sharedFolders.tableLabel")}
        busy={firstLoad || (refreshing && items !== undefined)}
        busyLabel={firstLoad ? t("sharedFolders.loading") : undefined}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("sharedFolders.col.folder")}</TableHead>
            <TableHead>{t("sharedFolders.col.status")}</TableHead>
            <TableHead className={STACKED_ONLY}>
              {t("sharedFolders.col.why")}
            </TableHead>
            <TableHead>{t("sharedFolders.col.reachedBy")}</TableHead>
            <TableHead>{t("sharedFolders.col.who")}</TableHead>
            <TableHead>{t("sharedFolders.col.storage")}</TableHead>
            {state.technical ? (
              <>
                <TableHead>{t("sharedFolders.col.path")}</TableHead>
                <TableHead>{t("sharedFolders.col.fullPath")}</TableHead>
              </>
            ) : null}
            <TableHead>
              <span className="sr-only">{t("sharedFolders.col.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {body}
      </Table>

      {visible.length > PAGE_SIZES[0] ? (
        <TablePagination
          aria-label={t("sharedFolders.pages")}
          page={page}
          pageCount={pageCount(visible.length, state.pageSize)}
          onPageChange={(next) => store.set({ page: next })}
          range={t(
            searching || state.filter !== "all"
              ? "table.rangeMatching"
              : "table.range",
            { from: range.from, to: range.to, total: range.total },
          )}
          pageSize={state.pageSize}
          pageSizeOptions={PAGE_SIZES}
          onPageSizeChange={(pageSize) => store.set({ pageSize, page: 0 })}
          pageSizeLabel={t("table.pageSize")}
          previous={{
            label: t("table.previous"),
            unavailableReason: t("table.firstPageReason"),
          }}
          next={{
            label: t("table.next"),
            unavailableReason: t("table.lastPageReason"),
          }}
        />
      ) : null}

      {deleting === null ? null : (
        <ShareDeleteDialog
          open
          onClose={() => setDeleting(null)}
          uuid={deleting.folder.uuid}
          name={deleting.folder.name}
          way={deleting.way}
          onWayChange={(way) => setDeleting({ ...deleting, way })}
          check={(way) =>
            checkDelete(deleting.folder, way, {
              recheckServices: () => recheckFolderServices(queryClient),
              fromList: true,
            })
          }
          openerRef={{
            current: triggersRef.current.get(deleting.folder.uuid) ?? null,
          }}
          onDone={(outcome, way, words) => {
            setDeleting(null);
            onChanged();
            if (outcome === "unknown") {
              return;
            }
            toast.show({
              title: (
                <Trans
                  i18nKey={
                    way === "keep"
                      ? "sharedFolders.deleted.keep"
                      : "sharedFolders.deleted.files"
                  }
                  components={{
                    folder: <FolderNameText value={words.folder} />,
                    fs: <FolderNameText value={words.fs} />,
                  }}
                />
              ),
              description:
                outcome === "pending"
                  ? t("shareDelete.failed.saveBody")
                  : undefined,
            });
          }}
        />
      )}

      <Dialog
        open={copyShown !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCopyShown(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{copyShown?.title}</DialogTitle>
            <DialogDescription>
              {t("sharedFolders.copyDialog.body")}
            </DialogDescription>
          </DialogHeader>
          {copyShown === null ? null : (
            <p className="flex flex-wrap items-center gap-2">
              <Identifier dir="ltr" className="[overflow-wrap:anywhere]">
                {inertBidi(copyShown.text)}
              </Identifier>
              <CopyButton
                text={copyShown.text}
                label={copyShown.label}
                copiedLabel={t("common.copied")}
                selectedLabel={t("common.copySelected")}
                size="icon-sm"
              />
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="neutral" />}>
              {t("sharedFolders.copyDialog.close")}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PairStack>
  );
}

// ---- A storage's heading -------------------------------------------------------------------------

function GroupHeading({
  group,
  colSpan,
}: {
  group: FolderGroup;
  colSpan: number;
}) {
  const { t } = useTranslation();
  const state = group.fs === undefined ? null : fsState(group.fs, []);
  return (
    <TableGroupRow
      colSpan={colSpan}
      heading={
        <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Icon
            name="file-system"
            size={16}
            className="shrink-0 text-muted-foreground"
          />
          {group.fs === undefined ? (
            group.name === "" ? (
              <span>{t("sharedFolders.storage.gone")}</span>
            ) : (
              <span dir="auto">{inertBidi(group.name)}</span>
            )
          ) : (
            <FsNameView name={shownFsName(group.fs)} />
          )}
          <span className="text-sm font-normal text-muted-foreground">
            {t("sharedFolders.group.count", { count: group.count })}
          </span>
          {state === null || state === "ok" ? null : (
            <StatusLabel status="critical" className="text-sm">
              {t(
                state === "missing"
                  ? "sharedFolders.group.missing"
                  : "sharedFolders.group.notMounted",
              )}
            </StatusLabel>
          )}
        </span>
      }
    />
  );
}

// ---- One row ---------------------------------------------------------------------------------------

function FolderRow({
  item,
  technical,
  pending,
  menu,
}: {
  item: FolderItem;
  technical: boolean;
  pending: boolean;
  menu: ReactNode;
}) {
  const { t } = useTranslation();
  const { folder, state } = item;
  const name = inertBidi(folder.name);
  const full = folder.absdirpath ?? "";
  const why = <ReasonText item={item} />;
  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-48">
        <span className="flex items-start gap-2.5">
          <RowIcon>
            <Icon name="shared-folder" size={24} motion="none" />
          </RowIcon>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {isFolderAddress(folder.uuid) ? (
                <RowLink
                  render={
                    <Link
                      to="/storage/shared-folders/$folder"
                      params={{ folder: folder.uuid }}
                    />
                  }
                  aria-label={t("sharedFolders.open", { folder: name })}
                  dir="auto"
                  className="self-start"
                >
                  {name}
                </RowLink>
              ) : (
                <span
                  dir="auto"
                  className="font-medium [overflow-wrap:anywhere]"
                >
                  {name}
                </span>
              )}
              {pending ? <PendingMark /> : null}
            </span>
            <span className="max-w-[22rem] text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {folder.comment === "" ? (
                <Trans
                  i18nKey="sharedFolders.onDrive"
                  components={{
                    fs: <FsNameSlot fs={item.fs} fallback={folder.device} />,
                  }}
                />
              ) : (
                <span dir="auto">{inertBidi(folder.comment)}</span>
              )}
            </span>
          </span>
        </span>
      </TableCell>
      <TableCell narrow="aside" className="@min-[40rem]:min-w-36">
        <span className="flex flex-col items-start gap-1">
          <StatusWord state={state} />
          {state.status === "ok" ? null : (
            <span className="max-w-[16rem] text-sm @max-[40rem]:hidden">
              {why}
            </span>
          )}
        </span>
      </TableCell>
      <TableCell label={t("sharedFolders.col.why")} className={STACKED_ONLY}>
        {state.status === "ok" ? null : why}
      </TableCell>
      <TableCell
        label={t("sharedFolders.col.reachedBy")}
        className="@min-[40rem]:min-w-36"
      >
        <ReachedBy reach={item.reach} />
      </TableCell>
      <TableCell
        label={t("sharedFolders.col.who")}
        className="@min-[40rem]:min-w-32"
      >
        <WhoText who={item.who} />
      </TableCell>
      <TableCell label={t("sharedFolders.col.storage")} className={SPACE_CELL}>
        <StorageCell item={item} />
      </TableCell>
      {technical ? (
        <>
          <TableCell label={t("sharedFolders.col.path")} mono>
            <span className="[overflow-wrap:anywhere]">
              {inertBidi(folder.reldirpath)}
            </span>
          </TableCell>
          <TableCell label={t("sharedFolders.col.fullPath")}>
            {full === "" ? (
              <Muted>{t("common.notAvailable")}</Muted>
            ) : (
              <span className="flex items-center gap-1">
                <span
                  title={inertBidi(full)}
                  className="min-w-0 font-mono text-sm whitespace-nowrap @max-[40rem]:whitespace-normal @max-[40rem]:[overflow-wrap:anywhere]"
                >
                  {inertBidi(middleTruncate(full, PATH_CHARS))}
                </span>
                <RowControl className="-my-1 shrink-0">
                  <CopyButton
                    text={full}
                    label={t("sharedFolders.copyPath", { name })}
                    copiedLabel={t("common.copied")}
                    selectedLabel={t("common.copySelected")}
                    size="icon-sm"
                  />
                </RowControl>
              </span>
            )}
          </TableCell>
        </>
      ) : null}
      <TableCell className="text-end @max-[40rem]:text-end">
        <RowControl className="inline-flex">{menu}</RowControl>
      </TableCell>
    </TableRow>
  );
}

// ---- Cells -------------------------------------------------------------------------------------------

/**
 * A cell with nothing to show says what is true in a short label in secondary text (rethink 4.8);
 * `more` is read after it by assistive technology only.
 */
function Muted({ children, more }: { children: ReactNode; more?: string }) {
  return (
    <span className="text-muted-foreground">
      {children}
      {more === undefined ? null : (
        <span className="sr-only">{`, ${more}`}</span>
      )}
    </span>
  );
}

/**
 * Status first: a problem is its icon and word in its label ink; OK is the word alone in secondary
 * text, since a healthy row needs no mark (style guide 10, rule 10).
 */
function StatusWord({ state }: { state: FolderItem["state"] }) {
  const { t } = useTranslation();
  if (state.status === "ok") {
    return (
      <span className="text-sm text-muted-foreground">{t("health.ok")}</span>
    );
  }
  return (
    <StatusLabel status={state.status} className="whitespace-nowrap">
      {t(`health.${state.status}`)}
    </StatusLabel>
  );
}

function ReasonText({ item }: { item: FolderItem }) {
  const { t } = useTranslation();
  const { state } = item;
  if (state.status === "ok") {
    return null;
  }
  if (state.status === "unknown") {
    return (
      <Trans
        i18nKey="sharedFolders.listReason.unknown"
        components={{ code: <IdentifierText value={state.code} /> }}
      />
    );
  }
  return <>{t(`sharedFolders.listReason.${state.reason}`)}</>;
}

/** One way in: its service icon and its words, with what stops it on a line under them. */
function Way({
  icon,
  words,
  note,
}: {
  icon: "service-smb" | "service-nfs";
  words: string;
  note?: string;
}) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon
          name={icon}
          size={16}
          motion="none"
          className="shrink-0 text-muted-foreground"
        />
        {words}
      </span>
      {note === undefined ? null : (
        <span className="text-sm text-muted-foreground">{note}</span>
      )}
    </span>
  );
}

function ReachedBy({ reach }: { reach: Reach }) {
  const { t } = useTranslation();
  if (reach.smb === "loading" || reach.linux === "loading") {
    return <Skeleton className="h-4 w-28" />;
  }
  const lines: ReactNode[] = [];
  if (reach.smb === "unknown") {
    lines.push(<Muted key="smb">{t("sharedFolders.reach.unknown")}</Muted>);
  } else if (reach.smb !== "none") {
    lines.push(
      <Way
        key="smb"
        icon="service-smb"
        words={t("sharedFolders.reach.smb")}
        note={
          reach.smb === "nasOff"
            ? t("sharedFolders.reach.nasOff")
            : reach.smb === "folderOff"
              ? t("sharedFolders.reach.folderOff")
              : undefined
        }
      />,
    );
  }
  if (reach.linux === "yes") {
    lines.push(
      <Way
        key="linux"
        icon="service-nfs"
        words={t("sharedFolders.reach.linux")}
      />,
    );
  } else if (reach.linux === "unknown" && reach.smb !== "unknown") {
    lines.push(
      <Muted key="linux">{t("sharedFolders.reach.linuxUnknown")}</Muted>,
    );
  }
  if (reach.guests && reach.smb !== "none" && reach.smb !== "unknown") {
    lines.push(
      <span key="guests" className="text-sm">
        {t("sharedFolders.reach.guests")}
      </span>,
    );
  }
  if (lines.length === 0) {
    return (
      <Muted more={t("sharedFolders.reach.noneMore")}>
        {t("sharedFolders.reach.none")}
      </Muted>
    );
  }
  return <span className="flex flex-col items-start gap-1">{lines}</span>;
}

function WhoText({ who }: { who: WhoCanOpen }) {
  const { t } = useTranslation();
  switch (who.kind) {
    case "loading":
      return <Skeleton className="h-4 w-20" />;
    case "unknown":
      return <Muted>{t("sharedFolders.who.unknown")}</Muted>;
    case "nobody":
      return <Muted>{t("sharedFolders.who.nobody")}</Muted>;
    case "network":
    case "everyone":
    case "people":
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Icon
            name={who.kind === "people" ? "person" : "group"}
            size={16}
            motion="none"
            className="shrink-0 text-muted-foreground"
          />
          {who.kind === "people"
            ? t("sharedFolders.who.people", { count: who.count })
            : t(`sharedFolders.who.${who.kind}`)}
        </span>
      );
  }
}

/** The storage's name, and its space bar with "1.4 TiB free"; a short label where there is none. */
function StorageCell({ item }: { item: FolderItem }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { fs, folder } = item;
  if (fs === undefined) {
    return (
      <span className="flex flex-col items-start gap-0.5">
        {folder.device === "" ? null : (
          <span dir="auto" className="text-sm [overflow-wrap:anywhere]">
            {inertBidi(folder.device)}
          </span>
        )}
        <Muted>
          {item.state.status === "critical" && item.state.reason === "fsGone"
            ? t("sharedFolders.storage.gone")
            : t("sharedFolders.storage.unknown")}
        </Muted>
      </span>
    );
  }
  const name = <FsNameView name={shownFsName(fs)} />;
  const usage = fsUsage(fs);
  const size = parseByteCount(fs.size);
  const free = parseByteCount(fs.available);
  let space: ReactNode;
  if (usage === "none") {
    space = <Muted>{t("sharedFolders.storage.notMounted")}</Muted>;
  } else if (usage === "unknown" || size === null || free === null) {
    space = <Muted>{t("sharedFolders.storage.unknown")}</Muted>;
  } else {
    const level = fs.usagewarnthreshold ?? 0;
    const mark = level > 0 ? level : null;
    const label = shownFsName(fs);
    space = (
      <SegmentBar
        aria-label={t("sharedFolders.storage.label", {
          name: label.kind === "label" ? label.text : label.device,
        })}
        size="narrow"
        value={fs.percentage}
        mark={mark}
        markLabel={mark === null ? undefined : format.percent(mark)}
        threshold={
          usage === "critical"
            ? { status: "critical", label: t("health.critical") }
            : usage === "warning"
              ? { status: "warning", label: t("health.warning") }
              : undefined
        }
        valueText={t("sharedFolders.storage.value", {
          percent: format.percent(fs.percentage),
          free: formatBytes(free),
          size: formatBytes(size),
        })}
        figures={t("sharedFolders.storage.free", { free: formatBytes(free) })}
      />
    );
  }
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <span className="text-sm [overflow-wrap:anywhere]">{name}</span>
      {space}
    </span>
  );
}

// ---- The row's menu ----------------------------------------------------------------------------------

/**
 * The row's menu (rethink 4.7): an always-visible plain button named for the row. Open; the two
 * addresses to copy, while Windows and Mac computers can open it; then, apart, the two ways to delete
 * it, each opening the delete dialog, which checks again what uses it before it shows anything.
 */
function RowMenu({
  item,
  hostname,
  triggerRef,
  onCopy,
  onDelete,
}: {
  item: FolderItem;
  hostname: string | undefined;
  triggerRef: (el: HTMLButtonElement | null) => void;
  onCopy: (text: string, kind: "windows" | "mac") => void;
  onDelete: (way: DeleteWay) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { folder } = item;
  const linked = isFolderAddress(folder.uuid);
  const addresses =
    item.reach.smb === "on" && hostname !== undefined
      ? shareAddresses(hostname, folder.name)
      : null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            ref={triggerRef}
            variant="plain"
            size="icon-sm"
            aria-label={t("sharedFolders.menu.label", {
              folder: inertBidi(folder.name),
            })}
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        {linked ? (
          <MenuItem
            onClick={() =>
              void navigate({
                to: "/storage/shared-folders/$folder",
                params: { folder: folder.uuid },
              })
            }
          >
            <Icon name="shared-folder" size={16} motion="none" />
            {t("sharedFolders.menu.open")}
          </MenuItem>
        ) : null}
        {addresses === null ? null : (
          <>
            <MenuItem onClick={() => onCopy(addresses.windows, "windows")}>
              <Copy aria-hidden="true" />
              {t("sharedFolders.menu.copyWindows")}
            </MenuItem>
            <MenuItem onClick={() => onCopy(addresses.mac, "mac")}>
              <Copy aria-hidden="true" />
              {t("sharedFolders.menu.copyMac")}
            </MenuItem>
          </>
        )}
        <MenuSeparator />
        <MenuItem onClick={() => onDelete("keep")}>
          <FolderMinus aria-hidden="true" />
          {t("sharedFolders.menu.remove")}
        </MenuItem>
        <MenuItem onClick={() => onDelete("files")}>
          <Trash2 aria-hidden="true" />
          {t("sharedFolders.menu.delete")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

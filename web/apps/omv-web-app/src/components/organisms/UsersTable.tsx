// SPDX-License-Identifier: GPL-3.0-or-later
// The Users list's table (redesign-users 2; phase 5 users design 1): above it the toolbar (Add a
// person in the accent, the search, the quick filters and "Technical columns"); then one table grouped
// into Administrators (with its line) and People, each by name, 50 rows a page. Each row: the person
// (initials, name linked to their page, "You" for the signed-in person, the description under it),
// the OMV groups they are in with any system group that gives control of the NAS, what they can open,
// SSH only when they may, the email address as a technical column, and a menu. Narrower than 40rem it
// stacks (style guide 5.2).
//
// The view (search, filter, page, columns) is the page's, held in memory only, never in the address
// (UI-4) or storage (UI-13). Everything from the server is text (UI-2).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  EmptyState,
  Icon,
  InlineAlert,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  PairStack,
  RowControl,
  SearchField,
  ServerMessage,
  Skeleton,
  StatusIcon,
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
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis, KeyRound, Trash2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useNamesText } from "../../hooks/useNamesText.ts";
import { hasOwnPage } from "../../users/nameRules.ts";
import { PERSON_SECTIONS } from "../../users/personPage.ts";
import { systemGroupInfo } from "../../users/systemGroups.ts";
import {
  clampPage,
  filterCounts,
  matchesFilter,
  matchesSearch,
  pageCount,
  pageOfGroups,
  peopleGroups,
  USERS_PAGE_SIZES,
  type PeopleGroup,
  type PersonItem,
  type UsersFilter,
  type UsersView,
} from "../../users/usersList.ts";
import { GroupNameText } from "../atoms/GroupNameText.tsx";
import { PersonAvatar } from "../atoms/PersonAvatar.tsx";
import { PersonLink } from "../atoms/PersonLink.tsx";
import { QuickFilters } from "../molecules/QuickFilters.tsx";

/** A side read that failed: the line above the table, with its own Try again. */
export interface SideRead {
  failed: boolean;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}

interface Props {
  /** Every person, as the page joined them; undefined until the list is read. */
  items: readonly PersonItem[] | undefined;
  /** The list could not be read and there is nothing to show. */
  failed: boolean;
  error: unknown;
  refreshing: boolean;
  onRetry: () => void;
  groups: SideRead;
  folders: SideRead;
  /** The session's user name, for "You"; null when not known. */
  selfName: string | null;
  view: UsersView;
  onView: (change: Partial<UsersView>) => void;
}

export function UsersTable({
  items,
  failed,
  error,
  refreshing,
  onRetry,
  groups,
  folders,
  selfName,
  view,
  onView,
}: Props) {
  const { t } = useTranslation();
  const searchRef = useRef<HTMLInputElement>(null);

  const all = items ?? [];
  const counts = filterCounts(all);
  // "In system groups" is offered only while someone is in one; a filter left on it falls back.
  const filter =
    view.filter === "system" && counts.system === 0 ? "all" : view.filter;
  const visible = all.filter(
    (item) =>
      matchesFilter(item, filter) && matchesSearch(item.user, view.search),
  );
  const page = clampPage(view.page, visible.length, view.pageSize);
  const shown = pageOfGroups(peopleGroups(visible), page, view.pageSize);
  const columns = 5 + (view.technical ? 1 : 0);
  const firstLoad = items === undefined && !failed;
  const searching = view.search.trim() !== "";

  const showAll = () => {
    onView({ search: "", filter: "all", page: 0 });
    searchRef.current?.focus();
  };

  let body: ReactNode;
  if (firstLoad) {
    body = (
      <TableBody>
        <TableSkeletonRows rows={5} columns={columns} />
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
            {t("users.loadFailed")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else if (visible.length === 0) {
    body = (
      <TableBody>
        <TableStateRow colSpan={columns}>
          <EmptyState
            variant="filtered"
            action={
              <Button variant="neutral" size="sm" onClick={showAll}>
                {t("users.showAll")}
              </Button>
            }
          >
            {searching
              ? t("users.filtered", { search: view.search.trim() })
              : t("users.filteredShow")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else {
    body = shown.map((group) => (
      <TableBody key={group.key}>
        <GroupHeading
          group={group}
          total={
            visible.filter((i) => (group.key === "admins") === i.admin).length
          }
          colSpan={columns}
        />
        {group.items.map((item) => (
          <PersonRow
            key={item.user.name}
            item={item}
            self={selfName !== null && selfName === item.user.name}
            technical={view.technical}
          />
        ))}
      </TableBody>
    ));
  }

  const from = visible.length === 0 ? 0 : page * view.pageSize + 1;
  const to = Math.min(visible.length, page * view.pageSize + view.pageSize);

  return (
    <PairStack>
      <TableToolbar
        aria-label={t("users.toolbar")}
        className="flex-wrap items-center gap-x-4 gap-y-2"
      >
        <Link
          to="/usermgmt/users/add"
          className={buttonClass({ variant: "primary" })}
        >
          <Icon name="person" mark="create" size={16} />
          {t("users.add")}
        </Link>
        {all.length === 0 ? null : (
          <>
            <SearchField
              ref={searchRef}
              size="sm"
              label={<span className="sr-only">{t("users.search")}</span>}
              placeholder={t("users.searchPlaceholder")}
              clearLabel={t("users.clearSearch")}
              value={view.search}
              onValueChange={(search) => onView({ search, page: 0 })}
              className="max-w-xs min-w-48 flex-[1_1_12rem]"
            />
            <QuickFilters<UsersFilter>
              label={t("users.filter.label")}
              value={filter}
              onChange={(next) => onView({ filter: next, page: 0 })}
              options={[
                {
                  value: "all",
                  label: t("users.filter.all"),
                  count: counts.all,
                },
                {
                  value: "admins",
                  label: t("users.filter.admins"),
                  count: counts.admins,
                },
                {
                  value: "ssh",
                  label: t("users.filter.ssh"),
                  count: counts.ssh,
                },
                {
                  value: "nothing",
                  label: t("users.filter.nothing"),
                  count: counts.nothing,
                },
                ...(counts.system > 0
                  ? [
                      {
                        value: "system" as const,
                        label: t("users.filter.system"),
                        count: counts.system,
                        status: "warning" as const,
                      },
                    ]
                  : []),
              ]}
            />
            <label className="ms-auto inline-flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
              <Switch
                checked={view.technical}
                onCheckedChange={(technical) => onView({ technical })}
              />
              {t("users.technical")}
            </label>
          </>
        )}
      </TableToolbar>

      <SideReadLine read={groups} words={t("users.groupsFailed")} />
      <SideReadLine read={folders} words={t("users.foldersFailed")} />

      <Table
        aria-label={t("users.tableLabel")}
        frameLabel={t("users.tableLabel")}
        busy={firstLoad || (refreshing && items !== undefined)}
        busyLabel={firstLoad ? t("users.loading") : undefined}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("users.col.person")}</TableHead>
            <TableHead>{t("users.col.groups")}</TableHead>
            <TableHead>{t("users.col.canOpen")}</TableHead>
            <TableHead>{t("users.col.ssh")}</TableHead>
            {view.technical ? (
              <TableHead>{t("users.col.email")}</TableHead>
            ) : null}
            <TableHead>
              <span className="sr-only">{t("users.col.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {body}
      </Table>

      {visible.length > USERS_PAGE_SIZES[0] ? (
        <TablePagination
          aria-label={t("users.pages")}
          page={page}
          pageCount={pageCount(visible.length, view.pageSize)}
          onPageChange={(next) => onView({ page: next })}
          range={t(
            searching || filter !== "all"
              ? "table.rangeMatching"
              : "table.range",
            { from, to, total: visible.length },
          )}
          pageSize={view.pageSize}
          pageSizeOptions={USERS_PAGE_SIZES}
          onPageSizeChange={(pageSize) => onView({ pageSize, page: 0 })}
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
    </PairStack>
  );
}

// ---- A read that fed a column and failed -------------------------------------------------------------

function SideReadLine({ read, words }: { read: SideRead; words: string }) {
  const { t } = useTranslation();
  if (!read.failed) {
    return null;
  }
  return (
    <InlineAlert tone="critical" title={words}>
      {isRpcError(read.error) ? (
        <ServerMessage label={t("app.serverMessage")}>
          {read.error.message}
        </ServerMessage>
      ) : null}
      <p>
        <Button
          variant="neutral"
          size="sm"
          loading={read.retrying}
          onClick={read.onRetry}
        >
          {t("common.tryAgain")}
        </Button>
      </p>
    </InlineAlert>
  );
}

// ---- A group's heading -----------------------------------------------------------------------------

function GroupHeading({
  group,
  total,
  colSpan,
}: {
  group: PeopleGroup;
  /** How many of the shown people are in it, on every page. */
  total: number;
  colSpan: number;
}) {
  const { t } = useTranslation();
  return (
    <TableGroupRow
      colSpan={colSpan}
      heading={
        <span className="inline-flex items-baseline gap-2">
          {t(`users.group.${group.key}`)}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">
            {total}
          </span>
        </span>
      }
      description={
        group.key === "admins" ? t("users.group.adminsLine") : undefined
      }
    />
  );
}

// ---- One row ---------------------------------------------------------------------------------------

function Muted({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function PersonRow({
  item,
  self,
  technical,
}: {
  item: PersonItem;
  self: boolean;
  technical: boolean;
}) {
  const { t } = useTranslation();
  const { user } = item;
  const comment = user.comment ?? "";
  const email = user.email ?? "";
  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-56">
        <span className="flex min-w-0 items-start gap-3">
          <PersonAvatar name={user.name} />
          <span className="flex min-w-0 flex-col gap-line pt-1">
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <PersonLink name={user.name} row />
              {self ? (
                <span className="text-sm text-muted-foreground">
                  {t("users.you")}
                </span>
              ) : null}
            </span>
            {comment === "" ? null : (
              <span
                dir="auto"
                className="max-w-[22rem] text-sm text-muted-foreground [overflow-wrap:anywhere]"
              >
                {inertBidi(comment)}
              </span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell
        label={t("users.col.groups")}
        className="@min-[40rem]:min-w-36"
      >
        <GroupsCell item={item} />
      </TableCell>
      <TableCell
        label={t("users.col.canOpen")}
        className="@min-[40rem]:min-w-36"
      >
        <CanOpenCell item={item} />
      </TableCell>
      <TableCell label={t("users.col.ssh")}>
        {item.ssh ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Icon
              name="service-ssh"
              size={16}
              motion="none"
              className="shrink-0 text-muted-foreground"
            />
            {t("users.yes")}
          </span>
        ) : null}
      </TableCell>
      {technical ? (
        <TableCell label={t("users.col.email")}>
          {email === "" ? (
            <Muted>{t("common.none")}</Muted>
          ) : (
            <span className="font-mono text-sm [overflow-wrap:anywhere]">
              {inertBidi(email)}
            </span>
          )}
        </TableCell>
      ) : null}
      <TableCell narrow="aside" className="text-end">
        {hasOwnPage(user.name) ? (
          <RowControl className="inline-flex">
            <RowMenu name={user.name} />
          </RowControl>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

/** The OMV groups, two then "and 1 more"; then each system group that gives control of the NAS. */
function GroupsCell({ item }: { item: PersonItem }) {
  const { t } = useTranslation();
  const namesText = useNamesText();
  const names =
    item.groups === null ? (
      <Muted>{t("users.notKnown")}</Muted>
    ) : item.groups.length === 0 ? (
      <Muted>{t("common.none")}</Muted>
    ) : (
      <span className="[overflow-wrap:anywhere]">
        {namesText(item.groups, 2)}
      </span>
    );
  if (item.warned.length === 0) {
    return names;
  }
  return (
    <span className="flex flex-col items-start gap-line">
      {names}
      {item.warned.map((group) => {
        const key = systemGroupInfo(group).wordsKey;
        return (
          <span
            key={group}
            className="inline-flex max-w-[16rem] items-start gap-1.5 text-sm text-warning-label"
          >
            <StatusIcon status="warning" className="mt-0.5 size-4 shrink-0" />
            <span>
              <Trans
                i18nKey="users.systemGroupLine"
                values={{
                  words: key === null ? "" : t(key as "systemGroup.root"),
                }}
                components={{ group: <GroupNameText value={group} /> }}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "Photos, Music and 2 more"; "Nothing yet" in the warning label; or why it is not known. */
function CanOpenCell({ item }: { item: PersonItem }) {
  const { t } = useTranslation();
  const namesText = useNamesText();
  const { canOpen } = item;
  if (canOpen === "loading") {
    return <Skeleton className="h-4 w-24" />;
  }
  if (canOpen === "unknown") {
    return <Muted>{t("users.notKnown")}</Muted>;
  }
  if (canOpen.length === 0) {
    return (
      <span className="font-medium text-warning-label">
        {t("users.canOpenNothing")}
      </span>
    );
  }
  return (
    <span className="[overflow-wrap:anywhere]">{namesText(canOpen, 2)}</span>
  );
}

// ---- The row's menu ----------------------------------------------------------------------------------

/**
 * The row's menu (rethink 4.7): an always-visible plain button named for the person. Each item opens
 * the person's page; "Set a new password…" and "Delete…" open it at that section
 * (`#person-password`, `#person-delete`), whose button takes focus. The dialog itself is never opened
 * from the address (UI-4): the page checks first (the signed-in person, a run in progress, the reads
 * it needs) and says why beside the button when it cannot, so none of it is repeated here.
 */
function RowMenu({ name }: { name: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const open = (section?: string) =>
    void navigate({
      to: "/usermgmt/users/$name",
      params: { name },
      ...(section === undefined ? {} : { hash: section }),
    });
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="plain"
            size="icon-sm"
            aria-label={t("users.menu.label", { name: inertBidi(name) })}
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={() => open()}>
          <Icon name="person" size={16} motion="none" />
          {t("users.menu.open")}
        </MenuItem>
        <MenuItem onClick={() => open(PERSON_SECTIONS.password)}>
          <KeyRound aria-hidden="true" />
          {t("users.menu.password")}
        </MenuItem>
        <MenuSeparator />
        <MenuItem onClick={() => open(PERSON_SECTIONS.delete)}>
          <Trash2 aria-hidden="true" />
          {t("users.menu.delete")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

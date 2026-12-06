// SPDX-License-Identifier: GPL-3.0-or-later
// The Groups list's table (redesign-users 5; phase 5 users design 8): above it the toolbar (Add a
// group in the accent, the search over names, descriptions and members, the quick filters); then one
// table by name, 50 rows a page. Each row: the group (its icon, its name linked to its page, the
// description under it), who is in it (up to four avatars, then the names), what its own entries open,
// and a menu. Narrower than 40rem it stacks (style guide 5.2).
//
// The view (search, filter, page) is the page's, held in memory only, never in the address (UI-4) or
// storage (UI-13). Everything from the server is text (UI-2).
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  EmptyState,
  ExternalLink,
  Icon,
  IconPlate,
  InlineAlert,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  PairStack,
  SearchField,
  ServerMessage,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Trash2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { groupHasPage } from "../../groups/groupPage.ts";
import {
  filterCounts,
  GROUP_PAGE_SIZES,
  matchesFilter,
  matchesSearch,
  pageOfGroups,
  type GroupItem,
  type GroupsFilter,
  type GroupsView,
} from "../../groups/groupsTable.ts";
import { useNamesText } from "../../hooks/useNamesText.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { AvatarStack } from "../molecules/AvatarStack.tsx";
import { QuickFilters } from "../molecules/QuickFilters.tsx";

const COLUMNS = 4;

interface Props {
  /** Every group, as the page joined them; undefined until the list is read. */
  items: readonly GroupItem[] | undefined;
  failed: boolean;
  error: unknown;
  refreshing: boolean;
  onRetry: () => void;
  /** ShareMgmt.getList failed: the line above the table, with its own Try again. */
  folders: {
    failed: boolean;
    error: unknown;
    retrying: boolean;
    onRetry: () => void;
  };
  view: GroupsView;
  onView: (change: Partial<GroupsView>) => void;
}

export function GroupsTable({
  items,
  failed,
  error,
  refreshing,
  onRetry,
  folders,
  view,
  onView,
}: Props) {
  const { t } = useTranslation();
  const searchRef = useRef<HTMLInputElement>(null);

  const all = items ?? [];
  const counts = filterCounts(all);
  const visible = all.filter(
    (item) =>
      matchesFilter(item, view.filter) && matchesSearch(item, view.search),
  );
  const shown = pageOfGroups(visible, view.page, view.pageSize);
  const firstLoad = items === undefined && !failed;
  const searching = view.search.trim() !== "";

  const showAll = () => {
    onView({ search: "", filter: "all", page: 0 });
    searchRef.current?.focus();
  };

  let body: ReactNode;
  if (firstLoad) {
    body = <TableSkeletonRows rows={4} columns={COLUMNS} />;
  } else if (items === undefined) {
    body = (
      <TableStateRow colSpan={COLUMNS}>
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
          {t("groups.loadFailed")}
        </EmptyState>
      </TableStateRow>
    );
  } else if (visible.length === 0) {
    body = (
      <TableStateRow colSpan={COLUMNS}>
        <EmptyState
          variant="filtered"
          action={
            <Button variant="neutral" size="sm" onClick={showAll}>
              {t("groups.showAll")}
            </Button>
          }
        >
          {searching
            ? t("groups.filtered", { search: view.search.trim() })
            : t("groups.filteredShow")}
        </EmptyState>
      </TableStateRow>
    );
  } else {
    body = shown.rows.map((item) => <GroupRow key={item.name} item={item} />);
  }
  const noPage = all.filter((item) => !groupHasPage(item.name));

  return (
    <PairStack>
      <TableToolbar
        aria-label={t("groups.toolbar")}
        className="flex-wrap items-center gap-x-4 gap-y-2"
      >
        <Link
          to="/usermgmt/groups/add"
          className={buttonClass({ variant: "primary" })}
        >
          <Icon name="group" mark="create" size={16} />
          {t("groups.add")}
        </Link>
        {all.length === 0 ? null : (
          <>
            <SearchField
              ref={searchRef}
              size="sm"
              label={<span className="sr-only">{t("groups.search")}</span>}
              placeholder={t("groups.searchPlaceholder")}
              clearLabel={t("groups.clearSearch")}
              value={view.search}
              onValueChange={(search) => onView({ search, page: 0 })}
              className="max-w-xs min-w-48 flex-[1_1_12rem]"
            />
            <QuickFilters<GroupsFilter>
              label={t("groups.filter.label")}
              value={view.filter}
              onChange={(filter) => onView({ filter, page: 0 })}
              options={[
                {
                  value: "all",
                  label: t("groups.filter.all"),
                  count: counts.all,
                },
                {
                  value: "opensNothing",
                  label: t("groups.filter.opensNothing"),
                  count: counts.opensNothing,
                },
                {
                  value: "nobody",
                  label: t("groups.filter.nobody"),
                  count: counts.nobody,
                },
              ]}
            />
          </>
        )}
      </TableToolbar>

      {folders.failed ? (
        <InlineAlert tone="critical" title={t("groups.foldersFailed")}>
          {isRpcError(folders.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {folders.error.message}
            </ServerMessage>
          ) : null}
          <p>
            <Button
              variant="neutral"
              size="sm"
              loading={folders.retrying}
              onClick={folders.onRetry}
            >
              {t("common.tryAgain")}
            </Button>
          </p>
        </InlineAlert>
      ) : null}

      {noPage.map((item) => (
        <InlineAlert key={item.name} tone="neutral">
          <p>
            <bdi dir="auto" className="font-mono">
              {inertBidi(item.name)}
            </bdi>
            {": "}
            {t("groups.addNameNoPage")}{" "}
            <ExternalLink href={CLASSIC.groups} newTabLabel={t("app.newTab")}>
              {t("groups.classicLink")}
            </ExternalLink>
          </p>
        </InlineAlert>
      ))}

      <Table
        aria-label={t("groups.tableLabel")}
        frameLabel={t("groups.tableLabel")}
        busy={firstLoad || (refreshing && items !== undefined)}
        busyLabel={firstLoad ? t("groups.loading") : undefined}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("groups.col.group")}</TableHead>
            <TableHead>{t("groups.col.members")}</TableHead>
            <TableHead>{t("groups.col.opens")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("groups.col.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{body}</TableBody>
      </Table>

      {visible.length > GROUP_PAGE_SIZES[0] ? (
        <TablePagination
          aria-label={t("groups.pages")}
          page={shown.page}
          pageCount={shown.pageCount}
          onPageChange={(page) => onView({ page })}
          range={t(
            searching || view.filter !== "all"
              ? "table.rangeMatching"
              : "table.range",
            { from: shown.from, to: shown.to, total: visible.length },
          )}
          pageSize={view.pageSize}
          pageSizeOptions={GROUP_PAGE_SIZES}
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

// ---- One row ---------------------------------------------------------------------------------------

function Muted({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function GroupRow({ item }: { item: GroupItem }) {
  const { t } = useTranslation();
  const namesText = useNamesText();
  const name = inertBidi(item.name);
  const linked = groupHasPage(item.name);
  return (
    <TableRow className="group/row">
      <TableCell narrow="title" className="@min-[40rem]:min-w-48">
        <span className="flex items-start gap-3">
          <IconPlate name="group" className="mt-0.5" />
          <span className="flex min-w-0 flex-col gap-0.5">
            {linked ? (
              <Link
                to="/usermgmt/groups/$group"
                params={{ group: item.name }}
                aria-label={t("groups.open", { group: name })}
                dir="auto"
                className="self-start rounded-sm font-semibold text-foreground underline decoration-border-control underline-offset-3 transition-colors duration-fast [overflow-wrap:anywhere] hover:text-link hover:decoration-current group-hover/row:text-link"
              >
                {name}
              </Link>
            ) : (
              <span
                dir="auto"
                className="font-semibold [overflow-wrap:anywhere]"
              >
                {name}
              </span>
            )}
            {item.comment === "" ? null : (
              <span
                dir="auto"
                className="max-w-[22rem] text-sm text-muted-foreground [overflow-wrap:anywhere]"
              >
                {inertBidi(item.comment)}
              </span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell
        label={t("groups.col.members")}
        className="@min-[40rem]:min-w-44"
      >
        {item.members.length === 0 ? (
          <Muted>{t("groups.nobodyYet")}</Muted>
        ) : (
          <span className="flex flex-col items-start gap-line">
            <AvatarStack names={item.members} />
            <span className="[overflow-wrap:anywhere]">
              {namesText(item.members, 5)}
            </span>
          </span>
        )}
      </TableCell>
      <TableCell
        label={t("groups.col.opens")}
        className="@min-[40rem]:min-w-40"
      >
        <OpensCell item={item} />
      </TableCell>
      <TableCell narrow="aside" className="text-end">
        {linked ? <RowMenu name={item.name} /> : null}
      </TableCell>
    </TableRow>
  );
}

/** "Photos (read and change), Music (read only)" for two; "4 shared folders" for more. */
function OpensCell({ item }: { item: GroupItem }) {
  const { t } = useTranslation();
  const { opens } = item;
  if (opens === "loading") {
    return <Skeleton className="h-4 w-28" />;
  }
  if (opens === "unknown") {
    return <Muted>{t("groups.notKnown")}</Muted>;
  }
  if (opens.length === 0) {
    return (
      <span className="font-medium text-warning-label">
        {t("groups.opens.nothing")}
      </span>
    );
  }
  if (opens.length > 2) {
    return <>{t("groups.opens.count", { count: opens.length })}</>;
  }
  const words = opens.map((o) =>
    t(`groups.opens.${o.level}`, { folder: isolateName(o.name) }),
  );
  return (
    <span className="[overflow-wrap:anywhere]">
      {new Intl.ListFormat(undefined, { type: "unit" }).format(words)}
    </span>
  );
}

// ---- The row's menu ----------------------------------------------------------------------------------

/**
 * The row's menu (rethink 4.7): an always-visible plain button named for the group. Both items open
 * the group's page, where the delete has its section and its dialog: the page checks first and says
 * why when it cannot, so none of it is repeated here.
 */
function RowMenu({ name }: { name: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const open = () =>
    void navigate({ to: "/usermgmt/groups/$group", params: { group: name } });
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="plain"
            size="icon-sm"
            aria-label={t("groups.menu.label", { group: inertBidi(name) })}
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={open}>
          <Icon name="group" size={16} motion="none" />
          {t("groups.menu.open")}
        </MenuItem>
        <MenuSeparator />
        <MenuItem onClick={open}>
          <Trash2 aria-hidden="true" />
          {t("groups.menu.delete")}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

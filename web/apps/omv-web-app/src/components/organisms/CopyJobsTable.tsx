// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync jobs list's table (redesign-services 7): above it the toolbar (Add a job in the accent,
// the search over names, folders and computers, and the quick filters that have any); then one table
// grouped by where the copies go, To other computers, Within this NAS and From other computers, each
// by name. Each row: the job's name as the row's link with its pending mark and the copy picture
// under it; when it runs; what happens to files only at its destination; its run in this session;
// and a menu (Run now…, Open, Change…, Delete…) whose flows are the shared ones (RunJob,
// DeleteJobDialog). Narrower than 40rem it stacks (style guide 5.2).
//
// The view (search and filter) is the page's, held in memory only, never in the address (UI-4) or
// storage (UI-13). Everything from the server is text (UI-2).
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import { useTask } from "@atrium-ui/react-api-omv/tasks";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  CopyPicture,
  EmptyState,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  PairStack,
  RowControl,
  SearchField,
  StatusIcon,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  TableToolbar,
  type CopyPictureState,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import { useNow } from "../../hooks/useNow.ts";
import { runBlock, trialKey } from "../../services/jobModel.ts";
import {
  filterCounts,
  jobGroups,
  matchesFilter,
  matchesSearch,
  type JobItem,
  type JobsFilter,
  type JobsGroupKey,
  type JobsView,
} from "../../services/jobsList.ts";
import { requestChange } from "../../services/jobsSession.ts";
import { elapsedParts, TASK_STATUS } from "../../shell/taskView.ts";
import { JobLink } from "../atoms/JobLink.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { QuickFilters } from "../molecules/QuickFilters.tsx";
import type { DeleteTarget } from "./DeleteJobDialog.tsx";
import { RunBlockReason, type RunTarget } from "./RunJob.tsx";

interface Props {
  /** Every job, as the page joined them; undefined until the list is read. */
  items: readonly JobItem[] | undefined;
  /** The list could not be read and there is nothing to show. */
  failed: boolean;
  error: unknown;
  refreshing: boolean;
  onRetry: () => void;
  folders: readonly SharedFolder[] | undefined;
  /** The shell's pending modules; undefined while not known (Run now then waits). */
  pending: readonly string[] | undefined;
  /** Whether a job's own change waits to be applied (the pending mark). */
  marked: (uuid: string) => boolean;
  /** This session's run of each job, by its UUID. */
  runs: Readonly<Record<string, number>>;
  nasZone: string | undefined;
  view: JobsView;
  onView: (change: Partial<JobsView>) => void;
  onRun: (target: RunTarget) => void;
  onDelete: (target: DeleteTarget) => void;
}

const COLUMNS = 5;

export function CopyJobsTable({
  items,
  failed,
  error,
  refreshing,
  onRetry,
  folders,
  pending,
  marked,
  runs,
  nasZone,
  view,
  onView,
  onRun,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  const searchRef = useRef<HTMLInputElement>(null);
  const all = items ?? [];
  const counts = filterCounts(all);
  // A filter that no longer has any falls back to All, as its button is gone.
  const filter = counts[view.filter] === 0 ? "all" : view.filter;
  const visible = all.filter(
    (item) => matchesFilter(item, filter) && matchesSearch(item, view.search),
  );
  const firstLoad = items === undefined && !failed;
  const searching = view.search.trim() !== "";

  const showAll = () => {
    onView({ search: "", filter: "all" });
    searchRef.current?.focus();
  };

  const filters = (
    [
      ["all", "all"],
      ["schedule", "schedule"],
      ["deletes", "deletes"],
      ["trial", "trial"],
    ] as const
  )
    .filter(([value]) => value === "all" || counts[value] > 0)
    .map(([value, key]) => ({
      value,
      label: t(`jobs.filter.${key}`),
      count: counts[value],
      ...(value === "deletes" || value === "trial"
        ? { status: "warning" as const }
        : {}),
    }));

  let body: ReactNode;
  if (firstLoad) {
    body = (
      <TableBody>
        <TableSkeletonRows rows={3} columns={COLUMNS} />
      </TableBody>
    );
  } else if (items === undefined) {
    body = (
      <TableBody>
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
            {t("jobs.loadFailed")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else if (visible.length === 0) {
    body = (
      <TableBody>
        <TableStateRow colSpan={COLUMNS}>
          <EmptyState
            variant="filtered"
            action={
              <Button variant="neutral" size="sm" onClick={showAll}>
                {t("jobs.showAll")}
              </Button>
            }
          >
            {searching
              ? t("jobs.filtered", { search: view.search.trim() })
              : t("jobs.filteredShow")}
          </EmptyState>
        </TableStateRow>
      </TableBody>
    );
  } else {
    body = jobGroups(visible).map((group) => (
      <TableBody key={group.key}>
        <GroupHeading
          group={group.key}
          count={group.items.length}
          colSpan={COLUMNS}
        />
        {group.items.map((item) => (
          <JobRow
            key={item.row.uuid}
            item={item}
            folders={folders}
            pending={pending}
            marked={marked(item.row.uuid)}
            taskId={runs[item.row.uuid]}
            nasZone={nasZone}
            onRun={onRun}
            onDelete={onDelete}
          />
        ))}
      </TableBody>
    ));
  }

  return (
    <PairStack>
      <TableToolbar
        aria-label={t("jobs.toolbar")}
        className="flex-wrap items-center gap-x-4 gap-y-2"
      >
        <Link
          to="/services/rsync/jobs/add"
          className={buttonClass({ variant: "primary" })}
        >
          <Icon name="copy-job" mark="create" size={16} />
          {t("jobs.add")}
        </Link>
        {all.length === 0 ? null : (
          <>
            <SearchField
              ref={searchRef}
              size="sm"
              label={<span className="sr-only">{t("jobs.search")}</span>}
              placeholder={t("jobs.searchPlaceholder")}
              clearLabel={t("jobs.clearSearch")}
              value={view.search}
              onValueChange={(search) => onView({ search })}
              // Wide enough for its placeholder: on a phone it takes a line of its own.
              className="max-w-sm min-w-48 flex-[1_1_16rem]"
            />
            {filters.length > 1 ? (
              <QuickFilters<JobsFilter>
                label={t("jobs.filter.label")}
                value={filter}
                onChange={(next) => onView({ filter: next })}
                options={filters}
              />
            ) : null}
          </>
        )}
      </TableToolbar>

      <Table
        aria-label={t("jobs.tableLabel")}
        frameLabel={t("jobs.tableLabel")}
        busy={firstLoad || (refreshing && items !== undefined)}
        busyLabel={firstLoad ? t("jobs.loading") : undefined}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("jobs.col.job")}</TableHead>
            <TableHead>{t("jobs.col.when")}</TableHead>
            <TableHead>{t("jobs.col.onlyThere")}</TableHead>
            <TableHead>{t("jobs.col.session")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("jobs.col.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        {body}
      </Table>
    </PairStack>
  );
}

// ---- A group's heading -----------------------------------------------------------------------------

function GroupHeading({
  group,
  count,
  colSpan,
}: {
  group: JobsGroupKey;
  count: number;
  colSpan: number;
}) {
  const { t } = useTranslation();
  return (
    <TableGroupRow
      colSpan={colSpan}
      heading={
        <span className="inline-flex items-baseline gap-2">
          {t(`jobs.group.${group}`)}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">
            {count}
          </span>
        </span>
      }
    />
  );
}

// ---- One row ---------------------------------------------------------------------------------------

function WarningWords({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-start gap-1.5 text-warning-label">
      <StatusIcon status="warning" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </span>
  );
}

function JobRow({
  item,
  folders,
  pending,
  marked,
  taskId,
  nasZone,
  onRun,
  onDelete,
}: {
  item: JobItem;
  folders: readonly SharedFolder[] | undefined;
  pending: readonly string[] | undefined;
  marked: boolean;
  taskId: number | undefined;
  nasZone: string | undefined;
  onRun: (target: RunTarget) => void;
  onDelete: (target: DeleteTarget) => void;
}) {
  const { t } = useTranslation();
  const words = useJobWords(nasZone);
  const { task } = useTask(taskId);
  const { row, name, sides } = item;
  const running = task?.state === "running";
  const runningTask = running ? task.id : undefined;
  const block =
    sides === null
      ? ({ kind: "pending" } as const)
      : runBlock({ pending, runningTask, unreachable: item.unreachable });
  const broken = (side: "from" | "to") => {
    const s = sides?.[side];
    return s?.kind === "folder" && item.unreachable?.includes(s.uuid) === true;
  };
  const state: CopyPictureState = running
    ? "running"
    : marked
      ? "pending"
      : row.enable
        ? "on"
        : "off";
  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-64">
        <span className="flex min-w-0 flex-col items-start gap-line">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <JobLink uuid={row.uuid} name={name} row />
            {marked ? <PendingMark /> : null}
          </span>
          <CopyPicture
            size="row"
            state={state}
            from={{
              kind: sides?.from.kind === "remote" ? "computer" : "folder",
              name: <bdi dir="auto">{inertBidi(item.fromShort)}</bdi>,
              broken: broken("from"),
            }}
            to={{
              kind: sides?.to.kind === "remote" ? "computer" : "folder",
              name: <bdi dir="auto">{inertBidi(item.toShort)}</bdi>,
              broken: broken("to"),
            }}
            label={t("jobs.picture", {
              from: inertBidi(item.fromShort),
              to: inertBidi(item.toShort),
            })}
          />
        </span>
      </TableCell>
      <TableCell label={t("jobs.col.when")}>
        <span className="flex flex-col items-start gap-line">
          <span className={row.enable ? undefined : "text-muted-foreground"}>
            {words.when(row)}
          </span>
          {item.trial ? (
            <WarningWords>{t("jobs.trialOnly")}</WarningWords>
          ) : null}
        </span>
      </TableCell>
      <TableCell label={t("jobs.col.onlyThere")}>
        {item.deletion === "no" ? (
          t("jobs.onlyThere.kept")
        ) : (
          <WarningWords>{t("jobs.onlyThere.deleted")}</WarningWords>
        )}
      </TableCell>
      <TableCell label={t("jobs.col.session")}>
        {task === undefined ? null : (
          <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <StatusLabel status={TASK_STATUS[task.state]}>
              {t(`tasks.${task.state}`)}
            </StatusLabel>
            <Elapsed
              startedAt={task.startedAt}
              endedAt={task.endedAt}
              running={running}
            />
          </span>
        )}
      </TableCell>
      <TableCell narrow="aside" className="text-end">
        <RowControl className="inline-flex">
          <RowMenu
            name={name}
            uuid={row.uuid}
            block={block}
            folders={folders}
            running={runningTask !== undefined}
            onRun={() => {
              if (sides !== null && block === null) {
                onRun({
                  uuid: row.uuid,
                  name,
                  sides,
                  trialOnly: item.trial,
                  deletes: item.deletion !== "no",
                  trialKey: trialKey(row),
                });
              }
            }}
            onDelete={() => {
              if (runningTask === undefined) {
                onDelete({ uuid: row.uuid, name, sides });
              }
            }}
          />
        </RowControl>
      </TableCell>
    </TableRow>
  );
}

/** How long the run has gone on, or went on: "2 min 14 s". */
function Elapsed({
  startedAt,
  endedAt,
  running,
}: {
  startedAt: number;
  endedAt: number | undefined;
  running: boolean;
}) {
  const { t } = useTranslation();
  const now = useNow(running ? 1000 : null);
  const { minutes, seconds } = elapsedParts((endedAt ?? now) - startedAt);
  return (
    <span className="text-sm text-muted-foreground tabular-nums">
      {minutes > 0
        ? t("tasks.elapsedMinutes", { minutes, seconds })
        : t("tasks.elapsedSeconds", { seconds })}
    </span>
  );
}

// ---- The row's menu ----------------------------------------------------------------------------------

function RowMenu({
  name,
  uuid,
  block,
  folders,
  running,
  onRun,
  onDelete,
}: {
  name: string;
  uuid: string;
  block: ReturnType<typeof runBlock>;
  folders: readonly SharedFolder[] | undefined;
  running: boolean;
  onRun: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const open = () =>
    void navigate({ to: "/services/rsync/jobs/$job", params: { job: uuid } });
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="plain"
            size="icon-sm"
            aria-label={t("jobs.actionsFor", { job: inertBidi(name) })}
          />
        }
      >
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem disabled={block !== null} onClick={onRun}>
          <span className="flex max-w-72 flex-col gap-0.5">
            <span>{t("jobs.action.run")}</span>
            {block === null ? null : (
              <span className="text-sm text-muted-foreground">
                <RunBlockReason block={block} folders={folders} />
              </span>
            )}
          </span>
        </MenuItem>
        <MenuItem onClick={open}>{t("jobs.action.open")}</MenuItem>
        <MenuItem
          onClick={() => {
            requestChange(uuid);
            open();
          }}
        >
          {t("jobs.action.change")}
        </MenuItem>
        <MenuSeparator />
        <MenuItem disabled={running} onClick={onDelete}>
          <span className="flex max-w-72 flex-col gap-0.5">
            <span>{t("jobs.action.delete")}</span>
            {running ? (
              <span className="text-sm text-muted-foreground">
                {t("deleteJob.running")}
              </span>
            ) : null}
          </span>
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

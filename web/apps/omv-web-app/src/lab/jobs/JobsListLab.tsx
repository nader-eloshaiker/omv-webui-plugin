// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Copy jobs, redesigned (docs/design/redesign-services.md 7), with the users list's
// anatomy: the title with the copy job icon, the summary line answering first (what deletes, what
// only tries, what cannot run), the log line, "What is a copy job?", the toolbar (Add a copy job in
// the accent, the search, the quick filters, Technical columns) and one table grouped by where the
// copies go, each job's row with CopyPicture size="row". Development only (UI-11): the filters, the
// search and the dialogs change this page's state only; every other action shows the lab's note;
// nothing is read or written (UI-4).
import {
  Button,
  CopyButton,
  EmptyState,
  ExternalLink,
  HelpDisclosure,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Page,
  PageHeader,
  PageSection,
  SearchField,
  StatusIcon,
  StatusLabel,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TableStateRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Ellipsis } from "lucide-react";
import { type ReactNode, useState } from "react";
import { QuickFilters } from "../../components/molecules/QuickFilters.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { CopyJobPlate, CopyPicture, GhostCopyPicture } from "./CopyPicture.tsx";
import {
  folderNamed,
  folderSide,
  GROUP_WORDS,
  groupOf,
  jobName,
  JOBS,
  type LabJob,
  MEDIA_LOCAL,
  type Note,
  PHOTOS_PUSH,
  remoteOf,
  seconds,
  signInWords,
  storedAddress,
  whenWords,
} from "./data.ts";
import { CopyJobIcon } from "./glyphs.tsx";
import { DeleteJobDialog, RunNowDialog } from "./jobParts.tsx";
import { pictureOf, useElapsed } from "./run.ts";

type Filter = "all" | "schedule" | "deletes" | "trial";

function fixture(state: string): readonly LabJob[] {
  switch (state) {
    case "empty":
      return [];
    case "not-mounted":
      return JOBS.map((j) =>
        j.id === "photos"
          ? { ...j, from: { ...folderSide("Photos"), broken: "notMounted" } }
          : j,
      );
    case "pending":
      return JOBS.map((j) => (j.id === "photos" ? { ...j, pending: true } : j));
    case "run-dialog":
    case "delete-dialog":
      return JOBS;
    default:
      return JOBS.map((j) =>
        j.id === "photos"
          ? { ...j, session: { state: "running", seconds: 134 } }
          : j,
      );
  }
}

const onSchedule = (j: LabJob) => j.when.kind !== "manual" && !j.trialOnly;

function matches(j: LabJob, filter: Filter, search: string): boolean {
  const q = search.trim().toLowerCase();
  const words = [jobName(j), j.from, j.to].map((s) =>
    typeof s === "string"
      ? s
      : s.kind === "folder"
        ? s.folder
        : `${s.host} ${s.path}`,
  );
  if (q !== "" && !words.some((w) => w.toLowerCase().includes(q))) {
    return false;
  }
  switch (filter) {
    case "all":
      return true;
    case "schedule":
      return onSchedule(j);
    case "deletes":
      return j.deletes;
    case "trial":
      return j.trialOnly;
  }
}

/** Why Run now is unavailable (services 7.1), or null. */
function runBlock(j: LabJob, pending: boolean): string | null {
  if (pending) {
    return "Apply the pending changes first. The NAS runs each job as it was when changes were last applied.";
  }
  if (j.session?.state === "running") {
    return "It is running now.";
  }
  const broken =
    j.from.kind === "folder" && j.from.broken
      ? j.from.folder
      : j.to.kind === "folder" && j.to.broken
        ? j.to.folder
        : null;
  return broken ? `${broken} cannot be reached.` : null;
}

export function JobsListLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const jobs = fixture(state);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [technical, setTechnical] = useState(state === "technical");
  const [dialog, setDialog] = useState<{
    kind: "run" | "delete";
    job: LabJob;
  } | null>(
    state === "run-dialog"
      ? { kind: "run", job: MEDIA_LOCAL }
      : state === "delete-dialog"
        ? { kind: "delete", job: PHOTOS_PUSH }
        : null,
  );
  const pending = jobs.some((j) => j.pending);
  const running = jobs.some((j) => j.session?.state === "running");
  const elapsed = useElapsed(running, 134);
  const none = jobs.length === 0;

  const counts = {
    all: jobs.length,
    schedule: jobs.filter(onSchedule).length,
    deletes: jobs.filter((j) => j.deletes).length,
    trial: jobs.filter((j) => j.trialOnly).length,
  };
  const shown = jobs.filter((j) => matches(j, filter, search));
  const groups = (["to", "within", "from"] as const)
    .map((key) => ({
      key,
      heading: GROUP_WORDS[key],
      rows: shown
        .filter((j) => groupOf(j) === key)
        .sort((a, b) => jobName(a).localeCompare(jobName(b))),
    }))
    .filter((g) => g.rows.length > 0);
  const columns = 5 + (technical ? 2 : 0);
  const open = (j: LabJob) => {
    onNote(`Opens ${jobName(j)}.`);
  };
  const add = () => {
    onNote("Opens Add a copy job.");
  };

  const title = (
    <div className="lzp-title">
      <CopyJobPlate />
      <div className="lzj-title-words">
        <h1 className="text-title text-foreground">Copy jobs</h1>
        <span className="lzj-term">rsync</span>
      </div>
    </div>
  );

  return (
    <Page>
      <PageHeader title={title}>
        {none ? null : (
          <div className="pl-head">
            <div className="lzp-summary-row">
              <Summary jobs={jobs} onOpen={open} />
              <p className="lzp-read-at">
                <span>Read at 08:57 PM</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onNote("Reads the copy jobs again.");
                  }}
                >
                  Refresh
                </Button>
              </p>
            </div>
            <p className="lzj-log-line">
              This page cannot tell whether a job&apos;s last run worked. Each
              run&apos;s output is in the Rsync jobs log.{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote("Opens System logs.");
                }}
              >
                Open System logs
              </button>
            </p>
            {pending ? (
              <p className="lzj-pending-line">
                <StatusIcon status="pending" className="size-4" />
                Copy jobs cannot be started here until the pending changes are
                applied.
              </p>
            ) : null}
            <HelpDisclosure question="What is a copy job?">
              <p>
                A copy job copies the files of one folder into another, on this
                NAS or with another computer, by itself on a schedule. It keeps
                one copy, not earlier versions: a file changed or deleted by
                mistake is copied as it is.
              </p>
            </HelpDisclosure>
          </div>
        )}
      </PageHeader>

      <PageSection>
        {none ? (
          <NoJob onAdd={add} />
        ) : (
          <div className="pl-stack">
            <TableToolbar aria-label="Copy jobs" className="pl-toolbar">
              <Button variant="primary" onClick={add}>
                <CopyJobIcon size={16} />
                Add a copy job
              </Button>
              <SearchField
                size="sm"
                label={<span className="sr-only">Search copy jobs</span>}
                placeholder="Search names, folders, computers"
                clearLabel="Clear the search"
                value={search}
                onValueChange={setSearch}
                className="pl-search"
              />
              <QuickFilters<Filter>
                label="Show"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All", count: counts.all },
                  ...(counts.schedule > 0
                    ? [
                        {
                          value: "schedule" as const,
                          label: "On a schedule",
                          count: counts.schedule,
                        },
                      ]
                    : []),
                  ...(counts.deletes > 0
                    ? [
                        {
                          value: "deletes" as const,
                          label: "Also deletes",
                          count: counts.deletes,
                          status: "warning" as const,
                        },
                      ]
                    : []),
                  ...(counts.trial > 0
                    ? [
                        {
                          value: "trial" as const,
                          label: "Trial runs only",
                          count: counts.trial,
                          status: "warning" as const,
                        },
                      ]
                    : []),
                ]}
              />
              <label className="pl-tech">
                <Switch checked={technical} onCheckedChange={setTechnical} />
                Technical columns
              </label>
            </TableToolbar>

            <Table aria-label="Copy jobs" frameLabel="Copy jobs">
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Files only there</TableHead>
                  <TableHead>This session</TableHead>
                  {technical ? <TableHead>Address</TableHead> : null}
                  {technical ? <TableHead>Signs in</TableHead> : null}
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              {groups.length === 0 ? (
                <TableBody>
                  <TableStateRow colSpan={columns}>
                    <EmptyState
                      variant="filtered"
                      action={
                        <Button
                          variant="neutral"
                          size="sm"
                          onClick={() => {
                            setFilter("all");
                            setSearch("");
                          }}
                        >
                          Show every job
                        </Button>
                      }
                    >
                      {search.trim()
                        ? `No copy job matches "${search.trim()}".`
                        : "No copy job matches this filter."}
                    </EmptyState>
                  </TableStateRow>
                </TableBody>
              ) : (
                groups.map((g) => (
                  <TableBody key={g.key}>
                    <TableGroupRow
                      colSpan={columns}
                      heading={
                        <span className="pl-group-heading">
                          {g.heading}
                          <span className="pl-group-count">
                            {g.rows.length}
                          </span>
                        </span>
                      }
                    />
                    {g.rows.map((j) => (
                      <JobRow
                        key={j.id}
                        job={j}
                        technical={technical}
                        elapsed={elapsed}
                        block={runBlock(j, pending)}
                        onOpen={open}
                        onNote={onNote}
                        onRun={() => {
                          setDialog({ kind: "run", job: j });
                        }}
                        onDelete={() => {
                          setDialog({ kind: "delete", job: j });
                        }}
                      />
                    ))}
                  </TableBody>
                ))
              )}
            </Table>
          </div>
        )}
      </PageSection>

      <footer className="lzp-footer">
        <div className="lzp-footer-classic">
          <p className="lzp-muted">
            Advanced rsync options are in the classic interface.
          </p>
          <p>
            <ExternalLink
              href="/#/services/rsync/tasks"
              newTabLabel="(opens in a new tab)"
            >
              Rsync tasks in the classic interface
            </ExternalLink>
          </p>
        </div>
      </footer>

      {dialog ? (
        <>
          <RunNowDialog
            job={dialog.job}
            open={dialog.kind === "run"}
            onOpenChange={(o) => {
              if (!o) {
                setDialog(null);
              }
            }}
            onConfirm={() => {
              setDialog(null);
              onNote(
                `Starts ${jobName(dialog.job)}; its task follows on its page and in the tasks menu.`,
              );
            }}
          />
          <DeleteJobDialog
            job={dialog.job}
            open={dialog.kind === "delete"}
            onOpenChange={(o) => {
              if (!o) {
                setDialog(null);
              }
            }}
            onConfirm={() => {
              setDialog(null);
              onNote(
                `${jobName(dialog.job)} will be deleted when you apply the changes.`,
              );
            }}
          />
        </>
      ) : null}
    </Page>
  );
}

// ---- The summary line -----------------------------------------------------------------------------

function Summary({
  jobs,
  onOpen,
}: {
  jobs: readonly LabJob[];
  onOpen: (j: LabJob) => void;
}) {
  const scheduled = jobs.filter(onSchedule).length;
  const manual = jobs.length - scheduled;
  const deleting = jobs.filter((j) => j.deletes);
  const trial = jobs.filter((j) => j.trialOnly);
  const broken = jobs.filter(
    (j) =>
      (j.from.kind === "folder" && j.from.broken) ||
      (j.to.kind === "folder" && j.to.broken),
  );
  const link = (j: LabJob) => (
    <button
      type="button"
      className={routerLinkClass}
      onClick={() => {
        onOpen(j);
      }}
    >
      {jobName(j)}
    </button>
  );
  const names = (list: readonly LabJob[]): ReactNode =>
    list.map((j, i) => (
      <span key={j.id}>
        {i > 0 ? (i === list.length - 1 ? " and " : ", ") : null}
        {link(j)}
      </span>
    ));
  return (
    <p role="status" className="lzp-summary lzj-summary">
      <span className="lzp-summary-lead">
        {jobs.length} {jobs.length === 1 ? "copy job" : "copy jobs"}.{" "}
      </span>
      <span>
        {scheduled} {scheduled === 1 ? "runs" : "run"} on a schedule, {manual}{" "}
        only when started here.
      </span>
      {broken.map((j) => {
        const side = j.from.kind === "folder" && j.from.broken ? j.from : j.to;
        const folder = side.kind === "folder" ? side.folder : "";
        return (
          <span
            key={`broken-${j.id}`}
            className="lzp-summary-problem pl-summary-warn"
            data-status="critical"
          >
            <StatusIcon status="critical" className="size-4" />
            <span>
              {link(j)} cannot run: {folder}&apos;s drive is not mounted.
            </span>
          </span>
        );
      })}
      {deleting.length > 0 ? (
        <span
          className="lzp-summary-problem pl-summary-warn"
          data-status="warning"
        >
          <StatusIcon status="warning" className="size-4" />
          <span>
            {deleting.length} also{" "}
            {deleting.length === 1 ? "deletes" : "delete"} files at{" "}
            {deleting.length === 1 ? "its destination" : "their destinations"}:{" "}
            {names(deleting)}.
          </span>
        </span>
      ) : null}
      {trial.length > 0 ? (
        <span
          className="lzp-summary-problem pl-summary-warn"
          data-status="warning"
        >
          <StatusIcon status="warning" className="size-4" />
          <span>
            {trial.length} {trial.length === 1 ? "does" : "do"} trial runs only,
            so {trial.length === 1 ? "it copies" : "they copy"} nothing yet:{" "}
            {names(trial)}.
          </span>
        </span>
      ) : null}
    </p>
  );
}

// ---- One row ------------------------------------------------------------------------------------

function JobRow({
  job: j,
  technical,
  elapsed,
  block,
  onOpen,
  onNote,
  onRun,
  onDelete,
}: {
  job: LabJob;
  technical: boolean;
  elapsed: number;
  block: string | null;
  onOpen: (j: LabJob) => void;
  onNote: Note;
  onRun: () => void;
  onDelete: () => void;
}) {
  const name = jobName(j);
  const remote = remoteOf(j);
  const running = j.session?.state === "running";
  const broken =
    j.from.kind === "folder" && j.from.broken
      ? j.from.folder
      : j.to.kind === "folder" && j.to.broken
        ? j.to.folder
        : null;
  return (
    <TableRow>
      <TableCell narrow="title" className="lzj-job-cell">
        <span className="lzj-job">
          <span className="pl-name-line">
            <button
              type="button"
              className="lzp-name"
              onClick={() => {
                onOpen(j);
              }}
            >
              {name}
            </button>
            {j.pending ? (
              <StatusLabel status="pending">Not applied yet</StatusLabel>
            ) : null}
          </span>
          <CopyPicture {...pictureOf(j)} size="row" />
          {broken ? (
            <span className="lzj-cell-problem" data-status="critical">
              <StatusIcon status="critical" className="size-4" />
              Cannot run: {folderNamed(broken).drive} is not mounted.
            </span>
          ) : null}
        </span>
      </TableCell>
      <TableCell label="When">
        {j.trialOnly ? (
          <span className="pl-warn-word">
            <StatusIcon status="warning" className="size-4" />
            Trial runs only
          </span>
        ) : j.when.kind === "manual" ? (
          <span className="lzp-muted">{whenWords(j.when)}</span>
        ) : (
          whenWords(j.when)
        )}
      </TableCell>
      <TableCell label="Files only there">
        {j.deletes ? (
          <span className="pl-warn-word">
            <StatusIcon status="warning" className="size-4" />
            Deleted
          </span>
        ) : (
          "Kept"
        )}
      </TableCell>
      <TableCell label="This session">
        {running ? (
          <span className="lzj-session">
            <StatusLabel status="running">Running</StatusLabel>
            <span className="lzj-task-time">{seconds(elapsed)}</span>
          </span>
        ) : null}
      </TableCell>
      {technical ? (
        <TableCell label="Address">
          {remote ? (
            <span className="lzj-address">
              <span className="pl-mono">{storedAddress(remote)}</span>
              <CopyButton
                text={storedAddress(remote)}
                label={`Copy the address of ${name}`}
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            </span>
          ) : (
            <span className="lzp-muted">On this NAS</span>
          )}
        </TableCell>
      ) : null}
      {technical ? (
        <TableCell label="Signs in">
          {remote ? (
            signInWords(remote)
          ) : (
            <span className="lzp-muted">None</span>
          )}
        </TableCell>
      ) : null}
      <TableCell narrow="aside" className="pl-actions">
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="plain"
                size="icon-sm"
                aria-label={`Actions for ${name}`}
              />
            }
          >
            <Ellipsis aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              disabled={block !== null}
              onClick={() => {
                if (block === null) {
                  onRun();
                }
              }}
            >
              <span className="lzj-menu-item">
                <span>Run now…</span>
                {block === null ? null : (
                  <span className="lzj-menu-why">{block}</span>
                )}
              </span>
            </MenuItem>
            <MenuItem
              onClick={() => {
                onOpen(j);
              }}
            >
              Open
            </MenuItem>
            <MenuItem
              onClick={() => {
                onNote(
                  `Opens ${name} with its form open, handed over in memory.`,
                );
              }}
            >
              Change…
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              disabled={running}
              onClick={() => {
                if (!running) {
                  onDelete();
                }
              }}
            >
              <span className="lzj-menu-item">
                <span>Delete…</span>
                {running ? (
                  <span className="lzj-menu-why">
                    Wait for it to finish, or stop it.
                  </span>
                ) : null}
              </span>
            </MenuItem>
          </MenuContent>
        </Menu>
      </TableCell>
    </TableRow>
  );
}

// ---- No job yet ---------------------------------------------------------------------------------

function NoJob({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="lzp-empty">
      <div className="lzp-empty-picture">
        <GhostCopyPicture />
      </div>
      <div className="lzp-empty-words">
        <p className="lzp-empty-title">No copy jobs yet.</p>
        <p>
          A copy job keeps a second copy of a shared folder, on another drive of
          this NAS or on another computer.
        </p>
        <div className="lzp-empty-action">
          <Button variant="primary" onClick={onAdd}>
            <CopyJobIcon size={16} />
            Add a copy job
          </Button>
        </div>
      </div>
    </div>
  );
}

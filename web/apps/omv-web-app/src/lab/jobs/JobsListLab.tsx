// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Copy jobs, redesigned (docs/design/redesign-services.md 7) on the service page pattern
// (owner, 2026-12-10: show before telling). The header says what must not be missed and nothing
// else: the count, how many run on a schedule and how many run now, and one short line per job that
// deletes files at its destination, only does trial runs or cannot run, each naming the job as its
// link. What a copy job is and where the run output lives wait behind (i)s. Then the toolbar (Add a
// copy job, the search, the quick filters, Technical columns) and one table grouped by where the
// copies go, each job's row with CopyPicture size="row". Development only (UI-11): the filters, the
// search and the dialogs change this page's state only; every other action shows the lab's note;
// nothing is read or written (UI-4).
import {
  Button,
  CopyButton,
  EmptyState,
  Explain,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Page,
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
} from "@atrium-ui/react-ui-components";
import { Ellipsis } from "lucide-react";
import { useId, useState } from "react";
import { QuickFilters } from "../../components/molecules/QuickFilters.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ClassicLine, WarnLine } from "../services/servicePage.tsx";
import { CopyPicture, EmptyCopyPicture } from "./CopyPicture.tsx";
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
import { DeleteJobDialog, JobHeader, RunNowDialog } from "./jobParts.tsx";
import { pictureOf, useElapsed } from "./run.ts";

type Filter = "all" | "schedule" | "deletes" | "trial";

const ABOUT = (
  <p>
    A copy job copies the files of one folder into another, on this NAS or with
    another computer, by itself on a schedule. It keeps one copy, not earlier
    versions, so a file changed or deleted by mistake is copied as it is.
  </p>
);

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

/** The shared folder a job cannot reach, or null. */
function brokenFolder(j: LabJob): string | null {
  if (j.from.kind === "folder" && j.from.broken) {
    return j.from.folder;
  }
  if (j.to.kind === "folder" && j.to.broken) {
    return j.to.folder;
  }
  return null;
}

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
    return "Apply the pending changes first.";
  }
  if (j.session?.state === "running") {
    return "It is running now.";
  }
  const broken = brokenFolder(j);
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
  const sessionId = useId();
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
  const addButton = (
    <Button variant="primary" onClick={add}>
      <Icon name="copy-job" mark="create" size={16} />
      Add a copy job
    </Button>
  );

  return (
    <Page>
      <JobHeader title="Copy jobs" term="rsync" about={ABOUT}>
        {none ? null : <JobsStatus jobs={jobs} onOpen={open} />}
      </JobHeader>

      <PageSection>
        {none ? (
          <div className="lzp-empty">
            <div className="lzj-empty-hold">
              <EmptyCopyPicture />
            </div>
            <div className="lzp-empty-words">
              <p className="lzp-empty-title">No copy jobs yet.</p>
              <div className="lzp-empty-action">{addButton}</div>
            </div>
          </div>
        ) : (
          <div className="pl-stack">
            <TableToolbar aria-label="Copy jobs" className="pl-toolbar">
              {addButton}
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
                  <TableHead>
                    <span className="lzj-head-tip">
                      <span id={sessionId}>This session</span>
                      <Explain nameId={sessionId}>
                        <p>
                          A run shows here only while this page has been open
                          since it started. Every run&apos;s output is in the
                          Rsync jobs log.
                        </p>
                        <p>
                          <button
                            type="button"
                            className={routerLinkClass}
                            onClick={() => {
                              onNote(
                                "Opens System logs at the Rsync jobs log.",
                              );
                            }}
                          >
                            Open System logs
                          </button>
                        </p>
                      </Explain>
                    </span>
                  </TableHead>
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
        <ClassicLine
          link="More options in the classic interface"
          href="/#/services/rsync/tasks"
        />
      </PageSection>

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

// ---- The status ---------------------------------------------------------------------------------

/**
 * The count first, then one line per thing that must not be missed, each naming its job as a link:
 * a job that cannot run, a job that deletes at its destination, a job that only does trial runs, and
 * the pending changes that hold every run back.
 */
function JobsStatus({
  jobs,
  onOpen,
}: {
  jobs: readonly LabJob[];
  onOpen: (j: LabJob) => void;
}) {
  const scheduled = jobs.filter(onSchedule).length;
  const runningNow = jobs.filter((j) => j.session?.state === "running").length;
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
  return (
    <div role="status" className="ls-status-block">
      <p className="ls-status">
        <span className="lzj-count">
          {jobs.length} {jobs.length === 1 ? "copy job" : "copy jobs"}
        </span>
        <span className="ls-status-words">{scheduled} on a schedule</span>
        {runningNow > 0 ? (
          <StatusLabel status="running">{runningNow} running now</StatusLabel>
        ) : null}
      </p>
      {jobs.map((j) => {
        const broken = brokenFolder(j);
        return broken ? (
          <p key={`broken-${j.id}`} className="lzj-line" data-tone="critical">
            <StatusIcon status="critical" className="size-4" />
            <span>
              {link(j)} cannot run. {folderNamed(broken).drive} is not mounted.
            </span>
          </p>
        ) : null;
      })}
      {jobs
        .filter((j) => j.deletes)
        .map((j) => (
          <WarnLine key={`deletes-${j.id}`}>
            {link(j)} deletes files at its destination.
          </WarnLine>
        ))}
      {jobs
        .filter((j) => j.trialOnly)
        .map((j) => (
          <WarnLine key={`trial-${j.id}`}>
            {link(j)} only does trial runs. It copies nothing yet.
          </WarnLine>
        ))}
      {jobs.some((j) => j.pending) ? (
        <p className="lzj-line" data-tone="pending">
          <StatusIcon status="pending" className="size-4" />
          Apply the pending changes before you run a job.
        </p>
      ) : null}
    </div>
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
  const broken = brokenFolder(j);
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
            <span className="lzj-line" data-tone="critical">
              <StatusIcon status="critical" className="size-4" />
              {folderNamed(broken).drive} is not mounted.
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

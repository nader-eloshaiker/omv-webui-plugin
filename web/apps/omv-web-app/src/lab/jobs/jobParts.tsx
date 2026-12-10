// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' shared pieces: the page header (the area's copy job icon, the title, the
// one-time explanation behind the (i) beside it, the picture beside the words), Run now's
// confirmation (services 7.2), turning a job on (5.7), deleting one (8), the trial's result (5.7) and
// the task of a run in this session (7.3). The dialogs carry what an action deletes or keeps, at the
// moment it is about to happen, so the pages do not have to say it all the time. Every button only
// changes the prototype's state or shows the lab's note; nothing is read or written (UI-4).
// Development only (UI-11).
import {
  AreaTile,
  Button,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Icon,
  PageHeader,
  StatusIcon,
  StatusLabel,
  TaskLog,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { type ReactNode, useId } from "react";
import type { TrialReading } from "../../services/trialOutput.ts";
import { CopyPicture } from "./CopyPicture.tsx";
import {
  jobName,
  type LabJob,
  sideShort,
  TASK_WORDS,
  whenInSentence,
} from "./data.ts";
import { pictureOf } from "./run.ts";

// ---- The header ---------------------------------------------------------------------------------

/** The copy job pages' header: the copy job icon in the area's colour, the title and its (i). */
export function JobHeader({
  title,
  term,
  about,
  before,
  picture,
  className,
  children,
}: {
  title: string;
  className?: string;
  /** The technical term under the title: "rsync". */
  term?: string;
  /** What the page is for: behind the (i) beside the title. */
  about?: ReactNode;
  /** The parent page's link. */
  before?: ReactNode;
  picture?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <PageHeader
      className={className}
      before={before}
      title={
        <div className="lzj-title">
          <AreaTile area="services">
            <Icon name="copy-job" size={24} />
          </AreaTile>
          <h1 className="text-title text-foreground" dir="auto">
            {title}
          </h1>
        </div>
      }
      subtitle={term}
      about={about}
      aside={picture}
    >
      {children}
    </PageHeader>
  );
}

/** A picture in a dialog: on the dialog's own ground, no plate. */
function DialogPicture({ children }: { children: ReactNode }) {
  return <div className="lzj-dialog-picture">{children}</div>;
}

// ---- Run now (services 7.2) ---------------------------------------------------------------------

export function RunNowDialog({
  job,
  open,
  onOpenChange,
  onConfirm,
}: {
  job: LabJob;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const name = sideShort(job.from);
  const dest = sideShort(job.to);
  if (job.trialOnly) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        className="lzp-dialog"
        title={`Run a trial of ${jobName(job)}?`}
        description="It lists what the job would copy and delete, and changes nothing."
        confirmLabel="Run the trial"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
      />
    );
  }
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      variant={job.deletes ? "destructive" : "default"}
      title={
        job.deletes
          ? `Copy ${name} to ${dest} and delete there now?`
          : `Copy ${name} to ${dest} now?`
      }
      description={
        job.deletes
          ? `Files in ${dest} that are not in ${name} are deleted. They cannot be got back.`
          : `Files in ${dest} with the same name are replaced by the versions in ${name}.`
      }
      confirmLabel={job.deletes ? "Copy and delete" : "Start copying"}
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    />
  );
}

// ---- Turn the job on (services 5.7) -------------------------------------------------------------

export function TurnOnDialog({
  job,
  listed,
  open,
  onOpenChange,
  onConfirm,
}: {
  job: LabJob;
  /** The files the trial listed for deletion. */
  listed: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const name = jobName(job);
  if (!job.deletes) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        className="lzp-dialog"
        title={`Turn on the copy job ${name}?`}
        description={
          job.when.kind === "manual"
            ? "It runs only when you start it."
            : `From now on it runs ${whenInSentence(job.when)}.`
        }
        confirmLabel="Turn on the job"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
      />
    );
  }
  const dest = sideShort(job.to);
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Turn on ${name}, which deletes files in ${dest}?`}
      description={`From now on, each run deletes the files in ${dest} that are not in ${sideShort(job.from)}. The trial run listed ${String(listed)} such ${listed === 1 ? "file now. It cannot" : "files now. They cannot"} be got back afterwards.`}
      confirmText={dest}
      prompt={`Type ${dest} to confirm`}
      confirmLabel="Turn on and delete"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <DialogPicture>
        <CopyPicture
          {...pictureOf(job, { state: "on", deleteCount: listed })}
        />
      </DialogPicture>
    </TypeToConfirmDialog>
  );
}

// ---- Delete (services 8) ------------------------------------------------------------------------

/** Deleting the job: what it keeps is said here, when it is about to happen, not on the page. */
export function DeleteJobDialog({
  job,
  open,
  onOpenChange,
  onConfirm,
}: {
  job: LabJob;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Delete the copy job ${jobName(job)}?`}
      description={`It stops once you apply the changes. The files it copied stay in ${sideShort(job.to)}, and ${sideShort(job.from)} is not touched.`}
      confirmLabel="Delete copy job"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <DialogPicture>
        <CopyPicture
          {...pictureOf(job, { state: "unlinked", deletes: false })}
        />
      </DialogPicture>
    </ConfirmDialog>
  );
}

// ---- The trial's result (services 5.7) ----------------------------------------------------------

export function TrialResult({
  job,
  reading,
  lines,
  onTurnOn,
  onChange,
  onLeave,
}: {
  job: Pick<LabJob, "note" | "from" | "to" | "deletes">;
  reading: TrialReading;
  lines: readonly string[];
  onTurnOn: () => void;
  onChange: () => void;
  onLeave: () => void;
}) {
  const dest = sideShort(job.to);
  const listed = reading.deletes.slice(0, 20);
  const listHeadId = useId();
  return (
    <section
      className="lzj-result"
      aria-live="polite"
      aria-label="The trial's result"
    >
      <p className="lzj-result-head">
        <StatusLabel status="succeeded">Trial finished</StatusLabel>
        <span>Nothing was changed.</span>
      </p>
      <p>
        {reading.copies === 1
          ? "It would copy 1 file."
          : `It would copy ${String(reading.copies)} files.`}
      </p>
      {job.deletes ? (
        reading.deleteCount === 0 ? (
          <p>It would delete nothing from {dest}.</p>
        ) : (
          <>
            <p className="lzj-result-warn">
              <StatusIcon status="warning" className="size-4" />
              {reading.deleteCount === 1
                ? `It would delete 1 file from ${dest}.`
                : `It would delete ${String(reading.deleteCount)} files from ${dest}.`}
            </p>
            <div className="lzj-result-list">
              <p className="lzj-result-list-head" id={listHeadId}>
                What it would delete
              </p>
              {/* A scroll region is reached by Tab, so a keyboard can read every line. */}
              <ul tabIndex={0} aria-labelledby={listHeadId}>
                {listed.map((path) => (
                  <li key={path}>
                    <code>{path}</code>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )
      ) : null}
      <Disclosure>
        <DisclosureTrigger variant="inline">
          Show the whole trial output
        </DisclosureTrigger>
        <DisclosurePanel>
          <TaskLog
            lines={lines}
            label={`Output of the trial run of ${jobName(job)}`}
            {...TASK_WORDS}
            follow={false}
          />
        </DisclosurePanel>
      </Disclosure>
      <div className="lzj-result-actions">
        <Button variant="primary" onClick={onTurnOn}>
          Turn the job on…
        </Button>
        <Button variant="neutral" onClick={onChange}>
          Change the job
        </Button>
        <Button variant="plain" onClick={onLeave}>
          Leave it for trial runs
        </Button>
      </div>
    </section>
  );
}

/** The trial failed (services 5.7): its last lines, the cause the output names, and what to do. */
export function TrialFailed({
  host,
  lines,
  onAgain,
  onChange,
}: {
  host: string;
  lines: readonly string[];
  onAgain: () => void;
  onChange: () => void;
}) {
  return (
    <section
      className="lzj-result"
      aria-live="polite"
      aria-label="The trial's result"
    >
      <p className="lzj-result-head">
        <StatusLabel status="failed">Trial failed</StatusLabel>
      </p>
      <TaskLog
        lines={lines.slice(-4)}
        label="The last lines of the trial run"
        {...TASK_WORDS}
        follow={false}
      />
      <p>The NAS has not connected to {host} before.</p>
      <div className="lzj-result-actions">
        <Button variant="primary" onClick={onAgain}>
          Run the trial again
        </Button>
        <Button variant="neutral" onClick={onChange}>
          Change the job
        </Button>
      </div>
    </section>
  );
}

// ---- A run in this session (services 7.3) -------------------------------------------------------

export function RunTask({
  job,
  lines,
  state,
  elapsed,
  onStop,
  onDismiss,
}: {
  job: LabJob;
  lines: readonly string[];
  state: "running" | "succeeded" | "cancelled";
  elapsed: string;
  onStop: () => void;
  onDismiss: () => void;
}) {
  const name = jobName(job);
  return (
    <div className="lzj-task">
      <p className="lzj-task-title">
        <StatusLabel status={state}>
          {state === "running"
            ? "Running"
            : state === "succeeded"
              ? "Finished"
              : "Stopped"}
        </StatusLabel>
        <span className="lzj-task-time">{elapsed}</span>
      </p>
      <TaskLog
        lines={lines}
        label={`Output of ${name}`}
        {...TASK_WORDS}
        follow
        busy={state === "running"}
        cap={{
          lines: 10_000,
          label: () =>
            "Showing the newest 10,000 lines. The download has every line received.",
        }}
        stop={
          state === "running"
            ? {
                label: "Stop the copy…",
                title: `Stop ${name}?`,
                description:
                  "Files copied so far stay. Files it deleted so far stay deleted. The next run carries on.",
                confirmLabel: "Stop the copy",
                cancelLabel: "Cancel",
                onStop,
              }
            : undefined
        }
      />
      {state === "running" ? null : (
        <p className="lzj-task-end">
          <Button variant="neutral" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        </p>
      )}
    </div>
  );
}

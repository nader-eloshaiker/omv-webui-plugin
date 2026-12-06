// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' shared pieces: Run now's confirmation (services 7.2), turning a job on
// (5.7), deleting one (8, with CopyPicture's struck line), the trial's result (5.7) and the task of a
// run in this session (7.3). Every button only changes the prototype's state or shows the lab's note;
// nothing is read or written (UI-4). Words quoted from phase-5-services.md. Development only (UI-11).
import {
  Button,
  ConfirmDialog,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  StatusIcon,
  StatusLabel,
  TaskLog,
  TypeToConfirmDialog,
} from "@omv-webui/react-ui-components";
import { useId } from "react";
import type { TrialReading } from "../../services/trialOutput.ts";
import { CopyPicture } from "./CopyPicture.tsx";
import {
  directionSentence,
  jobName,
  type LabJob,
  sideName,
  sideShort,
  TASK_WORDS,
  whenInSentence,
} from "./data.ts";
import { pictureOf } from "./run.ts";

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
  const name = sideName(job.from);
  const dest = sideName(job.to);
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
        <>
          {directionSentence(job)}{" "}
          {job.deletes
            ? `Files in ${sideShort(job.to)} that are not in ${sideShort(job.from)} are deleted, and cannot be got back.`
            : `Files in ${sideShort(job.to)} with the same name are replaced by the versions in ${sideShort(job.from)}.`}
        </>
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
  const when =
    job.when.kind === "manual"
      ? "Only when you start it."
      : `When: ${whenInSentence(job.when)}.`;
  if (!job.deletes) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        className="lzp-dialog"
        title={`Turn on the copy job ${name}?`}
        description={
          <>
            {directionSentence(job)} {when}
          </>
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
      <div className="lzp-dialog-picture">
        <CopyPicture
          {...pictureOf(job, { state: "on", deleteCount: listed })}
        />
      </div>
    </TypeToConfirmDialog>
  );
}

// ---- Delete (services 8) ------------------------------------------------------------------------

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
      description={`It no longer runs once you apply the changes. The files it copied stay in ${sideShort(job.to)}, and ${sideShort(job.from)} is not touched.`}
      confirmLabel="Delete copy job"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <div className="lzp-dialog-picture">
        <CopyPicture
          {...pictureOf(job, { state: "unlinked", deletes: false })}
        />
      </div>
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
        <StatusLabel status="succeeded">Succeeded</StatusLabel>
        <span>The trial run finished. Nothing was changed.</span>
      </p>
      <p>
        {reading.copies === 1
          ? "It would copy 1 file."
          : `It would copy ${String(reading.copies)} files.`}
      </p>
      {job.deletes ? (
        reading.deleteCount === 0 ? (
          <p>It would delete nothing from {dest} now.</p>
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
        <StatusLabel status="failed">Failed</StatusLabel>
        <span>The trial run failed.</span>
      </p>
      <p className="lzj-result-list-head">Its last lines</p>
      <TaskLog
        lines={lines.slice(-4)}
        label="The last lines of the trial run"
        {...TASK_WORDS}
        follow={false}
      />
      <p>
        The NAS has not connected to {host} before. See the line about the key
        above.
      </p>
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
      <h3 className="lzj-task-title" tabIndex={-1}>
        Copy job: {name}
        <StatusLabel status={state}>
          {state === "running"
            ? "Running"
            : state === "succeeded"
              ? "Succeeded"
              : "Cancelled"}
        </StatusLabel>
        <span className="lzj-task-time">{elapsed}</span>
      </h3>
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
        <p className="lzj-task-end" aria-live="polite">
          {state === "succeeded"
            ? `${name} finished. The output is kept until you dismiss it.`
            : `${name} was stopped.`}{" "}
          <Button variant="plain" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        </p>
      )}
    </div>
  );
}

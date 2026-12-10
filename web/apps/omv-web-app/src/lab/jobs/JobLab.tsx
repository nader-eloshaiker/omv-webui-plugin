// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a copy job's page, redesigned (docs/design/redesign-services.md 8) on the service page
// pattern (owner, 2026-12-10: show before telling). The header has the copy picture beside the title,
// the job's status in a word or two with a warning line when it deletes files at its destination,
// and Run now as a button, its caveat behind an (i). The session's run follows when there is one.
// What it copies is labels and values, each label's explanation behind its (i); an option says more
// only when it warns. How it signs in, then one Delete… button whose consequence its dialog says.
// One save bar counts every change and says when a change needs a trial first ("Save and try it",
// which runs the trial in a panel over the bar). Development only (UI-11): every button only changes
// this page's state, shows the lab's note or opens its dialog; the runs are scripted on timers;
// nothing is read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Explain,
  Icon,
  Page,
  PageSection,
  ScheduleField,
  type ScheduleFieldValue,
  SecretField,
  StatementRow,
  StatusIcon,
  StatusLabel,
  TaskLog,
} from "@atrium-ui/react-ui-components";
import { KeyRound, Monitor, Trash2 } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { RunSteps } from "../forms/parts.tsx";
import {
  FieldRow,
  SwitchRow,
  TipLabel,
  WarnLine,
} from "../services/servicePage.tsx";
import { choiceOf, type SideChoice, sideOfChoice } from "./choice.ts";
import { CopyPicture } from "./CopyPicture.tsx";
import {
  type ComputerSide,
  deletesSentence,
  folderNamed,
  jobName,
  type LabJob,
  listWords,
  MEDIA_LOCAL,
  MEDIA_TRIAL_LINES,
  MONTHS,
  MUSIC_PULL,
  NAS_CLOCK,
  type Note,
  PHOTOS_PUSH,
  PUSH_RUN_LINES,
  PUSH_TRIAL,
  PUSH_TRIAL_LINES,
  remoteOf,
  SCHEDULE_LABELS,
  scheduleOf,
  seconds,
  sideName,
  sideShort,
  TASK_WORDS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  whenInSentence,
  whenOfSchedule,
  whenWords,
} from "./data.ts";
import {
  DeleteJobDialog,
  JobHeader,
  RunNowDialog,
  RunTask,
  TrialResult,
  TurnOnDialog,
} from "./jobParts.tsx";
import {
  DeletionQuestion,
  DeletionTip,
  PublicKey,
  SideQuestion,
} from "./questions.tsx";
import {
  pictureOf,
  type Script,
  seededRun,
  STEP_MS,
  TRY_STEPS,
  TURN_ON_STEPS,
  useElapsed,
  useOutput,
  useRun,
} from "./run.ts";

// ---- The page's model ---------------------------------------------------------------------------

interface Draft {
  from: SideChoice;
  to: SideChoice;
  deletes: boolean;
  schedule: ScheduleFieldValue;
  email: boolean;
  note: string;
}

const draftOf = (job: LabJob): Draft => ({
  from: choiceOf(job.from),
  to: choiceOf(job.to),
  deletes: job.deletes,
  schedule: scheduleOf(job.when),
  email: job.email,
  note: job.note,
});

/** The job the draft makes, on the saved one's other facts. */
function jobOfDraft(saved: LabJob, d: Draft): LabJob {
  const when = whenOfSchedule(d.schedule);
  return {
    ...saved,
    from: sideOfChoice(d.from) ?? saved.from,
    to: sideOfChoice(d.to) ?? saved.to,
    deletes: d.deletes,
    when: when === "custom" ? saved.when : when,
    email: d.email,
    note: d.note,
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** What changed, in words for the bar, and what the save needs (services 6, redesign 8.5). */
function changesOf(saved: Draft, now: Draft) {
  const items: string[] = [];
  const fromChanged = !same(sideOfChoice(saved.from), sideOfChoice(now.from));
  const toChanged = !same(sideOfChoice(saved.to), sideOfChoice(now.to));
  if (fromChanged) {
    items.push("where it copies from");
  }
  if (toChanged) {
    items.push("where it copies to");
  }
  if (now.deletes !== saved.deletes) {
    items.push(
      now.deletes
        ? "files only there are deleted"
        : "files only there are kept",
    );
  }
  if (!same(saved.schedule, now.schedule)) {
    items.push("when it runs");
  }
  if (saved.email !== now.email) {
    items.push("the email");
  }
  if (saved.note !== now.note) {
    items.push("the note");
  }
  return {
    count: items.length,
    words: listWords(items),
    needsTrial: fromChanged || toChanged || (now.deletes && !saved.deletes),
    deletionOff: saved.deletes && !now.deletes,
  };
}

interface Fixture {
  job: LabJob;
  edit?: (d: Draft) => Draft;
  open?: "from" | "to";
  dialog?: "run" | "turnOn" | "delete";
  running?: boolean;
  trying?: boolean;
}

const NEW_FOLDER: ComputerSide = {
  ...(PHOTOS_PUSH.to as ComputerSide),
  path: "/srv/copies/family-photos",
};

const FIXTURES: Record<string, Fixture> = {
  push: { job: PHOTOS_PUSH },
  running: { job: PHOTOS_PUSH, running: true },
  deleting: { job: MEDIA_LOCAL },
  "trial-only": { job: MUSIC_PULL },
  "side-changed": {
    job: PHOTOS_PUSH,
    edit: (d) => ({ ...d, to: { ...d.to, remote: NEW_FOLDER } }),
    open: "to",
  },
  "save-trying": {
    job: PHOTOS_PUSH,
    edit: (d) => ({ ...d, to: { ...d.to, remote: NEW_FOLDER } }),
    trying: true,
  },
  "schedule-changed": {
    job: PHOTOS_PUSH,
    edit: (d) => ({
      ...d,
      schedule: { ...d.schedule, frequency: "daily" },
    }),
  },
  "deletion-off": {
    job: MEDIA_LOCAL,
    edit: (d) => ({ ...d, deletes: false }),
  },
  password: {
    job: MUSIC_PULL,
    edit: (d) => ({ ...d, note: "Music from the family server" }),
  },
  pending: { job: { ...PHOTOS_PUSH, pending: true } },
  "run-dialog": { job: PHOTOS_PUSH, dialog: "run" },
  "turn-on-dialog": { job: MUSIC_PULL, dialog: "turnOn" },
  "delete-dialog": { job: MEDIA_LOCAL, dialog: "delete" },
};

/** The run's output in this session: a push prints its files; the others their trial's lines. */
function runLinesOf(job: LabJob): readonly string[] {
  if (job.id === "photos") {
    return PUSH_RUN_LINES;
  }
  return job.trialOnly
    ? MEDIA_TRIAL_LINES.filter((l) => !l.startsWith("deleting "))
    : MEDIA_TRIAL_LINES.map((l) => l.replace(" (DRY RUN)", ""));
}

const TRIAL_SCRIPT: Script = {
  steps: TRY_STEPS,
  trialAt: 3,
  lines: PUSH_TRIAL_LINES,
};
const TURN_ON_SCRIPT: Script = { steps: TURN_ON_STEPS };

// ---- The page -----------------------------------------------------------------------------------

export function JobLab({ state, onNote }: { state: string; onNote: Note }) {
  const f = FIXTURES[state] ?? (FIXTURES.push as Fixture);
  const [saved, setSaved] = useState<LabJob>(f.job);
  const [draft, setDraft] = useState<Draft>(() => {
    const d = draftOf(f.job);
    return f.edit ? f.edit(d) : d;
  });
  const [open, setOpen] = useState<"from" | "to" | null>(f.open ?? null);
  const [dialog, setDialog] = useState<"run" | "turnOn" | "delete" | null>(
    f.dialog ?? null,
  );
  const [task, setTask] = useState<{ id: number; stopped: boolean } | null>(
    f.running ? { id: 1, stopped: false } : null,
  );
  const [panel, setPanel] = useState<"closed" | "trying" | "turningOn">(
    f.trying ? "trying" : "closed",
  );
  const [passwordTyped, setPasswordTyped] = useState(false);
  const [passwordAsked, setPasswordAsked] = useState(false);
  const [secretKey, setSecretKey] = useState(0);

  const run = useRun({
    script: TRIAL_SCRIPT,
    state: seededRun(
      TRIAL_SCRIPT,
      f.trying ? "running" : "idle",
      f.trying ? 3 : 0,
    ),
  });
  const lines = runLinesOf(saved);
  const output = useOutput(
    lines,
    task !== null && !task.stopped,
    700,
    f.running && task?.id === 1 ? 9 : 0,
    task?.id ?? 0,
  );
  const taskState =
    task === null
      ? null
      : task.stopped
        ? "cancelled"
        : output.ended
          ? "succeeded"
          : "running";
  const elapsed = useElapsed(
    taskState === "running",
    f.running && task?.id === 1 ? 74 : 0,
    task?.id ?? 0,
  );

  const savedDraft = draftOf(saved);
  const diff = changesOf(savedDraft, draft);
  const name = jobName(saved);
  const remote = remoteOf(saved);
  const asksPassword = remote?.via === "rsyncd" && remote.passwordSet === true;
  const running = taskState === "running";
  const reasonId = useId();
  const deleteWhyId = useId();

  const runReason = saved.pending
    ? "Apply the pending changes first."
    : running
      ? "It is running now."
      : null;

  const save = () => {
    if (asksPassword && !passwordTyped) {
      setPasswordAsked(true);
      return;
    }
    const next = jobOfDraft(saved, draft);
    setSaved({ ...next, pending: true });
    setDraft(draftOf(next));
    setSecretKey((k) => k + 1);
    setPasswordTyped(false);
    setPasswordAsked(false);
    onNote(
      `The changes to ${jobName(next)} are saved. Apply them to use them.${
        asksPassword
          ? " The password went with the request and was cleared."
          : ""
      }`,
    );
  };

  const tryIt = () => {
    if (asksPassword && !passwordTyped) {
      setPasswordAsked(true);
      return;
    }
    setPanel("trying");
    run.start(TRIAL_SCRIPT);
  };

  const keepForTrials = () => {
    const next = {
      ...jobOfDraft(saved, draft),
      trialOnly: true,
      pending: true,
    };
    setSaved(next);
    setDraft(draftOf(next));
    setPanel("closed");
    run.reset();
  };

  const tried = jobOfDraft(saved, draft);
  const picture = pictureOf(
    taskState === "running"
      ? { ...saved, session: { state: "running", seconds: elapsed } }
      : saved,
  );
  const logLink = (
    <button
      type="button"
      className={routerLinkClass}
      onClick={() => {
        onNote("Opens System logs at the Rsync jobs log.");
      }}
    >
      Open System logs
    </button>
  );

  return (
    <Page className="max-w-5xl">
      <JobHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#jobs"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens Copy jobs.");
              }}
            >
              Copy jobs
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={name}
        picture={<CopyPicture {...picture} />}
      >
        <JobStatus job={saved} running={running} />
        <div className="lzj-run-line">
          {saved.trialOnly ? (
            <Button
              variant="primary"
              onClick={() => {
                setDialog("turnOn");
              }}
            >
              Turn the job on…
            </Button>
          ) : null}
          <Button
            variant={saved.trialOnly ? "neutral" : "primary"}
            disabled={runReason !== null}
            focusableWhenDisabled
            aria-describedby={runReason ? reasonId : undefined}
            onClick={() => {
              if (!runReason) {
                setDialog("run");
              }
            }}
          >
            {saved.trialOnly ? "Run a trial…" : "Run now…"}
          </Button>
          <Explain label={saved.trialOnly ? "About trial runs" : "About runs"}>
            {saved.trialOnly ? (
              <p>
                A trial lists what the job would copy and delete, and changes
                nothing. Read its last trial in the Rsync jobs log, then turn
                the job on. From then on it copies {whenInSentence(saved.when)}.
              </p>
            ) : (
              <p>
                This page shows a run only when it started here. Every
                run&apos;s output is in the Rsync jobs log.
              </p>
            )}
            <p>{logLink}</p>
          </Explain>
          {runReason ? (
            <span id={reasonId} className="lzj-why">
              {runReason}
            </span>
          ) : null}
        </div>
      </JobHeader>

      {task && taskState ? (
        <PageSection id="job-run" heading="This run">
          <RunTask
            job={saved}
            lines={output.shown}
            state={taskState}
            elapsed={seconds(elapsed)}
            onStop={() => {
              setTask({ ...task, stopped: true });
            }}
            onDismiss={() => {
              setTask(null);
            }}
          />
        </PageSection>
      ) : null}

      <PageSection id="job-copies" heading="What it copies">
        <div className="lzj-copies">
          <SideRow
            which="from"
            side={draft.from}
            open={open === "from"}
            onToggle={() => {
              setOpen(open === "from" ? null : "from");
            }}
          >
            <SideQuestion
              which="from"
              value={draft.from}
              other={draft.to}
              onChange={(from) => {
                setDraft({ ...draft, from });
              }}
            />
          </SideRow>
          <SideRow
            which="to"
            side={draft.to}
            open={open === "to"}
            onToggle={() => {
              setOpen(open === "to" ? null : "to");
            }}
          >
            <SideQuestion
              which="to"
              value={draft.to}
              other={draft.from}
              onChange={(to) => {
                setDraft({ ...draft, to });
              }}
            />
          </SideRow>
          <div className="lzj-subquestion">
            <h3 className="lzj-subhead">
              <TipLabel
                label="Files only at the destination"
                tip={
                  <DeletionTip
                    src={sideShort(tried.from)}
                    dest={sideShort(tried.to)}
                  />
                }
              />
            </h3>
            <DeletionQuestion
              deletes={draft.deletes}
              src={sideShort(tried.from)}
              dest={sideShort(tried.to)}
              onChange={(deletes) => {
                setDraft({ ...draft, deletes });
              }}
            />
          </div>
          <div className="lzj-subquestion">
            <ScheduleField
              labels={{
                ...SCHEDULE_LABELS,
                legend: <TipLabel label="When" tip={NAS_CLOCK} />,
              }}
              weekdayNames={WEEKDAYS}
              weekdayShortNames={WEEKDAYS_SHORT}
              monthNames={MONTHS}
              value={draft.schedule}
              onValueChange={(schedule) => {
                setDraft({ ...draft, schedule });
              }}
            />
          </div>
          <div className="ls-settings">
            <SwitchRow
              label="Email the output after each run"
              tip="The NAS sends what the run printed to the administrator's address."
              checked={draft.email}
              onChange={(email) => {
                setDraft({ ...draft, email });
              }}
            />
            <FieldRow
              label="Note"
              help={`Names the job in lists. Without one it is called ${sideName(tried.from)} to ${sideName(tried.to)}.`}
              width="wide"
              value={draft.note}
              onChange={(note) => {
                setDraft({ ...draft, note });
              }}
            />
          </div>
        </div>
      </PageSection>

      {remote ? (
        <PageSection
          id="job-signs-in"
          heading="How it signs in"
          lead={
            remote.via === "ssh"
              ? `Add its public key to the account ${remote.user} on ${remote.host} before the job first runs.`
              : "The NAS does not give the password back. To change it, type a new one when you save."
          }
        >
          <div className="lzj-signin">
            <span className="lzj-signin-icon" aria-hidden="true">
              <KeyRound className="size-5" />
            </span>
            {remote.via === "ssh" ? (
              <div className="lzj-signin-words">
                <p>
                  The SSH key <strong>{remote.key}</strong>, as{" "}
                  <strong>{remote.user}</strong>.
                </p>
                <Disclosure>
                  <DisclosureTrigger variant="inline">
                    Show its public key
                  </DisclosureTrigger>
                  <DisclosurePanel>
                    <PublicKey comment={remote.key ?? "example-key"} />
                  </DisclosurePanel>
                </Disclosure>
              </div>
            ) : (
              <div className="lzj-signin-words">
                <p>
                  Its rsync server, as <strong>{remote.user}</strong>, with a
                  password.
                </p>
                <WarnLine>
                  Not encrypted. The files and the password cross the network as
                  they are.
                </WarnLine>
              </div>
            )}
          </div>
        </PageSection>
      ) : null}

      <div className="lzj-delete">
        <Button
          variant="neutral"
          disabled={running}
          focusableWhenDisabled
          aria-describedby={running ? deleteWhyId : undefined}
          onClick={() => {
            if (!running) {
              setDialog("delete");
            }
          }}
        >
          <Trash2 aria-hidden="true" />
          Delete…
        </Button>
        {running ? (
          <span id={deleteWhyId} className="lzj-why">
            Wait for it to finish, or stop it.
          </span>
        ) : null}
      </div>

      {diff.count > 0 || panel !== "closed" ? (
        <div
          className="lzs-savebar lzj-savebar"
          role="region"
          aria-label="Changes not saved"
          data-panel={panel === "closed" ? undefined : panel}
        >
          {panel === "closed" ? (
            <>
              <div className="lzs-savebar-words" aria-live="polite">
                <span className="lzs-savebar-count">
                  {diff.count} {diff.count === 1 ? "change" : "changes"} not
                  saved
                </span>
                <span className="lzs-savebar-what">
                  {diff.words.charAt(0).toUpperCase() + diff.words.slice(1)}.
                </span>
                {diff.needsTrial ? (
                  <span className="lzj-bar-need">
                    <StatusIcon status="warning" className="size-4" />
                    These changes need a trial run before the job runs again.
                  </span>
                ) : diff.deletionOff ? (
                  <span className="lzs-savebar-what">
                    Files the job deleted before stay deleted.
                  </span>
                ) : null}
              </div>
              {asksPassword ? (
                <div className="lzj-bar-secret">
                  <SecretField
                    key={secretKey}
                    label="The rsync server's password"
                    hint="The NAS does not give it back, so type it again to save."
                    revealLabel="Show password"
                    error={
                      passwordAsked && !passwordTyped
                        ? "Type the password to save."
                        : undefined
                    }
                    onChange={(event) => {
                      setPasswordTyped(event.target.value.length > 0);
                    }}
                  />
                </div>
              ) : null}
              <div className="lzs-savebar-buttons">
                <Button
                  variant="neutral"
                  onClick={() => {
                    setDraft(savedDraft);
                    setPasswordAsked(false);
                  }}
                >
                  Discard
                </Button>
                <Button
                  variant="primary"
                  onClick={diff.needsTrial ? tryIt : save}
                >
                  {diff.needsTrial
                    ? "Save and try it"
                    : diff.count === 1
                      ? "Save the change"
                      : `Save ${String(diff.count)} changes`}
                </Button>
              </div>
            </>
          ) : (
            <TryPanel
              job={tried}
              phase={panel}
              run={run}
              onTurnOn={() => {
                setDialog("turnOn");
              }}
              onChange={() => {
                keepForTrials();
                setOpen("to");
                onNote(
                  "The job stays saved for trial runs only until it is turned on.",
                );
              }}
              onLeave={() => {
                keepForTrials();
                onNote(
                  "The job is saved for trial runs only. Its page says so.",
                );
              }}
              onClose={() => {
                setPanel("closed");
                run.reset();
              }}
            />
          )}
        </div>
      ) : null}

      <RunNowDialog
        job={saved}
        open={dialog === "run"}
        onOpenChange={(o) => {
          setDialog(o ? "run" : null);
        }}
        onConfirm={() => {
          setDialog(null);
          setTask({ id: (task?.id ?? 0) + 1, stopped: false });
          window.setTimeout(() => {
            document
              .getElementById("job-run")
              ?.scrollIntoView({ block: "start" });
          }, 0);
        }}
      />
      <TurnOnDialog
        job={panel === "closed" ? saved : tried}
        listed={0}
        open={dialog === "turnOn"}
        onOpenChange={(o) => {
          setDialog(o ? "turnOn" : null);
        }}
        onConfirm={() => {
          setDialog(null);
          const next = {
            ...(panel === "closed" ? saved : tried),
            trialOnly: false,
            pending: true,
          };
          setSaved(next);
          setDraft(draftOf(next));
          if (panel === "closed") {
            onNote(`${jobName(next)} is on. ${whenWords(next.when)}.`);
          } else {
            setPanel("turningOn");
            run.start(TURN_ON_SCRIPT);
          }
        }}
      />
      <DeleteJobDialog
        job={saved}
        open={dialog === "delete"}
        onOpenChange={(o) => {
          setDialog(o ? "delete" : null);
        }}
        onConfirm={() => {
          setDialog(null);
          onNote(
            `${name} will be deleted when you apply the changes. The page would go to Copy jobs.`,
          );
        }}
      />
    </Page>
  );
}

// ---- The status (8.1) ---------------------------------------------------------------------------

/**
 * The job's state in a word or two; the picture beside it says what it copies and when. Under it, in
 * the warning shape, what must not be missed: the files it deletes at its destination.
 */
function JobStatus({ job, running }: { job: LabJob; running: boolean }) {
  let status: ReactNode;
  if (running) {
    // The time runs in the run's own section below.
    status = <StatusLabel status="running">Running</StatusLabel>;
  } else if (job.pending) {
    status = <StatusLabel status="pending">Not applied yet</StatusLabel>;
  } else if (job.trialOnly) {
    status = (
      <>
        <StatusLabel status="warning">Trial runs only</StatusLabel>
        <span className="ls-status-words">It copies nothing yet.</span>
      </>
    );
  } else if (job.when.kind === "manual") {
    status = <StatusLabel status="disabled">Not on a schedule</StatusLabel>;
  } else {
    status = <StatusLabel status="ok">On</StatusLabel>;
  }
  return (
    <div role="status" className="ls-status-block">
      <p className="ls-status">{status}</p>
      {job.deletes ? <WarnLine>{deletesSentence(job)}</WarnLine> : null}
    </div>
  );
}

// ---- From and To (8.4) --------------------------------------------------------------------------

function SideRow({
  which,
  side,
  open,
  onToggle,
  children,
}: {
  which: "from" | "to";
  side: SideChoice;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const made = sideOfChoice(side);
  let value: ReactNode;
  if (made === null) {
    value = <span className="lzp-muted">Not chosen yet</span>;
  } else if (made.kind === "folder") {
    value = (
      <>
        <strong>{made.folder}</strong>{" "}
        <span className="lzp-muted">on {folderNamed(made.folder).drive}</span>
      </>
    );
  } else {
    value = (
      <>
        <strong className="lzj-mono">{made.host}</strong>{" "}
        <span className="lzj-mono lzp-muted">{made.path}</span>
      </>
    );
  }
  return (
    <div className="lzj-side" data-open={open || undefined}>
      <StatementRow
        icon={
          side.kind === "folder" ? (
            <Icon name="shared-folder" size={20} motion="none" />
          ) : (
            <Monitor className="size-5" />
          )
        }
        action={
          <Button
            variant="plain"
            size="sm"
            aria-expanded={open}
            onClick={onToggle}
          >
            {open ? "Close" : "Change…"}
          </Button>
        }
      >
        <span className="lzj-side-label">
          {which === "from" ? "From" : "To"}
        </span>{" "}
        {value}
      </StatementRow>
      {open ? <div className="lzj-side-question">{children}</div> : null}
    </div>
  );
}

// ---- Save and try it: the trial over the bar (8.5) ----------------------------------------------

function TryPanel({
  job,
  phase,
  run,
  onTurnOn,
  onChange,
  onLeave,
  onClose,
}: {
  job: LabJob;
  phase: "trying" | "turningOn";
  run: ReturnType<typeof useRun>;
  onTurnOn: () => void;
  onChange: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const name = jobName(job);
  return (
    <div className="lzj-panel">
      <div className="lzj-panel-steps">
        <div className="lzj-panel-head">
          <h2 className="lf-rail-title" tabIndex={-1}>
            {phase === "trying" ? `Trying ${name}` : `Turning on ${name}`}
          </h2>
          <Explain label="About this run">
            You can leave this page. The work carries on.
          </Explain>
        </div>
        <RunSteps steps={run.steps} stepMs={STEP_MS} />
      </div>
      <div className="lzj-panel-result">
        {phase === "trying" && run.phase === "done" ? (
          <TrialResult
            job={job}
            reading={PUSH_TRIAL}
            lines={PUSH_TRIAL_LINES}
            onTurnOn={onTurnOn}
            onChange={onChange}
            onLeave={onLeave}
          />
        ) : null}
        {phase === "turningOn" && run.phase === "done" ? (
          <div className="lzj-result">
            <p className="lzj-result-head">
              <StatusLabel status="succeeded">On</StatusLabel>
              <span>{whenWords(job.when)}.</span>
            </p>
            <div className="lzj-result-actions">
              <Button variant="neutral" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
        {phase === "trying" && run.phase === "running" ? (
          <TaskLog
            lines={run.lines}
            label="The trial's output"
            {...TASK_WORDS}
            follow
            busy
          />
        ) : null}
      </div>
    </div>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a copy job's page, redesigned (docs/design/redesign-services.md 8). The answer is the
// direction sentence with "from" and "to", the schedule and what happens to files only at the
// destination, with Run now in the accent and CopyPicture beside it; What to do now when there is
// something; Run it now with the session's task; What it copies as the add form's questions, changed
// in place; How it signs in; and, after a rule, Delete. One save bar counts every change and says when
// a change needs a trial first ("Save and try it", which runs the trial in a panel over the bar).
// Development only (UI-11): every button only changes this page's state, shows the lab's note or opens
// its dialog; the runs are scripted on timers; nothing is read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  Icon,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  ScheduleField,
  type ScheduleFieldValue,
  SecretField,
  StatementRow,
  StatusIcon,
  StatusLabel,
  TaskLog,
} from "@atrium-ui/react-ui-components";
import { KeyRound, Trash2 } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import {
  NowNotice,
  NowStep,
  NowSteps,
} from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { RunSteps, SettingRow } from "../forms/parts.tsx";
import { choiceOf, type SideChoice, sideOfChoice } from "./choice.ts";
import { CopyJobPlate, CopyPicture } from "./CopyPicture.tsx";
import {
  type ComputerSide,
  deletesSentence,
  directionSentence,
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
import { ComputerGlyph } from "./glyphs.tsx";
import {
  DeleteJobDialog,
  RunNowDialog,
  RunTask,
  TrialResult,
  TurnOnDialog,
} from "./jobParts.tsx";
import { DeletionQuestion, PublicKey, SideQuestion } from "./questions.tsx";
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

  const runReason = saved.pending
    ? "Apply the pending changes first. The NAS runs each job as it was when changes were last applied."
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

  return (
    <Page className="max-w-5xl">
      <PageHeader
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
        title={
          <div className="lzp-title">
            <CopyJobPlate />
            <h1 className="text-title text-foreground" dir="auto">
              {name}
            </h1>
          </div>
        }
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzs-plate" })}
          >
            <CopyPicture {...picture} />
          </div>
        }
      >
        <Answer job={saved} />
        <div className="lzj-run-line">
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
            Run now…
          </Button>
          {runReason ? (
            <span id={reasonId} className="lzj-why">
              {runReason}{" "}
              {running ? (
                <a href="#job-run" className={routerLinkClass}>
                  Show it
                </a>
              ) : null}
            </span>
          ) : null}
        </div>
        <p className="lzp-read">
          Read at 08:57 PM.{" "}
          <button
            type="button"
            className={routerLinkClass}
            onClick={() => {
              onNote("Reads the job again.");
            }}
          >
            Refresh
          </button>
        </p>
        <nav aria-label="On this page">
          <ul className="lzp-jump">
            {[
              ["run", "Run it now"],
              ["copies", "What it copies"],
              ...(remote ? [["signs-in", "How it signs in"]] : []),
              ["delete", "Delete"],
            ].map(([id, label]) => (
              <li key={id}>
                <a href={`#job-${id ?? ""}`} className={routerLinkClass}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      {saved.trialOnly ? (
        <NowNotice
          tone="warning"
          heading="This job only does trial runs, so it copies nothing."
        >
          <NowSteps>
            <NowStep
              number={1}
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setDialog("turnOn");
                  }}
                >
                  Turn the job on…
                </Button>
              }
            >
              Read its last trial in the Rsync jobs log, then turn it on. From
              then on it copies {when(saved)}.
            </NowStep>
          </NowSteps>
        </NowNotice>
      ) : null}
      {saved.pending ? (
        <NowNotice
          tone="neutral"
          heading="Apply the pending changes before the job can run."
        >
          <p className="lzp-prose">
            The NAS runs each job as it was when changes were last applied. The
            band at the top of the page applies them, or undoes them.
          </p>
        </NowNotice>
      ) : null}

      <PageSection id="job-run" heading="Run it now">
        {task && taskState ? (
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
        ) : (
          <p className="lzj-log-line">
            This page cannot tell whether its last run worked.{" "}
            <button
              type="button"
              className={routerLinkClass}
              onClick={() => {
                onNote("Opens System logs at the Rsync jobs log.");
              }}
            >
              Open System logs
            </button>
          </p>
        )}
      </PageSection>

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
            <h3 className="lzj-subhead">Files only at the destination</h3>
            <DeletionQuestion
              deletes={draft.deletes}
              src={sideShort(tried.from)}
              dest={sideShort(tried.to)}
              trialLine={draft.deletes && !saved.deletes}
              onChange={(deletes) => {
                setDraft({ ...draft, deletes });
              }}
            />
          </div>
          <div className="lzj-subquestion">
            <ScheduleField
              labels={SCHEDULE_LABELS}
              weekdayNames={WEEKDAYS}
              weekdayShortNames={WEEKDAYS_SHORT}
              monthNames={MONTHS}
              value={draft.schedule}
              onValueChange={(schedule) => {
                setDraft({ ...draft, schedule });
              }}
              clock={NAS_CLOCK}
            />
          </div>
          <div className="lzj-settings">
            <SettingRow
              label="Email the output after each run"
              hint="The NAS sends what the run printed to the administrator's address."
              checked={draft.email}
              onChange={(email) => {
                setDraft({ ...draft, email });
              }}
            />
            <Field className="lf-field lzj-note">
              <FieldLabel>Note</FieldLabel>
              <FieldControl
                width="wide"
                dir="auto"
                autoComplete="off"
                value={draft.note}
                onChange={(event) => {
                  setDraft({ ...draft, note: event.target.value });
                }}
              />
              <FieldHint>
                Names the job in lists. Without one, it is called{" "}
                {sideName(tried.from)} to {sideName(tried.to)}.
              </FieldHint>
            </Field>
          </div>
        </div>
      </PageSection>

      {remote ? (
        <PageSection id="job-signs-in" heading="How it signs in">
          <div className="lzj-signin">
            <span className="lzs-gone-icon">
              <KeyRound aria-hidden="true" className="size-5" />
            </span>
            {remote.via === "ssh" ? (
              <div className="lzj-signin-words">
                <p>
                  The SSH key <strong>{remote.key}</strong>, as{" "}
                  <strong>{remote.user}</strong> on {remote.host}.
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
                  Its rsync server, as <strong>{remote.user}</strong>. A
                  password: Set.
                </p>
                <p className="lzp-muted lzp-small">
                  An rsync server does not encrypt. The files and the password
                  cross the network as they are.
                </p>
              </div>
            )}
          </div>
        </PageSection>
      ) : null}

      <PageSection
        id="job-delete"
        heading="Delete"
        className="lzj-delete-section"
      >
        <div className="lzs-gone-rows">
          <div className="lzs-gone-row" data-warn>
            <span className="lzs-gone-icon">
              <Trash2 aria-hidden="true" className="size-5" />
            </span>
            <span>
              <span className="lzs-gone-title">Delete this copy job</span>
              <p className="lzs-gone-line">
                The files it copied stay in {sideName(saved.to)}, and{" "}
                {sideName(saved.from)} is not touched.
              </p>
              {running ? (
                <p className="lzs-blocked">
                  Wait for it to finish, or stop it.
                </p>
              ) : null}
            </span>
            <Button
              variant="neutral"
              disabled={running}
              focusableWhenDisabled
              onClick={() => {
                if (!running) {
                  setDialog("delete");
                }
              }}
            >
              Delete…
            </Button>
          </div>
        </div>
      </PageSection>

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
                    hint="Type the password again to save. The NAS does not give it back to this page."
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
                  "The job is saved for trial runs only. Its page says what to do now.",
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

const when = (job: LabJob) => whenInSentence(job.when);

// ---- The answer (8.1) ---------------------------------------------------------------------------

function Answer({ job }: { job: LabJob }) {
  const sentence = directionSentence(job).replace(/\.$/u, "");
  return (
    <div role="status" className="lzp-answer-block">
      <p className="lzp-answer">
        {sentence}, {whenInSentence(job.when)}.{" "}
        {job.deletes ? (
          <span className="lzj-answer-warn">
            <StatusIcon status="warning" className="size-5" />
            {deletesSentence(job)}
          </span>
        ) : (
          "Files only there are kept."
        )}
      </p>
      {job.trialOnly ? (
        <p className="lzj-answer-line" data-status="warning">
          <StatusIcon status="warning" className="size-4" />
          It does trial runs only, so it copies nothing yet.
        </p>
      ) : null}
      {job.pending ? (
        <p className="lzj-answer-line">
          <StatusLabel status="pending">Not applied yet</StatusLabel>
          <span className="lzp-muted">
            Saved. The NAS runs it this way once the changes are applied.
          </span>
        </p>
      ) : null}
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
  const label = which === "from" ? "From" : "To";
  let words: ReactNode;
  if (made === null) {
    words = <span className="lzp-muted">Not chosen yet</span>;
  } else if (made.kind === "folder") {
    words = (
      <>
        {label} <strong>{made.folder}</strong>, a shared folder on this NAS, on{" "}
        {folderNamed(made.folder).drive}.
      </>
    );
  } else {
    words = (
      <>
        {label} <strong className="lzj-mono">{made.path}</strong> on{" "}
        <strong className="lzj-mono">{made.host}</strong>, another computer.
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
            <svg viewBox="0 0 20 20" width={20} height={20}>
              <ComputerGlyph />
            </svg>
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
        {words}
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
        <h2 className="lf-rail-title" tabIndex={-1}>
          {phase === "trying" ? `Trying ${name}` : `Turning on ${name}`}
        </h2>
        <RunSteps steps={run.steps} stepMs={STEP_MS} />
        {run.phase === "running" ? (
          <p className="lzp-muted lzp-small">
            You can leave this page; the work carries on.
          </p>
        ) : null}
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
              <StatusLabel status="succeeded">Succeeded</StatusLabel>
              <span>
                {name} is on. {whenWords(job.when)}.
              </span>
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

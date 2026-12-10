// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add a copy job, redesigned (docs/design/redesign-services.md 9) on the add forms' pattern
// and the service pages' density (owner, 2026-12-10: show before telling). Four questions on the
// left, each headed by the thing it sets (From, To, Files only at the destination, When), an option
// saying more than its title only when it warns or gives a value. The rail on the right is the copy
// picture, live as the questions are answered, the warning that must be seen when the job deletes,
// and the two buttons ("Save and try it" in the accent, "Save and turn on" only when nothing is
// deleted); what each button does waits behind an (i). Then the run in the rail (services 5.6's
// steps, the trial's output, its result), turning on (5.7) and the end. Development only (UI-11): the
// run is a scripted simulation on timers; nothing is read or written (UI-4); a password is never
// pre-filled or shown (UI-6).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Explain,
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  ScheduleField,
  type ScheduleFieldValue,
  TaskLog,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { type ReactNode, useId, useRef, useState } from "react";
import {
  ErrorSummary,
  FormLayout,
  FormSection,
  MoreOptions,
  RunSteps,
} from "../forms/parts.tsx";
import { useFocusOnPhase } from "../forms/states.ts";
import { SwitchRow, WarnLine } from "../services/servicePage.tsx";
import { EMPTY_REMOTE, type SideChoice, sideOfChoice } from "./choice.ts";
import { CopyPicture } from "./CopyPicture.tsx";
import {
  type ComputerSide,
  defaultWhen,
  deletesSentence,
  directionSentence,
  HOST_KEY_LINES,
  jobName,
  KEEP_TRIAL,
  KEEP_TRIAL_LINES,
  type LabJob,
  MEDIA_TRIAL,
  MEDIA_TRIAL_LINES,
  MONTHS,
  NAS_CLOCK,
  type Note,
  PUSH_TRIAL,
  PUSH_TRIAL_LINES,
  remoteOf,
  SCHEDULE_LABELS,
  scheduleOf,
  type Side,
  sideName,
  sideShort,
  TASK_WORDS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  whenOfSchedule,
  whenWords,
} from "./data.ts";
import {
  JobHeader,
  TrialFailed,
  TrialResult,
  TurnOnDialog,
} from "./jobParts.tsx";
import { DeletionQuestion, DeletionTip, SideQuestion } from "./questions.tsx";
import {
  ON_STEPS,
  type Script,
  seededRun,
  STEP_MS,
  TRY_STEPS,
  TURN_ON_STEPS,
  useRun,
} from "./run.ts";

// ---- The form's model ---------------------------------------------------------------------------

interface Form {
  from: SideChoice;
  to: SideChoice;
  deletes: boolean;
  schedule: ScheduleFieldValue;
  email: boolean;
  note: string;
}

type Phase = "edit" | "trying" | "result" | "failed" | "turningOn" | "end";

const folder = (name: string | null): SideChoice => ({
  kind: "folder",
  folder: name,
  remote: EMPTY_REMOTE,
});
const computer = (remote: Partial<ComputerSide>): SideChoice => ({
  kind: "computer",
  folder: null,
  remote: { ...EMPTY_REMOTE, ...remote },
});

const PUSH_REMOTE: Partial<ComputerSide> = {
  host: "backup.example.org",
  path: "/srv/copies/photos",
  user: "backup",
};

const BASE: Form = {
  from: folder(null),
  to: folder(null),
  deletes: false,
  schedule: scheduleOf(defaultWhen),
  email: false,
  note: "",
};

const FORMS: Record<string, Form> = {
  empty: BASE,
  local: { ...BASE, from: folder("Media"), to: folder("Backup") },
  "remote-ssh": {
    ...BASE,
    from: folder("Photos"),
    to: computer(PUSH_REMOTE),
    email: true,
  },
  rsyncd: {
    ...BASE,
    from: computer({
      host: "backup.example.org",
      path: "music",
      via: "rsyncd",
      user: "backup",
      port: 873,
      key: undefined,
    }),
    to: folder("Music"),
  },
  deletion: {
    ...BASE,
    from: folder("Media"),
    to: folder("Backup"),
    deletes: true,
  },
};

/** Which form and phase each lab state opens on. */
function seedOf(state: string): { form: Form; phase: Phase; dialog: boolean } {
  switch (state) {
    case "run":
    case "trial-result":
    case "turn-on":
    case "end":
      return {
        form: FORMS.deletion as Form,
        phase: state === "run" ? "trying" : state === "end" ? "end" : "result",
        dialog: state === "turn-on",
      };
    case "trial-failed":
      return {
        form: FORMS["remote-ssh"] as Form,
        phase: "failed",
        dialog: false,
      };
    default:
      return {
        form: FORMS[state] ?? BASE,
        phase: "edit",
        dialog: false,
      };
  }
}

/** The job the form makes, for its picture, sentences and dialogs. */
function jobOf(form: Form): LabJob & { complete: boolean } {
  const from = sideOfChoice(form.from);
  const to = sideOfChoice(form.to);
  const when = whenOfSchedule(form.schedule);
  const placeholder: Side = { kind: "folder", folder: "" };
  return {
    id: "new",
    note: form.note,
    from: from ?? placeholder,
    to: to ?? placeholder,
    when: when === "custom" ? defaultWhen : when,
    deletes: form.deletes,
    trialOnly: true,
    email: form.email,
    complete: from !== null && to !== null,
  };
}

function trialOf(form: Form, failing: boolean) {
  if (failing) {
    return { lines: HOST_KEY_LINES, reading: KEEP_TRIAL };
  }
  if (form.to.kind === "computer") {
    return { lines: PUSH_TRIAL_LINES, reading: PUSH_TRIAL };
  }
  return form.deletes
    ? { lines: MEDIA_TRIAL_LINES, reading: MEDIA_TRIAL }
    : { lines: KEEP_TRIAL_LINES, reading: KEEP_TRIAL };
}

function tryScript(form: Form, failing: boolean): Script {
  const { lines } = trialOf(form, failing);
  return failing
    ? { steps: TRY_STEPS, trialAt: 3, failAt: 3, lines }
    : { steps: TRY_STEPS, trialAt: 3, lines };
}

function problemsOf(form: Form) {
  const problems: { field: string; text: string }[] = [];
  const need = (choice: SideChoice, field: string, what: string) => {
    if (choice.kind === "folder" && choice.folder === null) {
      problems.push({ field, text: `Choose ${what}.` });
    }
    if (choice.kind === "computer") {
      if (!choice.remote.host.trim()) {
        problems.push({ field, text: "Type the other computer's name." });
      }
      if (!choice.remote.path.trim()) {
        problems.push({
          field,
          text: "Type the folder on the other computer.",
        });
      } else if (/\s/u.test(choice.remote.path)) {
        problems.push({
          field,
          text: "No spaces: a copy job cannot use a folder whose name has a space.",
        });
      }
    }
  };
  need(form.from, "q-from", "the folder to copy");
  need(form.to, "q-to", "where the copy goes");
  if (
    form.from.kind === "folder" &&
    form.to.kind === "folder" &&
    form.from.folder !== null &&
    form.from.folder === form.to.folder
  ) {
    problems.push({ field: "q-to", text: "Choose two different folders." });
  }
  return problems;
}

// ---- The form -----------------------------------------------------------------------------------

export function AddJobLab({ state, onNote }: { state: string; onNote: Note }) {
  const seed = seedOf(state);
  const failing = state === "trial-failed";
  const [form, setForm] = useState<Form>(seed.form);
  const [phase, setPhase] = useState<Phase>(seed.phase);
  const [dialog, setDialog] = useState(seed.dialog);
  const [more, setMore] = useState(state === "remote-ssh");
  const [attempt, setAttempt] = useState(0);
  const [problems, setProblems] = useState<{ field: string; text: string }[]>(
    [],
  );
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const railHeadingId = useId();
  useFocusOnPhase(phase, railHeadingId);

  const firstScript = tryScript(seed.form, failing);
  const run = useRun({
    script: firstScript,
    state: seededRun(
      firstScript,
      seed.phase === "trying"
        ? "running"
        : seed.phase === "failed"
          ? "failed"
          : seed.phase === "result" || seed.phase === "end"
            ? "done"
            : "idle",
      seed.phase === "trying" ? 3 : 0,
    ),
  });
  // The lab's phases follow the script: the trial's end shows its result, the save's end the end.
  if (phase === "trying" && run.phase === "done") {
    setPhase("result");
  } else if (phase === "trying" && run.phase === "failed") {
    setPhase("failed");
  } else if (phase === "turningOn" && run.phase === "done") {
    setPhase("end");
  }

  const job = jobOf(form);
  const trial = trialOf(form, failing);
  const src =
    job.from.kind === "folder" && job.from.folder === ""
      ? "the source"
      : sideShort(job.from);
  const dest =
    job.to.kind === "folder" && job.to.folder === ""
      ? "the destination"
      : sideShort(job.to);
  const name = job.complete ? jobName(job) : "the new copy job";
  const busy = phase === "trying" || phase === "turningOn";

  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    if (problems.length > 0) {
      setProblems(problemsOf({ ...form, ...patch }));
    }
  };
  const submit = (how: "try" | "on") => {
    const found = problemsOf(form);
    setProblems(found);
    setAttempt((a) => a + 1);
    if (found.length > 0) {
      return;
    }
    if (how === "try") {
      setPhase("trying");
      run.start(tryScript(form, failing));
    } else {
      setPhase("turningOn");
      run.start({ steps: ON_STEPS });
    }
  };

  const listed = trial.reading.deleteCount;
  const picture = (
    <CopyPicture
      size="large"
      from={sidePicture(form.from, "from")}
      to={sidePicture(form.to, "to")}
      when={whenWords(job.when)}
      state={
        phase === "trying"
          ? "running"
          : phase === "result" || phase === "failed"
            ? "trial"
            : job.when.kind === "manual"
              ? "manual"
              : "on"
      }
      deletes={form.deletes}
      deleteCount={
        phase === "result" || phase === "turningOn"
          ? form.deletes
            ? listed
            : 0
          : undefined
      }
      sentence={job.complete ? directionSentence(job) : "Nothing chosen yet."}
    />
  );

  const errorSummary =
    problems.length > 0 ? (
      <ErrorSummary
        problems={problems}
        attempt={attempt}
        onGo={(field) => {
          document.getElementById(field)?.scrollIntoView({ block: "start" });
        }}
      />
    ) : null;

  const questions = (
    <>
      {wide ? null : errorSummary}
      <div id="q-from" className="lzj-anchor">
        <FormSection
          question="From"
          flagged={problems.some((p) => p.field === "q-from")}
        >
          <SideQuestion
            which="from"
            value={form.from}
            other={form.to}
            onChange={(from) => {
              set({ from });
            }}
          />
        </FormSection>
      </div>
      <div id="q-to" className="lzj-anchor">
        <FormSection
          question="To"
          flagged={problems.some((p) => p.field === "q-to")}
        >
          <SideQuestion
            which="to"
            value={form.to}
            other={form.from}
            onChange={(to) => {
              set({ to });
            }}
          />
        </FormSection>
      </div>
      <FormSection
        question="Files only at the destination"
        help={
          <Explain label="About files only at the destination">
            <DeletionTip src={src} dest={dest} />
          </Explain>
        }
      >
        <DeletionQuestion
          deletes={form.deletes}
          src={src}
          dest={dest}
          onChange={(deletes) => {
            set({ deletes });
          }}
        />
      </FormSection>
      <FormSection
        question="When"
        help={<Explain label="About the time">{NAS_CLOCK}</Explain>}
      >
        <ScheduleField
          labels={{
            ...SCHEDULE_LABELS,
            legend: <span className="sr-only">When</span>,
          }}
          weekdayNames={WEEKDAYS}
          weekdayShortNames={WEEKDAYS_SHORT}
          monthNames={MONTHS}
          value={form.schedule}
          onValueChange={(schedule) => {
            set({ schedule });
          }}
        />
        <MoreOptions
          what="email and note"
          changed={(form.email ? 1 : 0) + (form.note ? 1 : 0)}
          open={more}
          onOpenChange={setMore}
        >
          <div className="ls-settings">
            <SwitchRow
              label="Email the output after each run"
              tip="The NAS sends what the run printed to the administrator's address."
              checked={form.email}
              onChange={(email) => {
                set({ email });
              }}
            />
          </div>
          <Field className="lf-field lzj-note">
            <FieldLabel>Note</FieldLabel>
            <FieldControl
              width="wide"
              dir="auto"
              autoComplete="off"
              value={form.note}
              onChange={(event) => {
                set({ note: event.target.value });
              }}
            />
            <FieldHint>
              Names the job in lists. Without one it is called{" "}
              {job.complete
                ? `${sideName(job.from)} to ${sideName(job.to)}`
                : "by its two folders"}
              .
            </FieldHint>
          </Field>
        </MoreOptions>
      </FormSection>
    </>
  );

  const actions = (placement: "rail" | "bar") => (
    <div
      className="lzj-actions"
      data-slot={placement === "rail" ? "action-bar" : undefined}
      data-placement={placement}
      role={placement === "bar" ? "region" : undefined}
      aria-label={placement === "bar" ? "Save" : undefined}
    >
      <div className="lzj-actions-buttons">
        <Button
          variant="primary"
          onClick={() => {
            submit("try");
          }}
        >
          Save and try it
        </Button>
        {form.deletes ? null : (
          <Button
            variant="neutral"
            onClick={() => {
              submit("on");
            }}
          >
            Save and turn on
          </Button>
        )}
        <Explain label="About the two ways to save">
          <p>
            Save and try it saves the job for trial runs only and runs a trial.
            You see what it would copy and delete before it changes anything.
          </p>
          <p>
            Save and turn on saves the job and turns it on at once. A job that
            deletes files always starts with a trial.
          </p>
        </Explain>
        <Button
          variant="plain"
          size={placement === "rail" ? "sm" : undefined}
          onClick={() => {
            onNote("Cancel would return to Copy jobs.");
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );

  const rail = (
    <>
      <div className="lzj-rail-picture">{picture}</div>
      {phase === "edit" ? (
        <>
          {wide ? errorSummary : null}
          {wide ? actions("rail") : null}
        </>
      ) : null}
      {phase === "trying" || phase === "failed" ? (
        <div className="lf-runbox">
          <RunHeading id={railHeadingId}>Trying {name}</RunHeading>
          <RunSteps steps={run.steps} stepMs={STEP_MS} accent />
          {phase === "trying" ? (
            <>
              {run.lines.length > 0 ? (
                <TaskLog
                  lines={run.lines}
                  label="The trial's output"
                  {...TASK_WORDS}
                  follow
                  busy
                />
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {phase === "result" ? (
        <div className="lf-runbox">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            The trial of {name}
          </h2>
          <TrialResult
            job={job}
            reading={trial.reading}
            lines={trial.lines}
            onTurnOn={() => {
              setDialog(true);
            }}
            onChange={() => {
              setPhase("edit");
              run.reset();
              onNote(
                "The job is kept for trial runs only while you change it.",
              );
            }}
            onLeave={() => {
              onNote(
                "Ends here. The job stays saved for trial runs only; its page says what to do now.",
              );
            }}
          />
        </div>
      ) : null}
      {phase === "failed" ? (
        <TrialFailed
          host={remoteOf(job)?.host ?? "the other computer"}
          lines={run.lines}
          onAgain={() => {
            setPhase("trying");
            run.start(tryScript(form, false));
          }}
          onChange={() => {
            setPhase("edit");
            run.reset();
          }}
        />
      ) : null}
      {phase === "turningOn" ? (
        <div className="lf-runbox">
          <RunHeading id={railHeadingId}>Turning on {name}</RunHeading>
          <RunSteps steps={run.steps} stepMs={STEP_MS} accent />
        </div>
      ) : null}
      {phase === "end" ? (
        <div className="lf-done">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            <span className="lf-done-check" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} />
              </svg>
            </span>
            {name} is on
          </h2>
          <p className="lf-line">{whenWords(job.when)}.</p>
          {form.deletes ? <WarnLine>{deletesSentence(job)}</WarnLine> : null}
          <div className="lf-actions">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                onNote("Run it now… asks first, as on the job's page.");
              }}
            >
              Run it now…
            </Button>
            <Button
              variant="neutral"
              size="lg"
              onClick={() => {
                onNote(`Open the job would go to ${name}'s page.`);
              }}
            >
              Open the job
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );

  return (
    <>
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
        title="Add a copy job"
        className="lzj-form-head"
        about="A copy job keeps a second copy of a shared folder, on another drive of this NAS or on another computer."
      />
      <FormLayout
        layoutRef={layoutRef}
        wide={wide}
        busy={busy}
        questions={
          phase === "edit" ? (
            questions
          ) : (
            <div className="lzj-locked" inert>
              {questions}
            </div>
          )
        }
        rail={rail}
        bar={phase === "edit" ? actions("bar") : null}
      />
      <TurnOnDialog
        job={{ ...job, trialOnly: false }}
        listed={listed}
        open={dialog}
        onOpenChange={setDialog}
        onConfirm={() => {
          setDialog(false);
          setPhase("turningOn");
          run.start({ steps: TURN_ON_STEPS });
        }}
      />
    </>
  );
}

// ---- The picture's sides ------------------------------------------------------------------------

function sidePicture(choice: SideChoice, which: "from" | "to") {
  const side = sideOfChoice(choice);
  if (side === null) {
    return {
      kind: "new" as const,
      name: which === "from" ? "From" : "To",
    };
  }
  return side.kind === "folder"
    ? { kind: "folder" as const, name: side.folder }
    : { kind: "computer" as const, name: side.host };
}

/** A run's heading in the rail, focused when the run starts; leaving the page is fine. */
function RunHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="lzj-panel-head">
      <h2 id={id} tabIndex={-1} className="lf-rail-title">
        {children}
      </h2>
      <Explain label="About this run">
        You can leave this page. The work carries on.
      </Explain>
    </div>
  );
}

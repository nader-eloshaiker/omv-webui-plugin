// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add a group, redesigned (docs/design/redesign-users.md 7) in the form pattern: three
// questions on the left (its name, who is in it, what they can open), the group picture and the
// consequence summary in the rail, the error summary after a press with problems, and the run in the
// rail with its end. The flow under it is users 10 unchanged. Defaults give nothing: nobody chosen,
// every folder at No access. Pressing Add runs a simulated job: the lab never writes (UI-4).
// Development only (UI-11).
import {
  Button,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  GroupPicture,
  PeoplePicker,
  type PeoplePickerRow,
  SwitchPicker,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useEffect, useId, useRef, useState } from "react";
import type { Sentence } from "../forms/model.ts";
import {
  ActionBar,
  ConsequenceList,
  ErrorSummary,
  FormHeader,
  FormLayout,
  FormSection,
  MoreOptions,
  ReviewSheet,
  type RunStep,
  RunSteps,
  type StepState,
} from "../forms/parts.tsx";
import { useFocusOnPhase } from "../forms/states.ts";
import {
  type Access,
  ACCESS_OPTIONS,
  DATA_DRIVE,
  FOLDERS,
  groupPictureProps,
  GROUPS,
  initials,
  levelWords,
  listWords,
  opened,
  PEOPLE,
} from "./groupData.ts";
import type { Note } from "./groupParts.tsx";

type Phase = "edit" | "run" | "done";

interface GroupForm {
  name: string;
  description: string;
  members: readonly string[];
  access: Readonly<Record<string, Access>>;
}

const EMPTY: GroupForm = {
  name: "",
  description: "",
  members: [],
  access: {},
};

const FILLED: GroupForm = {
  name: "parents",
  description: "Alex and Sam",
  members: ["alex", "sam"],
  access: { Photos: "rw", Documents: "rw" },
};

const STEP_MS = 900;
const RESERVED = [
  "users",
  "root",
  "admin",
  "sudo",
  "wheel",
  "everyone",
  "guests",
];

/** Users 0.6's rules for a new group's name, in the order they are said. */
function groupNameProblem(raw: string): string | null {
  const name = raw.trim();
  if (name === "") {
    return "Type a name for the group.";
  }
  if (Array.from(name).length > 32) {
    return "Use 1 to 32 characters.";
  }
  if (!/^[a-z][a-z0-9._-]*$/u.test(name)) {
    return "Use small letters a to z, digits, and . _ or -, starting with a letter.";
  }
  if (name === "add") {
    return "add is the address of “Add a group” in this interface, so a group cannot be called that. Choose another name.";
  }
  if (RESERVED.includes(name) && !GROUPS.some((g) => g.name === name)) {
    return `${name} is a name the NAS keeps for itself. Choose another name.`;
  }
  if (GROUPS.some((g) => g.name === name)) {
    return `There is already a group called ${name}.`;
  }
  if (PEOPLE.some((p) => p.name === name)) {
    return `There is already a person called ${name}. Choose a name no person uses, so the two cannot be confused.`;
  }
  return null;
}

function sentences(form: GroupForm): Sentence[] {
  const name = form.name.trim();
  const shown = name || "the group";
  const open = opened(form.access);
  // Plain and bold alternate, starting plain: the folders' names are the bold parts.
  const openParts = ["Everyone in it can open "];
  open.forEach((o, i) => {
    const after =
      i === open.length - 1 ? "." : i === open.length - 2 ? " and " : ", ";
    openParts.push(o.name, ` (${levelWords(o.level)})${after}`);
  });
  return [
    {
      id: "made",
      icon: "made",
      parts: name
        ? ["Adds the group ", name, "."]
        : ["Adds a group. Give it a name first."],
    },
    {
      id: "people",
      icon: "people",
      parts:
        form.members.length === 0
          ? ["Nobody is in it yet."]
          : [
              "",
              listWords(form.members),
              form.members.length === 1 ? " is in it." : " are in it.",
            ],
    },
    {
      id: "open",
      icon: "nas",
      parts: open.length === 0 ? ["It opens no shared folder yet."] : openParts,
    },
    {
      id: "effect",
      icon: "effect",
      parts: [
        "Takes effect when you press ",
        name ? `Add ${shown}` : "Add group",
        ".",
      ],
    },
  ];
}

function stepsFor(form: GroupForm): RunStep[] {
  const name = form.name.trim();
  const access = opened(form.access).length > 0;
  const steps = [
    { id: "check", label: "Check the choices" },
    { id: "add", label: `Add the group ${name}` },
    ...(access
      ? [
          { id: "access", label: "Give access to shared folders" },
          { id: "apply", label: "Save and finish" },
        ]
      : []),
    { id: "verify", label: "Check that it is ready" },
  ];
  return steps.map((s) => ({ ...s, state: "waiting" as StepState }));
}

function progress(steps: RunStep[], done: number, current: StepState) {
  return steps.map((s, i) => ({
    ...s,
    state: i < done ? "done" : i === done ? current : ("waiting" as StepState),
  }));
}

export function AddGroupLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const seeded = state === "empty" || state === "errors" ? EMPTY : FILLED;
  const [form, setForm] = useState<GroupForm>(seeded);
  const [attempt, setAttempt] = useState(state === "errors" ? 1 : 0);
  const [blurred, setBlurred] = useState(false);
  const [moreName, setMoreName] = useState(false);
  const [review, setReview] = useState(false);
  const [phase, setPhase] = useState<Phase>(
    state === "run" ? "run" : state === "done" ? "done" : "edit",
  );
  const [steps, setSteps] = useState<RunStep[]>(() => {
    const all = stepsFor(seeded);
    if (state === "run") {
      return progress(all, 2, "running");
    }
    return state === "done" ? progress(all, all.length, "done") : all;
  });
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();
  const timersRef = useRef<number[]>([]);
  useFocusOnPhase(phase, railHeadingId);
  useEffect(
    () => () => {
      timersRef.current.forEach((t) => {
        window.clearTimeout(t);
      });
    },
    [],
  );

  const set = (patch: Partial<GroupForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };
  const name = form.name.trim();
  const problem = groupNameProblem(form.name);
  const problems =
    attempt > 0 && problem ? [{ field: "name", text: problem }] : [];
  // Before a press an empty name is not an error yet; a taken or malformed one is, once typed.
  const nameError =
    problems[0]?.text ?? (blurred && form.name !== "" ? problem : null);
  const primary = name && !problem ? `Add ${name}` : "Add group";
  const busy = phase !== "edit";

  const run = () => {
    const all = stepsFor(form);
    setPhase("run");
    setSteps(progress(all, 0, "running"));
    let done = 0;
    const tick = () => {
      done += 1;
      if (done >= all.length) {
        setSteps(progress(all, all.length, "done"));
        setPhase("done");
        return;
      }
      setSteps(progress(all, done, "running"));
      timersRef.current.push(window.setTimeout(tick, STEP_MS));
    };
    timersRef.current.push(window.setTimeout(tick, STEP_MS));
  };

  const submit = () => {
    if (busy) {
      return;
    }
    if (problem) {
      setAttempt((a) => a + 1);
      return;
    }
    run();
  };

  const reset = () => {
    setForm(EMPTY);
    setAttempt(0);
    setBlurred(false);
    setPhase("edit");
    window.setTimeout(() => nameRef.current?.focus(), 0);
  };

  const folderRows: PeoplePickerRow<Access>[] = FOLDERS.map((f) => ({
    id: f.name,
    mark: { icon: "shared-folder" },
    name: f.name,
    line: f.line || `On ${DATA_DRIVE.name}`,
    value: form.access[f.name] ?? "none",
  }));

  const errorSummary = (
    <ErrorSummary
      problems={problems}
      attempt={attempt}
      onGo={() => nameRef.current?.focus()}
    />
  );
  const said = sentences(form);
  const iconFor = {
    made: "group",
    people: "person",
    nas: "shared-folder",
  } as const;

  const questions = (
    <div className="lf-form" inert={busy || undefined}>
      <a className="lf-skip" href={`#${railHeadingId}`}>
        Skip to summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="What is it called?">
        <Field
          invalid={Boolean(nameError)}
          className="lf-field"
          data-flagged={nameError ? attempt : undefined}
        >
          <FieldLabel>Name</FieldLabel>
          <FieldControl
            ref={nameRef}
            width="name"
            autoFocus={state === "empty"}
            autoComplete="off"
            spellCheck={false}
            placeholder="For example: family"
            value={form.name}
            onBlur={() => {
              setBlurred(true);
            }}
            onChange={(event) => {
              set({ name: event.target.value });
            }}
          />
          {nameError ? (
            <FieldError key={attempt}>{nameError}</FieldError>
          ) : (
            <FieldHint>
              Access lists show the group by this name. It cannot be changed
              later.
            </FieldHint>
          )}
        </Field>
        <MoreOptions
          what="description"
          changed={form.description === "" ? 0 : 1}
          open={moreName}
          onOpenChange={setMoreName}
        >
          <Field>
            <FieldLabel>Description</FieldLabel>
            <FieldControl
              width="full"
              maxLength={65}
              value={form.description}
              onChange={(event) => {
                set({ description: event.target.value });
              }}
            />
            <FieldHint>
              Shown in lists, to help you tell groups apart.
            </FieldHint>
          </Field>
        </MoreOptions>
      </FormSection>

      <FormSection question="Who is in it?">
        <div className="lf-picker">
          <p className="lf-picker-head">
            People
            <span className="lf-picker-count">
              {form.members.length} of {PEOPLE.length} people
            </span>
          </p>
          <SwitchPicker
            aria-label="Who is in it"
            switchLabel={() => (name ? `In ${name}` : "In the group")}
            rowLabel={(person) =>
              `${name ? `In ${name}` : "In the group"}: ${person}`
            }
            changedLabel="Changed"
            rows={PEOPLE.map((p) => ({
              id: p.name,
              name: p.name,
              mark: { initials: initials(p.name) },
              nameNote: p.you ? "You" : undefined,
              line: p.line || undefined,
              // A form has no saved state: nothing is marked as changed.
              checked: form.members.includes(p.name),
            }))}
            onChange={(id, on) => {
              set({
                members: on
                  ? PEOPLE.map((p) => p.name).filter(
                      (n) => n === id || form.members.includes(n),
                    )
                  : form.members.filter((m) => m !== id),
              });
            }}
          />
        </div>
      </FormSection>

      <FormSection question="What can they open?">
        <PeoplePicker<Access>
          aria-label="What the group can open"
          options={ACCESS_OPTIONS}
          accessValues={["rw", "ro"]}
          rows={folderRows}
          rowLabel={(folder) => `What the group may do in ${folder}`}
          changedLabel="Changed"
          onChange={(folder, value) => {
            set({ access: { ...form.access, [folder]: value } });
          }}
        />
        <div>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              onNote(
                "Switches to the access table, with search and Set all shown to.",
              );
            }}
          >
            Show as a table
          </Button>
        </div>
      </FormSection>
    </div>
  );

  // The outcome picture: what pressing Add makes, drawn solid (nothing here is a saved state).
  const pictureProps = groupPictureProps(
    { name, line: form.description },
    form,
  );
  const picture = (
    <GroupPicture
      {...pictureProps}
      group={
        name
          ? { name, line: form.description.trim() }
          : { name: "", state: "new", placeholder: "Its name" }
      }
    />
  );
  const open = opened(form.access);

  const rail = (
    <>
      {picture}
      {phase === "edit" ? (
        <>
          {wide ? errorSummary : null}
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            What this does
          </h2>
          <ConsequenceList sentences={said} iconFor={iconFor} />
          {wide ? (
            <ActionBar
              primary={primary}
              onPrimary={submit}
              onCancel={() => {
                onNote("Cancel would return to Groups.");
              }}
            />
          ) : null}
        </>
      ) : null}
      {phase === "run" ? (
        <div className="lf-runbox lf-fade">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            Adding {name}
          </h2>
          <RunSteps steps={steps} stepMs={STEP_MS} />
          <p className="lf-secondary">
            You can leave this page; the work carries on.
          </p>
        </div>
      ) : null}
      {phase === "done" ? (
        <div className="lf-done">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            <span className="lf-done-check" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} />
              </svg>
            </span>
            {name} is ready
          </h2>
          <p className="lf-line">
            {open.length === 0
              ? "It has no access to any shared folder yet."
              : `Its members can open ${listWords(open.map((o) => o.name))}.`}
          </p>
          <div className="lf-actions">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                onNote(`Open ${name} would go to the group's page.`);
              }}
            >
              Open {name}
            </Button>
            <Button variant="neutral" size="lg" onClick={reset}>
              Add another group
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );

  const first = said[0];
  const bar =
    phase === "edit" ? (
      <ActionBar
        primary={primary}
        onPrimary={submit}
        onCancel={() => {
          onNote("Cancel would return to Groups.");
        }}
        narrow={{
          first: first ? first.parts.join("") : "",
          onReview: () => {
            setReview(true);
          },
        }}
      />
    ) : null;

  return (
    <>
      <FormHeader
        parent="Groups"
        title="Add a group"
        line="A group is a set of people. Access given to a group applies to everyone in it."
        icon="group"
      />
      <FormLayout
        layoutRef={layoutRef}
        wide={wide}
        busy={busy}
        questions={questions}
        rail={rail}
        bar={bar}
      />
      <ReviewSheet
        open={review}
        onOpenChange={setReview}
        picture={picture}
        sentences={said}
        iconFor={iconFor}
        primary={primary}
        onPrimary={submit}
      />
    </>
  );
}

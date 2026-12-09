// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add a file system, redesigned (docs/design/redesign-zfs.md 6; the words and rules of
// phase-5-zfs.md 0.7 and 4.2 where 6 does not change them). Development only (UI-11). A short form in
// the form pattern: what it is called (the folder under it as they type), and how large it may grow
// (No limit, or Up to with the size in the card). The rail draws the pool's space with the new file
// system as a dashed part, over the whole free space or the limit's width, and says what pressing the
// button does. Nothing is erased, so there is no typed confirmation: the button runs old 4.2's steps
// in the rail. The lab never writes (UI-4): pressing runs a simulated job.
import type { Consequence, RunStep } from "@atrium-ui/react-ui-components";
import {
  ActionBar,
  buttonClass,
  ChoiceCard,
  ChoiceCards,
  ConsequenceList,
  ErrorSummary,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  Page,
  RunSteps,
  SizeField,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { FileCheck, Gauge, Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { PoolSpaceBar } from "../../components/molecules/PoolSpaceBar.tsx";
import { fsNameProblem } from "../../zfs/zfsModel.ts";
import { RaidFormHeader } from "../raid/RaidFormParts.tsx";
import { STATE_WORDS, TANK, TANK_TOTAL } from "./formData.tsx";
import { bytes, GiB, SPACE_WORDS, TiB } from "./words.tsx";
import "./zfs-forms.css";

type Limit = "none" | "upTo";
type Phase = "edit" | "run" | "done";

interface AddForm {
  name: string;
  limit: Limit;
  amount: string;
  unit: "G" | "T";
}

const STEP_MS = 900;
const ICON = "size-4";
const POOL = TANK.name;
const TAKEN = TANK.parts.map((p) => p.name);

const SPACE = {
  ...SPACE_WORDS,
  planned: (name: string, size: string, limited: boolean) => (
    <>
      <strong>{name}</strong>{" "}
      {limited ? `up to ${size}` : `can grow into ${size}`}
    </>
  ),
};

function seed(state: string): { form: AddForm; phase: Phase } {
  const form: AddForm = { name: "", limit: "none", amount: "", unit: "G" };
  const limited: AddForm = {
    name: "photos",
    limit: "upTo",
    amount: "500",
    unit: "G",
  };
  switch (state) {
    case "limit":
      return { form: limited, phase: "edit" };
    case "done":
      return { form: limited, phase: "done" };
    default:
      return { form, phase: "edit" };
  }
}

function progress(
  all: { id: string; label: string }[],
  done: number,
): RunStep[] {
  return all.map((s, i) => ({
    ...s,
    state: i < done ? "done" : i === done ? "running" : "waiting",
  }));
}

/** The limit in bytes, or null when it is not a whole number above zero. */
function limitBytes(form: AddForm): number | null {
  if (!/^\d+$/.test(form.amount.trim())) {
    return null;
  }
  const n = Number(form.amount.trim());
  return n > 0 ? n * (form.unit === "T" ? TiB : GiB) : null;
}

export function ZfsFsAddLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const [initial] = useState(() => seed(state));
  const [form, setForm] = useState<AddForm>(initial.form);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);
  const railHeadingId = useId();

  const name = form.name.trim();
  const limited = form.limit === "upTo";
  const limit = limited ? limitBytes(form) : null;
  const busy = phase !== "edit";
  const path = `${POOL}/${name}`;

  const all = [
    { id: "check", label: "Check the pool again" },
    { id: "make", label: "Make the file system" },
    ...(limited ? [{ id: "limit", label: "Set its size limit" }] : []),
    { id: "save", label: "Save the file system's settings" },
    { id: "verify", label: "Check the result" },
  ];
  const [run, setRun] = useState<RunStep[]>(() =>
    progress(all, initial.phase === "done" ? all.length : 0),
  );

  useEffect(
    () => () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
    },
    [],
  );

  const set = (patch: Partial<AddForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  // ─── Problems, checked when the primary is pressed ─────────────────────────────────────────
  const nameProblem = (): string | null => {
    if (name === "") {
      return "Name the file system.";
    }
    if (TAKEN.some((t) => t.toLowerCase() === name.toLowerCase())) {
      return `There is already a file system or volume called ${name} on ${POOL}.`;
    }
    return fsNameProblem(name, [], POOL) === null
      ? null
      : "Use 1 to 64 letters, digits, hyphens, underscores or full stops, starting with a letter or digit.";
  };
  const problems: { id: string; message: string }[] = [];
  let nameError: string | null = null;
  let limitError: string | null = null;
  if (attempt > 0) {
    nameError = nameProblem();
    if (nameError !== null) {
      problems.push({ id: "name", message: nameError });
    }
    if (limited && limit === null) {
      limitError = "Give the limit as a whole number above 0.";
      problems.push({ id: "limit", message: limitError });
    }
  }

  const primary = "Add file system";

  const press = () => {
    if (busy) {
      return;
    }
    if (nameProblem() !== null || (limited && limit === null)) {
      setAttempt((a) => a + 1);
      return;
    }
    setReview(false);
    setPhase("run");
    setRun(progress(all, 0));
    let done = 0;
    const tick = () => {
      done += 1;
      if (done >= all.length) {
        setRun(progress(all, all.length));
        setPhase("done");
        return;
      }
      setRun(progress(all, done));
      timersRef.current.push(window.setTimeout(tick, STEP_MS));
    };
    timersRef.current.push(window.setTimeout(tick, STEP_MS));
  };

  const goTo = (id: string) => {
    const input = id === "limit" ? amountRef.current : nameRef.current;
    input?.focus();
    input?.scrollIntoView?.({ block: "nearest" });
  };

  // ─── The summary (6) ───────────────────────────────────────────────────────────────────────
  const items: Consequence[] = [];
  const fsIcon = (
    <Icon name="file-system" mark="create" size={16} motion="none" />
  );
  if (name === "") {
    items.push({
      id: "made",
      icon: fsIcon,
      words: `Makes a file system on ${POOL}, once you name it.`,
    });
  } else {
    items.push({
      id: "made",
      icon: fsIcon,
      words: `Makes ${path} in the folder /${path}.`,
      content: (
        <>
          Makes <strong>{path}</strong> in the folder{" "}
          <span className="lz-mono">/{path}</span>.
        </>
      ),
    });
  }
  if (limited && limit !== null) {
    items.push({
      id: "limit",
      icon: <Gauge aria-hidden="true" className={ICON} />,
      words: `It can grow to ${bytes(limit)}.`,
      content: (
        <>
          It can grow to <strong>{bytes(limit)}</strong>.
        </>
      ),
    });
  } else {
    items.push({
      id: "limit",
      icon: <Gauge aria-hidden="true" className={ICON} />,
      words: `It shares ${POOL}'s ${bytes(TANK.free)} free.`,
      content: (
        <>
          It shares {POOL}'s <strong>{bytes(TANK.free)}</strong> free.
        </>
      ),
    });
  }
  items.push({
    id: "compression",
    icon: <FileCheck aria-hidden="true" className={ICON} />,
    words: `Compression is ${TANK.compression}, as for the pool.`,
    content: (
      <>
        Compression is <strong>{TANK.compression}</strong>, as for the pool.
      </>
    ),
  });
  items.push({
    id: "effect",
    icon: <Info aria-hidden="true" className={ICON} />,
    words: `Takes effect when you press ${primary}.`,
    content: (
      <>
        Takes effect when you press <strong>{primary}</strong>.
      </>
    ),
  });

  const errorSummary = (
    <ErrorSummary
      title={
        problems.length === 1
          ? "There is 1 thing to fix."
          : `There are ${String(problems.length)} things to fix.`
      }
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  // ─── The questions ─────────────────────────────────────────────────────────────────────────
  const questions = (
    <div className="lz-questions">
      <a href={`#${railHeadingId}`} className="lz-skip">
        Skip to the summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="What is it called?">
        <Field
          invalid={nameError !== null}
          className="lf-field"
          data-flagged={nameError ? attempt : undefined}
        >
          <FieldLabel>File system name</FieldLabel>
          <FieldControl
            ref={nameRef}
            width="name"
            className="lz-mono"
            autoFocus={state === "empty"}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="For example: photos"
            value={form.name}
            onChange={(event) => {
              set({ name: event.target.value });
            }}
          />
          {nameError ? (
            <FieldError key={attempt}>{nameError}</FieldError>
          ) : name === "" ? (
            <FieldHint>
              Letters, digits, hyphens, underscores and full stops.
            </FieldHint>
          ) : (
            <FieldHint>
              Its folder on the NAS is <span className="lz-mono">/{path}</span>.
            </FieldHint>
          )}
        </Field>
      </FormSection>

      <FormSection question="How large may it grow?">
        <ChoiceCards<Limit>
          aria-label="How large it may grow"
          value={form.limit}
          onValueChange={(next) => {
            set({ limit: next });
          }}
        >
          <ChoiceCard
            value="none"
            title="No limit"
            line={`It can use all of ${POOL}'s free space, ${bytes(TANK.free)}.`}
            recommended="Recommended"
          />
          <ChoiceCard
            value="upTo"
            title="Up to"
            line="A limit keeps it from filling the pool for the others."
          />
          {limited ? (
            <div className="lz-in-card" data-chosen>
              <SizeField
                label="Size limit"
                inputRef={amountRef}
                value={form.amount}
                onValueChange={(amount) => {
                  set({ amount });
                }}
                unit={form.unit}
                units={[
                  { value: "G", label: "GiB" },
                  { value: "T", label: "TiB" },
                ]}
                onUnitChange={(unit) => {
                  set({ unit: unit === "T" ? "T" : "G" });
                }}
                unitLabel="Unit"
                error={limitError ?? undefined}
              />
            </div>
          ) : null}
        </ChoiceCards>
      </FormSection>
    </div>
  );

  // ─── The rail ──────────────────────────────────────────────────────────────────────────────
  const picture = (
    <div className="lz-space">
      <p className="lz-space-caption">
        <strong>{POOL}</strong>, {bytes(TANK_TOTAL)} for files
      </p>
      <PoolSpaceBar
        total={TANK_TOTAL}
        parts={TANK.parts}
        ownFolder={TANK.ownFolder}
        size="rail"
        format={bytes}
        words={SPACE}
        planned={{
          name: name === "" ? "The new file system" : name,
          limit: limited ? limit : null,
        }}
      />
    </div>
  );
  const summary = (
    <ConsequenceList aria-label="What pressing the button does" items={items} />
  );
  const cancel = () => {
    onNote(`Cancel would return to ${POOL}'s page.`);
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel="Cancel"
      onCancel={cancel}
      shortcut={{ apple: "⌘ Enter", other: "Ctrl Enter" }}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? "Review" : undefined}
      onReview={
        placement === "bar"
          ? () => {
              setReview(true);
            }
          : undefined
      }
    />
  );

  let railBody;
  if (phase === "edit") {
    railBody = (
      <>
        {wide ? errorSummary : null}
        <h2 id={railHeadingId} tabIndex={-1} className="lz-rail-heading">
          What this does
        </h2>
        {summary}
        {wide ? actionBar("rail") : null}
      </>
    );
  } else if (phase === "run") {
    railBody = (
      <div className="lz-rail-block">
        <h2 id={railHeadingId} tabIndex={-1} className="lz-rail-heading">
          Adding {path}
        </h2>
        <RunSteps
          aria-label="Steps"
          stateWords={STATE_WORDS}
          steps={run}
          ring="accent"
        />
        <p className="lz-help">You can leave this page; the work carries on.</p>
      </div>
    );
  } else {
    railBody = (
      <div className="lz-rail-block lf-fade">
        <h2
          id={railHeadingId}
          tabIndex={-1}
          className="lz-rail-heading lz-done-heading"
        >
          <span aria-hidden="true" className="lz-done-mark">
            <Icon name="file-system" size={24} mark="create" state="done" />
          </span>
          {path} is ready.
        </h2>
        <p className="lz-rail-text">
          It is mounted, with{" "}
          {limit === null
            ? `${bytes(TANK.free)} free, shared with the other file systems on ${POOL}`
            : `room for ${bytes(limit)}`}
          . Shared folders can use it now.
        </p>
        <div className="lz-actions">
          <a
            href="#"
            className={buttonClass({ variant: "primary", size: "lg" })}
            onClick={(event) => {
              event.preventDefault();
              onNote("Share a folder on it would open Add a shared folder.");
            }}
          >
            Share a folder on it
          </a>
          <a
            href="#"
            className={buttonClass({ variant: "neutral", size: "lg" })}
            onClick={(event) => {
              event.preventDefault();
              onNote(`Open the file system would go to ${path}'s page.`);
            }}
          >
            Open the file system
          </a>
        </div>
      </div>
    );
  }

  return (
    <Page>
      <div className="lz-page">
        <RaidFormHeader
          crumbs={[POOL]}
          title={`Add a file system to ${POOL}`}
          line="Keep a set of files apart, with its own size limit and snapshots."
          icon={
            <Icon name="file-system" mark="create" size={24} motion="none" />
          }
          onNote={onNote}
        />
        <FormLayout
          ref={layoutRef}
          wide={wide}
          busy={busy}
          railLabel="What this does"
          questions={questions}
          rail={
            <>
              {picture}
              {railBody}
            </>
          }
          bar={busy ? undefined : actionBar("bar")}
        />
      </div>
      <FormReviewSheet
        open={review && !busy}
        onOpenChange={setReview}
        title="What this does"
      >
        {picture}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={press}
          cancelLabel="Cancel"
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
    </Page>
  );
}

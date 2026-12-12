// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a job" as one form (redesign-services 9; phase 5 services design 5), as Add storage and Add a
// shared folder built the pattern: the four questions on the left (From, To, Files only at the
// destination, When with email and the note under More options), the rail on the right with the
// live copy picture, the live summary and the action bar, and on a narrow page the bar with Review.
// There is no separate review step: the summary is always in view.
//
// "Save and try it" (the accent) saves the job for trial runs only and runs a trial; "Save and turn
// on" (neutral) is offered only while nothing is deleted (P7). Both check every refusal of 0.10 in the
// order of the form and show the error summary when something is refused; while other changes are
// pending the summary says to deal with them first (5.1). The run then happens in place: the
// questions stay, read only, and the rail shows its steps, the trial's result and the end (AddJobRun).
// The password for another computer's rsync server is held only while typed and dropped after the
// start (0.8, UI-6). Nothing here is chosen from the address; a source handed over from a folder's
// page arrives through memory (jobsSession).
import {
  ActionBar,
  ConsequenceList,
  ErrorSummary,
  Explain,
  ExplainText,
  ExternalLink,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormLayout,
  FormReviewSheet,
  FormSection,
  MoreOptions,
  ScheduleField,
  Switch,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState, type ReactElement } from "react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import type { JobFormReads } from "../../hooks/useJobFormReads.ts";
import { refusalPlace, useJobRefusals } from "../../hooks/useJobRefusals.tsx";
import { useJobsApi } from "../../hooks/useJobsApi.ts";
import { useJobScheduleField } from "../../hooks/useJobScheduleField.ts";
import { useJobSummary } from "../../hooks/useJobSummary.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  jobFlowStore,
  startJobFlow,
  type JobFlowChoices,
} from "../../services/addJobFlow.ts";
import {
  asksPassword,
  jobRefusals,
  NOTE_MAX,
  sideOfChoice,
  sidesOfChoices,
  type JobChoices,
  type Side,
} from "../../services/jobModel.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { JobSideView, SlotText } from "../molecules/JobDirection.tsx";
import { JobPicture } from "../molecules/JobPicture.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import { AddJobRun } from "./AddJobRun.tsx";
import { JobOnlyThereQuestion } from "./JobOnlyThereQuestion.tsx";
import { JobSideQuestion } from "./JobSideQuestion.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

/** The places the error summary's links move to. */
const PLACE_ID = {
  from: "job-q-from",
  to: "job-q-to",
  note: "job-note",
  pending: "job-preflight",
} as const;

export function AddJobDecisions({
  initial,
  reads,
  pending,
}: {
  initial: JobChoices;
  reads: JobFormReads;
  /** The pending modules; undefined while not known. Anything pending stops the start (5.1). */
  pending: readonly string[] | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const words = useJobWords(reads.nasZone);
  const schedule = useJobScheduleField(reads.nasZone);
  const summary = useJobSummary(reads.nasZone);
  const refusalWords = useJobRefusals(reads.folders);
  const api = useJobsApi();
  const fsApi = useFsApi();
  const { run } = useMemoryStore(jobFlowStore);
  const [form, setForm] = useState<JobChoices>(initial);
  // The password, only while typed: dropped at the start (0.8).
  const [password, setPassword] = useState("");
  const [secretKey, setSecretKey] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const [more, setMore] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const railHeadingId = useId();
  const onlyThereId = useId();
  const whenId = useId();
  const emailId = useId();

  // While a run lasts, the questions show what it was started with.
  const shown = run === null ? form : run.flow.choices;
  const readsIn =
    reads.folders !== undefined && reads.fileSystems !== undefined;
  const refusals =
    attempt > 0 && run === null && readsIn
      ? jobRefusals(form, {
          folders: reads.folders ?? [],
          fileSystems: reads.fileSystems ?? [],
        })
      : [];
  const blocked = pending === undefined || pending.length > 0;
  const problems = [
    ...(attempt > 0 && run === null && blocked
      ? [
          {
            id: "pending",
            message: t("addJob.err.pending"),
            fieldId: PLACE_ID.pending,
          },
        ]
      : []),
    ...(attempt > 0 && run === null && !readsIn
      ? [{ id: "reads", message: t("addJob.err.reads") }]
      : []),
    ...refusals.map((r, i) => {
      const place = refusalPlace(r, form);
      return {
        id: `${place}-${String(i)}`,
        message: refusalWords.message(r),
        fieldId: PLACE_ID[place],
      };
    }),
  ];
  const noteRefused = refusals.some((r) => r.kind === "note");

  const set = (patch: Partial<JobChoices>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  // Each side as the sentences name it, or a placeholder while it is not chosen. A Trans slot
  // replaces an element's children with the slot's own, so the text comes in as a prop.
  const slot = (side: Side | null, placeholder: string): ReactElement =>
    side === null ? (
      <SlotText value={placeholder} />
    ) : (
      <JobSideView side={side} folders={reads.folders} />
    );
  const fromSide = sideOfChoice(shown.from);
  const toSide = sideOfChoice(shown.to);
  const src = slot(fromSide, t("addJob.placeholder.src"));
  const dest = slot(toSide, t("addJob.placeholder.dest"));
  const sideText = (side: Side | null, placeholder: string) =>
    side === null ? placeholder : words.sideText(side, reads.folders);

  const nameOf = (choices: JobChoices) => {
    if (choices.comment.trim() !== "") {
      return choices.comment;
    }
    const sides = sidesOfChoices(choices);
    return sides === null
      ? t("addJob.title")
      : words.auto(
          words.sideText(sides.from, reads.folders),
          words.sideText(sides.to, reads.folders),
        );
  };

  const press = (kind: "try" | "on") => {
    if (run !== null) {
      return;
    }
    const found = readsIn
      ? jobRefusals(form, {
          folders: reads.folders ?? [],
          fileSystems: reads.fileSystems ?? [],
        })
      : [];
    if (blocked || !readsIn || found.length > 0) {
      if (found.some((r) => r.kind === "note")) {
        setMore(true);
      }
      setAttempt((a) => a + 1);
      return;
    }
    const flow: JobFlowChoices = { choices: form, name: nameOf(form) };
    const typed = asksPassword(form) ? password : "";
    setPassword("");
    setSecretKey((k) => k + 1);
    setReview(false);
    startJobFlow(
      { ...api, apply: fsApi.apply },
      {
        apply: t("addJob.task.apply", { job: isolateName(flow.name) }),
        trial: t("runJob.task.title", { job: isolateName(flow.name) }),
      },
      flow,
      kind,
      typed,
    );
  };

  const goTo = (id: string) => {
    const problem = problems.find((p) => p.id === id);
    const target =
      problem?.fieldId === undefined
        ? null
        : document.getElementById(problem.fieldId);
    const control =
      target?.querySelector<HTMLElement>(
        "[aria-invalid=true], [data-slot=choice-card-control][data-checked], [data-slot=choice-card-control]:not([data-disabled]), input, button",
      ) ?? target;
    control?.focus();
    target?.scrollIntoView?.({ block: "nearest" });
  };

  const errorSummary = (
    <ErrorSummary
      title={t("addJob.problems", { count: problems.length })}
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  // The trial's deletions on the picture: the destination's files struck, with the count (5.7).
  const trialDeletes =
    run?.trial?.outcome === "succeeded"
      ? run.trial.reading.deleteCount
      : undefined;
  const picture = (
    <JobPicture
      from={{
        side: fromSide,
        kind: shown.from.kind === "remote" ? "computer" : "folder",
      }}
      to={{
        side: toSide,
        kind: shown.to.kind === "remote" ? "computer" : "folder",
      }}
      folders={reads.folders}
      state={
        run !== null && run.phase.kind === "running"
          ? "running"
          : run?.phase.kind === "on" || run === null
            ? "on"
            : "off"
      }
      when={schedule.whenText(shown.schedule)}
      deletes={shown.deletes}
      onlyThereLabel={
        shown.deletes && trialDeletes !== undefined
          ? t("addJob.pic.deletedCount", { count: trialDeletes })
          : undefined
      }
    />
  );
  const items = summary.items(shown, reads.folders, reads.keys);
  const list = <ConsequenceList aria-label={t("addJob.rail")} items={items} />;
  const cancel = () => {
    void navigate({ to: "/services/rsync" });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={t("addJob.saveTry")}
      onPrimary={() => press("try")}
      {...(form.deletes
        ? {}
        : {
            secondaryLabel: t("addJob.saveOn"),
            onSecondary: () => press("on"),
          })}
      cancelLabel={t("addJob.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addJob.reviewSheet") : undefined}
      onReview={placement === "bar" ? () => setReview(true) : undefined}
    />
  );

  const rail =
    run === null ? (
      <>
        {picture}
        {wide ? errorSummary : null}
        <div className="flex items-center gap-1">
          <h2
            id={railHeadingId}
            tabIndex={-1}
            className="text-section text-foreground outline-hidden"
          >
            {t("addJob.rail")}
          </h2>
          <Explain label={t("addJob.waysAbout")}>
            <p>{t("addJob.summary.nextTry")}</p>
            <p>{t("addJob.summary.nextOn")}</p>
          </Explain>
        </div>
        <ExplainText>
          {t("addJob.summary.nextTry")} {t("addJob.summary.nextOn")}
        </ExplainText>
        {list}
        {wide ? actionBar("rail") : null}
      </>
    ) : (
      <>
        {picture}
        <AddJobRun
          run={run}
          folders={reads.folders}
          nasZone={reads.nasZone}
          headingId={railHeadingId}
        />
      </>
    );

  const emailOff = reads.emailSetUp === false;
  const changedMore =
    (shown.sendemail ? 1 : 0) + (shown.comment.trim() === "" ? 0 : 1);
  const autoName = words.auto(
    sideText(fromSide, t("addJob.placeholder.src")),
    sideText(toSide, t("addJob.placeholder.dest")),
  );

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addJob.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      {/* FormSection keeps the rhythm itself (its padding and divider): no gap of its own here. */}
      <div className="flex flex-col">
        <FormSection id={PLACE_ID.from} question={t("addJob.q.from")}>
          <JobSideQuestion
            which="from"
            value={shown.from}
            other={shown.to}
            reads={reads}
            busy={run !== null}
            errors={refusalWords.sideErrors(refusals, "from", form)}
            password={
              shown.from.kind === "remote"
                ? {
                    stored: false,
                    onChange: setPassword,
                    resetKey: secretKey,
                  }
                : undefined
            }
            onChange={(from) => set({ from })}
          />
        </FormSection>
        <FormSection id={PLACE_ID.to} question={t("addJob.q.to")}>
          <JobSideQuestion
            which="to"
            value={shown.to}
            other={shown.from}
            reads={reads}
            busy={run !== null}
            errors={refusalWords.sideErrors(refusals, "to", form)}
            password={
              shown.to.kind === "remote"
                ? {
                    stored: false,
                    onChange: setPassword,
                    resetKey: secretKey,
                  }
                : undefined
            }
            onChange={(to) => set({ to })}
          />
        </FormSection>
        <FormSection
          question={<span id={onlyThereId}>{t("addJob.q.onlyThere")}</span>}
          help={
            <Explain nameId={onlyThereId}>
              <ReplaceLine src={src} dest={dest} />
            </Explain>
          }
        >
          <ExplainText>
            <ReplaceLine src={src} dest={dest} />
          </ExplainText>
          <JobOnlyThereQuestion
            deletes={shown.deletes}
            src={src}
            dest={dest}
            labelledBy={onlyThereId}
            busy={run !== null}
            onChange={(deletes) => set({ deletes })}
          />
        </FormSection>
        <FormSection
          question={<span id={whenId}>{t("addJob.q.when")}</span>}
          help={<Explain nameId={whenId}>{schedule.clock}</Explain>}
        >
          <ScheduleField
            labels={{
              ...schedule.labels,
              legend: <span className="sr-only">{t("addJob.when")}</span>,
            }}
            weekdayNames={schedule.weekdayNames}
            weekdayShortNames={schedule.weekdayShortNames}
            monthNames={schedule.monthNames}
            value={shown.schedule}
            onValueChange={(value) => set({ schedule: value })}
            clock={<span className="sr-only">{schedule.clock}</span>}
            disabled={run !== null}
          />
          <MoreOptions
            label={t("addJob.more")}
            changed={changedMore}
            changedLabel={t("addJob.moreChanged", { count: changedMore })}
            open={more || noteRefused}
            onOpenChange={setMore}
          >
            <div className="flex max-w-3xl flex-col">
              <ServiceSettingRow
                label={t("addJob.email")}
                about={t("addJob.emailAbout")}
                labelFor={emailId}
                warning={
                  emailOff ? (
                    <>
                      {t("addJob.emailNotSetUp")}{" "}
                      <ExternalLink
                        href={CLASSIC.notifications}
                        newTabLabel={t("app.newTab")}
                      >
                        {t("addJob.emailLink")}
                      </ExternalLink>
                    </>
                  ) : undefined
                }
              >
                <Switch
                  id={emailId}
                  checked={shown.sendemail && !emailOff}
                  disabled={emailOff || run !== null}
                  onCheckedChange={(sendemail) => set({ sendemail })}
                />
              </ServiceSettingRow>
            </div>
            <Field id={PLACE_ID.note} invalid={noteRefused ? true : undefined}>
              <FieldLabel>{t("addJob.note")}</FieldLabel>
              <FieldControl
                width="wide"
                dir="auto"
                autoComplete="off"
                maxLength={NOTE_MAX}
                readOnly={run !== null}
                value={shown.comment}
                onValueChange={(comment) => set({ comment })}
              />
              <FieldHint>{t("addJob.noteHint", { auto: autoName })}</FieldHint>
              {noteRefused ? (
                <FieldError>{t("addJob.err.note")}</FieldError>
              ) : null}
            </Field>
          </MoreOptions>
        </FormSection>
      </div>
    </div>
  );

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={run !== null}
        railLabel={t("addJob.rail")}
        questions={questions}
        rail={rail}
        bar={run === null ? actionBar("bar") : undefined}
      />
      <FormReviewSheet
        open={review && run === null}
        onOpenChange={setReview}
        title={t("addJob.rail")}
      >
        {picture}
        {list}
        <ActionBar
          primaryLabel={t("addJob.saveTry")}
          onPrimary={() => press("try")}
          {...(form.deletes
            ? {}
            : {
                secondaryLabel: t("addJob.saveOn"),
                onSecondary: () => press("on"),
              })}
          cancelLabel={t("addJob.cancel")}
          onCancel={() => setReview(false)}
        />
      </FormReviewSheet>
    </>
  );
}

/** 0.6's line on what each run replaces, behind the question's (i). */
function ReplaceLine({ src, dest }: { src: ReactElement; dest: ReactElement }) {
  return <Trans i18nKey="addJob.replace" components={{ src, dest }} />;
}

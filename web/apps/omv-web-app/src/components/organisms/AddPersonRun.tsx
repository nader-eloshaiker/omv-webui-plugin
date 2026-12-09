// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a person" as it runs, in the form's rail (redesign-users 4; phase 5 users design 6.4 to 6.7):
// the steps with each state in words, the apply's running time and output, the decision a failure
// needs with focus moved to it, the pause when other changes became pending (R10), and the end:
// "alex is ready" with what they can open, "Open alex" and "Add another person", or where the run
// stopped. The run lives in memory for the session (addPersonFlow.ts), so the rail shows it again when
// the reader comes back. Nothing retries by itself (UI-14); Undo is never offered once the person
// exists (V4): "Delete {{name}} again" is the way back, behind a plain confirmation. The password is
// never shown here, in the steps or at the end (UI-6).
//
// A decision that runs step 2 again ("Try again", "Finish setting up {{name}}", "Check again" after a
// cut request) asks for the password again, here, in two masked fields; it is handed to that one
// decision and cleared at once (0.7, UI-6).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  AlsoPendingNotice,
  AlsoPendingPrompt,
  Button,
  buttonClass,
  ConfirmDialog,
  Icon,
  JobFailure,
  NewPasswordFields,
  RunSteps,
  type RunStep,
  type RunStepState,
  type TaskStatus,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  addPersonAction,
  clearAddPerson,
  clearAddPersonDraft,
  needsPassword,
  passwordProblem,
  type AddPersonAction,
  type AddPersonFailure,
  type AddPersonStep,
  type AddPersonRun as Run,
} from "../../users/addPersonFlow.ts";
import { encryptedConnection } from "../../users/connection.ts";
import { hasOwnPage } from "../../users/nameRules.ts";
import { byName } from "../../users/usersList.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PersonLink } from "../atoms/PersonLink.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { ModuleNames } from "../molecules/ModuleNames.tsx";
import { PasswordHttpNotice } from "../molecules/PasswordHttpNotice.tsx";
import { StepTask } from "../molecules/StepTask.tsx";

const STEP_STATE: Record<TaskStatus, RunStepState> = {
  waiting: "waiting",
  running: "running",
  succeeded: "done",
  failed: "failed",
  cancelled: "waiting",
};

const HEADING = "text-section text-foreground outline-hidden";

const listOf = (names: readonly string[]) =>
  new Intl.ListFormat(undefined, { type: "conjunction" }).format(
    [...names].sort(byName).map(isolateName),
  );

export function AddPersonRun({
  run,
  headingId,
  opens,
  onAgain,
}: {
  run: Run;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** The folders the person can open with the choices of this run, by level, for the end. */
  opens: { rw: readonly string[]; ro: readonly string[] };
  /** "Add another person", "Start again": the run and the draft are forgotten, the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const notice = encryptedConnection() ? undefined : <PasswordHttpNotice />;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [checked, setChecked] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { phase, choices, busy } = run;
  const name = choices.name;
  const slot = { name: <PersonNameText value={name} /> };
  const shown = isolateName(name);

  // Focus follows the run: the decision a failure needs, or the rail's heading as the run starts
  // and when it ends.
  useEffect(() => {
    if (phase.kind === "failed" || phase.kind === "alsoPending") {
      decisionRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [phase.kind]);

  const asking = needsPassword(run);
  const problem = asking ? passwordProblem(password, again) : null;
  /** A decision; with the password when this one runs step 2 again, which is then cleared. */
  const act = (action: AddPersonAction) => {
    if (
      asking &&
      (action === "retry" || action === "finish" || action === "checkAgain")
    ) {
      setChecked(true);
      if (problem !== null) {
        passwordRef.current?.focus();
        return;
      }
      const typed = password;
      setPassword("");
      setAgain("");
      setChecked(false);
      addPersonAction(action, typed);
      return;
    }
    addPersonAction(action);
  };

  const stepLabel = (step: AddPersonStep) =>
    step === "verify"
      ? t("addPerson.step.verify", { name: shown })
      : t(`addPerson.step.${step}`);
  const stateWords: Record<RunStepState, string> = {
    waiting: t("addStorage.state.waiting"),
    running: t("addStorage.state.running"),
    done: t("addStorage.state.succeeded"),
    failed: t("addStorage.state.failed"),
  };
  const failedAt = phase.kind === "failed" ? phase.at : null;
  const steps: RunStep[] = run.steps.map((step) => ({
    id: step,
    label: stepLabel(step),
    state: STEP_STATE[run.state[step]?.status ?? "waiting"],
  }));
  // The task of the step that runs, or that failed: the apply's running time and its output.
  const shownStep = run.steps.find((step) => {
    const state = run.state[step];
    return (
      state?.taskId !== undefined &&
      (state.status === "running" || failedAt === step)
    );
  });
  const shownTaskId =
    shownStep === undefined ? undefined : run.state[shownStep]?.taskId;

  const serverMessage = (error: unknown) =>
    isRpcError(error)
      ? { label: t("app.serverMessage"), text: error.message }
      : undefined;
  const changeChoices = () => clearAddPerson();
  const retryBusy =
    busy === "retry" || busy === "checkAgain" || busy === "finish"
      ? ("retry" as const)
      : undefined;
  const stop = {
    label: t("addPerson.fail.stopHere"),
    onUndo: () => addPersonAction("stop"),
  };
  const stopBody = (
    <Trans i18nKey="addPerson.fail.stopBody" components={slot} />
  );
  const nothing = t("addShare.fail.nothingDone");

  const failure = (f: AddPersonFailure): ReactNode => {
    switch (f.kind) {
      case "takenAccount":
      case "takenGroup":
        return (
          <JobFailure
            title={
              <Trans i18nKey={`addPerson.fail.${f.kind}`} components={slot} />
            }
            message={nothing}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "groupGone":
        return (
          <JobFailure
            title={
              <Trans
                i18nKey="addPerson.fail.groupGone"
                components={{ group: <PersonNameText value={f.group} /> }}
              />
            }
            message={nothing}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "pending":
        return (
          <JobFailure
            title={
              <Trans
                i18nKey="addPerson.fail.pending"
                components={{ list: <ModuleNames ids={f.modules} /> }}
              />
            }
            message={t("addPerson.fail.pendingBody")}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "checkRead":
      case "nameUnknown":
        return (
          <JobFailure
            title={t(
              f.kind === "checkRead"
                ? "addPerson.fail.checkRead"
                : "addPerson.fail.nameUnknown",
            )}
            message={nothing}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryAgain")}
            onRetry={() => act("retry")}
            undo={{
              label: t("addPerson.changeChoices"),
              onUndo: changeChoices,
            }}
            busy={retryBusy}
          />
        );
      case "notAdded":
        return (
          <JobFailure
            title={t("addPerson.fail.notAdded", { name: shown })}
            message={nothing}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryAgain")}
            onRetry={() => act("retry")}
            undo={{
              label: t("addPerson.changeChoices"),
              onUndo: changeChoices,
            }}
            busy={retryBusy}
          />
        );
      case "partlyAdded":
      case "deleteFailed":
        return (
          <JobFailure
            title={
              f.kind === "partlyAdded"
                ? t("addPerson.fail.partlyAdded", { name: shown })
                : t("addPerson.fail.deleteFailed", { name: shown })
            }
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.fail.finish", { name: shown })}
            onRetry={() => act("finish")}
            undo={{
              label: t("addPerson.fail.deleteAgain", { name: shown }),
              onUndo: () => setConfirmDelete(true),
            }}
            busy={
              busy === "finish"
                ? "retry"
                : busy === "deleteAgain"
                  ? "undo"
                  : undefined
            }
          />
        );
      case "access":
        return (
          <JobFailure
            title={t("addPerson.fail.access", {
              name: shown,
              folders: listOf(f.folders),
            })}
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryStep")}
            onRetry={() => act("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "apply":
        return (
          <JobFailure
            title={t("addPerson.fail.apply")}
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryApply")}
            onRetry={() => act("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notAsChosen":
        return (
          <JobFailure
            title={t("addPerson.fail.notAsChosen", {
              name: shown,
              what:
                f.what === "groups"
                  ? t("addPerson.fail.what.groups")
                  : t("addPerson.fail.what.access", {
                      folder: isolateName(f.folder),
                    }),
            })}
            message={
              <PersonLink
                name={name}
                label={t("addPerson.done.open", { name: inertBidi(name) })}
              />
            }
            retryLabel={t("addPerson.checkAgain")}
            onRetry={() => act("checkAgain")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "unknown":
        return (
          <JobFailure
            title={t("addPerson.fail.unknown", { step: stepLabel(f.step) })}
            message={t("addPerson.fail.unknownBody")}
            retryLabel={t("addPerson.checkAgain")}
            onRetry={() => act("checkAgain")}
            undo={stop}
            busy={retryBusy}
          />
        );
    }
  };

  let decision: ReactNode = null;
  if (phase.kind === "failed") {
    decision = (
      <div className="flex flex-col gap-3">
        {asking ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm">{t("addPerson.fail.passwordAgain")}</p>
            <NewPasswordFields
              password={{
                label: t("addPerson.password.label"),
                error:
                  checked && (problem === "empty" || problem === "lineBreak")
                    ? problem === "lineBreak"
                      ? t("password.lineBreak")
                      : t("addPerson.password.empty")
                    : undefined,
                value: password,
                onValueChange: setPassword,
                inputRef: passwordRef,
              }}
              confirmation={{
                label: t("addPerson.password.again"),
                error:
                  checked && problem === "mismatch"
                    ? t("password.mismatch")
                    : undefined,
                value: again,
                onValueChange: setAgain,
              }}
              revealLabels={{
                show: t("password.show"),
                hide: t("password.hide"),
              }}
              notice={notice}
              disabled={busy !== null}
            />
          </div>
        ) : null}
        {failure(phase.failure)}
      </div>
    );
  } else if (phase.kind === "alsoPending") {
    decision = (
      <AlsoPendingPrompt
        title={t("addStorage.alsoTitle")}
        applyLabel={t("addStorage.applyToo")}
        stopLabel={t("addPerson.fail.stopHere")}
        onApply={() => addPersonAction("applyToo")}
        onStop={() => addPersonAction("stop")}
        busy={busy === "applyToo" ? "apply" : undefined}
      >
        <AlsoPendingNotice>
          <Trans
            i18nKey="addShare.alsoBody"
            components={{ list: <ModuleNames ids={phase.others} /> }}
          />
        </AlsoPendingNotice>
      </AlsoPendingPrompt>
    );
  }

  const deleteDialog = (
    <ConfirmDialog
      open={confirmDelete}
      onOpenChange={setConfirmDelete}
      title={t("addPerson.fail.deleteAgainTitle", { name: shown })}
      description={
        <>
          <span className="block">{t("addPerson.fail.deleteAgainBody")}</span>
          {choices.homeFolder === null ? null : (
            <span className="mt-2 block">
              <Trans
                i18nKey="personDelete.stays.home"
                components={{
                  folder: <FolderNameText value={choices.homeFolder} />,
                  ...slot,
                }}
              />
            </span>
          )}
        </>
      }
      cancelLabel={t("personDelete.cancel")}
      confirmLabel={t("addPerson.fail.deleteAgain", { name: shown })}
      onConfirm={() => {
        setConfirmDelete(false);
        addPersonAction("deleteAgain");
      }}
    />
  );

  if (phase.kind === "done") {
    const names = [...opens.rw, ...opens.ro];
    const forget = () => {
      clearAddPersonDraft();
      clearAddPerson();
    };
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="person" size={24} mark="create" state="done" />
          </span>
          {t("addPerson.done.title", { name: inertBidi(name) })}
        </h2>
        <p className="max-w-prose">
          {names.length > 0 ? (
            <Trans
              i18nKey="addPerson.done.access"
              values={{ list: listOf(names) }}
              components={slot}
            />
          ) : (
            t("addPerson.done.noAccess")
          )}
        </p>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("addPerson.done.account")}
        </p>
        <div className="flex flex-wrap gap-2.5">
          {hasOwnPage(name) ? (
            <Link
              to="/usermgmt/users/$name"
              params={{ name }}
              className={buttonClass({ variant: "primary", size: "lg" })}
              onClick={forget}
            >
              {t("addPerson.done.open", { name: inertBidi(name) })}
            </Link>
          ) : (
            <PersonLink name={name} />
          )}
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("addPerson.done.another")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "stopped" || phase.kind === "deleted") {
    const made = phase.kind === "stopped" && run.made;
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
          {phase.kind === "deleted"
            ? t("addPerson.fail.deletedAgain", { name: inertBidi(name) })
            : t("addPersonForm.run.endedTitle", { name: inertBidi(name) })}
        </h2>
        <RunSteps
          aria-label={t("addStorage.steps")}
          stateWords={stateWords}
          steps={steps}
        />
        {phase.kind === "deleted" ? (
          <p className="max-w-prose">{t("addPerson.fail.deleteAgainBody")}</p>
        ) : (
          <p className="max-w-prose">
            <span className="block">{t("addStorage.stopped")}</span>
            {made ? <span className="block">{stopBody}</span> : null}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="neutral" onClick={onAgain}>
            {t("addShare.run.startAgain")}
          </Button>
          {made ? (
            <PersonLink
              name={name}
              label={t("addPerson.done.open", { name: inertBidi(name) })}
            />
          ) : null}
          <Link to="/usermgmt/users" className={routerLinkClass}>
            {t("person.toList")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
        {t("addPersonForm.run.heading", { name: inertBidi(name) })}
      </h2>
      <RunSteps
        aria-label={t("addStorage.steps")}
        stateWords={stateWords}
        steps={steps}
        ring="accent"
      />
      {shownStep !== undefined && shownTaskId !== undefined ? (
        <StepTask
          taskId={shownTaskId}
          label={stepLabel(shownStep)}
          failed={failedAt === shownStep}
        />
      ) : null}
      {decision ? (
        <div ref={decisionRef} tabIndex={-1} className="outline-hidden">
          {decision}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("addShare.run.canLeave")}
        </p>
      )}
      {deleteDialog}
    </div>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a group" as it runs, in the form's rail (redesign-users 7; phase 5 users design 10, 6.4 to
// 6.6), as "Add a shared folder" runs: the steps with each state in words, the apply's running time
// and output, the decision a failure needs with focus moved to it, the pause when other changes became
// pending (R10), and the end: "family is ready." with what its members can open, "Open family" and
// "Add another group", or where the run stopped. The run lives in memory for the session (addGroupFlow.ts), so this view shows it again
// when the reader comes back. Nothing retries by itself (UI-14), and Undo is never offered once the
// group exists (V4): the way back is "Delete {{group}} again", behind a plain confirmation.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  AlsoPendingNotice,
  AlsoPendingPrompt,
  Button,
  buttonClass,
  ConfirmDialog,
  ExternalLink,
  Icon,
  JobFailure,
  RunSteps,
  type RunStep,
  type RunStepState,
  type TaskStatus,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import {
  addGroupAction,
  clearAddGroup,
  clearAddGroupDraft,
  type AddGroupFailure,
  type AddGroupStep,
  type AddGroupRun as Run,
} from "../../groups/addGroupFlow.ts";
import { groupHasPage } from "../../groups/groupPage.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { ModuleNames } from "../molecules/ModuleNames.tsx";
import { StepTask } from "../molecules/StepTask.tsx";

const STEP_STATE: Record<TaskStatus, RunStepState> = {
  waiting: "waiting",
  running: "running",
  succeeded: "done",
  failed: "failed",
  cancelled: "waiting",
};

const HEADING = "text-section text-foreground outline-hidden";

/** The group's page, or (for a group called "add", whose address is this flow's) a line saying so. */
function OpenGroup({
  name,
  primary = false,
  onOpen,
}: {
  name: string;
  /** The end's accent button, rather than a link in a sentence. */
  primary?: boolean;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  if (!groupHasPage(name)) {
    return (
      <span className="flex flex-col gap-1">
        <span>{t("addGroup.openNoPage", { group: isolateName(name) })}</span>
        <ExternalLink href={CLASSIC.groups} newTabLabel={t("app.newTab")}>
          {t("groups.classicLink")}
        </ExternalLink>
      </span>
    );
  }
  return (
    <Link
      to="/usermgmt/groups/$group"
      params={{ group: name }}
      className={
        primary
          ? buttonClass({ variant: "primary", size: "lg" })
          : routerLinkClass
      }
      onClick={onOpen}
    >
      {t("addGroup.done.open", { group: inertBidi(name) })}
    </Link>
  );
}

export function AddGroupRun({
  run,
  headingId,
  onBack,
  onAgain,
}: {
  run: Run;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** "Change choices": back to the form with every answer kept. */
  onBack: () => void;
  /** "Add another group", "Start again": the run is forgotten and the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { phase, choices, busy } = run;
  const shownName = isolateName(choices.name);

  // Focus follows the run: the decision a failure needs, or the rail's heading as the run starts
  // and when it ends.
  useEffect(() => {
    if (phase.kind === "failed" || phase.kind === "alsoPending") {
      decisionRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [phase.kind]);

  const stepLabel = (step: AddGroupStep) => t(`addGroup.step.${step}`);
  const stateWords: Record<RunStepState, string> = {
    waiting: t("addStorage.state.waiting"),
    running: t("addStorage.state.running"),
    done: t("addStorage.state.succeeded"),
    failed: t("addStorage.state.failed"),
  };
  const failedAt = phase.kind === "failed" ? phase.failure : null;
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
      (state.status === "running" || state.status === "failed")
    );
  });
  const shownTaskId =
    shownStep === undefined ? undefined : run.state[shownStep]?.taskId;

  const serverMessage = (error: unknown) =>
    isRpcError(error)
      ? { label: t("app.serverMessage"), text: error.message }
      : undefined;
  const group = <IdentifierText value={inertBidi(choices.name)} />;
  const stopBody = (
    <Trans i18nKey="addGroup.fail.stopBody" components={{ group }} />
  );
  const stop = {
    label: t("addPerson.fail.stopHere"),
    onUndo: () => addGroupAction("stop"),
  };
  const retryBusy =
    busy === "retry" || busy === "checkAgain" || busy === "finish"
      ? ("retry" as const)
      : undefined;
  const changeChoices = onBack;
  const nothingDone = t("addShare.fail.nothingDone");

  const failure = (f: AddGroupFailure): ReactNode => {
    switch (f.kind) {
      case "takenGroup":
      case "takenAccount":
        return (
          <JobFailure
            title={
              <Trans
                i18nKey={
                  f.kind === "takenGroup"
                    ? "addPerson.fail.takenGroup"
                    : "addPerson.fail.takenAccount"
                }
                components={{ name: group }}
              />
            }
            message={nothingDone}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "name":
        return (
          <JobFailure
            title={t(
              f.problem.key === "reserved" || f.problem.key === "reservedHere"
                ? `addGroup.name.${f.problem.key}`
                : `addPerson.name.${f.problem.key}`,
              { group: shownName },
            )}
            message={nothingDone}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "pending":
        return (
          <JobFailure
            title={
              <Trans
                i18nKey="addGroup.fail.pending"
                components={{ list: <ModuleNames ids={f.modules} /> }}
              />
            }
            message={t("addGroup.fail.pendingBody")}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "personGone":
        return (
          <JobFailure
            title={t("personDelete.gone", { name: isolateName(f.person) })}
            message={nothingDone}
            retryLabel={t("addPerson.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "checkRead":
        return (
          <JobFailure
            title={t("addGroup.fail.checkRead")}
            message={nothingDone}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryAgain")}
            onRetry={() => addGroupAction("retry")}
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
            title={t("addGroup.fail.notAdded", { group: shownName })}
            message={nothingDone}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryAgain")}
            onRetry={() => addGroupAction("retry")}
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
            title={t(
              f.kind === "partlyAdded"
                ? "addPerson.fail.partlyAdded"
                : "addGroup.fail.deleteFailed",
              { name: shownName, group: shownName },
            )}
            message={null}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.fail.finish", { name: shownName })}
            onRetry={() => addGroupAction("finish")}
            undo={{
              label: t("addGroup.fail.deleteAgain", { group: shownName }),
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
              name: shownName,
              folders: f.failed.map(isolateName).join(", "),
            })}
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addPerson.tryStep")}
            onRetry={() => addGroupAction("retry")}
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
            onRetry={() => addGroupAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notAsChosen":
        return (
          <JobFailure
            title={t("addPerson.fail.notAsChosen", {
              name: shownName,
              what:
                f.what.kind === "members"
                  ? t("addGroup.fail.what.members")
                  : t("addGroup.fail.what.access", {
                      folder: isolateName(f.what.folder),
                    }),
            })}
            message={<OpenGroup name={choices.name} />}
            retryLabel={t("addPerson.checkAgain")}
            onRetry={() => addGroupAction("checkAgain")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "unknown":
        return (
          <JobFailure
            title={t("addPerson.fail.unknown", { step: stepLabel(f.step) })}
            message={t("addShare.fail.unknownBody")}
            retryLabel={t("addPerson.checkAgain")}
            onRetry={() => addGroupAction("checkAgain")}
            undo={stop}
            busy={retryBusy}
          />
        );
    }
  };

  let decision: ReactNode = null;
  if (phase.kind === "failed") {
    decision = failure(phase.failure);
  } else if (phase.kind === "alsoPending") {
    decision = (
      <AlsoPendingPrompt
        title={t("addStorage.alsoTitle")}
        applyLabel={t("addStorage.applyToo")}
        stopLabel={t("addPerson.fail.stopHere")}
        onApply={() => addGroupAction("applyToo")}
        onStop={() => addGroupAction("stop")}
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

  const deleteAgain = (
    <ConfirmDialog
      open={confirmDelete}
      onOpenChange={setConfirmDelete}
      title={t("addGroup.fail.deleteAgainTitle", { group: shownName })}
      description={t("addGroup.fail.deleteAgainBody")}
      confirmLabel={t("addGroup.fail.deleteAgain", { group: shownName })}
      cancelLabel={t("personDelete.cancel")}
      onConfirm={() => {
        setConfirmDelete(false);
        addGroupAction("deleteAgain");
      }}
    />
  );
  const forget = () => {
    clearAddGroupDraft();
    clearAddGroup();
  };

  if (phase.kind === "done") {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="group" size={24} mark="create" state="done" />
          </span>
          {t("addGroup.done.title", { group: inertBidi(choices.name) })}
        </h2>
        <p className="max-w-prose">
          {phase.folders.length > 0
            ? t("addGroup.done.access", {
                list: new Intl.ListFormat(undefined, {
                  type: "conjunction",
                }).format(phase.folders.map(isolateName)),
              })
            : t("addGroup.done.noAccess")}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <OpenGroup name={choices.name} primary onOpen={forget} />
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("addGroup.done.another")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "stopped" || phase.kind === "removed") {
    const made = phase.kind === "stopped" && run.made;
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
          {t("addShare.run.endedTitle", { name: inertBidi(choices.name) })}
        </h2>
        <RunSteps
          aria-label={t("addStorage.steps")}
          stateWords={stateWords}
          steps={steps}
        />
        {phase.kind === "removed" ? (
          <p className="max-w-prose">
            {t("addGroup.removed", { group: shownName })}
          </p>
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
          {made ? <OpenGroup name={choices.name} /> : null}
          <Link to="/usermgmt/groups" className={routerLinkClass}>
            {t("groupDelete.toList")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
        {t("addGroup.run.heading", { group: inertBidi(choices.name) })}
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
          failed={failedAt !== null}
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
      {deleteAgain}
    </div>
  );
}

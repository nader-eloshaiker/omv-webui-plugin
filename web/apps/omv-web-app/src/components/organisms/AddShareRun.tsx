// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a shared folder" as it runs, in the form's rail (redesign-shares 4; phase 5 shares design 6.4
// to 6.6, 6.8): the steps with each state in words, the apply's running time and output, the decision
// a failure needs with focus moved to it, the pause when other changes became pending (R10), and the
// end: "Photos is ready" with its addresses to copy, "Open Photos" and "Add another shared folder", or
// where the run stopped. The run lives in memory for the session (addFlow.ts), so the rail shows it
// again when the reader comes back. Nothing retries by itself (UI-14); undo is only the band's, with
// the sentence about the folder that stays on the disk (R6).
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  AlsoPendingNotice,
  AlsoPendingPrompt,
  Button,
  buttonClass,
  CopyButton,
  Icon,
  Identifier,
  JobFailure,
  RunSteps,
  type RunStep,
  type RunStepState,
  type TaskStatus,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useAddShareWords } from "../../hooks/useAddShareWords.tsx";
import { nfsAddresses } from "../../services/nfsModel.ts";
import {
  addFlowAction,
  clearAddDraft,
  clearAddFlow,
  type AddFlowFailure,
  type AddRun,
  type AddStep,
} from "../../sharedFolders/addFlow.ts";
import { displayPath } from "../../sharedFolders/nameRules.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { shareAddresses } from "../../sharedFolders/smbModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameView } from "../atoms/FsNameView.tsx";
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

export function AddShareRun({
  run,
  headingId,
  onBack,
  onAgain,
}: {
  run: AddRun;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** "Change choices": back to the form with every answer kept. */
  onBack: () => void;
  /** "Add another shared folder", "Start again": the run is forgotten and the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const words = useAddShareWords();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const { phase, choices, busy } = run;

  // Focus follows the run: the decision a failure needs, or the rail's heading as the run starts
  // and when it ends.
  useEffect(() => {
    if (phase.kind === "failed" || phase.kind === "alsoPending") {
      decisionRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [phase.kind]);

  const stepLabel = (step: AddStep) => words.stepLabel(step, choices);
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
  const fs = <FsNameView name={shownFsName(choices.fs)} />;
  const name = <FolderNameText value={choices.name} />;
  const path = (
    <IdentifierText value={inertBidi(displayPath(choices.reldirpath))} />
  );
  const stopBody = (
    <Trans i18nKey="addShare.fail.stopBody" components={{ path, fs }} />
  );
  const stop = {
    label: t("addShare.fail.stopHere"),
    onUndo: () => addFlowAction("stop"),
  };
  const retryBusy =
    busy === "retry" || busy === "checkAgain" ? ("retry" as const) : undefined;
  const changeChoices = onBack;
  const reasonWords = (reason: string) =>
    reason === "gone"
      ? t("addShare.fs.reason.missing")
      : t(`addShare.fs.reason.${reason as "missing"}`);

  const failure = (f: AddFlowFailure): ReactNode => {
    switch (f.kind) {
      case "fsGone":
        return (
          <JobFailure
            title={
              <span>
                <Trans
                  i18nKey="addShare.fail.fsGone"
                  values={{ reason: reasonWords(f.reason) }}
                  components={{ fs }}
                />
              </span>
            }
            message={t("addShare.fail.nothingDone")}
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "nameTaken":
        return (
          <JobFailure
            title={
              <span>
                <Trans
                  i18nKey="addShare.fail.nameTaken"
                  components={{ other: <FolderNameText value={f.other} /> }}
                />
              </span>
            }
            message={t("addShare.fail.nothingDone")}
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "name":
      case "path":
        return (
          <JobFailure
            title={t(f.problem.key, f.problem)}
            message={t("addShare.fail.nothingDone")}
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "pending":
        return (
          <JobFailure
            title={
              <span>
                <Trans
                  i18nKey="addShare.fail.pending"
                  components={{ list: <ModuleNames ids={f.modules} /> }}
                />
              </span>
            }
            message={t("addShare.fail.pendingBody")}
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "hostTooLong":
        return (
          <JobFailure
            title={t("addShare.fail.hostTooLong")}
            message={
              <Trans
                i18nKey="folderSmb.form.hostTooLong"
                values={{ count: f.length }}
                components={{
                  host: <IdentifierText value={inertBidi(f.host)} />,
                }}
              />
            }
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "nfsVersions":
        return (
          <JobFailure
            title={t("addShare.fail.nfsVersions")}
            message={t("addShare.fail.nothingDone")}
            retryLabel={t("addShare.changeChoices")}
            onRetry={changeChoices}
          />
        );
      case "checkRead":
        return (
          <JobFailure
            title={t("addShare.fail.checkRead")}
            message={t("addShare.fail.nothingDone")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addShare.tryAgain")}
            onRetry={() => addFlowAction("retry")}
            undo={{ label: t("addShare.changeChoices"), onUndo: changeChoices }}
            busy={retryBusy}
          />
        );
      case "notMade":
        return (
          <JobFailure
            title={t("addShare.fail.notMade")}
            message={t("addShare.fail.nothingDone")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addShare.tryAgain")}
            onRetry={() => addFlowAction("retry")}
            undo={{ label: t("addShare.changeChoices"), onUndo: changeChoices }}
            busy={retryBusy}
          />
        );
      case "noDir":
      case "removeFailed":
        return (
          <JobFailure
            title={
              f.kind === "noDir" ? (
                <span>
                  <Trans i18nKey="addShare.fail.noDir" components={{ fs }} />
                </span>
              ) : (
                t("addShare.fail.removeFailed")
              )
            }
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addShare.tryAgain")}
            onRetry={() =>
              addFlowAction(f.kind === "noDir" ? "retry" : "removeAgain")
            }
            undo={
              f.kind === "noDir"
                ? {
                    label: t("addShare.fail.removeAgain"),
                    onUndo: () => addFlowAction("removeAgain"),
                  }
                : stop
            }
            busy={
              busy === "retry"
                ? "retry"
                : busy === "removeAgain"
                  ? f.kind === "noDir"
                    ? "undo"
                    : "retry"
                  : undefined
            }
          />
        );
      case "partial":
        return (
          <JobFailure
            title={
              <span>
                <Trans
                  i18nKey="addShare.fail.partial"
                  values={{ what: t(`addShare.fail.what.${f.what}`) }}
                  components={{ name }}
                />
              </span>
            }
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addShare.tryStep")}
            onRetry={() => addFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "apply":
        return (
          <JobFailure
            title={t("addShare.fail.apply")}
            message={stopBody}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addShare.tryApply")}
            onRetry={() => addFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notReady":
        return (
          <JobFailure
            title={t("addShare.fail.notReady", {
              what: t(`addShare.fail.what.${f.what}`),
            })}
            message={
              run.uuid === null ? null : (
                <FolderLink uuid={run.uuid} name={choices.name} />
              )
            }
            retryLabel={t("addShare.checkAgain")}
            onRetry={() => addFlowAction("checkAgain")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "unknown":
        return (
          <JobFailure
            title={t("addShare.fail.unknown", { step: stepLabel(f.step) })}
            message={t("addShare.fail.unknownBody")}
            retryLabel={t("addShare.checkAgain")}
            onRetry={() => addFlowAction("checkAgain")}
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
        stopLabel={t("addShare.fail.stopHere")}
        onApply={() => addFlowAction("applyToo")}
        onStop={() => addFlowAction("stop")}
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

  if (phase.kind === "done") {
    const smbAddresses =
      choices.smb === null
        ? null
        : shareAddresses(choices.hostname, choices.name);
    const linux =
      choices.nfs === null
        ? []
        : nfsAddresses(choices.hostname, choices.name, choices.nfsVersions);
    const rows: { key: string; label: string; text: string }[] = [
      ...(smbAddresses === null
        ? []
        : [
            {
              key: "windows",
              label: t("addShare.done.windows"),
              text: smbAddresses.windows,
            },
            {
              key: "mac",
              label: t("addShare.done.mac"),
              text: smbAddresses.mac,
            },
          ]),
      ...linux.map((a) => ({
        key: a.kind,
        label:
          a.kind === "v4"
            ? t("addShare.done.linuxV4")
            : t("addShare.done.linux"),
        text: a.text,
      })),
    ];
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="shared-folder" size={24} mark="create" state="done" />
          </span>
          {t("addShare.done.title", { name: inertBidi(choices.name) })}
        </h2>
        {rows.length === 0 ? (
          <p className="max-w-prose">{t("addShare.done.notShared")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="max-w-prose">{t("addShare.done.reach")}</p>
            <dl className="flex flex-col gap-2">
              {rows.map((row) => (
                <div key={row.key} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-sm text-muted-foreground">{row.label}</dt>
                  <dd className="flex min-w-0 items-center gap-1">
                    <Identifier className="min-w-0 [overflow-wrap:anywhere]">
                      {inertBidi(row.text)}
                    </Identifier>
                    <CopyButton
                      text={row.text}
                      label={t("addShare.done.copy", {
                        way: row.label,
                        folder: inertBidi(choices.name),
                      })}
                      copiedLabel={t("common.copied")}
                      selectedLabel={t("common.copySelected")}
                      size="icon-sm"
                    />
                  </dd>
                </div>
              ))}
            </dl>
            {smbAddresses === null ? null : (
              <p className="max-w-prose text-sm text-muted-foreground">
                {choices.smb !== null && choices.smb.guest !== "no"
                  ? t("addShare.done.guest")
                  : t("addShare.done.signIn")}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/storage/shared-folders/$folder"
            params={{ folder: phase.folder.uuid }}
            className={buttonClass({ variant: "primary", size: "lg" })}
            onClick={() => {
              clearAddDraft();
              clearAddFlow();
            }}
          >
            {t("addShare.done.open", { name: inertBidi(choices.name) })}
          </Link>
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("addShare.done.another")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "stopped" || phase.kind === "removed") {
    const made = phase.kind === "stopped" && run.uuid !== null;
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
          <p className="max-w-prose">{t("addShare.removed")}</p>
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
          {made && run.uuid !== null ? (
            <Link
              to="/storage/shared-folders/$folder"
              params={{ folder: run.uuid }}
              className={routerLinkClass}
            >
              {t("addShare.done.open", { name: inertBidi(choices.name) })}
            </Link>
          ) : null}
          <Link to="/storage/shared-folders" className={routerLinkClass}>
            {t("addShare.toList")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
        {t("addShare.run.heading", { name: inertBidi(choices.name) })}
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
          label={words.stepLabel(shownStep, choices)}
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
    </div>
  );
}

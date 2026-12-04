// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's run, in the form's rail (docs/design/redesign-add-storage.md 1.6; phase 5 file-systems
// design 6.6 to 6.8, 7.3): the steps with each state in words, the running or failed step's task (its
// running time and its output), the decision a failure needs with focus moved to it, the pause when
// other changes became pending (R10), and the end: the new storage ready, with "Share a folder on it"
// and "Open the file system", or where the run stopped. The run lives in memory for the session
// (flowRun.ts), so the rail shows it again when the reader comes back.
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  AlsoPendingNotice,
  AlsoPendingPrompt,
  Button,
  buttonClass,
  Icon,
  JobFailure,
  RunSteps,
  type RunStep,
  type RunStepState,
  type TaskStatus,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { shortDevice } from "../../filesystems/addStorageForm.ts";
import {
  flowAction,
  targetDevice,
  type Failure,
  type FlowRun,
} from "../../filesystems/flowRun.ts";
import { fsAddress, fsName, splitTags } from "../../filesystems/fsModel.ts";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { useFlowWords } from "../../hooks/useFlowWords.tsx";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { handOverFs } from "../../sharedFolders/sharesSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ModuleNames } from "../molecules/ModuleNames.tsx";
import { StepTask } from "../molecules/StepTask.tsx";
import { WipeBlockers } from "../molecules/WipeBlockers.tsx";

const STEP_STATE: Record<TaskStatus, RunStepState> = {
  waiting: "waiting",
  running: "running",
  succeeded: "done",
  failed: "failed",
  cancelled: "waiting",
};

const HEADING = "text-section text-foreground outline-hidden";

export function AddStorageRun({
  run,
  headingId,
  onBack,
  onAgain,
}: {
  run: FlowRun;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** "Choose another disk", "Choose again": back to the form, the device no longer chosen. */
  onBack: () => void;
  /** "Add more storage", "Start again": the run is forgotten and the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const words = useFlowWords();
  const fsWords = useFsWords();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const { phase, choices } = run;
  const multi = choices.kind === "multi";
  const busy = run.busy;

  // Focus follows the run: the decision a failure needs, or the rail's heading as the run starts
  // and when it ends.
  useEffect(() => {
    if (phase.kind === "failed" || phase.kind === "alsoPending") {
      decisionRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [phase.kind]);

  const stateWords: Record<RunStepState, string> = {
    waiting: t("addStorage.state.waiting"),
    running: t("addStorage.state.running"),
    done: t("addStorage.state.succeeded"),
    failed: t("addStorage.state.failed"),
  };
  const failedAt = phase.kind === "failed" ? phase.at : null;
  const steps: RunStep[] = run.steps.map((step) => ({
    id: step.id,
    label: words.stepLabel(step, choices),
    state: STEP_STATE[run.state[step.id]?.status ?? "waiting"],
  }));
  // The task of the step that runs, or that failed: its running time and its output.
  const shownTask = run.steps.find((step) => {
    const state = run.state[step.id];
    return (
      state?.taskId !== undefined &&
      (state.status === "running" || failedAt === step.id)
    );
  });
  const shownTaskId =
    shownTask === undefined ? undefined : run.state[shownTask.id]?.taskId;

  const serverMessage = (error: unknown) =>
    isRpcError(error)
      ? { label: t("app.serverMessage"), text: error.message }
      : undefined;
  const stop = {
    label: t("addStorage.stop"),
    onUndo: () => {
      flowAction("stop");
    },
  };
  const erasedNote = (erased: readonly string[]) =>
    multi && erased.length > 0 ? (
      <span className="block">
        {t("addStorage.multi.fail.someErased", {
          count: erased.length,
          erased: erased.join(", "),
        })}
      </span>
    ) : null;

  const failure = (f: Failure): ReactNode => {
    switch (f.kind) {
      case "blocked":
        return (
          <JobFailure
            title={t("addStorage.fail.blocked", { device: f.device })}
            message={
              f.blockers.length > 0 ? (
                <WipeBlockers blockers={f.blockers} />
              ) : (
                t("addStorage.fail.notOffered")
              )
            }
            retryLabel={t("addStorage.chooseOther")}
            onRetry={onBack}
          />
        );
      case "changed":
        return (
          <JobFailure
            title={t("addStorage.fail.changed", { device: f.device })}
            message={t("addStorage.fail.notOffered")}
            retryLabel={t("addStorage.chooseAgain")}
            onRetry={onBack}
          />
        );
      case "checkRead":
        return (
          <JobFailure
            title={t("addStorage.fail.checkRead", { device: f.device })}
            message={t("addStorage.stopped")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={stop}
            busy={busy === "retry" ? "retry" : undefined}
          />
        );
      case "erase":
        return (
          <JobFailure
            title={t("addStorage.fail.erase", { device: f.device })}
            message={
              <>
                {erasedNote(f.erased)}
                <span className="block">{t("addStorage.fail.mayBeEmpty")}</span>
              </>
            }
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={stop}
            busy={busy === "retry" ? "retry" : undefined}
          />
        );
      case "notCandidate":
        return (
          <JobFailure
            title={t("addStorage.fail.notCandidate", { device: f.device })}
            message={erasedNote(f.erased) ?? t("addStorage.stopped")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={stop}
            busy={busy === "retry" ? "retry" : undefined}
          />
        );
      case "create":
        return (
          <JobFailure
            title={t("addStorage.fail.create", { device: f.device })}
            message={
              <>
                {erasedNote(f.erased)}
                <span className="block">{t("addStorage.fail.noFs")}</span>
              </>
            }
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={stop}
            busy={busy === "retry" ? "retry" : undefined}
          />
        );
      case "notFound":
        return (
          <div className="flex flex-col gap-2">
            <JobFailure
              title={t("addStorage.fail.notFound")}
              message={t("addStorage.fail.listedFound")}
              retryLabel={t("addStorage.lookAgain")}
              onRetry={() => {
                flowAction("lookAgain");
              }}
              undo={stop}
              busy={busy === "lookAgain" ? "retry" : undefined}
            />
            <div>
              <Button
                variant="neutral"
                loading={busy === "rescan"}
                disabled={busy !== null && busy !== "rescan"}
                focusableWhenDisabled
                onClick={() => {
                  flowAction("rescan");
                }}
              >
                {t("addStorage.rescan")}
              </Button>
            </div>
          </div>
        );
      case "ambiguous":
        return (
          <JobFailure
            title={t("addStorage.fail.ambiguous", { device: f.device })}
            message={t("addStorage.fail.listedFound")}
            retryLabel={t("addStorage.stop")}
            onRetry={() => {
              flowAction("stop");
            }}
          />
        );
      case "setUp":
        return (
          <JobFailure
            title={t("addStorage.fail.setUp")}
            message={t("addStorage.fail.listedFound")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={stop}
            busy={busy === "retry" ? "retry" : undefined}
          />
        );
      case "mount":
        // R7: trying again first; the undo second (safe: the pre-flight held, so only this flow's
        // changes are pending).
        return (
          <JobFailure
            title={t("addStorage.fail.mount")}
            message={t("addStorage.fail.mountBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryMount")}
            onRetry={() => {
              flowAction("retry");
            }}
            undo={{
              label: t("addStorage.undoMount"),
              onUndo: () => {
                flowAction("undoMount");
              },
            }}
            busy={
              busy === "retry"
                ? "retry"
                : busy === "undoMount"
                  ? "undo"
                  : undefined
            }
          />
        );
      case "notMounted": {
        const address =
          run.found === null ? null : fsAddress({ ...run.found, status: 1 });
        return (
          <div className="flex flex-col gap-2">
            <JobFailure
              title={t("addStorage.fail.notMounted")}
              message={t("addStorage.stopped")}
              retryLabel={t("addStorage.checkAgain")}
              onRetry={() => {
                flowAction("retry");
              }}
              undo={stop}
              busy={busy === "retry" ? "retry" : undefined}
            />
            {address === null ? null : (
              <p>
                <Link
                  to="/storage/filesystems/$fs"
                  params={{ fs: address }}
                  className={routerLinkClass}
                >
                  {t("addStorage.openFs")}
                </Link>
              </p>
            )}
          </div>
        );
      }
      case "otherModules":
        return (
          <JobFailure
            title={
              f.modules.length > 0 ? (
                <Trans
                  i18nKey="addStorage.fail.otherModules"
                  components={{ modules: <ModuleNames ids={f.modules} /> }}
                />
              ) : (
                t("addStorage.fail.otherModulesUnknown")
              )
            }
            message={t("addStorage.fail.mountBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryApply")}
            onRetry={() => {
              flowAction("retryApply");
            }}
            undo={{
              label: t("addStorage.continueAnyway"),
              onUndo: () => {
                flowAction("continue");
              },
            }}
            busy={
              busy === "retryApply"
                ? "retry"
                : busy === "continue"
                  ? "undo"
                  : undefined
            }
          />
        );
    }
  };

  if (phase.kind === "done") {
    const row = phase.row;
    const address = fsAddress(row);
    const tags = splitTags(row.comment);
    const free = parseByteCount(row.available);
    const name =
      tags.length > 0
        ? `${fsWords.nameOf(fsName(row))} (${tags.join(", ")})`
        : fsWords.nameOf(fsName(row));
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="file-system" size={24} mark="create" state="done" />
          </span>
          {t("addStorage.doneTitle")}
        </h2>
        <p className="max-w-prose">
          {free === null
            ? t("addStorage.doneBodyNoSize", { name })
            : t("addStorage.doneBody", { name, size: formatBytes(free) })}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/storage/shared-folders/add"
            className={buttonClass({ variant: "primary", size: "lg" })}
            onClick={() => {
              handOverFs(row.devicefile);
            }}
          >
            {t("addStorage.handover.button")}
          </Link>
          {address === null ? null : (
            <Link
              to="/storage/filesystems/$fs"
              params={{ fs: address }}
              className={buttonClass({ variant: "neutral", size: "lg" })}
            >
              {t("addStorage.openFs")}
            </Link>
          )}
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("addStorage.again")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "stopped" || phase.kind === "undone") {
    const afterCreate =
      run.state.create?.status === "succeeded" &&
      run.state.mount?.status !== "succeeded";
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
          {t("addStorage.endedTitle")}
        </h2>
        <RunSteps
          aria-label={t("addStorage.steps")}
          stateWords={stateWords}
          steps={steps}
        />
        {phase.kind === "undone" ? (
          <p className="max-w-prose">{t("addStorage.undone")}</p>
        ) : (
          <p className="max-w-prose">
            <span className="block">{t("addStorage.stopped")}</span>
            {afterCreate ? (
              <span className="block">{t("addStorage.fail.listedFound")}</span>
            ) : null}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="neutral" onClick={onAgain}>
            {t("addStorage.startAgain")}
          </Button>
          <Link to="/storage/filesystems" className={routerLinkClass}>
            {t("addStorage.toList")}
          </Link>
        </div>
      </div>
    );
  }

  const [first] = choices.targets;
  let decision: ReactNode = null;
  if (phase.kind === "failed") {
    decision = failure(phase.failure);
  } else if (phase.kind === "alsoPending") {
    decision = (
      <AlsoPendingPrompt
        title={t("addStorage.alsoTitle")}
        applyLabel={t("addStorage.applyToo")}
        stopLabel={t("addStorage.stop")}
        onApply={() => {
          flowAction("applyToo");
        }}
        onStop={() => {
          flowAction("stop");
        }}
        busy={busy === "applyToo" ? "apply" : undefined}
      >
        <AlsoPendingNotice>
          <Trans
            i18nKey="addStorage.alsoBody"
            components={{ list: <ModuleNames ids={phase.others} /> }}
          />
        </AlsoPendingNotice>
      </AlsoPendingPrompt>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
        {multi
          ? t("addStorage.run.headingSeveral", {
              count: choices.targets.length,
            })
          : t("addStorage.run.heading", {
              device:
                first === undefined ? "" : shortDevice(targetDevice(first)),
            })}
      </h2>
      <RunSteps
        aria-label={t("addStorage.steps")}
        stateWords={stateWords}
        steps={steps}
        ring="accent"
      />
      {shownTask !== undefined && shownTaskId !== undefined ? (
        <StepTask
          taskId={shownTaskId}
          label={words.stepLabel(shownTask, choices)}
          failed={failedAt === shownTask.id && shownTask.kind !== "mount"}
        />
      ) : null}
      {decision ? (
        <div ref={decisionRef} tabIndex={-1} className="outline-hidden">
          {decision}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("addStorage.run.canLeave")}
        </p>
      )}
    </div>
  );
}

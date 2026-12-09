// SPDX-License-Identifier: GPL-3.0-or-later
// A RAID flow's run, in the form's rail (docs/design/redesign-raid.md 4.2, 5; phase 5 RAID design 3.4
// to 3.7, 4.5 to 4.7): the steps with each state in words, the running one numbered in the accent,
// the running or failed step's task (its running time and output), the decision a failure needs with
// focus moved to it, the pause when other changes became pending (R10), and the end. Creating ends
// with "The array is ready", its size and how far its first synchronisation is, then "Share a folder
// on it" and "Open the array"; adding a disk ends with what started. A failed checkpoint offers "Try
// again", never "Undo": the array already exists on the disks (D12). The run lives in memory for the
// session (raidRun.ts), so the rail shows it again when the reader comes back.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  AlsoPendingNotice,
  AlsoPendingPrompt,
  Button,
  buttonClass,
  Icon,
  JobFailure,
  ProgressBar,
  RunSteps,
  type RunStep,
  type RunStepState,
  type TaskStatus,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { useRaidFormWords } from "../../hooks/useRaidFormWords.tsx";
import { useRaidStepLabel } from "../../hooks/useRaidStepLabel.ts";
import { useArrayView } from "../../hooks/useRaidView.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import { bytesOf } from "../../raid/raidChoices.ts";
import { shortName } from "../../raid/raidForm.ts";
import {
  arrayAddress,
  levelKey,
  usableSize,
  type StateKind,
} from "../../raid/raidModel.ts";
import {
  raidFlowAction,
  targetDevice,
  type Failure,
  type RaidRun,
} from "../../raid/raidRun.ts";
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

const SYNCING: ReadonlySet<StateKind> = new Set([
  "resyncing",
  "resyncPending",
  "resyncDelayed",
]);

/** How far the new array's first synchronisation is, read as its page reads it (0.5's one poll). */
function FirstSync({ address }: { address: string }) {
  const { t } = useTranslation();
  const words = useRaidWords();
  const { view } = useArrayView(address);
  if (view === null || !SYNCING.has(view.state.kind)) {
    return null;
  }
  const progress = view.state.progress;
  return (
    <ProgressBar
      label={t("raidCreate.done.syncing")}
      value={progress?.percent ?? null}
      valueText={t("raidCreate.done.meanwhile", {
        progress: words.progressText(progress),
      })}
    />
  );
}

export function RaidRunView({
  run,
  headingId,
  onBack,
  onAgain,
}: {
  run: RaidRun;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** "Change choices": back to the form, the disks read again. */
  onBack: () => void;
  /** "Start again", "Create another array": the run is forgotten and the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const formWords = useRaidFormWords();
  const stepLabel = useRaidStepLabel();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const { phase, choices, busy } = run;
  const arrayDevice =
    run.array?.devicefile ??
    (choices.kind === "add" ? choices.array.devicefile : "");
  const name = shortName(arrayDevice);
  const address = run.array === null ? null : arrayAddress(run.array);

  // Focus follows the run: the decision a failure needs, or the rail's heading as the run starts and
  // when it ends.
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
    label: stepLabel(step, run),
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
      raidFlowAction("stop");
    },
  };
  const retry = () => {
    raidFlowAction("retry");
  };
  const retryBusy = busy === "retry" ? ("retry" as const) : undefined;

  const failure = (f: Failure): ReactNode => {
    switch (f.kind) {
      case "blocked":
        return (
          <JobFailure
            title={t("addStorage.fail.blocked", { device: f.device })}
            message={
              f.reason?.kind === "blocked" ? (
                <WipeBlockers blockers={f.reason.blockers} />
              ) : f.reason?.kind === "usb" ? (
                t("raidCreate.cannotUsb")
              ) : f.reason?.kind === "small" ? (
                t("raidAdd.cannotSmall", { size: formatBytes(f.reason.min) })
              ) : (
                t("addStorage.fail.notOffered")
              )
            }
            retryLabel={t("addStorage.back")}
            onRetry={onBack}
          />
        );
      case "changed":
        return (
          <JobFailure
            title={t("addStorage.fail.changed", { device: f.device })}
            message={t("addStorage.fail.notOffered")}
            retryLabel={t("addStorage.back")}
            onRetry={onBack}
          />
        );
      case "arrayChanged":
        return (
          <JobFailure
            title={t("raidAdd.fail.arrayChanged", { array: arrayDevice })}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.back")}
            onRetry={onBack}
          />
        );
      case "checkRead":
        return (
          <JobFailure
            title={t("raidCreate.fail.checkRead")}
            message={t("addStorage.stopped")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "erase":
        return (
          <JobFailure
            title={t("addStorage.fail.erase", { device: f.device })}
            message={
              f.erased.length > 0
                ? t("addStorage.multi.fail.someErased", {
                    count: f.erased.length,
                    erased: f.erased.join(", "),
                  })
                : t("addStorage.fail.mayBeEmpty")
            }
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notCandidate":
        return (
          <JobFailure
            title={t("raidCreate.fail.notCandidate", { device: f.device })}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "create":
        return (
          <JobFailure
            title={t("raidCreate.fail.create")}
            message={t("raidCreate.fail.createParts")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notFound":
        return (
          <JobFailure
            title={t("raidCreate.fail.notFound")}
            message={t("raidCreate.fail.listedLater")}
            retryLabel={t("addStorage.lookAgain")}
            onRetry={() => {
              raidFlowAction("lookAgain");
            }}
            undo={stop}
            busy={busy === "lookAgain" ? "retry" : undefined}
          />
        );
      case "fsCandidate":
      case "fsCreate":
        return (
          <JobFailure
            title={
              f.kind === "fsCandidate"
                ? t("raidCreate.fail.fsCandidate")
                : t("raidCreate.fail.fsCreate")
            }
            message={t("raidCreate.fail.arrayStays")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "clear":
        // Stop, with the server's words: nothing else was erased (owner, 2026-11-22).
        return (
          <JobFailure
            title={t("raidCreate.fail.clear")}
            message={t("raidCreate.fail.clearBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.stop")}
            onRetry={() => {
              raidFlowAction("stop");
            }}
          />
        );
      case "fsNotFound":
        return (
          <JobFailure
            title={t("addStorage.fail.notFound")}
            message={t("addStorage.fail.listedFound")}
            retryLabel={t("addStorage.lookAgain")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "fsSetUp":
        return (
          <JobFailure
            title={t("addStorage.fail.setUp")}
            message={t("addStorage.fail.listedFound")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "add":
        return (
          <JobFailure
            title={t("raidAdd.fail.add", {
              device: f.device,
              array: arrayDevice,
            })}
            message={t("raidAdd.fail.addBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "spareOnly":
        // No retry: the server would add the disk again first, and fail (4.7).
        return (
          <JobFailure
            title={t("raidAdd.fail.spareOnly", { device: f.device })}
            message={t("raidAdd.fail.spareStays")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.stop")}
            onRetry={() => {
              raidFlowAction("stop");
            }}
          />
        );
      case "notReported":
        return (
          <JobFailure
            title={t("raidAdd.fail.notReported")}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "takeOut":
        return (
          <JobFailure
            title={t("raidAdd.fail.takeOut")}
            message={t("raidAdd.fail.takeOutLater")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={retry}
            undo={{
              label: t("addStorage.continueAnyway"),
              onUndo: () => {
                raidFlowAction("continue");
              },
            }}
            busy={retryBusy ?? (busy === "continue" ? "undo" : undefined)}
          />
        );
      case "save":
        return (
          <JobFailure
            title={
              choices.kind === "create" && choices.forFiles
                ? t("raidCreate.fail.saveAndMount")
                : t("raidCreate.fail.save")
            }
            message={t("raidCreate.fail.saveBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("common.tryAgain")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notVerified":
        return (
          <JobFailure
            title={t("raidCreate.fail.notVerified")}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={retry}
            undo={stop}
            busy={retryBusy}
          />
        );
    }
  };

  const openArray = (primary: boolean) =>
    address === null ? null : (
      <Link
        to="/storage/md/$array"
        params={{ array: address }}
        className={buttonClass({
          variant: primary ? "primary" : "neutral",
          size: "lg",
        })}
      >
        {t("raidCreate.done.open")}
      </Link>
    );

  if (phase.kind === "done" && choices.kind === "create") {
    const sizes = choices.targets.map((x) => bytesOf(x.disk.size));
    const bytes =
      run.array === null ? null : (parseByteCount(run.array.size) ?? null);
    const size = formatBytes(
      bytes ?? usableSize(levelKey(choices.level), sizes),
    );
    const fs = run.fsRow;
    const values = { name, noun: formWords.levelNoun(choices.level), size };
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="raid-array" size={24} mark="create" state="done" />
          </span>
          {t("raidCreate.done.title")}
        </h2>
        <p className="max-w-prose">
          {choices.forFiles
            ? t("raidCreate.done.body", values)
            : t("raidCreate.done.bodyEmpty", values)}
          {choices.level === "stripe"
            ? ` ${t("raidCreate.done.stripe")}`
            : null}
        </p>
        {address === null || choices.level === "stripe" ? null : (
          <FirstSync address={address} />
        )}
        <div className="flex flex-wrap gap-2.5">
          {fs === null ? null : (
            <Link
              to="/storage/shared-folders/add"
              className={buttonClass({ variant: "primary", size: "lg" })}
              onClick={() => {
                handOverFs(fs.devicefile);
              }}
            >
              {t("addStorage.handover.button")}
            </Link>
          )}
          {openArray(fs === null)}
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("raidCreate.again")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "done" && choices.kind === "add") {
    const device = choices.targets.map(targetDevice).join(", ");
    const grown =
      choices.estimate === null ? "" : formatBytes(choices.estimate);
    const taken = choices.takeOut;
    const title =
      choices.purpose === "replace"
        ? t("raidAdd.done.replaceTitle")
        : choices.purpose === "spare"
          ? t("raidAdd.done.spareTitle", { device, array: arrayDevice })
          : t("raidAdd.done.biggerTitle");
    const body =
      choices.purpose === "replace"
        ? t("raidAdd.done.replaceBody", { device })
        : choices.purpose === "spare"
          ? t("raidAdd.done.spareBody")
          : t("raidAdd.done.biggerBody", { array: arrayDevice, new: grown });
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className={`${HEADING} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="raid-array" size={24} state="done" />
          </span>
          {title}
        </h2>
        <p className="max-w-prose">
          <span className="block">{body}</span>
          {taken !== null && run.state.takeOut?.status === "succeeded" ? (
            <span className="block">
              {t("raidAdd.done.disconnect", {
                device: taken.device,
                model: taken.model,
                serial: taken.serial,
              })}
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2.5">{openArray(true)}</div>
      </div>
    );
  }

  if (phase.kind === "stopped") {
    const exists = run.array !== null && choices.kind === "create";
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
          {choices.kind === "create"
            ? t("raidCreate.endedTitle")
            : t("raidAdd.endedTitle")}
        </h2>
        <RunSteps
          aria-label={t("addStorage.steps")}
          stateWords={stateWords}
          steps={steps}
        />
        <p className="max-w-prose">
          <span className="block">{t("addStorage.stopped")}</span>
          {exists ? (
            <span className="block">{t("raidCreate.fail.arrayStays")}</span>
          ) : null}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="neutral" onClick={onAgain}>
            {t("addStorage.startAgain")}
          </Button>
          {address === null ? null : (
            <Link
              to="/storage/md/$array"
              params={{ array: address }}
              className={routerLinkClass}
            >
              {t("raidCreate.openArray", { device: arrayDevice })}
            </Link>
          )}
          <Link to="/storage/md" className={routerLinkClass}>
            {t("raidCreate.toList")}
          </Link>
        </div>
      </div>
    );
  }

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
          raidFlowAction("applyToo");
        }}
        onStop={() => {
          raidFlowAction("stop");
        }}
        busy={busy === "applyToo" ? "apply" : undefined}
      >
        <AlsoPendingNotice>
          <Trans
            i18nKey="raidCreate.alsoBody"
            components={{ list: <ModuleNames ids={phase.others} /> }}
          />
        </AlsoPendingNotice>
      </AlsoPendingPrompt>
    );
  }

  const [first] = choices.targets;
  const heading =
    choices.kind === "create"
      ? t("raidCreate.run.heading", { count: choices.targets.length })
      : choices.targets.length > 1
        ? t("raidAdd.run.headingSeveral", {
            count: choices.targets.length,
            name,
          })
        : t("raidAdd.run.heading", {
            device: first === undefined ? "" : shortName(targetDevice(first)),
            name,
          });

  return (
    <div className="flex flex-col gap-4">
      <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
        {heading}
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
          label={stepLabel(shownTask, run)}
          failed={failedAt === shownTask.id && shownTask.kind !== "save"}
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

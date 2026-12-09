// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS flow's run, in the form's rail (docs/design/redesign-zfs.md 4.2, 6, 7; phase 5 ZFS design 3.4
// to 3.7, 4.2, 7.2): the steps with each state in words, the running one numbered in the accent, the
// running or failed step's task (its running time and output), the decision a failure needs with
// focus moved to it, the pause when other changes became pending (R10), and the end. Creating ends
// with "pool1 is ready" and its space, then "Share a folder on it" (or, with no file system, "Add a
// file system") and "Open the pool"; adding a file system ends with "Share a folder on it" and "Open
// the file system"; replacing a disk ends with the rebuild started, "Open pool tank" and what to do
// with the old disk. A failed checkpoint offers "Try again", never "Undo": the pool already exists on
// its disks. A refused create may have changed the disks (observed), so it sends the reader back to
// choose again, which reads the disks again. The run lives in memory for the session (zfsRun.ts), so
// the rail shows it again when the reader comes back.
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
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
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { handOverFs } from "../../sharedFolders/sharesSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { deviceOf } from "../../zfs/zfsChoices.ts";
import { shortName } from "../../zfs/zfsForm.ts";
import { createProtection, isFsAddress } from "../../zfs/zfsModel.ts";
import {
  fsPathOf,
  poolOfRun,
  targetDevice,
  zfsFlowAction,
  type Failure,
  type PlanStep,
  type ZfsRun,
} from "../../zfs/zfsRun.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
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
const ACTIONS = "flex flex-wrap gap-2.5";

function useStepLabel() {
  const { t } = useTranslation();
  return (step: PlanStep, run: ZfsRun): string => {
    const { choices } = run;
    switch (step.kind) {
      case "check":
        return choices.kind === "create"
          ? t("zfsCreate.step.check")
          : choices.kind === "addFs"
            ? t("zfsFsAdd.step.check")
            : t("zfsReplace.step.check");
      case "erase":
        return t("addStorage.step.erase", { device: step.device ?? "" });
      case "create":
        return t("zfsCreate.step.create");
      case "find":
        return t("zfsCreate.step.find");
      case "fs":
        return choices.kind === "create"
          ? t("zfsCreate.step.fs", { name: choices.fs ?? "" })
          : t("zfsFsAdd.step.make");
      case "limit":
        return t("zfsFsAdd.step.limit");
      case "replace":
        return choices.kind === "replace"
          ? t("zfsReplace.step.replace", {
              device: targetDevice(choices.target),
            })
          : "";
      case "save":
        return choices.kind === "create"
          ? t("zfsCreate.step.save")
          : t("zfsFsAdd.step.save");
      case "verify":
        return choices.kind === "replace"
          ? t("zfsReplace.step.verify")
          : t("zfsCreate.step.verify");
    }
  };
}

/** The disk a replace run takes out: "sdb", by its device on this NAS, else ZFS's name for it. */
const oldName = (run: ZfsRun): string =>
  run.choices.kind !== "replace"
    ? ""
    : shortName(
        run.choices.oldDisk?.canonicaldevicefile ??
          deviceOf(run.choices.old, undefined),
      );

export function ZfsRunView({
  run,
  headingId,
  onBack,
  onAgain,
}: {
  run: ZfsRun;
  /** The rail's heading, the target of the form's skip link. */
  headingId: string;
  /** "Change choices": back to the form, the disks read again. */
  onBack: () => void;
  /** "Start again", "Create another pool": the run is forgotten and the form opens fresh. */
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const formWords = useZfsFormWords();
  const stepLabel = useStepLabel();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const decisionRef = useRef<HTMLDivElement>(null);
  const { phase, choices, busy } = run;
  const pool = poolOfRun(choices);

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
      zfsFlowAction("stop");
    },
  };
  const retryBusy = busy === "retry" ? ("retry" as const) : undefined;
  const backToForm = onBack;
  const back = t("zfsCreate.changeChoices");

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
                t("zfsCreate.cannot.usb")
              ) : f.reason?.kind === "small" ? (
                t("zfsCreate.cannot.small", { size: formatBytes(f.reason.min) })
              ) : f.reason?.kind === "noId" ? (
                t("zfsCreate.cannot.noId")
              ) : (
                t("addStorage.fail.notOffered")
              )
            }
            retryLabel={back}
            onRetry={backToForm}
          />
        );
      case "changed":
        return (
          <JobFailure
            title={t("addStorage.fail.changed", { device: f.device })}
            message={t("addStorage.fail.notOffered")}
            retryLabel={back}
            onRetry={backToForm}
          />
        );
      case "nameTaken":
        return (
          <JobFailure
            title={t("zfsCreate.fail.nameTaken", { pool })}
            message={t("addStorage.stopped")}
            retryLabel={back}
            onRetry={backToForm}
          />
        );
      case "fsTaken": {
        const path = fsPathOf(choices) ?? "";
        const name = path.slice(pool.length + 1);
        return (
          <JobFailure
            title={t("zfsCreate.fail.fsTaken", { name, pool })}
            message={
              choices.kind === "create"
                ? t("zfsCreate.fail.poolStays")
                : t("addStorage.stopped")
            }
            retryLabel={
              choices.kind === "create" ? t("zfsCreate.fail.goOnPool") : back
            }
            onRetry={() =>
              choices.kind === "create"
                ? zfsFlowAction("goOnWithoutFs")
                : backToForm()
            }
            undo={choices.kind === "create" ? stop : undefined}
            busy={busy === "goOnWithoutFs" ? "retry" : undefined}
          />
        );
      }
      case "poolChanged":
        return (
          <JobFailure
            title={t("zfsReplace.fail.changed")}
            message={t("addStorage.stopped")}
            retryLabel={back}
            onRetry={backToForm}
          />
        );
      case "poolRefused":
        return (
          <JobFailure
            title={t("zfsFsAdd.fail.check")}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.stop")}
            onRetry={() => zfsFlowAction("stop")}
          />
        );
      case "checkRead":
        return (
          <JobFailure
            title={
              choices.kind === "replace"
                ? t("zfsReplace.fail.checkRead")
                : t("zfsCreate.fail.checkRead")
            }
            message={t("addStorage.stopped")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => zfsFlowAction("retry")}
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
            onRetry={() => zfsFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notCandidate":
        return (
          <JobFailure
            title={
              choices.kind === "replace"
                ? t("zfsReplace.fail.notCandidate", { device: f.device })
                : t("zfsCreate.fail.notCandidate", { device: f.device })
            }
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={() => zfsFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "create":
        // A refused create may have written a partition table to the disks (observed): choose again,
        // which reads the disks again; they then show under Erase and reuse.
        return (
          <JobFailure
            title={t("zfsCreate.fail.create")}
            message={t("zfsCreate.fail.createParts")}
            serverMessage={serverMessage(f.error)}
            retryLabel={back}
            onRetry={backToForm}
            undo={stop}
          />
        );
      case "notFound":
        return (
          <JobFailure
            title={t("zfsCreate.fail.notFound")}
            message={t("zfsCreate.fail.listedLater")}
            retryLabel={t("addStorage.lookAgain")}
            onRetry={() => zfsFlowAction("lookAgain")}
            undo={stop}
            busy={busy === "lookAgain" ? "retry" : undefined}
          />
        );
      case "fs":
      case "fsNotListed": {
        const path = fsPathOf(choices) ?? "";
        const name = path.slice(pool.length + 1);
        return (
          <JobFailure
            title={
              f.kind === "fs"
                ? t("zfsCreate.fail.fs", { name })
                : t("zfsCreate.fail.fsNotListed", { name })
            }
            message={
              choices.kind === "create"
                ? t("zfsCreate.fail.poolStays")
                : t("addStorage.stopped")
            }
            serverMessage={f.kind === "fs" ? serverMessage(f.error) : undefined}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => zfsFlowAction("retry")}
            undo={
              choices.kind === "create"
                ? {
                    label: t("zfsCreate.fail.goOnPool"),
                    onUndo: () => zfsFlowAction("goOnWithoutFs"),
                  }
                : stop
            }
            busy={retryBusy ?? (busy === "goOnWithoutFs" ? "undo" : undefined)}
          />
        );
      }
      case "limit":
        return (
          <JobFailure
            title={t("zfsFsAdd.fail.limit")}
            message={t("addStorage.stopped")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => zfsFlowAction("retry")}
            undo={{
              label: t("zfsFsAdd.fail.goOn"),
              onUndo: () => zfsFlowAction("goOnWithoutLimit"),
            }}
            busy={
              retryBusy ?? (busy === "goOnWithoutLimit" ? "undo" : undefined)
            }
          />
        );
      case "replace":
        return (
          <JobFailure
            title={t("zfsReplace.fail.replace")}
            message={
              choices.kind === "replace" && choices.target.group === "reuse"
                ? t("zfsReplace.fail.erased", {
                    device: targetDevice(choices.target),
                  })
                : t("addStorage.stopped")
            }
            serverMessage={serverMessage(f.error)}
            retryLabel={t("addStorage.tryStep")}
            onRetry={() => zfsFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notSeen":
        return (
          <JobFailure
            title={t("zfsReplace.fail.notSeen")}
            message={t("addStorage.stopped")}
            retryLabel={t("addStorage.lookAgain")}
            onRetry={() => zfsFlowAction("lookAgain")}
            undo={stop}
            busy={busy === "lookAgain" ? "retry" : undefined}
          />
        );
      case "save":
        return (
          <JobFailure
            title={
              choices.kind === "create"
                ? t("zfsCreate.fail.save")
                : t("zfsFsAdd.fail.save")
            }
            message={t("zfsCreate.fail.saveBody")}
            serverMessage={serverMessage(f.error)}
            retryLabel={t("common.tryAgain")}
            onRetry={() => zfsFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
      case "notMounted":
        return (
          <JobFailure
            title={t("zfsCreate.fail.notMounted", { name: f.name })}
            message={t("zfsCreate.fail.notMountedBody")}
            retryLabel={t("addStorage.checkAgain")}
            onRetry={() => zfsFlowAction("retry")}
            undo={stop}
            busy={retryBusy}
          />
        );
    }
  };

  const fsPath = fsPathOf(choices);
  const poolButton = (primary: boolean, label: string) => (
    <Link
      to="/storage/zfs/pools/$pool"
      params={{ pool }}
      className={buttonClass({
        variant: primary ? "primary" : "neutral",
        size: "lg",
      })}
    >
      {label}
    </Link>
  );
  const shareButton =
    run.omvRow === null ? null : (
      <Link
        to="/storage/shared-folders/add"
        className={buttonClass({ variant: "primary", size: "lg" })}
        onClick={() => {
          if (run.omvRow !== null) {
            handOverFs(run.omvRow.devicefile);
          }
        }}
      >
        {t("addStorage.handover.button")}
      </Link>
    );
  const doneHeading = (icon: ReactNode, title: string) => (
    <h2
      ref={headingRef}
      id={headingId}
      tabIndex={-1}
      className={`${HEADING} flex items-center gap-2.5`}
    >
      <span aria-hidden="true" className="flex shrink-0 text-ok-label">
        {icon}
      </span>
      {title}
    </h2>
  );

  if (phase.kind === "done" && choices.kind === "create") {
    const count = choices.targets.length;
    const size = formatBytes(
      run.root === null ? choices.usable : run.root.used + run.root.available,
    );
    const noun = formWords.layoutNoun(choices.layout);
    const protection = words.protectionText(
      createProtection(choices.layout, count),
    );
    const values = { name: pool, noun, size, protection };
    const body =
      choices.layout === "basic"
        ? count === 1
          ? t("zfsCreate.done.bodyOne", values)
          : t("zfsCreate.done.bodyStripe", values)
        : choices.layout === "mirror"
          ? t("zfsCreate.done.bodyA", values)
          : t("zfsCreate.done.bodyWith", values);
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {doneHeading(
          <Icon name="zfs-pool" size={24} mark="create" state="done" />,
          t("zfsCreate.done.title", { name: pool }),
        )}
        <p className="max-w-prose">{body}</p>
        <p className="max-w-prose">
          {run.fsRow !== null && fsPath !== null ? (
            <Trans
              i18nKey="zfsCreate.done.fs"
              values={{ size: formatBytes(run.fsRow.available) }}
              components={{ fs: <IdentifierText value={fsPath} /> }}
            />
          ) : (
            t("zfsCreate.done.empty")
          )}
        </p>
        <div className={ACTIONS}>
          {choices.fs === null ? (
            <Link
              to="/storage/zfs/pools/$pool/add"
              params={{ pool }}
              className={buttonClass({ variant: "primary", size: "lg" })}
            >
              {t("zfsCreate.addFs")}
            </Link>
          ) : (
            shareButton
          )}
          {poolButton(
            choices.fs !== null && shareButton === null,
            t("zfsCreate.done.open"),
          )}
        </div>
        <div>
          <Button variant="plain" size="sm" onClick={onAgain}>
            {t("zfsCreate.again")}
          </Button>
        </div>
      </div>
    );
  }

  if (phase.kind === "done" && choices.kind === "addFs") {
    const path = fsPath ?? "";
    const free = formatBytes(run.fsRow?.available ?? 0);
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {doneHeading(
          <Icon name="file-system" size={24} mark="create" state="done" />,
          t("zfsFsAdd.doneTitle", { path }),
        )}
        <p className="max-w-prose">
          {choices.limit === null
            ? t("zfsFsAdd.doneBody", { free, pool })
            : t("zfsFsAdd.doneBodyLimit", {
                size: `${choices.limit.amount} ${choices.limit.unit === "G" ? t("format.gib") : t("format.tib")}`,
              })}
        </p>
        <div className={ACTIONS}>
          {shareButton}
          {run.fsRow !== null && isFsAddress(path) ? (
            <Link
              to="/storage/zfs/fs/$"
              params={{ _splat: path }}
              className={buttonClass({
                variant: shareButton === null ? "primary" : "neutral",
                size: "lg",
              })}
            >
              {t("zfsFsAdd.openFs")}
            </Link>
          ) : (
            poolButton(shareButton === null, t("zfsCreate.openPool", { pool }))
          )}
        </div>
      </div>
    );
  }

  if (phase.kind === "done" && choices.kind === "replace") {
    const device = shortName(targetDevice(choices.target));
    const old = choices.oldDisk;
    const working =
      choices.old.role === "working" || choices.old.role === "workingErrors";
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {doneHeading(
          <Icon name="zfs-pool" size={24} state="done" />,
          t("zfsReplace.doneTitle", { device }),
        )}
        <p className="max-w-prose">{t("zfsReplace.doneBody")}</p>
        {working && old !== null ? (
          <p className="max-w-prose">
            <Trans
              i18nKey="zfsReplace.doneOld"
              values={{ model: old.model.trim() }}
              components={{
                old: <IdentifierText value={old.canonicaldevicefile} />,
                serial: <IdentifierText value={old.serialnumber.trim()} />,
              }}
            />{" "}
            {t("zfsReplace.doneOldKept")} {t("zfsReplace.wipeAdvice")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {poolButton(true, t("zfsReplace.openPool", { pool }))}
          {old === null ? null : (
            <Link
              to="/storage/disks/$disk"
              params={{ disk: old.devicename }}
              className={routerLinkClass}
            >
              {t("zfsReplace.openOld", { device: old.canonicaldevicefile })}
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (phase.kind === "stopped") {
    const exists = choices.kind !== "create" || run.created;
    return (
      <div className="flex flex-col gap-4">
        <h2 ref={headingRef} id={headingId} tabIndex={-1} className={HEADING}>
          {choices.kind === "create"
            ? t("zfsCreate.endedTitle")
            : choices.kind === "addFs"
              ? t("zfsFsAdd.endedTitle")
              : t("zfsReplace.endedTitle")}
        </h2>
        <RunSteps
          aria-label={t("addStorage.steps")}
          stateWords={stateWords}
          steps={steps}
        />
        <p className="max-w-prose">
          <span className="block">{t("addStorage.stopped")}</span>
          {choices.kind === "create" && run.created ? (
            <span className="block">{t("zfsCreate.backingOut")}</span>
          ) : null}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="neutral" onClick={onAgain}>
            {t("addStorage.startAgain")}
          </Button>
          {exists ? (
            <Link
              to="/storage/zfs/pools/$pool"
              params={{ pool }}
              className={routerLinkClass}
            >
              {t("zfsCreate.openPool", { pool })}
            </Link>
          ) : null}
          <Link to="/storage/zfs" className={routerLinkClass}>
            {t("zfsCreate.toList")}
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
          zfsFlowAction("applyToo");
        }}
        onStop={() => {
          zfsFlowAction("stop");
        }}
        busy={busy === "applyToo" ? "apply" : undefined}
      >
        <AlsoPendingNotice>
          <Trans
            i18nKey="zfsCreate.alsoBody"
            components={{ list: <ModuleNames ids={phase.others} /> }}
          />
        </AlsoPendingNotice>
      </AlsoPendingPrompt>
    );
  }

  const heading =
    choices.kind === "create"
      ? t("zfsCreate.run.heading", {
          name: pool,
          count: choices.targets.length,
        })
      : choices.kind === "addFs"
        ? t("zfsFsAdd.run.heading", { path: fsPath ?? "" })
        : t("zfsReplace.run.heading", {
            old: oldName(run),
            device: shortName(targetDevice(choices.target)),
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

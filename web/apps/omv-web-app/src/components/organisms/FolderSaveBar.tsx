// SPDX-License-Identifier: GPL-3.0-or-later
// The one save bar of a shared folder's page (redesign-shares 3.7, 7.1; rethink 3.11): sticky at the
// foot of the page while anything on it is changed. It counts every change and names them in one
// sentence ("3 changes not saved. Access for alex and sam; Windows and Mac sharing turned on."), with
// Discard and "Save 3 changes". While it saves, each write is a line with its state; a failure stops
// there, says what was saved as Saved, shows the server's words, and "Try again" starts at the write
// that failed. What stops the save before it starts (7.3's "Choose who can open Photos first.", a field
// that is not valid, a change made elsewhere) is an error summary whose links move to the place.
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  ErrorSummary,
  RunSteps,
  ServerMessage,
} from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { StepRefused } from "../../hooks/useFolderSave.ts";
import type { SaveFlow } from "../../hooks/useFolderSaveFlow.ts";
import { useFolderSaveWords } from "../../hooks/useFolderSaveWords.ts";
import type {
  DraftProblem,
  FolderChanges,
  NfsNewEntry,
  SaveRefusal,
  SmbChoice,
} from "../../sharedFolders/folderDraft.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";

/** Where each problem is on the page, for the summary's links. */
export interface SaveBarTargets {
  who: string;
  smb: string;
  nfs: string;
  description: string;
}

function ProblemWords({
  problem,
  folder,
}: {
  problem: DraftProblem;
  folder: string;
}): ReactNode {
  const { t } = useTranslation();
  switch (problem.kind) {
    case "description":
      return t("sharedFolder.description.tooLong");
    case "nobody":
      return t("sharedFolder.page.save.nobody", {
        folder: isolateName(folder),
      });
    case "hostTooLong":
      return (
        <Trans
          i18nKey="folderSmb.form.hostTooLong"
          values={{ count: problem.length }}
          components={{
            host: <IdentifierText value={inertBidi(problem.host)} />,
          }}
        />
      );
    case "recycleDays":
      return t("folderSmb.form.recycleDaysErr");
    case "nfsAddress":
      return t("folderNfs.err.address");
    case "nfsHome":
      return t("sharedFolder.page.save.nfsHome");
    case "nfsDuplicate":
      return (
        <Trans
          i18nKey="folderNfs.err.duplicate"
          components={{
            client: <IdentifierText value={inertBidi(problem.client)} />,
            folder: <FolderNameText value={folder} />,
          }}
        />
      );
    case "nfsFolder":
      return problem.refusal === "notOk"
        ? t("sharedFolder.page.save.nfsFolderNotOk")
        : t("folderNfs.cannot");
  }
}

function RefusalWords({
  refusal,
  folder,
}: {
  refusal: SaveRefusal;
  folder: string;
}): ReactNode {
  const { t } = useTranslation();
  const folderSlot = { folder: <FolderNameText value={folder} /> };
  switch (refusal.kind) {
    case "gone":
      return t("sharedFolder.gone");
    case "changed":
      return (
        <Trans
          i18nKey="sharedFolder.changedElsewhere"
          components={folderSlot}
        />
      );
    case "accessChanged":
      return (
        <Trans i18nKey="access.changedElsewhere" components={folderSlot} />
      );
    case "nobody":
      return t("sharedFolder.page.save.nobody", {
        folder: isolateName(folder),
      });
    case "hostTooLong":
      return (
        <Trans
          i18nKey="folderSmb.form.hostTooLong"
          values={{ count: refusal.length }}
          components={{
            host: <IdentifierText value={inertBidi(refusal.host)} />,
          }}
        />
      );
    case "nfs":
      switch (refusal.refusal.kind) {
        case "duplicate":
          return (
            <Trans
              i18nKey="folderNfs.err.duplicate"
              components={{
                client: (
                  <IdentifierText value={inertBidi(refusal.refusal.client)} />
                ),
                ...folderSlot,
              }}
            />
          );
        case "noVersions":
          return t("nfs.noVersions");
        case "gone":
          return t("folderNfs.err.gone");
        case "folder":
          return refusal.refusal.refusal === "notOk"
            ? t("sharedFolder.page.save.nfsFolderNotOk")
            : t("folderNfs.cannot");
        default:
          return t("folderNfs.err.address");
      }
  }
}

const problemTarget = (
  problem: DraftProblem | SaveRefusal,
  targets: SaveBarTargets,
): string | undefined => {
  switch (problem.kind) {
    case "description":
      return targets.description;
    case "nobody":
    case "accessChanged":
      return targets.who;
    case "hostTooLong":
    case "recycleDays":
      return targets.smb;
    case "nfsAddress":
    case "nfsHome":
    case "nfsDuplicate":
    case "nfsFolder":
    case "nfs":
      return targets.nfs;
    default:
      return undefined;
  }
};

export function FolderSaveBar({
  folder,
  changes,
  smb,
  clientOf,
  flow,
  targets,
  onSave,
  onDiscard,
  onShowCurrent,
}: {
  folder: string;
  changes: FolderChanges;
  /** The Windows and Mac rows as changed, for the sentence's words. */
  smb: SmbChoice | null;
  /** The client a new Linux entry would send, for the sentence's words. */
  clientOf: (entry: NfsNewEntry) => string | null;
  flow: SaveFlow;
  targets: SaveBarTargets;
  onSave: () => void;
  onDiscard: () => void;
  /** Carries the reader's access changes onto access changed elsewhere. */
  onShowCurrent: () => void;
}) {
  const { t } = useTranslation();
  const words = useFolderSaveWords(folder);
  const running = flow.kind === "checking" || flow.kind === "running";
  const failed = flow.kind === "failed" ? flow : null;
  const refused =
    flow.kind === "problems" || flow.kind === "refused" || flow.kind === "busy";
  if (
    changes.count === 0 &&
    flow.kind !== "running" &&
    flow.kind !== "failed"
  ) {
    return null;
  }
  const steps =
    flow.kind === "running" || flow.kind === "failed"
      ? flow.steps.map((step, i) => ({
          id: `${step.kind}-${String(i)}`,
          label: words.step(step),
          state: flow.status[i] ?? "waiting",
        }))
      : [];
  const summary =
    flow.kind === "problems"
      ? flow.problems.map((p, i) => ({
          id: `${p.kind}-${String(i)}`,
          message: <ProblemWords problem={p} folder={folder} />,
          fieldId: problemTarget(p, targets),
        }))
      : flow.kind === "refused"
        ? [
            {
              id: flow.refusal.kind,
              message: <RefusalWords refusal={flow.refusal} folder={folder} />,
              fieldId: problemTarget(flow.refusal, targets),
            },
          ]
        : flow.kind === "busy"
          ? [
              {
                id: "busy",
                message: t("shareDelete.blocked.running", {
                  action: t(`shares.action.${flow.action}`),
                }),
              },
            ]
          : [];
  const failedStep =
    failed === null || failed.failedAt < 0
      ? null
      : (failed.steps[failed.failedAt] ?? null);
  const error = failed?.error;
  return (
    <div
      role="region"
      aria-label={t("sharedFolder.page.save.region")}
      data-refused={refused || undefined}
      className={`sticky bottom-3 z-10 flex flex-col gap-3 rounded-lg border bg-surface px-4 py-3 shadow-raised animate-slot-in ${refused || failed !== null ? "border-critical-stroke" : "border-border-control"}`}
    >
      {summary.length > 0 && "attempt" in flow ? (
        <ErrorSummary
          title={t("sharedFolder.page.save.refused")}
          problems={summary}
          attempt={flow.attempt}
        />
      ) : null}
      {flow.kind === "refused" && flow.refusal.kind === "accessChanged" ? (
        <div>
          <Button variant="neutral" size="sm" onClick={onShowCurrent}>
            {t("access.showCurrent")}
          </Button>
        </div>
      ) : null}
      {steps.length > 0 ? (
        <RunSteps
          aria-label={t("sharedFolder.page.save.steps")}
          steps={steps}
          ring="selected"
          stateWords={{
            waiting: t("sharedFolder.page.save.state.waiting"),
            running: t("sharedFolder.page.save.state.running"),
            done: t("sharedFolder.page.save.state.done"),
            failed: t("sharedFolder.page.save.state.failed"),
          }}
        />
      ) : null}
      {failed !== null ? (
        <div role="alert" className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-critical-label">
            {failedStep === null
              ? t("sharedFolder.page.save.state.failed")
              : t("sharedFolder.page.save.failed", {
                  step: words.step(failedStep),
                })}
          </p>
          {error instanceof StepRefused ? (
            <p>
              {error.reason === "gone"
                ? t("sharedFolder.gone")
                : t("nfs.noVersions")}
            </p>
          ) : isRpcError(error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {error.message}
            </ServerMessage>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <p
          aria-live="polite"
          className="flex min-w-0 max-w-[60ch] flex-col gap-0.5"
        >
          {changes.count > 0 ? (
            <>
              <span className="font-semibold text-foreground">
                {t("sharedFolder.page.save.count", { count: changes.count })}
              </span>
              <span className="text-sm text-muted-foreground">
                {words.sentence(changes, smb, clientOf)}
              </span>
            </>
          ) : null}
        </p>
        {changes.count > 0 ? (
          <div className="ms-auto flex gap-2">
            <Button variant="neutral" disabled={running} onClick={onDiscard}>
              {t("sharedFolder.page.save.discard")}
            </Button>
            <Button variant="primary" loading={running} onClick={onSave}>
              {running
                ? t("sharedFolder.page.save.saving")
                : failed !== null
                  ? t("sharedFolder.page.save.tryAgain")
                  : t("sharedFolder.page.save.save", { count: changes.count })}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

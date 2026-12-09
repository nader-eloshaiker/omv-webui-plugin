// SPDX-License-Identifier: GPL-3.0-or-later
// The one save bar of a group's page (redesign-users 6.5), as the shared folder's (FolderSaveBar):
// sticky at the foot of the page while anything on it is changed. It counts every change and names
// them in one sentence ("3 changes not saved. kim added to family; sam taken out; access to
// Documents."), with Discard and "Save 3 changes". While it saves, each write is a line with its
// state; a failure stops there, says what was saved as Saved, shows the server's words, and "Try
// again" starts at the write that failed. What stops the save before it starts (the last-access rule,
// a description that is not valid, a change made elsewhere) is an error summary whose links move to
// the place. After a save it says once what the NAS lists as not applied (users 0.4); the reconnect line
// is under Who is in it (users 4.1).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ErrorSummary,
  RunSteps,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import type {
  GroupChanges,
  GroupProblem,
  GroupRefusal,
  GroupSaveStep,
} from "../../groups/groupDraft.ts";
import {
  FolderBusy,
  GroupGone,
  type GroupSaveFlow,
} from "../../hooks/useGroupSaveFlow.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { GroupNameText } from "../atoms/GroupNameText.tsx";

/** Where each problem is on the page, for the summary's links. */
export interface GroupSaveTargets {
  access: string;
  description: string;
}

const list = (items: readonly string[]) =>
  new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(
    items,
  );

/** The changes as one sentence, the first letter raised. */
function useGroupSaveWords(group: string) {
  const { t } = useTranslation();
  const sentence = (changes: GroupChanges): string => {
    const parts: string[] = [];
    if (changes.added.length > 0) {
      parts.push(
        t("group.page.save.added", {
          names: list(changes.added.map(isolateName)),
          group: isolateName(group),
        }),
      );
    }
    if (changes.removed.length > 0) {
      parts.push(
        t("group.page.save.removed", {
          names: list(changes.removed.map(isolateName)),
        }),
      );
    }
    if (changes.folders.length > 0) {
      parts.push(
        t("group.page.save.access", {
          folders: list(changes.folders.map((r) => isolateName(r.folder.name))),
        }),
      );
    }
    if (changes.description) {
      parts.push(t("sharedFolder.page.save.description"));
    }
    const first = parts.join("; ");
    return first === ""
      ? ""
      : `${first.charAt(0).toUpperCase()}${first.slice(1)}.`;
  };
  const step = (one: GroupSaveStep): string => {
    if (one.kind === "access") {
      return t("group.page.save.step.access", {
        folder: isolateName(one.folder),
      });
    }
    return one.members === null
      ? t("sharedFolder.page.save.step.description")
      : one.comment === null
        ? t("group.page.save.step.members", { group: isolateName(group) })
        : t("group.page.save.step.both", { group: isolateName(group) });
  };
  return { sentence, step };
}

function ProblemWords({ problem }: { problem: GroupProblem }): ReactNode {
  const { t } = useTranslation();
  if (problem.kind === "description") {
    return problem.problem.key === "tooLong"
      ? t("person.details.descriptionTooLong")
      : t("person.details.descriptionChars");
  }
  return (
    <Trans
      i18nKey="group.page.save.lastAccess"
      components={{ folder: <FolderNameText value={problem.folder} /> }}
    />
  );
}

function RefusalWords({
  refusal,
  group,
}: {
  refusal: GroupRefusal;
  group: string;
}): ReactNode {
  const { t } = useTranslation();
  switch (refusal.kind) {
    case "gone":
      return t("group.gone");
    case "changed":
      return (
        <Trans
          i18nKey="group.changedElsewhere"
          components={{ group: <GroupNameText value={group} /> }}
        />
      );
    case "folderGone":
      return (
        <Trans
          i18nKey="group.page.save.folderGone"
          components={{ folder: <FolderNameText value={refusal.folder} /> }}
        />
      );
    case "accessChanged":
      return (
        <Trans
          i18nKey="access.changedElsewhere"
          components={{ folder: <FolderNameText value={refusal.folder} /> }}
        />
      );
    case "lastAccess":
      return (
        <Trans
          i18nKey="group.page.save.lastAccess"
          components={{ folder: <FolderNameText value={refusal.folder} /> }}
        />
      );
  }
}

export function GroupSaveBar({
  group,
  changes,
  flow,
  targets,
  onSave,
  onDiscard,
  onShowCurrent,
}: {
  group: string;
  changes: GroupChanges;
  flow: GroupSaveFlow;
  targets: GroupSaveTargets;
  onSave: () => void;
  onDiscard: () => void;
  /** "Show the current details" / "Show the current access": the page reads again, the changes kept. */
  onShowCurrent: (refusal: GroupRefusal) => void;
}) {
  const { t } = useTranslation();
  const words = useGroupSaveWords(group);
  const running = flow.kind === "checking" || flow.kind === "running";
  const failed = flow.kind === "failed" ? flow : null;
  const refused =
    flow.kind === "problems" || flow.kind === "refused" || flow.kind === "busy";

  if (flow.kind === "saved" && changes.count === 0) {
    return (
      <p role="status" className="max-w-prose text-sm">
        {t("groups.savedNote")}
      </p>
    );
  }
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
          message: <ProblemWords problem={p} />,
          fieldId:
            p.kind === "description" ? targets.description : targets.access,
        }))
      : flow.kind === "refused"
        ? [
            {
              id: flow.refusal.kind,
              message: <RefusalWords refusal={flow.refusal} group={group} />,
              fieldId:
                flow.refusal.kind === "accessChanged" ||
                flow.refusal.kind === "lastAccess"
                  ? targets.access
                  : undefined,
            },
          ]
        : flow.kind === "busy"
          ? [
              {
                id: "busy",
                message: t("group.running", {
                  action: t(`users.action.${flow.action}`),
                }),
              },
            ]
          : [];
  const failedStep =
    failed === null || failed.failedAt < 0
      ? null
      : (failed.steps[failed.failedAt] ?? null);
  const error = failed?.error;
  const showCurrent =
    flow.kind === "refused" &&
    (flow.refusal.kind === "changed" || flow.refusal.kind === "accessChanged")
      ? flow.refusal
      : null;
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
      {showCurrent === null ? null : (
        <div>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => onShowCurrent(showCurrent)}
          >
            {showCurrent.kind === "changed"
              ? t("group.showCurrent")
              : t("access.showCurrent")}
          </Button>
        </div>
      )}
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
          {error instanceof GroupGone ? (
            <p>{t("group.gone")}</p>
          ) : error instanceof FolderBusy ? (
            <p>{t("group.running", { action: t("users.action.access") })}</p>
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
                {words.sentence(changes)}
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

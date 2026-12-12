// SPDX-License-Identifier: GPL-3.0-or-later
// The one save bar of a service page (docs/design/redesign-services.md 2.4), on the pattern and look of
// a shared folder's (FolderSaveBar): sticky at the foot of the page while anything on it is changed. It
// counts the changes and names them in one sentence ("2 changes not saved. SMB turned off and the
// workgroup changed."), says in the warning shape what a change cuts when it is about to happen
// ("SMB clients cannot open Photos and Public after you apply. The files stay."), then Discard and
// "Save 2 changes". While it saves, each write is a line with its state; a failure stops there, says
// what was saved as Saved, shows the server's words, and "Try again" starts at the write that failed.
// What stops the save before it starts is an error summary whose links move to the place.
//
// Shared by the SMB, NFS, rsync server and SSH pages and a copy job's page: the page gives the
// sentence, the cuts and the flow (useServiceSaveFlow); the bar's own words are the locale's
// `services.save`. A copy job's page also gives the save's own label ("Save and try it"), a line on
// what the save needs, and a password field before the buttons (redesign-services 8.5).
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ErrorSummary,
  RunSteps,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";

export function ServiceSaveBar({
  count,
  words,
  cuts = [],
  flow,
  onSave,
  onDiscard,
  saveLabel,
  note,
  extra,
}: {
  /** How many changes the page holds. */
  count: number;
  /** What changed, as one sentence. */
  words: ReactNode;
  /** What a change cuts or risks, each a line in the warning shape. */
  cuts?: readonly { id: string; text: ReactNode }[];
  flow: ServiceSaveFlow;
  onSave: () => void;
  onDiscard: () => void;
  /** The save button's words, when the save does more than save: "Save and try it". */
  saveLabel?: string;
  /** A line under the sentence on what the save needs or keeps, in the body ink. */
  note?: ReactNode;
  /** Before the buttons: a field the save sends once, such as a password typed again. */
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const running = flow.kind === "running";
  const failed = flow.kind === "failed" ? flow : null;
  const refused = flow.kind === "problems";
  if (count === 0 && !running && failed === null) {
    return null;
  }
  const steps =
    flow.kind === "running" || flow.kind === "failed"
      ? flow.steps.map((step, i) => ({
          id: step.id,
          label: step.label,
          state: flow.status[i] ?? "waiting",
        }))
      : [];
  const failedStep = failed === null ? null : failed.steps[failed.failedAt];
  return (
    <div
      role="region"
      aria-label={t("services.save.region")}
      data-refused={refused || undefined}
      className={`sticky bottom-3 z-10 flex flex-col gap-3 rounded-lg border bg-surface px-4 py-3 shadow-raised animate-slot-in ${refused || failed !== null ? "border-critical-stroke" : "border-border-control"}`}
    >
      {flow.kind === "problems" ? (
        <ErrorSummary
          title={t("services.save.refused")}
          problems={flow.problems}
          attempt={flow.attempt}
        />
      ) : null}
      {steps.length > 0 ? (
        <RunSteps
          aria-label={t("services.save.steps")}
          steps={steps}
          ring="selected"
          stateWords={{
            waiting: t("services.save.state.waiting"),
            running: t("services.save.state.running"),
            done: t("services.save.state.done"),
            failed: t("services.save.state.failed"),
          }}
        />
      ) : null}
      {failed !== null ? (
        <div role="alert" className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-critical-label">
            {failedStep === undefined || failedStep === null
              ? t("services.save.state.failed")
              : t("services.save.failed", { step: failedStep.label })}
          </p>
          {isRpcError(failed.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {failed.error.message}
            </ServerMessage>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div
          aria-live="polite"
          className="flex min-w-0 max-w-[60ch] flex-col gap-0.5"
        >
          {count > 0 ? (
            <>
              <span className="font-semibold text-foreground">
                {t("services.save.count", { count })}
              </span>
              <span className="text-sm text-muted-foreground">{words}</span>
            </>
          ) : null}
          {count > 0 && note ? (
            <span className="mt-1 text-sm text-foreground">{note}</span>
          ) : null}
          {count > 0 && !running && cuts.length > 0 ? (
            <div className="mt-1 flex flex-col gap-line">
              {cuts.map((cut) => (
                <ServiceWarnLine key={cut.id}>{cut.text}</ServiceWarnLine>
              ))}
            </div>
          ) : null}
        </div>
        {count > 0 && extra ? (
          <div className="min-w-0 flex-[1_1_16rem]">{extra}</div>
        ) : null}
        {count > 0 ? (
          <div className="ms-auto flex flex-wrap justify-end gap-2">
            <Button variant="neutral" disabled={running} onClick={onDiscard}>
              {t("services.save.discard")}
            </Button>
            <Button variant="primary" loading={running} onClick={onSave}>
              {running
                ? t("services.save.saving")
                : failed !== null
                  ? t("services.save.tryAgain")
                  : (saveLabel ?? t("services.save.save", { count }))}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

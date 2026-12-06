// SPDX-License-Identifier: GPL-3.0-or-later
// The one save of a shared folder's page (redesign-shares 3.7, 7.1), as a small state machine over
// folderDraft's pure plan and useFolderSave's calls:
//   problems on the page's own reads (0.9, 7.3) → read again (0.10) → checked again → the writes, one
//   after another, each a line in the bar → saved (one toast) or stopped at the write that failed.
// Each written step leaves the draft as soon as it is written, so after a failure the draft is what is
// still to save and "Try again" plans from it: it starts at the write that failed. Only one action
// runs on a folder at a time (sharesSession); the delete section is not part of this save.
import type {
  SharedFolder,
  SharedFolderPrivileges,
} from "@omv-webui/react-api-omv/generated";
import { useToast } from "@omv-webui/react-ui-components";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import {
  afterStep,
  draftProblems,
  folderChanges,
  owedAfter,
  planSteps,
  recheck,
  runSteps,
  type DraftProblem,
  type FolderBase,
  type FolderDraft,
  type SaveRefusal,
  type SaveStep,
  type StepStatus,
} from "../sharedFolders/folderDraft.ts";
import {
  beginAction,
  endAction,
  runningOn,
  type SharesAction,
} from "../sharedFolders/sharesSession.ts";
import { useFolderSave } from "./useFolderSave.ts";

export type SaveFlow =
  | { kind: "idle" }
  /** Reading again before the first write. */
  | { kind: "checking" }
  /** Found on the page's reads; `attempt` counts the presses that found them. */
  | { kind: "problems"; problems: DraftProblem[]; attempt: number }
  /** Found on what was read again. */
  | { kind: "refused"; refusal: SaveRefusal; attempt: number }
  /** Another action on this folder is running. */
  | { kind: "busy"; action: SharesAction; attempt: number }
  | { kind: "running"; steps: SaveStep[]; status: StepStatus[] }
  | {
      kind: "failed";
      steps: SaveStep[];
      status: StepStatus[];
      failedAt: number;
      error: unknown;
    };

export interface SaveFlowInput {
  folder: SharedFolder;
  base: FolderBase;
  draft: FolderDraft;
  setDraft: Dispatch<SetStateAction<FolderDraft>>;
  /** The stored access the rows were changed on. */
  openedOn: SharedFolderPrivileges | undefined;
  smbOn: boolean | undefined;
  nfsOn: boolean | undefined;
  hostname: string | undefined;
  homeNetwork: string | null;
  folderOk: boolean;
}

export function useFolderSaveFlow(input: SaveFlowInput) {
  const { t } = useTranslation();
  const toast = useToast();
  const calls = useFolderSave(input.folder.uuid);
  const [flow, setFlow] = useState<SaveFlow>({ kind: "idle" });
  const attempt = "attempt" in flow ? flow.attempt : 0;

  const save = async () => {
    const { folder, base, draft } = input;
    if (flow.kind === "checking" || flow.kind === "running") {
      return;
    }
    const changes = folderChanges(base, draft);
    if (changes.count === 0) {
      setFlow({ kind: "idle" });
      return;
    }
    const problems = draftProblems({
      base,
      draft,
      changes,
      smbOn: input.smbOn,
      hostname: input.hostname,
      homeNetwork: input.homeNetwork,
      folderOk: input.folderOk,
    });
    if (problems.length > 0) {
      setFlow({ kind: "problems", problems, attempt: attempt + 1 });
      return;
    }
    if (!beginAction(folder.uuid, "save")) {
      const action = runningOn(folder.uuid);
      if (action !== null) {
        setFlow({ kind: "busy", action, attempt: attempt + 1 });
      }
      return;
    }
    try {
      setFlow({ kind: "checking" });
      const steps = planSteps({
        base,
        draft,
        changes,
        smbOn: input.smbOn,
        nfsOn: input.nfsOn,
        homeNetwork: input.homeNetwork,
      });
      let now;
      try {
        now = await calls.read();
      } catch (error) {
        setFlow({
          kind: "failed",
          steps,
          status: steps.map(() => "waiting"),
          failedAt: -1,
          error,
        });
        return;
      }
      const refusal = recheck({
        before: base,
        openedOn: input.openedOn,
        steps,
        now,
        hostname: input.hostname,
        folderOk: input.folderOk,
        homeNetwork: input.homeNetwork,
      });
      if (refusal !== null) {
        setFlow({ kind: "refused", refusal, attempt: attempt + 1 });
        return;
      }
      const status: StepStatus[] = steps.map(() => "waiting");
      setFlow({ kind: "running", steps, status: [...status] });
      const result = await runSteps(
        steps,
        (step) => calls.write(step),
        (index, next) => {
          status[index] = next;
          setFlow({ kind: "running", steps, status: [...status] });
          const step = steps[index];
          if (next === "done" && step !== undefined) {
            input.setDraft((d) => afterStep(d, step));
          }
        },
      );
      await calls.reread();
      if (result.failedAt === null) {
        setFlow({ kind: "idle" });
        toast.show({
          title: t("sharedFolder.page.save.saved", {
            folder: isolateName(folder.name),
          }),
        });
        return;
      }
      const failedAt = result.failedAt;
      input.setDraft((d) => owedAfter(d, steps, failedAt));
      setFlow({
        kind: "failed",
        steps,
        status: [...status],
        failedAt,
        error: result.error,
      });
    } finally {
      endAction(folder.uuid);
    }
  };

  return {
    flow,
    save: () => void save(),
    /** Discard, or a change after a refusal: the bar forgets what it said. */
    reset: () => setFlow({ kind: "idle" }),
    running: flow.kind === "checking" || flow.kind === "running",
  };
}

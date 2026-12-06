// SPDX-License-Identifier: GPL-3.0-or-later
// The one save of a group's page (redesign-users 6.5), as a small state machine over groupDraft's pure
// plan, as a shared folder's page saves (useFolderSaveFlow):
//   the page's own checks (the description, the last-access rule, 0.10) → read again (getGroup, the
//   shared folders and the SMB shares, 0.11) → checked again → one setGroup, then setPrivileges per
//   folder, each a line in the bar → saved (one toast and the note) or stopped at the write that
//   failed. Each written step leaves the draft as soon as it is written, so after a failure the draft
//   is what is still to save and "Try again" plans from it: it starts at the write that failed. No
//   confirmation (9.4). One action runs on a group at a time (usersSession); nothing retries by
//   itself (UI-14); every write is x-omv-dirty, so the band follows centrally.
import type {
  SharedFolder,
  SmbShareRow,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { useToast, type RunStepState } from "@omv-webui/react-ui-components";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import {
  afterGroupStep,
  groupProblems,
  groupStepRequest,
  planGroupSteps,
  recheckGroup,
  type GroupChanges,
  type GroupDraft,
  type GroupProblem,
  type GroupRefusal,
  type GroupSaveStep,
} from "../groups/groupDraft.ts";
import { readName } from "../groups/nameFree.ts";
import {
  beginAction,
  endAction,
  recordSaved,
  runningOn,
} from "../sharedFolders/sharesSession.ts";
import {
  accountId,
  beginAccountAction,
  endAccountAction,
  recordAccountSaved,
  runningOnAccount,
  type AccountAction,
} from "../users/usersSession.ts";
import { useGroupsApi } from "./useGroupsApi.ts";
import { useSharesApi } from "./useSharesApi.ts";

export type GroupSaveFlow =
  | { kind: "idle" }
  /** Saved just now: the bar says it once, under its place (users 0.4). */
  | { kind: "saved"; members: boolean }
  /** Reading again before the first write. */
  | { kind: "checking" }
  /** Found on the page's reads; `attempt` counts the presses that found them. */
  | { kind: "problems"; problems: GroupProblem[]; attempt: number }
  /** Found on what was read again. */
  | { kind: "refused"; refusal: GroupRefusal; attempt: number }
  /** Another action on this group, or on one of its folders, is running. */
  | { kind: "busy"; action: AccountAction; attempt: number }
  | { kind: "running"; steps: GroupSaveStep[]; status: RunStepState[] }
  | {
      kind: "failed";
      steps: GroupSaveStep[];
      status: RunStepState[];
      /** -1: the reads before the first write failed. */
      failedAt: number;
      error: unknown;
    };

/** A folder's write could not start: another action runs on that folder. */
export class FolderBusy extends Error {
  constructor() {
    super("busy");
  }
}

/** getGroup says the group no longer exists. */
export class GroupGone extends Error {
  constructor() {
    super("gone");
  }
}

export interface GroupSaveInput {
  group: UserGroup;
  draft: GroupDraft;
  setDraft: Dispatch<SetStateAction<GroupDraft>>;
  changes: GroupChanges;
  /** People whose main group it is: shown, never sent. */
  mainGroup: readonly string[];
  /** The SMB shares as the page read them; null when they could not be read. */
  shares: readonly SmbShareRow[] | null;
  /** The folders as the page read them (for the lists the rows were opened on). */
  folders: readonly SharedFolder[];
}

export function useGroupSaveFlow(input: GroupSaveInput) {
  const { t } = useTranslation();
  const toast = useToast();
  const api = useGroupsApi();
  const sharesApi = useSharesApi();
  const [flow, setFlow] = useState<GroupSaveFlow>({ kind: "idle" });
  const attempt = "attempt" in flow ? flow.attempt : 0;

  const write = async (step: GroupSaveStep, name: string): Promise<void> => {
    const id = accountId("group", name);
    if (step.kind === "group") {
      const read = await readName("group", name, api.group);
      if (read.kind === "unknown") {
        throw read.error;
      }
      if (read.kind === "free") {
        throw new GroupGone();
      }
      await api.setGroup(groupStepRequest(read.value, step));
      if (step.members !== null) {
        recordAccountSaved(id, "members");
      }
      if (step.comment !== null) {
        recordAccountSaved(id, "description");
      }
      await api.groups().catch(() => undefined);
      return;
    }
    if (!beginAction(step.uuid, "access")) {
      throw new FolderBusy();
    }
    try {
      await sharesApi.setPrivileges(step.uuid, step.list);
      recordSaved(step.uuid, "access");
      recordAccountSaved(id, "access");
    } finally {
      endAction(step.uuid);
    }
  };

  const save = async () => {
    const { group, draft, changes } = input;
    if (flow.kind === "checking" || flow.kind === "running") {
      return;
    }
    if (changes.count === 0) {
      setFlow({ kind: "idle" });
      return;
    }
    const steps = planGroupSteps(draft, changes, input.mainGroup);
    const problems = groupProblems(draft, steps, input.shares);
    if (problems.length > 0) {
      setFlow({ kind: "problems", problems, attempt: attempt + 1 });
      return;
    }
    const id = accountId("group", group.name);
    const busyFolder = steps.find(
      (s) => s.kind === "access" && runningOn(s.uuid) !== null,
    );
    if (busyFolder !== undefined) {
      setFlow({ kind: "busy", action: "access", attempt: attempt + 1 });
      return;
    }
    const action: AccountAction = steps.some((s) => s.kind === "group")
      ? "members"
      : "access";
    if (!beginAccountAction(id, action)) {
      setFlow({
        kind: "busy",
        action: runningOnAccount(id) ?? action,
        attempt: attempt + 1,
      });
      return;
    }
    try {
      setFlow({ kind: "checking" });
      let refusal: GroupRefusal | null;
      try {
        const [read, folders, shares] = await Promise.all([
          readName("group", group.name, api.group),
          steps.some((s) => s.kind === "access")
            ? api.folders()
            : Promise.resolve([] as SharedFolder[]),
          steps.some((s) => s.kind === "access")
            ? api.shares()
            : Promise.resolve([] as SmbShareRow[]),
        ]);
        if (read.kind === "unknown") {
          throw read.error;
        }
        const openedOn =
          draft.openedOn ??
          Object.fromEntries(input.folders.map((f) => [f.uuid, f.privileges]));
        refusal = recheckGroup({
          steps,
          shown: draft.base ?? group,
          now: read.kind === "taken" ? read.value : null,
          openedOn,
          folders,
          shares,
        });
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
      if (refusal !== null) {
        setFlow({ kind: "refused", refusal, attempt: attempt + 1 });
        return;
      }
      const status: RunStepState[] = steps.map(() => "waiting");
      setFlow({ kind: "running", steps, status: [...status] });
      let failedAt: number | null = null;
      let failure: unknown = undefined;
      for (const [index, step] of steps.entries()) {
        status[index] = "running";
        setFlow({ kind: "running", steps, status: [...status] });
        try {
          await write(step, group.name);
          status[index] = "done";
          input.setDraft((d) => afterGroupStep(d, step));
        } catch (error) {
          status[index] = "failed";
          failedAt = index;
          failure = error;
          break;
        }
      }
      await Promise.allSettled([api.groups(), api.folders(), api.users()]);
      if (failedAt === null) {
        setFlow({
          kind: "saved",
          members: steps.some((s) => s.kind === "group" && s.members !== null),
        });
        toast.show({
          title: t("group.page.save.saved", {
            group: isolateName(group.name),
          }),
        });
        return;
      }
      setFlow({
        kind: "failed",
        steps,
        status: [...status],
        failedAt,
        error: failure,
      });
    } finally {
      endAccountAction(id);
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

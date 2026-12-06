// SPDX-License-Identifier: GPL-3.0-or-later
// The one save of a person's page (redesign-users 3.8; phase 5 users design 0.4, 0.8, 0.10, 0.11,
// 3.5, 4.2), as a small state machine over personDraft's pure plan, the shape of the shared folder's:
//   problems on the page's own reads (a field, a folder left with nobody, the self rule, a missing
//   group) → the powers confirmation when the role or SSH changes (users 3.5, "Also saves: …") → the
//   folders and SMB shares read again, and the last-access rule checked on them, before any write
//   (0.10) → the writes, one after another, each a line in the bar: one setUser for the whole account
//   (getUser immediately before it, the changed-elsewhere check, the self rule once more, 0.11, 0.8),
//   then ShareMgmt.setPrivileges per changed folder (its list read again just before) → saved (one
//   toast, users 0.4's note) or stopped at the write that failed.
// Each written step leaves the draft as soon as it is written, so after a failure the draft is what is
// still to save and "Try again" plans from it: it starts at the write that failed. Only one action runs
// on an account (usersSession) and on a folder (sharesSession) at a time. Password and Delete are not
// part of this save. Nothing retries by itself (UI-14).
import type {
  SharedFolder,
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import { useToast } from "@omv-webui/react-ui-components";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import { changedElsewhere } from "../sharedFolders/accessModel.ts";
import type { StepStatus } from "../sharedFolders/folderDraft.ts";
import {
  beginAction,
  endAction,
  recordSaved,
} from "../sharedFolders/sharesSession.ts";
import {
  accountChange,
  afterPersonStep,
  folderList,
  personChanges,
  personProblems,
  planPersonSteps,
  recheckFolders,
  refusesSelf,
  runPersonSteps,
  savingFields,
  type FolderRefusal,
  type GroupKnown,
  type PersonBase,
  type PersonDraft,
  type PersonProblem,
  type PersonStep,
} from "../users/personDraft.ts";
import { savePerson } from "../users/personPage.ts";
import { isAdministrator, type SelfReading } from "../users/userModel.ts";
import {
  accountId,
  beginAccountAction,
  endAccountAction,
  forgetAdded,
  recordAccountSaved,
  runningOnAccount,
  type AccountAction,
} from "../users/usersSession.ts";
import { useUsersApi } from "./useUsersApi.ts";

/** What stopped the save on what was read again, before anything was written. */
export type PersonRefusal =
  | FolderRefusal
  /** The person changed elsewhere since the page read them (0.11). */
  | { kind: "changed" }
  | { kind: "gone" }
  /** 0.8 once more, on the fresh row. */
  | { kind: "self" };

/** A write that stopped for a reason of its own, not the server's error. */
export class PersonStepRefused extends Error {
  readonly reason: "folderGone" | "folderChanged" | "running";
  readonly folder: SharedFolder | undefined;
  constructor(
    reason: "folderGone" | "folderChanged" | "running",
    folder?: SharedFolder,
  ) {
    super(reason);
    this.name = "PersonStepRefused";
    this.reason = reason;
    this.folder = folder;
  }
}

/** savePerson's outcomes other than saved, carried out of the account step. */
class AccountRefused extends Error {
  readonly reason: "changed" | "gone" | "self";
  constructor(reason: "changed" | "gone" | "self") {
    super(reason);
    this.name = "AccountRefused";
    this.reason = reason;
  }
}

export type PersonSaveFlow =
  | { kind: "idle" }
  /** The role or SSH changes: users 3.5's dialog is open. */
  | { kind: "confirm" }
  /** Reading again before the first write. */
  | { kind: "checking" }
  | { kind: "problems"; problems: PersonProblem[]; attempt: number }
  | { kind: "refused"; refusal: PersonRefusal; attempt: number }
  /** Another action on this person is running. */
  | { kind: "busy"; action: AccountAction; attempt: number }
  | { kind: "running"; steps: PersonStep[]; status: StepStatus[] }
  | {
      kind: "failed";
      steps: PersonStep[];
      status: StepStatus[];
      failedAt: number;
      error: unknown;
    };

/** What the note after a save says besides "Saved, and already in effect". */
export interface SavedNote {
  /** Administrator rights changed: they apply from the next sign-in. */
  admin: boolean;
  /** Groups changed: computers connected now may need to connect again. */
  groups: boolean;
}

export interface PersonSaveInput {
  base: PersonBase;
  draft: PersonDraft;
  setDraft: Dispatch<SetStateAction<PersonDraft>>;
  self: SelfReading;
  adminGroup: GroupKnown;
  sshGroup: GroupKnown;
  /** The OMV groups as read, so system groups are told from them (0.5). */
  omvGroups: readonly UserGroup[] | undefined;
  /** After the writes: read the person, the folders and the pending modules again. */
  reread: () => Promise<void>;
}

export function usePersonSaveFlow(input: PersonSaveInput) {
  const { t } = useTranslation();
  const toast = useToast();
  const api = useUsersApi();
  const [flow, setFlow] = useState<PersonSaveFlow>({ kind: "idle" });
  /** The note under the bar's place after a save (users 0.4, 3.5, 4.1). */
  const [savedNote, setSavedNote] = useState<SavedNote | null>(null);
  const attempt = "attempt" in flow ? flow.attempt : 0;
  const name = input.base.person.name;
  const id = accountId("user", name);

  const write = async (step: PersonStep): Promise<void> => {
    const { base, draft } = input;
    const changes = personChanges(base, draft);
    if (step.kind === "account") {
      const omvGroups = input.omvGroups ?? [];
      const outcome = await savePerson(
        api,
        base.person,
        (now) => accountChange(base, draft, changes, now, omvGroups),
        {
          saving: savingFields(changes),
          refuse: (now: UserAccount) =>
            refusesSelf(
              now,
              draft.admin ?? isAdministrator(base.person),
              input.self,
            ),
        },
      );
      if (outcome.kind !== "saved") {
        throw new AccountRefused(
          outcome.kind === "refused" ? "self" : outcome.kind,
        );
      }
      if (changes.email) {
        recordAccountSaved(id, "email");
      }
      return;
    }
    const f = changes.folders.find((x) => x.folder.uuid === step.uuid);
    if (f === undefined) {
      return;
    }
    if (!beginAction(step.uuid, "access")) {
      throw new PersonStepRefused("running");
    }
    try {
      const now = (await api.folders()).find((x) => x.uuid === step.uuid);
      if (now === undefined) {
        throw new PersonStepRefused("folderGone");
      }
      const opened = Object.hasOwn(draft.openedOn, step.uuid)
        ? draft.openedOn[step.uuid]
        : f.folder.privileges;
      if (changedElsewhere(opened, now.privileges)) {
        throw new PersonStepRefused("folderChanged", now);
      }
      await api.setPrivileges(
        step.uuid,
        folderList(f, draft.access[step.uuid] ?? "none"),
      );
      recordSaved(step.uuid, "access");
      recordAccountSaved(id, "access");
      forgetAdded(name);
    } finally {
      endAction(step.uuid);
    }
  };

  const run = async () => {
    const { base, draft } = input;
    const changes = personChanges(base, draft);
    if (!beginAccountAction(id, "details")) {
      const action = runningOnAccount(id);
      if (action !== null) {
        setFlow({ kind: "busy", action, attempt: attempt + 1 });
      }
      return;
    }
    try {
      setFlow({ kind: "checking" });
      const steps = planPersonSteps(changes);
      // The last-access rule and the changed-elsewhere check on what is stored now, before any write.
      if (changes.folders.length > 0) {
        let folders;
        let shares;
        try {
          folders = await api.folders();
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
        try {
          shares = await api.shares();
        } catch {
          // Without the SMB list a list that would leave nobody is refused (fail closed).
          shares = null;
        }
        const refusal = recheckFolders({ changes, draft, folders, shares });
        if (refusal !== null) {
          setFlow({ kind: "refused", refusal, attempt: attempt + 1 });
          return;
        }
      }
      const status: StepStatus[] = steps.map(() => "waiting");
      setFlow({ kind: "running", steps, status: [...status] });
      const result = await runPersonSteps(
        steps,
        (step) => write(step),
        (index, next) => {
          status[index] = next;
          setFlow({ kind: "running", steps, status: [...status] });
          const step = steps[index];
          if (next === "done" && step !== undefined) {
            input.setDraft((d) => afterPersonStep(d, step));
          }
        },
      );
      await Promise.all([
        input.reread().catch(() => undefined),
        api.pending().catch(() => undefined),
      ]);
      if (result.failedAt === null) {
        setFlow({ kind: "idle" });
        setSavedNote({
          admin: changes.admin !== null,
          groups: changes.joined.length + changes.left.length > 0,
        });
        toast.show({
          title: t("personPage.save.saved", { name: isolateName(name) }),
        });
        return;
      }
      const error = result.error;
      if (result.failedAt === 0 && error instanceof AccountRefused) {
        // The account is the first write: nothing was written.
        setFlow({
          kind: "refused",
          refusal: { kind: error.reason },
          attempt: attempt + 1,
        });
        return;
      }
      setFlow({
        kind: "failed",
        steps,
        status: [...status],
        failedAt: result.failedAt,
        error,
      });
    } finally {
      endAccountAction(id);
    }
  };

  const save = () => {
    const { base, draft } = input;
    if (flow.kind === "checking" || flow.kind === "running") {
      return;
    }
    setSavedNote(null);
    const changes = personChanges(base, draft);
    if (changes.count === 0) {
      setFlow({ kind: "idle" });
      return;
    }
    const problems = personProblems({
      base,
      draft,
      changes,
      self: input.self,
      adminGroup: input.adminGroup,
      sshGroup: input.sshGroup,
    });
    if (problems.length > 0) {
      setFlow({ kind: "problems", problems, attempt: attempt + 1 });
      return;
    }
    if (changes.powers && flow.kind !== "failed") {
      setFlow({ kind: "confirm" });
      return;
    }
    void run();
  };

  return {
    flow,
    savedNote,
    save,
    /** The powers dialog's "Save changes". */
    confirm: () => void run(),
    /** Discard, a change after a refusal, or the dialog's Cancel: the bar forgets what it said. */
    reset: () => setFlow({ kind: "idle" }),
    clearNote: () => setSavedNote(null),
    running: flow.kind === "checking" || flow.kind === "running",
  };
}

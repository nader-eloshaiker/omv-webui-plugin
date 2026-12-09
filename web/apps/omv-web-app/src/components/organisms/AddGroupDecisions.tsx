// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a group" as one form (redesign-users 7; phase 5 users design 10; 0.6, 9.3, 9.4, 9.5, 6.1), as
// "Add a shared folder" is built: the three questions on the left, the rail on the right with the
// group picture, "What this does" and the action bar, and on a narrow page the bar with Review. The
// reads the rules need come first: the people, the groups and the shared folders; when any of them
// fails nothing is offered (fail closed, 6.1). The primary, "Add family" ("Add group" before a name),
// checks every answer (0.6's group rules, the names already used by a group or a person, the
// description's rules), shows the error summary when something is refused, and otherwise starts users
// 10's run at once: nothing is erased, so no confirmation (UI-8). The run then happens in place: the
// questions stay, read only, and the rail shows its steps, its decisions and its end (AddGroupRun).
// Nothing here is chosen from the address.
import type {
  SharedFolder,
  UserAccount,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import {
  ActionBar,
  ConsequenceList,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import {
  addGroupStore,
  clearAddGroup,
  clearAddGroupDraft,
  saveAddGroupDraft,
  startAddGroup,
  type AddGroupChoices,
  type AddGroupDraft,
} from "../../groups/addGroupFlow.ts";
import { groupOpensNow, withFolderChoice } from "../../groups/groupDraft.ts";
import { naturalCompare } from "../../groups/groupsTable.ts";
import { useAddGroupWords } from "../../hooks/useAddGroupWords.tsx";
import { useGroupPicture } from "../../hooks/useGroupPicture.ts";
import { useGroupsApi } from "../../hooks/useGroupsApi.ts";
import { useSharesApi } from "../../hooks/useSharesApi.ts";
import {
  useShareFileSystems,
  useSharedFoldersAll,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { useSession } from "../../session/sessionContext.ts";
import type { Access } from "../../sharedFolders/accessModel.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { accessByAccount } from "../../users/accessByAccount.ts";
import { descriptionProblem, newNameProblem } from "../../users/nameRules.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { AddGroupQuestions } from "./AddGroupQuestions.tsx";
import { AddGroupRun } from "./AddGroupRun.tsx";
import { GroupAside } from "./GroupSummary.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

/** The reads of 10 (6.1's rule: the people, the groups and the folders, or nothing is offered). */
export function AddGroupDecisions() {
  const { t } = useTranslation();
  const users = useUserAccounts();
  const groups = useUserGroups();
  const folders = useSharedFoldersAll();
  const { run } = useMemoryStore(addGroupStore);
  const reads = [users, groups, folders];
  const failed = reads.find((q) => q.isError);
  // A run shows what it was started with, whatever a read says now.
  if (failed !== undefined && run === null) {
    return (
      <div className="max-w-160">
        <ReadFailed
          error={failed.error}
          onRetry={() => {
            for (const q of reads) {
              if (q.isError) {
                void q.refetch();
              }
            }
          }}
          retrying={reads.some((q) => q.isFetching)}
        >
          {t("addGroup.readsFailed")}
        </ReadFailed>
      </div>
    );
  }
  if (
    users.data === undefined ||
    groups.data === undefined ||
    folders.data === undefined
  ) {
    return (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addGroup.loading")}
      </p>
    );
  }
  return (
    <AddGroupForm
      users={users.data.data}
      groups={groups.data.data}
      folders={folders.data.data}
    />
  );
}

const NEW_DRAFT: AddGroupDraft = {
  name: "",
  comment: "",
  members: [],
  access: {},
};

type NameKey =
  | "addPerson.name.length"
  | "addPerson.name.chars"
  | "addGroup.name.reserved"
  | "addGroup.name.reservedHere"
  | "addGroup.name.taken"
  | "addGroup.name.takenPerson";

/** The name's problem as a message key and its values, or null (0.6, in the design's order). */
function nameMessage(
  name: string,
  users: readonly UserAccount[],
  groups: readonly UserGroup[],
  full: boolean,
): { key: NameKey; values?: Record<string, string> } | null {
  const problem = newNameProblem(name, "group", full);
  if (problem !== null) {
    switch (problem.key) {
      case "length":
        return { key: "addPerson.name.length" };
      case "chars":
        return { key: "addPerson.name.chars" };
      case "reserved":
      case "reservedHere":
        return {
          key: `addGroup.name.${problem.key}`,
          values: { group: isolateName(name) },
        };
    }
  }
  if (!full) {
    return null;
  }
  if (groups.some((g) => g.name === name)) {
    return {
      key: "addGroup.name.taken",
      values: { group: isolateName(name) },
    };
  }
  if (users.some((u) => u.name === name)) {
    return {
      key: "addGroup.name.takenPerson",
      values: { group: isolateName(name) },
    };
  }
  return null;
}

/** Only the folders given access, Read and write or Read only (a new group stores nothing else). */
function givenAccess(
  access: Readonly<Record<string, Access>>,
): AddGroupChoices["access"] {
  const given: Record<string, "rw" | "ro"> = {};
  for (const [uuid, value] of Object.entries(access)) {
    if (value === "rw" || value === "ro") {
      given[uuid] = value;
    }
  }
  return given;
}

/** The lists with the group not made yet, with the members chosen (its rows, 9.5's line). */
function withDraftGroup(
  groups: readonly UserGroup[],
  name: string,
  members: readonly string[],
): UserGroup[] {
  return [
    ...groups.filter((g) => g.name !== name),
    { name, members: [...members] },
  ];
}

function AddGroupForm({
  users,
  groups,
  folders,
}: {
  users: readonly UserAccount[];
  groups: readonly UserGroup[];
  folders: readonly SharedFolder[];
}) {
  const { t } = useTranslation();
  const words = useAddGroupWords();
  const picture = useGroupPicture();
  const navigate = useNavigate();
  const session = useSession();
  const groupsApi = useGroupsApi();
  const sharesApi = useSharesApi();
  const shares = useSmbShares();
  const fileSystems = useShareFileSystems();
  const { run, draft: kept } = useMemoryStore(addGroupStore);
  const [form, setForm] = useState<AddGroupDraft>(
    () => addGroupStore.getState().draft ?? NEW_DRAFT,
  );
  const [attempt, setAttempt] = useState(0);
  const [nameTouched, setNameTouched] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();

  // The form opens at its first question (redesign-users 7: "Name, focused"), once its reads are in;
  // a run shown again keeps focus where the rail puts it.
  useEffect(() => {
    if (addGroupStore.getState().run === null) {
      nameRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // While a run lasts, the questions show what it was started with.
  const shown = run !== null && kept !== null ? kept : form;
  const people = useMemo(
    () => [...users].sort((a, b) => naturalCompare(a.name, b.name)),
    [users],
  );
  const listed = new Set(people.map((p) => p.name));
  const members = people
    .map((p) => p.name)
    .filter((n) => listed.has(n) && shown.members.includes(n));
  const rows = accessByAccount(
    "group",
    shown.name,
    folders,
    users,
    withDraftGroup(groups, shown.name, members),
    shares.data?.data ?? [],
  );
  const opens = groupOpensNow(rows, shown.access);

  const nameFull = nameMessage(form.name, users, groups, true);
  const nameBlur = nameMessage(form.name, users, groups, false);
  const commentIssue = descriptionProblem(form.comment);
  const checked = attempt > 0 && run === null;
  const nameShown = checked ? nameFull : nameTouched ? nameBlur : null;
  const nameError =
    nameShown === null ? null : t(nameShown.key, nameShown.values);
  const commentError =
    !checked || commentIssue === null
      ? null
      : commentIssue.key === "tooLong"
        ? t("person.details.descriptionTooLong")
        : t("person.details.descriptionChars");
  const problems = [
    ...(checked && nameFull !== null
      ? [{ id: "name", message: t(nameFull.key, nameFull.values) }]
      : []),
    ...(commentError === null
      ? []
      : [{ id: "comment", message: commentError }]),
  ];

  const edit = (patch: Partial<AddGroupDraft>) =>
    setForm((f) => ({ ...f, ...patch }));

  const press = () => {
    if (run !== null) {
      return;
    }
    if (nameFull !== null || commentIssue !== null) {
      if (commentIssue !== null) {
        setMoreOpen(true);
      }
      setAttempt((a) => a + 1);
      return;
    }
    setReview(false);
    saveAddGroupDraft(form);
    startAddGroup(
      {
        group: groupsApi.group,
        user: groupsApi.user,
        users: groupsApi.users,
        groups: groupsApi.groups,
        folders: groupsApi.folders,
        shares: groupsApi.shares,
        pending: groupsApi.pending,
        setGroup: groupsApi.setGroup,
        deleteGroup: groupsApi.deleteGroup,
        setPrivileges: sharesApi.setPrivileges,
        apply: groupsApi.apply,
      },
      { apply: t("addGroup.task.apply", { group: form.name }) },
      {
        name: form.name,
        comment: form.comment,
        members,
        access: givenAccess(form.access),
      },
    );
  };

  /** "Change choices": back to the form with every answer kept. */
  const back = () => {
    clearAddGroup();
  };

  /** "Add another group": a fresh form. */
  const again = () => {
    clearAddGroup();
    clearAddGroupDraft();
    setForm(NEW_DRAFT);
    setAttempt(0);
    setNameTouched(false);
    setMoreOpen(false);
    requestAnimationFrame(() => {
      nameRef.current?.focus();
    });
  };

  const goTo = (id: string) => {
    if (id === "comment") {
      setMoreOpen(true);
      requestAnimationFrame(() => commentRef.current?.focus());
      return;
    }
    nameRef.current?.focus();
    nameRef.current?.scrollIntoView?.({ block: "nearest" });
  };

  const primary = words.primaryLabel(shown.name);
  const items = words.consequences({ name: shown.name, members, opens });
  const errorSummary = (
    <ErrorSummary
      title={t("addShare.problems", { count: problems.length })}
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );
  const named = shown.name.trim() !== "";
  const drawing = (
    <GroupAside
      layout="column"
      picture={picture({
        name: named ? shown.name : "",
        description: shown.comment.trim(),
        members,
        added: [],
        folders: opens.map((o) => ({ ...o, pending: false })),
        ...(named ? {} : { state: "new" as const }),
      })}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addShare.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/usermgmt/groups" });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel={t("addShare.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addShare.review") : undefined}
      onReview={
        placement === "bar"
          ? () => {
              setReview(true);
            }
          : undefined
      }
    />
  );

  let rail: ReactNode;
  if (run === null) {
    rail = (
      <>
        {drawing}
        {wide ? errorSummary : null}
        <h2
          id={railHeadingId}
          tabIndex={-1}
          className="text-section text-foreground outline-hidden"
        >
          {t("addShare.whatThisDoes")}
        </h2>
        {summary}
        {wide ? actionBar("rail") : null}
      </>
    );
  } else {
    rail = (
      <>
        {drawing}
        <AddGroupRun
          run={run}
          headingId={railHeadingId}
          onBack={back}
          onAgain={again}
        />
      </>
    );
  }

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={run !== null}
        railLabel={t("addShare.whatThisDoes")}
        questions={
          <div className="flex flex-col">
            <a
              href={`#${railHeadingId}`}
              className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
            >
              {t("addShare.skipToSummary")}
            </a>
            {wide ? null : errorSummary}
            <div
              className="flex flex-col"
              onBlur={(event) => {
                if (event.target === nameRef.current) {
                  setNameTouched(form.name !== "");
                }
              }}
            >
              <AddGroupQuestions
                draft={shown}
                onChange={edit}
                onMemberChange={(person, on) =>
                  setForm((f) => ({
                    ...f,
                    members: on
                      ? [...new Set([...f.members, person])]
                      : f.members.filter((m) => m !== person),
                  }))
                }
                onAccessChange={(ids, value) =>
                  setForm((f) => ({
                    ...f,
                    access: withFolderChoice(rows, f.access, ids, value),
                  }))
                }
                users={users}
                access={{
                  rows,
                  failed: null,
                  fileSystems: fileSystems.data?.data,
                }}
                nameError={nameError}
                commentError={commentError}
                attempt={attempt}
                moreOpen={moreOpen}
                onMoreOpen={setMoreOpen}
                running={run !== null}
                you={session.status === "signedIn" ? session.username : null}
                refs={{ name: nameRef, comment: commentRef }}
              />
            </div>
          </div>
        }
        rail={rail}
        bar={run === null ? actionBar("bar") : undefined}
      />
      <FormReviewSheet
        open={review && run === null}
        onOpenChange={setReview}
        title={t("addShare.whatThisDoes")}
      >
        {drawing}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => {
            setReview(false);
            press();
          }}
          cancelLabel={t("addShare.cancel")}
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
    </>
  );
}

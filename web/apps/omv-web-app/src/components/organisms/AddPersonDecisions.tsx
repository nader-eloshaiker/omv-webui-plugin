// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a person" (redesign-users 4; phase 5 users design 6.1 to 6.3, 6.7, 6.8; Flow B; P6, P7, P8;
// Q5): the questions on the left (AddPersonQuestions), the rail on the right with the access picture
// of the person as the answers make them, what pressing the button does, and the button. The reads the
// rules need come first; when the people, the groups or the shared folders cannot be read nothing is
// offered (fail closed), and the other reads only take away what they feed (the SSH line, the home
// folder sentence, the Sharing marks, the SSH and administrator choices).
//
// The press checks every field (0.6, 0.7) and, when one is refused, the error summary takes focus and
// names each problem. With none it starts the run at once: the rail's summary is the summary, so there
// is no second page to confirm on. The summary has no typed confirmation: nothing is erased (UI-8).
//
// The password lives only in this form's state while it is typed; it is handed to the run as it starts
// and cleared here at once, and it goes when the form is left. It is never in the draft, the summary,
// the run, an announcement or storage (0.7, UI-6). Nothing that gives access or power is preselected.
import type {
  ConfiguredFilesystem,
  HomeFolderSettings,
  SharedFolder,
  SmbShareRow,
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
  type AccessPictureRoute,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import {
  FolderOpen,
  House,
  Info,
  ShieldUser,
  SquareTerminal,
  UserPlus,
  Users,
} from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { useUsersApi } from "../../hooks/useUsersApi.ts";
import {
  useGroupCheck,
  useHomeSettings,
  useSshSettings,
} from "../../hooks/useUsersReads.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { accessByAccount } from "../../users/accessByAccount.ts";
import {
  addPersonStore,
  clearAddPerson,
  clearAddPersonDraft,
  passwordProblem,
  saveAddPersonDraft,
  startAddPerson,
  type AddPersonChoices,
  type AddPersonDraft,
} from "../../users/addPersonFlow.ts";
import { encryptedConnection } from "../../users/connection.ts";
import { descriptionProblem, newNameProblem } from "../../users/nameRules.ts";
import {
  decideFolder,
  listWords,
  opensOf,
  personFolders,
  pictureRoutes,
  type AccessState,
  type PersonFolder,
} from "../../users/personAccess.ts";
import { emailProblem, sshLineOf } from "../../users/personPage.ts";
import { ADMIN_GROUP, SSH_GROUP } from "../../users/systemGroups.ts";
import { byName } from "../../users/usersList.ts";
import { Slotted } from "../atoms/Slotted.tsx";
import { PasswordHttpNotice } from "../molecules/PasswordHttpNotice.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  AddPersonQuestions,
  type AddPersonField,
  type MoreOpen,
} from "./AddPersonQuestions.tsx";
import { AddPersonRun } from "./AddPersonRun.tsx";
import { PersonAside } from "./PersonSummary.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;
const ICON_16 = "size-4";
/** The row key while no name is typed: no OMV name has a space, so it matches no stored entry. */
const NO_NAME = " new person";

/** The reads of 6.1; the first three are needed, the rest only feed what they show. */
export function AddPersonDecisions() {
  const { t } = useTranslation();
  const users = useUserAccounts();
  const groups = useUserGroups();
  const folders = useSharedFoldersAll();
  const shares = useSmbShares();
  const fileSystems = useShareFileSystems();
  const ssh = useSshSettings();
  const home = useHomeSettings();

  const needed = [
    { q: users, words: t("users.loadFailed") },
    { q: groups, words: t("personGroups.loadFailed") },
    { q: folders, words: t("personAccess.loadFailed") },
  ];
  const failed = needed.find((r) => r.q.isError && r.q.data === undefined);
  if (failed !== undefined) {
    return (
      <div className="flex max-w-160 flex-col gap-2">
        <p className="font-medium">{t("addPerson.readsFailed")}</p>
        <ReadFailed
          error={failed.q.error}
          onRetry={() => {
            for (const r of needed) {
              if (r.q.isError) {
                void r.q.refetch();
              }
            }
          }}
          retrying={needed.some((r) => r.q.isFetching)}
        >
          {failed.words}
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
        {t("addPerson.loading")}
      </p>
    );
  }
  return (
    <AddPersonForm
      users={users.data.data}
      groups={groups.data.data}
      folders={folders.data.data}
      shares={shares.data?.data ?? []}
      fileSystems={fileSystems.data?.data}
      ssh={{ data: ssh.data, failed: ssh.isError }}
      home={home.data}
    />
  );
}

const newDraft = (): AddPersonDraft => ({
  name: "",
  email: "",
  comment: "",
  groups: [],
  admin: false,
  ssh: false,
  access: {},
});

const closedMore = (): MoreOpen => ({ email: false, ssh: false });

/** A plain part of a sentence, or one shown in bold: its text, and how it is drawn. */
interface Part {
  text: string;
  node?: ReactNode;
}

const sentence = <K extends string>(
  build: (values: Record<K, string>) => string,
  parts: Record<K, Part>,
): { words: string; content: ReactNode } => {
  const entries = Object.entries(parts) as [K, Part][];
  const plain = Object.fromEntries(
    entries.map(([k, v]) => [k, v.text]),
  ) as Record<K, string>;
  const nodes = Object.fromEntries(
    entries.map(([k, v]) => [k, v.node ?? v.text]),
  ) as Record<K, ReactNode>;
  return {
    words: build(plain),
    content: <Slotted sentence={build} values={nodes} />,
  };
};

const bold = (text: string): Part => ({ text, node: <strong>{text}</strong> });
const plain = (text: string): Part => ({ text });

/**
 * The folder rows for a name that is not stored yet: the person's own stored entries are left out, so
 * a name that is taken (a refusal the press shows) never shows another account's access as theirs.
 */
function newPersonFolders(
  key: string,
  folders: readonly SharedFolder[],
  users: readonly UserAccount[],
  groups: readonly UserGroup[],
  shares: readonly SmbShareRow[],
): PersonFolder[] {
  return personFolders(
    accessByAccount(
      "user",
      key,
      folders,
      [...users.filter((u) => u.name !== key), { name: key, groups: [] }],
      groups,
      shares,
    ),
  ).map((f) => ({
    ...f,
    stored: {
      own: new Map([...f.stored.own].filter(([n]) => n !== key)),
      viaGroup: f.stored.viaGroup,
    },
  }));
}

function AddPersonForm({
  users,
  groups,
  folders,
  shares,
  fileSystems,
  ssh,
  home,
}: {
  users: readonly UserAccount[];
  groups: readonly UserGroup[];
  folders: readonly SharedFolder[];
  shares: readonly SmbShareRow[];
  fileSystems: readonly ConfiguredFilesystem[] | undefined;
  ssh: {
    data:
      | {
          enable: boolean;
          passwordauthentication: boolean;
          pubkeyauthentication: boolean;
        }
      | undefined;
    failed: boolean;
  };
  home: HomeFolderSettings | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const usersApi = useUsersApi();
  const fsApi = useFsApi();
  const adminGroup = useGroupCheck(ADMIN_GROUP);
  const sshGroup = useGroupCheck(SSH_GROUP);
  const { run } = useMemoryStore(addPersonStore);
  const notice = encryptedConnection() ? undefined : <PasswordHttpNotice />;
  const [draft, setDraft] = useState<AddPersonDraft>(
    () => addPersonStore.getState().draft ?? newDraft(),
  );
  // The password, only here and only while typed (0.7, UI-6).
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const [more, setMore] = useState<MoreOpen>(closedMore);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const againRef = useRef<HTMLInputElement>(null);
  const foldersRef = useRef<HTMLDivElement>(null);
  const refs = {
    name: nameRef,
    comment: commentRef,
    email: emailRef,
    password: passwordRef,
    again: againRef,
  };
  const railHeadingId = useId();

  // The form opens at its first question; a run shown again keeps focus where the rail puts it.
  useEffect(() => {
    if (addPersonStore.getState().run === null) {
      nameRef.current?.focus();
    }
  }, []);

  // While a run lasts, the questions show what it was started with, read only.
  const shown: AddPersonDraft = run === null ? draft : run.choices;
  const name = shown.name;
  const key = name === "" ? NO_NAME : name;
  const rows = useMemo(
    () => newPersonFolders(key, folders, users, groups, shares),
    [key, folders, users, groups, shares],
  );
  const state: AccessState = { choices: shown.access, groups: shown.groups };
  const homeFolder =
    home?.enable === true
      ? (folders.find((f) => f.uuid === home.sharedfolderref) ?? null)
      : null;

  // The name (0.6): its length and characters as it is typed; the reserved names and the lists too
  // after a press.
  const nameIssue = (withAll: boolean): string | undefined => {
    const problem = newNameProblem(name, "person", withAll);
    if (problem !== null) {
      return problem.key === "reserved" || problem.key === "reservedHere"
        ? t(`addPerson.name.${problem.key}`, { name: isolateName(name) })
        : t(`addPerson.name.${problem.key}`);
    }
    if (withAll && users.some((u) => u.name === name)) {
      return t("addPerson.name.takenPerson", { name: isolateName(name) });
    }
    if (withAll && groups.some((g) => g.name === name)) {
      return t("addPerson.name.takenGroup", { name: isolateName(name) });
    }
    return undefined;
  };

  /** Every refusal, in the order of the form. */
  const found = (): { id: AddPersonField; message: string }[] => {
    const out: { id: AddPersonField; message: string }[] = [];
    const nameWords = nameIssue(true);
    if (nameWords !== undefined) {
      out.push({ id: "name", message: nameWords });
    }
    const comment = descriptionProblem(draft.comment);
    if (comment !== null) {
      out.push({
        id: "comment",
        message:
          comment.key === "tooLong"
            ? t("person.details.descriptionTooLong")
            : t("person.details.descriptionChars"),
      });
    }
    if (emailProblem(draft.email.trim())) {
      out.push({ id: "email", message: t("person.details.emailInvalid") });
    }
    const typed = passwordProblem(password, again);
    if (typed === "empty") {
      out.push({ id: "password", message: t("addPerson.password.empty") });
    } else if (typed === "lineBreak") {
      out.push({ id: "password", message: t("password.lineBreak") });
    } else if (typed === "mismatch") {
      out.push({ id: "again", message: t("password.mismatch") });
    }
    return out;
  };
  const problems = attempt > 0 && run === null ? found() : [];
  const errors: Partial<Record<AddPersonField, string>> = Object.fromEntries(
    problems.map((p) => [p.id, p.message]),
  );
  if (errors.name === undefined && run === null && name !== "") {
    const live = nameIssue(false);
    if (live !== undefined) {
      errors.name = live;
    }
  }

  const primary =
    name.trim() === ""
      ? t("addPerson.confirm")
      : t("addPersonForm.add", { name: inertBidi(name) });

  // ---- What pressing the button does (redesign-users 4) ----------------------------------------
  const items = (() => {
    const out: {
      id: string;
      words: string;
      content?: ReactNode;
      tone?: "default" | "warning";
      icon?: ReactNode;
    }[] = [];
    const shownName = inertBidi(name);
    const comment = inertBidi(shown.comment.trim());
    out.push({
      id: "adds",
      icon: <UserPlus aria-hidden="true" className={ICON_16} />,
      ...(name === ""
        ? { words: t("addPersonForm.sum.addsNoName") }
        : sentence((v) => t("addPersonForm.sum.adds", v), {
            who: bold(comment === "" ? shownName : comment),
            name: bold(shownName),
          })),
    });

    const level = (access: "rw" | "ro") => t(`accessPicture.${access}`);
    const via = new Map<string, string[]>();
    const own: string[] = [];
    for (const f of rows) {
      const decided = decideFolder(f, key, state);
      if (decided === null || decided.access === "blocked") {
        continue;
      }
      const words = t("addPersonForm.sum.folder", {
        folder: inertBidi(f.folder.name),
        level: level(decided.access),
      });
      if (decided.via.kind === "group") {
        via.set(decided.via.group, [
          ...(via.get(decided.via.group) ?? []),
          words,
        ]);
      } else {
        own.push(words);
      }
    }
    const people = <Users aria-hidden="true" className={ICON_16} />;
    for (const [group, list] of [...via.entries()].sort((a, b) =>
      byName(a[0], b[0]),
    )) {
      out.push({
        id: `via:${group}`,
        icon: people,
        ...sentence((v) => t("addPersonForm.sum.through", v), {
          list: plain(listWords(list)),
          group: bold(inertBidi(group)),
        }),
      });
    }
    if (own.length > 0) {
      const also = via.size > 0;
      out.push({
        id: "own",
        icon: <FolderOpen aria-hidden="true" className={ICON_16} />,
        ...(name === ""
          ? {
              words: t(
                also
                  ? "addPersonForm.sum.ownAlsoThem"
                  : "addPersonForm.sum.ownThem",
                { list: listWords(own) },
              ),
            }
          : sentence(
              (v) =>
                t(
                  also ? "addPersonForm.sum.ownAlso" : "addPersonForm.sum.own",
                  v,
                ),
              { list: plain(listWords(own)), name: bold(shownName) },
            )),
      });
    }
    if (via.size === 0 && own.length === 0) {
      out.push({
        id: "opens",
        icon: people,
        words: t("addPersonForm.sum.none"),
      });
    }
    out.push(
      shown.admin
        ? {
            id: "role",
            tone: "warning",
            icon: <ShieldUser aria-hidden="true" className={ICON_16} />,
            words: t("addPersonForm.sum.admin"),
          }
        : {
            id: "role",
            icon: <Info aria-hidden="true" className={ICON_16} />,
            words: t("addPersonForm.sum.noAdmin"),
          },
    );
    if (shown.ssh) {
      out.push({
        id: "ssh",
        icon: <SquareTerminal aria-hidden="true" className={ICON_16} />,
        words: t("addPersonForm.sum.ssh"),
      });
    }
    if (homeFolder !== null) {
      out.push({
        id: "home",
        icon: <House aria-hidden="true" className={ICON_16} />,
        ...sentence((v) => t("addPersonForm.sum.home", v), {
          folder: bold(inertBidi(homeFolder.name)),
        }),
      });
    }
    out.push({
      id: "effect",
      icon: <Info aria-hidden="true" className={ICON_16} />,
      ...sentence((v) => t("addPersonForm.sum.effect", v), {
        action: bold(primary),
      }),
    });
    return out;
  })();

  const change = (patch: Partial<AddPersonDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    const refused = found();
    if (refused.length > 0) {
      if (refused.some((p) => p.id === "email")) {
        setMore((m) => ({ ...m, email: true }));
      }
      setAttempt((a) => a + 1);
      return;
    }
    const clean: AddPersonDraft = { ...draft, email: draft.email.trim() };
    saveAddPersonDraft(clean);
    const fixed: AddPersonChoices = {
      ...clean,
      folderNames: Object.fromEntries(folders.map((f) => [f.uuid, f.name])),
      homeFolder: homeFolder?.name ?? null,
    };
    // The password leaves the form as the run starts (0.7, UI-6).
    const typed = password;
    setPassword("");
    setAgain("");
    setReview(false);
    startAddPerson(
      { users: usersApi, apply: fsApi.apply },
      { apply: t("addPerson.task.apply", { name: fixed.name }) },
      fixed,
      typed,
    );
  };

  /** "Add another person", "Start again": a fresh form. */
  const another = () => {
    clearAddPerson();
    clearAddPersonDraft();
    setDraft(newDraft());
    setPassword("");
    setAgain("");
    setAttempt(0);
    setMore(closedMore());
    requestAnimationFrame(() => {
      nameRef.current?.focus();
    });
  };

  const goTo = (id: string) => {
    const field = id as AddPersonField;
    const focus = () => {
      const el = refs[field].current;
      el?.focus();
      el?.scrollIntoView?.({ block: "nearest" });
    };
    if (field === "email" && !more.email) {
      setMore((m) => ({ ...m, email: true }));
      requestAnimationFrame(focus);
      return;
    }
    focus();
  };

  const routes: AccessPictureRoute[] = pictureRoutes(rows, key, state);
  const picture = (
    <PersonAside
      name={name}
      admin={shown.admin}
      ssh={shown.ssh}
      routes={routes}
      routesRead
      state="new"
    />
  );
  const errorSummary = (
    <ErrorSummary
      title={t("addShare.problems", { count: problems.length })}
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addShare.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/usermgmt/users" });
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
        {picture}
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
        {picture}
        <AddPersonRun
          run={run}
          headingId={railHeadingId}
          opens={opensOf(rows, key, {
            choices: run.choices.access,
            groups: run.choices.groups,
          })}
          onAgain={another}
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
            <AddPersonQuestions
              draft={shown}
              onChange={change}
              password={password}
              again={again}
              onPassword={setPassword}
              onAgain={setAgain}
              errors={errors}
              attempt={attempt}
              more={more}
              onMore={(patch) => {
                setMore((m) => ({ ...m, ...patch }));
              }}
              groups={groups}
              folders={rows}
              fileSystems={fileSystems}
              adminGroup={adminGroup}
              sshGroup={sshGroup}
              sshLine={sshLineOf(ssh.data, ssh.failed, 0)}
              notice={notice}
              busy={run !== null}
              saving={run !== null && run.phase.kind === "running"}
              refs={refs}
              foldersRef={foldersRef}
            />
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
        {picture}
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

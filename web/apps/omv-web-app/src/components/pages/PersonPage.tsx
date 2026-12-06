// SPDX-License-Identifier: GPL-3.0-or-later
// A person's page (redesign-users 3; phase 5 users design 2 to 5 and 7), for administrators: what can
// they open, and can they control the NAS? `address` is the account name from the route, already
// checked against OMV's pattern (null when it failed): a null address makes no call at all (UI-4).
// Otherwise the page reads, in parallel, the whole-list reads of 2.1 and finds the row whose `name`
// matches exactly; every later call uses that row's name, never the address. A built-in account is
// not in the list, so it is not found here. A normal user gets the "only administrators" page, and
// nothing is called first.
//
// Composed as the shared folder's page: the header with the breadcrumb, the avatar and the name, the
// answer, the access picture on its plate to the right at 1024px and wider, "Read at" with Refresh and
// the jump links; "What to do now" when users 2.4 says so; What they can open, Groups, What they may
// change, Password, Details and Delete. Every change on the page (folder rows, groups, the role, SSH,
// the description and the email address) is one draft (personDraft), counted and saved by one save bar
// (3.8): while it holds anything the page does not read again on window focus, Refresh asks first, and
// leaving asks through the router's block. A change of role or SSH is confirmed first (users 3.5).
// Password and Delete are dialogs outside the bar: a password typed in its dialog is never part of the
// draft, and closing the dialog clears it (UI-6). The address's `#person-password` and
// `#person-delete` (the Users list's row menu) move focus to that section's button; they never open
// a dialog (UI-4). After a deletion its result takes the place of the page's content. The name is shown
// with its bidirectional controls as "�" in the breadcrumb, the title and the document title.
import type { UserAccount } from "@omv-webui/react-api-omv/generated";
import {
  BreadcrumbItem,
  Breadcrumbs,
  ConfirmDialog,
  EmptyState,
  FactListSkeleton,
  JobResult,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@omv-webui/react-ui-components";
import {
  Link,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { homeState } from "../../homeFolders/homeModel.ts";
import { usePersonSaveFlow } from "../../hooks/usePersonSaveFlow.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useSharesSystem,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import {
  useGroupCheck,
  useHomeSettings,
  useSshSettings,
  useUsersServices,
} from "../../hooks/useUsersReads.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { accessByAccount } from "../../users/accessByAccount.ts";
import {
  personDeleteOf,
  personDeletes,
  type DeleteStep,
} from "../../users/deletePersonFlow.ts";
import {
  opensOf,
  personFolders,
  pictureRoutes,
  type AccessState,
} from "../../users/personAccess.ts";
import {
  draftDescription,
  draftEmail,
  draftGroups,
  draftPowers,
  EMPTY_PERSON_DRAFT,
  personChanges,
  storedOwn,
  withAccess,
  withDescription,
  withEmail,
  withGroups,
  withPowers,
  type GroupKnown,
  type PersonBase,
  type PersonDraft,
} from "../../users/personDraft.ts";
import {
  PERSON_SECTIONS,
  personTodo,
  sshLineOf,
  type GroupCheck,
} from "../../users/personPage.ts";
import { ADMIN_GROUP, SSH_GROUP } from "../../users/systemGroups.ts";
import {
  isAdministrator,
  mayUseSsh,
  omvGroupsOf,
  selfReading,
  sshReading,
} from "../../users/userModel.ts";
import { warnedGroupsOf } from "../../users/usersList.ts";
import {
  accountId,
  accountSectionPending,
  usersSession,
} from "../../users/usersSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { Slotted } from "../atoms/Slotted.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { PersonAccessSection } from "../organisms/PersonAccessSection.tsx";
import type { PersonDeleteOutcome } from "../organisms/PersonDeleteDialog.tsx";
import { PersonDeleteSection } from "../organisms/PersonDeleteSection.tsx";
import { PersonDetails, type HomeFact } from "../organisms/PersonDetails.tsx";
import { PersonGroupsSection } from "../organisms/PersonGroupsSection.tsx";
import { PersonPasswordSection } from "../organisms/PersonPasswordSection.tsx";
import { PersonPowersSection } from "../organisms/PersonPowersSection.tsx";
import {
  PersonPowersDialog,
  PersonSaveBar,
} from "../organisms/PersonSaveBar.tsx";
import {
  PersonAnswer,
  PersonAside,
  PersonOnThisPage,
  PersonSubtitle,
  PersonTitle,
} from "../organisms/PersonSummary.tsx";
import { PersonTodoCard } from "../organisms/PersonTodoCard.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function PersonRoutePage() {
  const { name } = useParams({ from: "/_signedIn/usermgmt/users/$name" });
  return <PersonPage address={name} />;
}

export function PersonPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("users.title")} />;
  }
  // A value that failed the name pattern never reaches a call (UI-4).
  return address === null ? (
    <NotFound name={null} />
  ) : (
    <Found address={address} sessionName={session.username} />
  );
}

function Crumbs({ current }: { current?: string }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/usermgmt/users" />}>
        {t("users.title")}
      </BreadcrumbItem>
      {current === undefined ? null : (
        <BreadcrumbItem current>
          <bdi dir="auto">{inertBidi(current)}</bdi>
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

/** 2.6: the address's name, as text, only when it matched the pattern. */
function NotFound({ name }: { name: string | null }) {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("users.title")}</PageTitle>}
      />
      <PageSection>
        <EmptyState
          action={
            <Link to="/usermgmt/users" className={routerLinkClass}>
              {t("person.toList")}
            </Link>
          }
        >
          {name === null ? (
            t("person.notFoundPlain")
          ) : (
            <Slotted
              sentence={(tokens) => t("person.notFound", tokens)}
              values={{ name: <PersonNameText value={name} /> }}
            />
          )}
        </EmptyState>
      </PageSection>
    </Page>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <Page aria-busy="true">
      <div className="flex flex-col gap-group">
        <p role="status" className="text-muted-foreground">
          {t("person.loading")}
        </p>
        <div aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton className="w-24" />
          <Skeleton shape="block" className="h-8 w-56" />
        </div>
        <FactListSkeleton rows={6} />
      </div>
      {["can", "groups", "access", "password"].map((part) => (
        <div key={part} aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton shape="block" className="h-6 w-48" />
          <Skeleton className="w-2/3" />
        </div>
      ))}
    </Page>
  );
}

interface Deleted {
  name: string;
  stoppedAt: DeleteStep | undefined;
}

/** 7.4's result, in place of the page's content. */
function DeletedResult({ deleted }: { deleted: Deleted }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const slot = { name: <PersonNameText value={deleted.name} /> };
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("users.title")}</PageTitle>}
      />
      <PageSection>
        <JobResult
          result={{
            status: "succeeded",
            statusLabel: t("addStorage.state.succeeded"),
            message: (
              <>
                <span className="block">
                  <Trans i18nKey="personDelete.done" components={slot} />
                </span>
                {deleted.stoppedAt === "access" ? (
                  <span className="block">
                    {t("personDelete.failed.accessStop")}
                  </span>
                ) : deleted.stoppedAt === "save" ? (
                  <span className="block">
                    <Trans
                      i18nKey="personDelete.failed.saveBody"
                      components={slot}
                    />
                  </span>
                ) : null}
              </>
            ),
          }}
          dismissLabel={t("zfsDelete.dismiss")}
          onDismiss={() => void navigate({ to: "/usermgmt/users" })}
        />
        <p>
          <Link to="/usermgmt/users" className={routerLinkClass}>
            {t("personDelete.toList")}
          </Link>
        </p>
      </PageSection>
    </Page>
  );
}

const known = (check: GroupCheck): GroupKnown =>
  check.kind === "ok" ? "ok" : check.kind === "missing" ? "missing" : "unknown";

/** The sections the address's hash may name, and the control in each that takes focus. */
const FOCUSED_BY_HASH: readonly string[] = [
  PERSON_SECTIONS.password,
  PERSON_SECTIONS.delete,
];

/**
 * `#person-password` and `#person-delete` (the Users list's row menu): the section is scrolled to and
 * its first button or link takes focus, once per hash. Nothing is opened (UI-4).
 */
function useFocusFromHash(ready: boolean) {
  const hash = useRouterState({ select: (s) => s.location.hash });
  const doneRef = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !FOCUSED_BY_HASH.includes(hash) || doneRef.current === hash) {
      return;
    }
    doneRef.current = hash;
    const section = document.getElementById(hash);
    section?.scrollIntoView?.({ block: "center" });
    section?.querySelector<HTMLElement>("button, a[href]")?.focus();
  }, [hash, ready]);
}

function Found({
  address,
  sessionName,
}: {
  address: string;
  sessionName: string | null;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<PersonDraft>(EMPTY_PERSON_DRAFT);
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const lastRowRef = useRef<UserAccount | undefined>(undefined);
  useMemoryStore(personDeletes);
  const unsaved = personHasChanges(draft);
  // While the page holds changes, nothing reads again on focus (2.1).
  const people = useUserAccounts({ focus: !unsaved });

  if (deleted !== null) {
    return <DeletedResult deleted={deleted} />;
  }
  if (people.data === undefined) {
    if (people.isError) {
      return (
        <Page>
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("users.title")}</PageTitle>}
          />
          <PageSection>
            <ReadFailed
              error={people.error}
              retrying={people.isFetching}
              onRetry={() => void people.refetch()}
            >
              {t("person.loadFailed")}
            </ReadFailed>
          </PageSection>
        </Page>
      );
    }
    return <Loading />;
  }
  const listed = people.data.data.find((u) => u.name === address);
  // While this session's deletion of them runs, the page (and its dialog) stays on the row it had.
  const row =
    listed ??
    (personDeleteOf(address) === undefined ? undefined : lastRowRef.current);
  if (row === undefined) {
    return <NotFound name={address} />;
  }
  lastRowRef.current = row;
  return (
    <Sections
      person={row}
      users={people.data.data}
      readAt={people.dataUpdatedAt}
      refreshing={people.isFetching}
      refetchPeople={() => people.refetch().then(() => undefined)}
      sessionName={sessionName}
      draft={draft}
      setDraft={setDraft}
      onDeleted={setDeleted}
    />
  );
}

const personHasChanges = (d: PersonDraft) =>
  Object.keys(d.access).length > 0 ||
  d.groups !== null ||
  d.admin !== null ||
  d.ssh !== null ||
  d.description !== null ||
  d.email !== null;

function Sections({
  person,
  users,
  readAt,
  refreshing,
  refetchPeople,
  sessionName,
  draft,
  setDraft,
  onDeleted,
}: {
  person: UserAccount;
  users: readonly UserAccount[];
  readAt: number;
  refreshing: boolean;
  refetchPeople: () => Promise<void>;
  sessionName: string | null;
  draft: PersonDraft;
  setDraft: React.Dispatch<React.SetStateAction<PersonDraft>>;
  onDeleted: (deleted: Deleted) => void;
}) {
  const { t } = useTranslation();
  const memory = useMemoryStore(usersSession);
  const listRef = useRef<HTMLDivElement>(null);
  const [askRefresh, setAskRefresh] = useState(false);
  const unsaved = personHasChanges(draft);
  const focus = { focus: !unsaved };
  const groups = useUserGroups(focus);
  const folders = useSharedFoldersAll(focus);
  const shares = useSmbShares(focus);
  const fileSystems = useShareFileSystems(focus);
  const ssh = useSshSettings(focus);
  const services = useUsersServices(focus);
  const home = useHomeSettings(focus);
  const system = useSharesSystem();
  const adminGroup = useGroupCheck(ADMIN_GROUP);
  const sshGroup = useGroupCheck(SSH_GROUP);

  const name = person.name;
  const pending = system.pending ?? [];
  const self = selfReading(sessionName, name);
  const id = accountId("user", name);
  const omvGroups = groups.data?.data;

  const rows =
    folders.data === undefined || omvGroups === undefined
      ? undefined
      : personFolders(
          accessByAccount(
            "user",
            name,
            folders.data.data,
            users,
            omvGroups,
            shares.data?.data ?? [],
          ),
        );
  const base: PersonBase = {
    person,
    groups: omvGroups === undefined ? [] : omvGroupsOf(person, omvGroups),
    folders: rows ?? [],
  };

  const refreshAll = async () => {
    await Promise.all([
      refetchPeople(),
      groups.refetch(),
      folders.refetch(),
      shares.refetch(),
      fileSystems.refetch(),
      ssh.refetch(),
      services.refetch(),
      home.refetch(),
    ]);
  };
  const flow = usePersonSaveFlow({
    base,
    draft,
    setDraft,
    self,
    adminGroup: known(adminGroup),
    sshGroup: known(sshGroup),
    omvGroups,
    reread: refreshAll,
  });
  useFocusFromHash(true);

  const changes = personChanges(base, draft);
  const edit = (next: (d: PersonDraft) => PersonDraft) => {
    if (flow.flow.kind !== "failed") {
      flow.reset();
    }
    flow.clearNote();
    setDraft(next);
  };
  const refresh = () => {
    if (unsaved) {
      setAskRefresh(true);
      return;
    }
    void refreshAll();
  };
  // "Show the current details": read again; the reader's changes stay, on what is stored now.
  const showCurrent = () => {
    const refusal = flow.flow.kind === "refused" ? flow.flow.refusal : null;
    if (refusal?.kind === "folderChanged") {
      setDraft((d) => ({
        ...d,
        openedOn: {
          ...d.openedOn,
          ...Object.fromEntries(
            refusal.folders.map((f) => [f.uuid, f.privileges]),
          ),
        },
      }));
    }
    flow.reset();
    void refreshAll();
  };

  const sshService = services.data?.data.find((s) => s.name === "ssh");
  const reading = sshReading(person, {
    settings: ssh.isError ? null : (ssh.data ?? null),
    running: sshService?.running,
    pending: pending.includes("ssh"),
  });
  const sshLine = sshLineOf(
    ssh.data,
    ssh.isError,
    (person.sshpubkeys ?? []).length,
  );

  const stored: AccessState = { choices: {}, groups: base.groups };
  const now: AccessState = {
    choices: draft.access,
    groups: draftGroups(base, draft),
  };
  const storedOpens =
    rows === undefined ? undefined : opensOf(rows, name, stored);
  const readFailed =
    rows === undefined && (folders.isError || groups.isError)
      ? {
          error: folders.isError ? folders.error : groups.error,
          onRetry: () => {
            void folders.refetch();
            void groups.refetch();
          },
          retrying: folders.isFetching || groups.isFetching,
        }
      : null;

  const homeRead =
    home.data === undefined || folders.data === undefined
      ? undefined
      : homeState(
          home.data,
          folders.data.data,
          fileSystems.data?.data ?? [],
          pending,
        );
  const homeFact: HomeFact =
    homeRead === undefined
      ? { kind: "unknown" }
      : homeRead.kind === "on"
        ? { kind: "on", folder: homeRead.folder }
        : homeRead.kind === "off"
          ? { kind: "off" }
          : { kind: "gone" };
  const todo = personTodo({
    warnedGroups:
      omvGroups === undefined ? [] : warnedGroupsOf(person, omvGroups),
    ssh: reading,
    opens:
      storedOpens === undefined || rows === undefined
        ? undefined
        : {
            folders: rows.length,
            open: storedOpens.rw.length + storedOpens.ro.length,
          },
    home: homeRead,
  });
  const unreadForDelete = folders.isError
    ? { error: folders.error }
    : shares.isError
      ? { error: shares.error }
      : home.isError
        ? { error: home.error }
        : null;

  const powers = draftPowers(base, draft);
  const storedPowers = {
    admin: isAdministrator(person),
    ssh: mayUseSsh(person),
  };
  const accessPending = accountSectionPending(memory, id, "access", pending);
  const problems = flow.flow.kind === "problems" ? flow.flow.problems : [];
  const flagged = [
    ...problems.flatMap((p) => (p.kind === "lastAccess" ? [p.uuid] : [])),
    ...(flow.flow.kind === "refused" && flow.flow.refusal.kind === "lastAccess"
      ? flow.flow.refusal.uuids
      : []),
  ];
  const descriptionProblemKey =
    problems.find((p) => p.kind === "description")?.key ?? null;
  const folderName = (uuid: string) =>
    rows?.find((f) => f.folder.uuid === uuid)?.folder.name ?? uuid;

  return (
    <Page aria-busy={refreshing || undefined} className="pb-section">
      <PageHeader
        before={<Crumbs current={name} />}
        title={
          <PageTitle
            documentTitle={t("person.docTitle", { name: inertBidi(name) })}
          >
            <PersonTitle name={name} />
          </PageTitle>
        }
        subtitle={<PersonSubtitle person={person} />}
        aside={
          <PersonAside
            name={name}
            admin={powers.admin}
            ssh={powers.ssh}
            adminPending={changes.admin !== null}
            sshPending={changes.ssh !== null}
            routes={
              rows === undefined ? [] : pictureRoutes(rows, name, now, stored)
            }
            routesRead={rows !== undefined}
          />
        }
      >
        {self === "self" ? (
          <p className="text-sm">
            {t("person.isYou")}{" "}
            <Link to="/account/settings" className={routerLinkClass}>
              {t("person.yourAccount")}
            </Link>
          </p>
        ) : null}
        <PersonAnswer
          name={name}
          opens={readFailed === null ? storedOpens : null}
          admin={storedPowers.admin}
          ssh={storedPowers.ssh}
          pending={accessPending}
          readAt={readAt}
          onRefresh={refresh}
          refreshing={refreshing}
        />
        <PersonOnThisPage name={name} />
      </PageHeader>

      {todo === null ? null : (
        <PersonTodoCard
          todo={todo}
          name={name}
          onChooseFolders={() => {
            const list = listRef.current;
            list?.scrollIntoView?.({ block: "center" });
            (
              list?.querySelector<HTMLElement>("[role=radio][tabindex='0']") ??
              list?.querySelector<HTMLElement>("[role=radio], button") ??
              list
            )?.focus();
          }}
        />
      )}

      <PersonAccessSection
        id={PERSON_SECTIONS.open}
        name={name}
        folders={rows}
        failed={readFailed}
        fileSystems={fileSystems.data?.data}
        state={now}
        initialOf={(f) => storedOwn(f, name)}
        onChange={(uuid, value) =>
          edit((d) => withAccess(base, d, uuid, value))
        }
        onChangeMany={(uuids, value) =>
          edit((d) =>
            uuids.reduce((acc, uuid) => withAccess(base, acc, uuid, value), d),
          )
        }
        flagged={flagged}
        pending={accessPending}
        saving={flow.running}
        listRef={listRef}
      />

      <PersonGroupsSection
        id={PERSON_SECTIONS.groups}
        name={name}
        groups={{
          data: omvGroups,
          failed: groups.isError && groups.data === undefined,
          error: groups.error,
          retry: () => void groups.refetch(),
        }}
        folders={rows}
        value={now.groups}
        initialValue={base.groups}
        onChange={(next) => edit((d) => withGroups(base, d, next))}
        saving={flow.running}
      />

      <PersonPowersSection
        id={PERSON_SECTIONS.powers}
        person={person}
        groups={omvGroups}
        self={self}
        adminGroup={adminGroup}
        sshGroup={sshGroup}
        sshLine={sshLine}
        admin={powers.admin}
        ssh={powers.ssh}
        initial={storedPowers}
        onChange={(next) => edit((d) => withPowers(base, d, next))}
        saving={flow.running}
      />

      <PersonPasswordSection
        id={PERSON_SECTIONS.password}
        person={person}
        self={self}
        onShowCurrent={() => void refreshAll()}
      />

      <PersonDetails
        id={PERSON_SECTIONS.details}
        person={person}
        home={homeFact}
        description={draftDescription(base, draft)}
        email={draftEmail(base, draft)}
        onDescriptionChange={(value) =>
          edit((d) => withDescription(base, d, value))
        }
        onEmailChange={(value) => edit((d) => withEmail(base, d, value))}
        descriptionChanged={changes.description}
        emailChanged={changes.email}
        problems={{
          description: descriptionProblemKey,
          email: problems.some((p) => p.kind === "email"),
        }}
        emailPending={accountSectionPending(memory, id, "email", pending)}
        saving={flow.running}
      />

      <PersonDeleteSection
        id={PERSON_SECTIONS.delete}
        person={person}
        self={self}
        unread={unreadForDelete}
        onRetry={() => void refreshAll()}
        onShowCurrent={() => void refreshAll()}
        onDone={(outcome: PersonDeleteOutcome, at?: DeleteStep) => {
          if (outcome === "unknown") {
            void refreshAll();
            return;
          }
          setDraft(EMPTY_PERSON_DRAFT);
          onDeleted({ name, stoppedAt: at });
        }}
      />

      <PersonSaveBar
        name={name}
        changes={changes}
        flow={flow.flow}
        savedNote={flow.savedNote}
        folderName={folderName}
        onSave={flow.save}
        onDiscard={() => {
          flow.reset();
          setDraft(EMPTY_PERSON_DRAFT);
        }}
        onShowCurrent={showCurrent}
      />

      <PersonPowersDialog
        open={flow.flow.kind === "confirm"}
        name={name}
        changes={changes}
        users={users}
        sshLine={sshLine}
        onCancel={flow.reset}
        onConfirm={flow.confirm}
      />

      <ConfirmDialog
        open={askRefresh}
        onOpenChange={setAskRefresh}
        title={t("sharedFolder.unsaved.title")}
        description={t("sharedFolder.unsaved.body")}
        cancelLabel={t("sharedFolder.unsaved.keep")}
        confirmLabel={t("sharedFolder.unsaved.refresh")}
        onConfirm={() => {
          setAskRefresh(false);
          flow.reset();
          setDraft(EMPTY_PERSON_DRAFT);
          void refreshAll();
        }}
      />

      <LeaveGuard
        when={unsaved}
        words={{
          title: t("sharedFolder.unsaved.title"),
          body: t("sharedFolder.unsaved.leaveBody"),
          confirm: t("sharedFolder.unsaved.leave"),
          cancel: t("sharedFolder.unsaved.keep"),
        }}
      />
    </Page>
  );
}

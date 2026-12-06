// SPDX-License-Identifier: GPL-3.0-or-later
// A group's page (phase 5 users design 9), for administrators: who is in this group, and what can they
// open through it? `address` is the group's name from the route, already checked against OMV's name
// pattern (null when it failed): a null address makes no call (UI-4). Otherwise the page reads the
// whole getGroupList and finds the row whose `name` matches exactly; every later call uses that row's
// name, never the address. A system group is not in that list and is not found here. A normal user
// gets the "only administrators" page, and nothing is called first.
//
// Composed as a shared folder's page (redesign-users 6): the answer with the group picture beside it,
// Who is in it, What it can open, Details, and Delete. The reader's unsaved work (who is in it, the
// description, the access per folder) is one draft held here and counted by one save bar (6.5): while
// it holds anything the page does not read again on window focus, Refresh asks first, and leaving asks
// through the router's block. After a deletion its result takes the place of the page.
// The group's name is shown with its bidirectional controls as "�" (format/isolate.ts).
import type { UserGroup } from "@omv-webui/react-api-omv/generated";
import {
  BreadcrumbItem,
  Breadcrumbs,
  ConfirmDialog,
  EmptyState,
  Icon,
  JobResult,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
  useToast,
} from "@omv-webui/react-ui-components";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { groupDeleteOf, groupDeletes } from "../../groups/deleteGroupFlow.ts";
import {
  draftEmpty,
  EMPTY_GROUP_DRAFT,
  foldersOpenedOn,
  groupChanges,
  groupOpensNow,
  withFolderChoice,
  withMember,
  type GroupDraft,
  type GroupRefusal,
} from "../../groups/groupDraft.ts";
import { GROUP_SECTIONS } from "../../groups/groupSections.ts";
import {
  folderOpensOfGroup,
  naturalCompare,
} from "../../groups/groupsTable.ts";
import { mainGroupMembers } from "../../groups/groupWrites.ts";
import { useGroupPicture } from "../../hooks/useGroupPicture.ts";
import { useGroupSaveFlow } from "../../hooks/useGroupSaveFlow.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useSharesSystem,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { useSession } from "../../session/sessionContext.ts";
import { sharesSession } from "../../sharedFolders/sharesSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { accessByAccount } from "../../users/accessByAccount.ts";
import {
  accountId,
  accountSectionPending,
  usersSession,
} from "../../users/usersSession.ts";
import { GroupNameText } from "../atoms/GroupNameText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { GroupAccessSection } from "../organisms/GroupAccessSection.tsx";
import {
  GroupDeleteDialog,
  type GroupDeleteOutcome,
} from "../organisms/GroupDeleteDialog.tsx";
import {
  GroupDeleteSection,
  type GroupDeleteBlocker,
} from "../organisms/GroupDeleteSection.tsx";
import { GroupDetails } from "../organisms/GroupDetails.tsx";
import { GroupMembersSection } from "../organisms/GroupMembersSection.tsx";
import { GroupSaveBar } from "../organisms/GroupSaveBar.tsx";
import {
  GroupAnswer,
  GroupAside,
  GroupOnThisPage,
} from "../organisms/GroupSummary.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function GroupRoutePage() {
  const { group } = useParams({ from: "/_signedIn/usermgmt/groups/$group" });
  return <GroupPage address={group} />;
}

export function GroupPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("groups.title")} />;
  }
  // A value that failed the name pattern never reaches a call (UI-4).
  return address === null ? (
    <NotFound name={null} />
  ) : (
    <Found address={address} />
  );
}

function Crumbs({ current }: { current?: string }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/usermgmt/groups" />}>
        {t("groups.title")}
      </BreadcrumbItem>
      {current === undefined ? null : (
        <BreadcrumbItem current>
          <bdi dir="auto">{inertBidi(current)}</bdi>
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

/** 9.6: the name from the address is shown, as text, only when it matched the pattern. */
function NotFound({ name }: { name: string | null }) {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("groups.title")}</PageTitle>}
      />
      <PageSection>
        <EmptyState
          action={
            <Link to="/usermgmt/groups" className={routerLinkClass}>
              {t("group.toList")}
            </Link>
          }
        >
          {name === null
            ? t("group.notFoundPlain")
            : t("group.notFound", { group: isolateName(name) })}
        </EmptyState>
      </PageSection>
    </Page>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <Page aria-busy="true">
      <p role="status" className="sr-only">
        {t("group.loading")}
      </p>
      <div className="flex flex-col gap-group lg:flex-row lg:justify-between">
        <div aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton className="w-24" />
          <Skeleton shape="block" className="h-8 w-56" />
          <Skeleton className="w-40" />
          <Skeleton className="mt-4 h-6 w-80 max-w-full" />
        </div>
        <Skeleton shape="block" className="h-44 w-full max-w-md rounded-lg" />
      </div>
      {["members", "access"].map((part) => (
        <div key={part} aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton shape="block" className="h-6 w-48" />
          <Skeleton className="w-2/3" />
        </div>
      ))}
    </Page>
  );
}

/** 11.3's result, in place of the page's content. */
function DeletedResult({ name, pending }: { name: string; pending: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const slot = <GroupNameText value={name} />;
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("groups.title")}</PageTitle>}
      />
      <PageSection>
        <JobResult
          result={{
            status: "succeeded",
            statusLabel: t("addStorage.state.succeeded"),
            message: (
              <>
                <span className="block">
                  <Trans
                    i18nKey="groupDelete.done"
                    components={{ group: slot }}
                  />
                </span>
                {pending ? (
                  <span className="block">
                    <Trans
                      i18nKey="groupDelete.stoppedBody"
                      components={{ group: slot }}
                    />
                  </span>
                ) : null}
              </>
            ),
          }}
          dismissLabel={t("zfsDelete.dismiss")}
          onDismiss={() => void navigate({ to: "/usermgmt/groups" })}
        />
        <p>
          <Link to="/usermgmt/groups" className={routerLinkClass}>
            {t("groupDelete.toList")}
          </Link>
        </p>
      </PageSection>
    </Page>
  );
}

function Found({ address }: { address: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [draft, setDraft] = useState<GroupDraft>(EMPTY_GROUP_DRAFT);
  const [deleted, setDeleted] = useState<{ pending: boolean } | null>(null);
  useMemoryStore(groupDeletes);

  // While the page holds changes, nothing reads again on focus (2.1's rule), so a re-read never moves
  // a row under the reader.
  const focus = draftEmpty(draft);
  const reads: Reads = {
    groups: useUserGroups({ focus }),
    users: useUserAccounts({ focus }),
    folders: useSharedFoldersAll({ focus }),
    shares: useSmbShares({ focus }),
    fileSystems: useShareFileSystems({ focus }),
  };
  const { groups } = reads;
  const row = groups.data?.data.find((g) => g.name === address);

  const onDone = (outcome: GroupDeleteOutcome) => {
    if (outcome === "unknown") {
      void groups.refetch();
      return;
    }
    if (outcome === "putBack") {
      toast.show({
        title: t("groupDelete.putBackDone", { group: isolateName(address) }),
      });
      void groups.refetch();
      return;
    }
    setDeleted({ pending: outcome === "pending" });
  };

  if (deleted !== null) {
    return <DeletedResult name={address} pending={deleted.pending} />;
  }
  if (groups.data === undefined) {
    if (groups.isError) {
      return (
        <Page>
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("groups.title")}</PageTitle>}
          />
          <PageSection>
            <ReadFailed
              error={groups.error}
              retrying={groups.isFetching}
              onRetry={() => void groups.refetch()}
            >
              {t("group.loadFailed")}
            </ReadFailed>
          </PageSection>
        </Page>
      );
    }
    return <Loading />;
  }
  if (row === undefined) {
    if (groupDeleteOf(address) !== undefined) {
      // The group is gone from the list while its deletion's run lasts: its dialog stays (11.3).
      return (
        <Page>
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("groups.title")}</PageTitle>}
          />
          <GroupDeleteDialog
            open
            onClose={() => undefined}
            name={address}
            check={() => Promise.resolve({ kind: "gone" })}
            onDone={onDone}
          />
        </Page>
      );
    }
    return <NotFound name={address} />;
  }
  return (
    <Sections
      group={row}
      draft={draft}
      setDraft={setDraft}
      reads={reads}
      onDone={onDone}
    />
  );
}

interface Reads {
  groups: ReturnType<typeof useUserGroups>;
  users: ReturnType<typeof useUserAccounts>;
  folders: ReturnType<typeof useSharedFoldersAll>;
  shares: ReturnType<typeof useSmbShares>;
  fileSystems: ReturnType<typeof useShareFileSystems>;
}

/** A read's failure for a section: its error and Try again, or null. */
const failure = (
  qs: readonly {
    data: unknown;
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    refetch: () => Promise<unknown>;
  }[],
) => {
  const failed = qs.find((q) => q.isError && q.data === undefined);
  return failed === undefined
    ? null
    : {
        error: failed.error,
        retrying: qs.some((q) => q.isFetching),
        onRetry: () => {
          for (const q of qs) {
            void q.refetch();
          }
        },
      };
};

const DESCRIPTION_FIELD = "group-description";

function Sections({
  group,
  draft,
  setDraft,
  reads,
  onDone,
}: {
  group: UserGroup;
  draft: GroupDraft;
  setDraft: Dispatch<SetStateAction<GroupDraft>>;
  reads: Reads;
  onDone: (outcome: GroupDeleteOutcome) => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const memory = useMemoryStore(usersSession);
  useMemoryStore(sharesSession);
  const system = useSharesSystem();
  const picture = useGroupPicture();
  const accessRef = useRef<HTMLDivElement>(null);
  const [askRefresh, setAskRefresh] = useState(false);
  const { groups, users, folders, shares, fileSystems } = reads;
  const pending = system.pending ?? [];

  const name = group.name;
  const comment = group.comment ?? "";
  const people = users.data?.data;
  const mainGroup = people === undefined ? [] : mainGroupMembers(group, people);
  const saved = [...new Set([...(group.members ?? []), ...mainGroup])].sort(
    naturalCompare,
  );
  const foldersNow = folders.data?.data;
  const sharesNow = shares.data?.data;
  const groupsNow = groups.data?.data;
  const rows =
    foldersNow === undefined || people === undefined || groupsNow === undefined
      ? undefined
      : accessByAccount(
          "group",
          name,
          foldersOpenedOn(foldersNow, draft.openedOn),
          people,
          groupsNow,
          sharesNow ?? [],
        );
  const changes = groupChanges(saved, comment, rows, draft);
  const flow = useGroupSaveFlow({
    group,
    draft,
    setDraft,
    changes,
    mainGroup,
    shares:
      shares.isError && sharesNow === undefined ? null : (sharesNow ?? null),
    folders: foldersNow ?? [],
  });
  const unsaved = changes.count > 0;
  const members = draft.members ?? saved;
  const base = { members: group.members ?? [], comment };

  const edit = (next: (d: GroupDraft) => GroupDraft) => {
    if (flow.flow.kind !== "failed") {
      flow.reset();
    }
    setDraft(next);
  };
  const reread = () => {
    void groups.refetch();
    void users.refetch();
    void folders.refetch();
    void shares.refetch();
    void fileSystems.refetch();
  };
  const refresh = () => {
    if (unsaved) {
      setAskRefresh(true);
      return;
    }
    reread();
  };
  const id = accountId("group", name);
  const mark = (section: "members" | "description" | "access") =>
    accountSectionPending(memory, id, section, pending);

  const usersFailed = users.isError && people === undefined;
  const foldersFailed = folders.isError && foldersNow === undefined;
  const blockers: GroupDeleteBlocker[] = [
    ...(usersFailed
      ? [{ kind: "unread" as const, error: users.error }]
      : foldersFailed
        ? [{ kind: "unread" as const, error: folders.error }]
        : []),
    ...(mainGroup.length > 0
      ? [{ kind: "mainGroup" as const, names: mainGroup }]
      : []),
  ];

  const problems = flow.flow.kind === "problems" ? flow.flow.problems : [];
  const refusal = flow.flow.kind === "refused" ? flow.flow.refusal : null;
  const flagged =
    problems.find((p) => p.kind === "lastAccess")?.folder ??
    (refusal?.kind === "lastAccess" ? refusal.folder : null);

  const showCurrent = (shown: GroupRefusal) => {
    flow.reset();
    if (shown.kind === "changed") {
      // The reader's changes stay; the next save compares with what is read now.
      setDraft((d) => ({ ...d, base: null }));
      void groups.refetch();
    } else {
      setDraft((d) => ({ ...d, openedOn: null }));
      void folders.refetch();
      requestAnimationFrame(() => accessRef.current?.focus());
    }
  };

  const refreshing =
    groups.isFetching || users.isFetching || folders.isFetching;
  const readAt = groups.dataUpdatedAt;
  const anyPending = mark("members") || mark("description") || mark("access");
  const drawing = picture({
    name,
    description: comment,
    members,
    added: changes.added,
    folders: rows === undefined ? undefined : groupOpensNow(rows, draft.access),
  });

  return (
    <Page aria-busy={refreshing || undefined} className="pb-section">
      <PageHeader
        before={<Crumbs current={name} />}
        title={
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              aria-hidden="true"
              className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
            >
              <Icon name="group" size={24} />
            </span>
            <PageTitle
              documentTitle={t("group.docTitle", { group: inertBidi(name) })}
            >
              <bdi dir="auto" className="[overflow-wrap:anywhere]">
                {inertBidi(name)}
              </bdi>
            </PageTitle>
          </div>
        }
        subtitle={
          <p dir="auto" className="[overflow-wrap:anywhere]">
            {comment === "" ? t("group.subtitleNone") : inertBidi(comment)}
          </p>
        }
        aside={<GroupAside picture={drawing} />}
      >
        <GroupAnswer
          group={name}
          members={saved}
          opens={
            foldersNow === undefined
              ? undefined
              : folderOpensOfGroup(name, foldersNow)
          }
          pending={anyPending}
          readAt={readAt}
          onRefresh={refresh}
          refreshing={refreshing}
        />
        <GroupOnThisPage group={name} />
      </PageHeader>

      <GroupMembersSection
        id={GROUP_SECTIONS.who}
        group={name}
        users={{
          data: people,
          failed: usersFailed,
          error: users.error,
          retry: () => void users.refetch(),
        }}
        mainGroup={mainGroup}
        saved={saved}
        members={members}
        onChange={(person, on) =>
          edit((d) => ({
            ...d,
            members: withMember(saved, d.members ?? saved, person, on),
            base: d.base ?? base,
          }))
        }
        pending={mark("members")}
        reconnect={flow.flow.kind === "saved" && flow.flow.members}
        saving={flow.running}
        you={session.status === "signedIn" ? session.username : null}
      />

      <GroupAccessSection
        id={GROUP_SECTIONS.open}
        group={name}
        read={{
          rows,
          failed: failure([folders, users, groups]),
          fileSystems: fileSystems.data?.data,
        }}
        choices={draft.access}
        onChange={(ids, value) => {
          if (rows === undefined) {
            return;
          }
          edit((d) => {
            const access = withFolderChoice(rows, d.access, ids, value);
            const empty = Object.keys(access).length === 0;
            return {
              ...d,
              access,
              openedOn: empty
                ? null
                : (d.openedOn ??
                  Object.fromEntries(
                    (foldersNow ?? []).map((f) => [f.uuid, f.privileges]),
                  )),
            };
          });
        }}
        members={members}
        pending={mark("access")}
        flagged={flagged}
        saving={flow.running}
        focusRef={accessRef}
      />

      <GroupDetails
        id={GROUP_SECTIONS.details}
        group={group}
        description={draft.description}
        onDescriptionChange={(description) =>
          edit((d) => ({ ...d, description, base: d.base ?? base }))
        }
        pending={mark("description")}
        saving={flow.running}
        fieldId={DESCRIPTION_FIELD}
      />

      <GroupDeleteSection
        id={GROUP_SECTIONS.gone}
        name={name}
        blockers={blockers}
        onRetry={reread}
        onDone={onDone}
      />

      <GroupSaveBar
        group={name}
        changes={changes}
        flow={flow.flow}
        targets={{
          access: `${GROUP_SECTIONS.open}-rows`,
          description: DESCRIPTION_FIELD,
        }}
        onSave={flow.save}
        onDiscard={() => {
          flow.reset();
          setDraft(EMPTY_GROUP_DRAFT);
        }}
        onShowCurrent={showCurrent}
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
          setDraft(EMPTY_GROUP_DRAFT);
          reread();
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

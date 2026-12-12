// SPDX-License-Identifier: GPL-3.0-or-later
// Users > Users (redesign-users 2; phase 5 users design 1), for administrators: who uses this NAS, what
// each person can open, and who can control it. The summary under the title answers first, with when
// it was read and Refresh beside it: anyone in a system group that gives control of the NAS first, in
// the warning label; then how many people, administrators and SSH; then who cannot open any shared
// folder yet, with that filter as its link. What a person is sits behind the title's (i). Then this session's
// unfinished work (1.5), the toolbar and one table. With nobody yet, a ghost person beside a ghost
// folder and Add a person.
//
// The people, the groups and the shared folders are read when the page opens, on Refresh and on window
// focus; what each person can open is counted from the folders' stored entries and the group lists,
// with no read per person (redesign-users 9, point 3). A side read that fails takes away only what it
// feeds. A normal user who types the address gets the "only administrators" page, and nothing is
// called first (UI-4).
import {
  Button,
  buttonClass,
  ExternalLink,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  StatusIcon,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useSharedFoldersAll } from "../../hooks/useSharesReads.ts";
import { useGroups, usePeople } from "../../hooks/useUsersReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { useSession } from "../../session/sessionContext.ts";
import { peopleIndex } from "../../sharedFolders/accessModel.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { foldersEachCanOpen } from "../../users/canOpen.ts";
import {
  INITIAL_USERS_VIEW,
  personItems,
  usersSummary,
  type PersonItem,
  type UsersSummary,
  type UsersView,
} from "../../users/usersList.ts";
import {
  clearUsersFilterHandover,
  unfinishedPeople,
  usersFilterHandedOver,
  usersSession,
  type UnfinishedPerson,
} from "../../users/usersSession.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PersonLink } from "../atoms/PersonLink.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { PersonGhostPicture } from "../molecules/PersonGhostPicture.tsx";
import { UsersTable } from "../organisms/UsersTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function UsersPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("users.title")} />;
  }
  return <Users selfName={session.username} />;
}

function Users({ selfName }: { selfName: string | null }) {
  const { t } = useTranslation();
  const format = useFormat();
  const people = usePeople({ focus: true });
  const groups = useGroups({ focus: true });
  const folders = useSharedFoldersAll({ focus: true });
  const memory = useMemoryStore(usersSession);
  // Another page can ask for a quick filter (the SSH page's "Users with SSH sign-in"), in memory.
  const [view, setView] = useState<UsersView>(() => {
    const filter = usersFilterHandedOver();
    return filter === null
      ? INITIAL_USERS_VIEW
      : { ...INITIAL_USERS_VIEW, filter };
  });
  // The hand-over is taken once: a later visit to the list starts with every user.
  useEffect(() => {
    clearUsersFilterHandover();
  }, []);
  // Said once after Refresh; nothing else is announced from here.
  const [announcement, setAnnouncement] = useState("");

  const groupsFailed = groups.isError && groups.data === undefined;
  const foldersFailed = folders.isError && folders.data === undefined;
  const list = people.data?.data;
  let items: PersonItem[] | undefined;
  if (list !== undefined) {
    const opens =
      folders.data !== undefined && groups.data !== undefined
        ? foldersEachCanOpen(
            folders.data.data,
            peopleIndex(list, groups.data.data),
          )
        : groupsFailed || foldersFailed
          ? "unknown"
          : "loading";
    items = personItems(list, groups.data?.data, opens);
  }
  const none = items !== undefined && items.length === 0;
  const unfinished =
    list === undefined
      ? []
      : unfinishedPeople(memory, list, folders.data?.data);

  const refreshing =
    people.isFetching || groups.isFetching || folders.isFetching;
  const refresh = async () => {
    await Promise.all([people.refetch(), groups.refetch(), folders.refetch()]);
    setAnnouncement(t("users.readAt", { time: format.clock(Date.now()) }));
  };
  const onView = (change: Partial<UsersView>) =>
    setView((current) => ({ ...current, ...change }));

  const title = <PageTitle>{t("users.title")}</PageTitle>;

  const readAt =
    list !== undefined && people.dataUpdatedAt > 0
      ? format.clock(people.dataUpdatedAt)
      : null;

  return (
    <Page>
      <PageHeader
        title={title}
        about={none ? undefined : t("users.term.person")}
      >
        {/* With nobody yet the empty state below says it all: no summary, no disclosure. */}
        {none ? null : (
          <div className="flex flex-col gap-pair">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-pair">
              <Summary
                summary={items === undefined ? undefined : usersSummary(items)}
                loading={items === undefined && !people.isError}
                onNothing={() =>
                  onView({ filter: "nothing", search: "", page: 0 })
                }
              />
              {readAt === null ? null : (
                <p className="flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  <span>{t("users.readAt", { time: readAt })}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={refreshing}
                    onClick={refreshing ? undefined : () => void refresh()}
                  >
                    {refreshing ? t("users.refreshing") : t("users.refresh")}
                  </Button>
                </p>
              )}
            </div>
          </div>
        )}
        <p role="status" className="sr-only">
          {announcement}
        </p>

        {unfinished.map((work) => (
          <UnfinishedLine key={`${work.kind}:${work.name}`} work={work} />
        ))}
      </PageHeader>

      <PageSection>
        {none ? (
          <Nobody />
        ) : (
          <UsersTable
            items={items}
            failed={people.isError}
            error={people.error}
            refreshing={refreshing}
            onRetry={() => void refresh()}
            groups={{
              failed: groupsFailed,
              error: groups.error,
              retrying: groups.isFetching,
              onRetry: () => void groups.refetch(),
            }}
            folders={{
              failed: foldersFailed,
              error: folders.error,
              retrying: folders.isFetching,
              onRetry: () => void folders.refetch(),
            }}
            selfName={selfName}
            view={view}
            onView={onView}
          />
        )}
      </PageSection>

      <footer className="flex flex-col gap-line text-sm">
        <p className="text-muted-foreground">{t("users.footer.admin")}</p>
        <p className="text-muted-foreground">{t("users.footer.classic")}</p>
        <p>
          <ExternalLink href={CLASSIC.users} newTabLabel={t("app.newTab")}>
            {t("users.classicLink")}
          </ExternalLink>
        </p>
      </footer>
    </Page>
  );
}

// ---- The summary -------------------------------------------------------------------------------------

/**
 * The summary (redesign-users 2): each person in a system group that gives control of the NAS first,
 * one sentence each in the warning label with its shape (never colour alone) and their name a link;
 * then how many people, in the body ink; then administrators and SSH; then, when anyone cannot open a
 * shared folder yet, how many, with that filter as its link. Whole sentences, in a polite live region,
 * so a change after Refresh is heard once. While the list is read it says so; when it cannot be, the
 * table says it, once.
 */
function Summary({
  summary,
  loading,
  onNothing,
}: {
  summary: UsersSummary | undefined;
  loading: boolean;
  onNothing: () => void;
}) {
  const { t } = useTranslation();
  if (!loading && summary === undefined) {
    return null;
  }
  let body: ReactNode;
  if (summary === undefined) {
    body = <span>{t("users.summary.reading")}</span>;
  } else {
    const admins =
      summary.admins === 0
        ? t("users.summary.adminsNone")
        : t("users.summary.admins", { count: summary.admins });
    const list = new Intl.ListFormat(undefined, { type: "conjunction" });
    body = (
      <>
        {summary.warned.map((person) => (
          <span
            key={person.name}
            className="inline-flex basis-full items-baseline gap-1.5 font-semibold text-warning-label"
          >
            <StatusIcon status="warning" className="size-4 self-center" />
            <span>
              <Trans
                i18nKey="users.summary.control"
                count={person.groups.length}
                values={{ groups: list.format(person.groups.map(isolateName)) }}
                components={{ name: <PersonLink name={person.name} /> }}
              />{" "}
            </span>
          </span>
        ))}
        <span className="font-semibold text-foreground">
          {t("users.summary.count", { count: summary.count })}{" "}
        </span>
        <span>
          {summary.ssh === 0
            ? t("users.summary.powersNoSsh", { admins })
            : t("users.summary.powers", { admins, count: summary.ssh })}
          {summary.nothing !== null && summary.nothing > 0 ? " " : null}
        </span>
        {summary.nothing !== null && summary.nothing > 0 ? (
          <span>
            <Trans
              i18nKey="users.summary.nothing"
              count={summary.nothing}
              components={{
                filter: (
                  <button
                    type="button"
                    className={routerLinkClass}
                    onClick={onNothing}
                  />
                ),
              }}
            />
          </span>
        ) : null}
      </>
    );
  }
  return (
    <p
      role="status"
      className="flex max-w-[46rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {body}
    </p>
  );
}

// ---- Nobody yet ------------------------------------------------------------------------------------

function Nobody() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <PersonGhostPicture />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("users.nobody.title")}
        </p>
        <p>{t("users.nobody.body")}</p>
        <div className="my-pair">
          <Link
            to="/usermgmt/users/add"
            className={buttonClass({ variant: "primary" })}
          >
            <Icon name="person" mark="create" size={16} />
            {t("users.add")}
          </Link>
        </div>
      </div>
    </div>
  );
}

// ---- Unfinished work (1.5) ---------------------------------------------------------------------------

function UnfinishedLine({ work }: { work: UnfinishedPerson }) {
  const { t } = useTranslation();
  const name = <PersonNameText value={work.name} />;
  if (work.kind === "staleAccess") {
    const list = new Intl.ListFormat(undefined, { type: "conjunction" }).format(
      work.folders.map((f) => isolateName(f.name)),
    );
    return (
      <InlineAlert tone="neutral">
        <p>
          <Trans
            i18nKey="users.unfinished.staleAccess"
            values={{ folders: list }}
            components={{ name }}
          />
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {work.folders
            .filter((f) => isFolderAddress(f.uuid))
            .map((f) => (
              <Link
                key={f.uuid}
                to="/storage/shared-folders/$folder"
                params={{ folder: f.uuid }}
                hash="folder-access"
                className={routerLinkClass}
              >
                {t("personAccess.open", { folder: inertBidi(f.name) })}
              </Link>
            ))}
        </p>
      </InlineAlert>
    );
  }
  return (
    <InlineAlert tone="neutral">
      <p>
        <Trans
          i18nKey={`users.unfinished.${work.kind}`}
          components={{ name }}
        />
      </p>
      <p>
        <PersonLink
          name={work.name}
          label={t("users.open", { name: inertBidi(work.name) })}
          hash={work.kind === "access" ? "person-access" : undefined}
        />
      </p>
    </InlineAlert>
  );
}

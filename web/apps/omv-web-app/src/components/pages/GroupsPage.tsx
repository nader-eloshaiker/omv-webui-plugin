// SPDX-License-Identifier: GPL-3.0-or-later
// Users > Groups (redesign-users 5; phase 5 users design 8), for administrators: which groups are
// there, who is in each, and what each opens. The summary under the title answers first, with when it
// was read and Refresh beside it; "What is a group?" is one disclosure. Then the toolbar and one
// table by name. With no group yet, a ghost group of two people beside a ghost folder and Add a group.
//
// The groups and the shared folders are read when the page opens, on Refresh and on window focus; what
// each group opens comes from the folders' stored entries, with no read per group (redesign-users 9,
// point 3). A normal user who types the address gets the "only administrators" page, and nothing is
// called first (UI-4).
import {
  Button,
  buttonClass,
  ExternalLink,
  HelpDisclosure,
  Icon,
  Page,
  PageHeader,
  PageSection,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "../../format/useFormat.ts";
import {
  groupItems,
  groupsSummary,
  INITIAL_GROUPS_VIEW,
  type GroupItem,
  type GroupsSummary,
  type GroupsView,
} from "../../groups/groupsTable.ts";
import {
  useSharedFoldersAll,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { GroupGhostPicture } from "../molecules/GroupGhostPicture.tsx";
import { GroupsTable } from "../organisms/GroupsTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function GroupsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("groups.title")} />;
  }
  return <Groups />;
}

function Groups() {
  const { t } = useTranslation();
  const format = useFormat();
  const groups = useUserGroups({ focus: true });
  const folders = useSharedFoldersAll({ focus: true });
  const [view, setView] = useState<GroupsView>(INITIAL_GROUPS_VIEW);
  // Said once after Refresh; nothing else is announced from here.
  const [announcement, setAnnouncement] = useState("");

  const foldersFailed = folders.isError && folders.data === undefined;
  const list = groups.data?.data;
  const items: GroupItem[] | undefined =
    list === undefined
      ? undefined
      : groupItems(
          list,
          folders.data !== undefined
            ? folders.data.data
            : foldersFailed
              ? "unknown"
              : "loading",
        );
  const none = items !== undefined && items.length === 0;

  const refreshing = groups.isFetching || folders.isFetching;
  const refresh = async () => {
    await Promise.all([groups.refetch(), folders.refetch()]);
    setAnnouncement(t("groups.readAt", { time: format.clock(Date.now()) }));
  };

  const title = (
    <div className="flex min-w-0 items-center gap-3.5">
      <span
        aria-hidden="true"
        className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
      >
        <Icon name="group" size={24} />
      </span>
      <PageTitle>{t("groups.title")}</PageTitle>
    </div>
  );

  const readAt =
    list !== undefined && groups.dataUpdatedAt > 0
      ? format.clock(groups.dataUpdatedAt)
      : null;

  return (
    <Page>
      <PageHeader title={title}>
        {/* With no group yet the empty state below says it all: no summary, no disclosure. */}
        {none ? null : (
          <div className="flex flex-col gap-pair">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-pair">
              <Summary
                summary={items === undefined ? undefined : groupsSummary(items)}
                loading={items === undefined && !groups.isError}
              />
              {readAt === null ? null : (
                <p className="flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  <span>{t("groups.readAt", { time: readAt })}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={refreshing}
                    onClick={refreshing ? undefined : () => void refresh()}
                  >
                    {refreshing ? t("groups.refreshing") : t("groups.refresh")}
                  </Button>
                </p>
              )}
            </div>
            <HelpDisclosure question={t("groups.what")}>
              <p>
                {t("shares.term.group")} {t("groups.noPowers")}
              </p>
            </HelpDisclosure>
          </div>
        )}
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </PageHeader>

      <PageSection>
        {none ? (
          <NoGroup />
        ) : (
          <GroupsTable
            items={items}
            failed={groups.isError}
            error={groups.error}
            refreshing={refreshing}
            onRetry={() => void refresh()}
            folders={{
              failed: foldersFailed,
              error: folders.error,
              retrying: folders.isFetching,
              onRetry: () => void folders.refetch(),
            }}
            view={view}
            onView={(change) =>
              setView((current) => ({ ...current, ...change }))
            }
          />
        )}
      </PageSection>

      <footer className="flex flex-col gap-line text-sm">
        <p className="text-muted-foreground">{t("groups.footer")}</p>
        <p>
          <ExternalLink href={CLASSIC.groups} newTabLabel={t("app.newTab")}>
            {t("groups.classicLink")}
          </ExternalLink>
        </p>
      </footer>
    </Page>
  );
}

/**
 * The summary (redesign-users 5): how many groups, in the body ink, and how many people are in them;
 * then, when any group opens no shared folder yet, how many. Whole sentences, in a polite live region,
 * so a change after Refresh is heard once.
 */
function Summary({
  summary,
  loading,
}: {
  summary: GroupsSummary | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  if (!loading && summary === undefined) {
    return null;
  }
  return (
    <p
      role="status"
      className="flex max-w-[46rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {summary === undefined ? (
        <span>{t("groups.summary.reading")}</span>
      ) : (
        <>
          <span>
            <span className="font-semibold text-foreground">
              {t("groups.summary.count", { count: summary.count })}
            </span>
            {summary.people === 0
              ? t("groups.summary.nobodyIn", { count: summary.count })
              : t("groups.summary.members", {
                  count: summary.count,
                  people: t("groups.summary.people", {
                    count: summary.people,
                  }),
                })}
            {summary.opensNothing ? " " : null}
          </span>
          {summary.opensNothing ? (
            <span>
              {t("groups.summary.opensNothing", {
                count: summary.opensNothing,
              })}
            </span>
          ) : null}
        </>
      )}
    </p>
  );
}

function NoGroup() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <GroupGhostPicture />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("groups.noGroup.title")}
        </p>
        <p>{t("groups.noGroup.body")}</p>
        <div className="my-pair">
          <Link
            to="/usermgmt/groups/add"
            className={buttonClass({ variant: "primary" })}
          >
            <Icon name="group" mark="create" size={16} />
            {t("groups.add")}
          </Link>
        </div>
      </div>
    </div>
  );
}

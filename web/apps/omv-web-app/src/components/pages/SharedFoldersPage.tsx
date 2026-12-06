// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > Shared folders (redesign-shares 2; phase 5 shares design 1), for administrators: which
// folders are shared, how computers reach them, who can open them, and is any broken. The summary
// under the title answers first, with when it was read and Refresh beside it; "What is a shared
// folder?" is one disclosure. Then this session's unfinished work (1.5), the toolbar and one table,
// problems first. With no folder yet, a ghost folder on a ghost drive and Add a shared folder, or Add
// storage first when no drive can hold one (0.6). The reads are made when the page opens, on Refresh,
// after an action and on window focus; nothing polls. A normal user who types the address gets the
// "only administrators" page, and nothing is called first (UI-4).
import {
  Button,
  buttonClass,
  ExternalLink,
  HelpDisclosure,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  StatusIcon,
  StatusLabel,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFormat } from "../../format/useFormat.ts";
import { useSharedFoldersList } from "../../hooks/useSharedFoldersList.ts";
import {
  useShareCandidates,
  useShareFileSystems,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { useSession } from "../../session/sessionContext.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { fsChoices } from "../../sharedFolders/shareActions.ts";
import {
  folderPending,
  sharesSession,
  unfinishedWork,
  type UnfinishedWork,
} from "../../sharedFolders/sharesSession.ts";
import {
  listSummary,
  type FolderItem,
  type SummaryFact,
} from "../../sharedFolders/table.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { Slotted } from "../atoms/Slotted.tsx";
import { FolderGhostPicture } from "../molecules/FolderGhostPicture.tsx";
import { SharedFoldersTable } from "../organisms/SharedFoldersTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SharedFoldersPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("sharedFolders.title")} />;
  }
  return <SharedFolders />;
}

function SharedFolders() {
  const { t } = useTranslation();
  const format = useFormat();
  const list = useSharedFoldersList();
  const memory = useMemoryStore(sharesSession);
  // Said once after Refresh; nothing else is announced from here.
  const [announcement, setAnnouncement] = useState("");

  const { folders, items, pending } = list;
  const none = items !== undefined && items.length === 0;
  const unfinished =
    folders.data === undefined
      ? []
      : unfinishedWork(
          memory,
          folders.data.data,
          list.shares.data?.data,
          pending,
        );

  const refresh = async () => {
    await list.refresh();
    setAnnouncement(
      t("sharedFolders.readAt", { time: format.clock(Date.now()) }),
    );
  };

  const title = (
    <div className="flex min-w-0 items-center gap-3.5">
      <span
        aria-hidden="true"
        className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
      >
        <Icon name="shared-folder" size={24} />
      </span>
      <PageTitle>{t("sharedFolders.title")}</PageTitle>
    </div>
  );

  const readAt =
    folders.data !== undefined && folders.dataUpdatedAt > 0
      ? format.clock(folders.dataUpdatedAt)
      : null;

  return (
    <Page>
      <PageHeader title={title}>
        {/* With no folder yet the empty state below says it all: no summary, no disclosure. */}
        {none ? null : (
          <div className="flex flex-col gap-pair">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-pair">
              <Summary
                facts={items === undefined ? undefined : listSummary(items)}
                loading={items === undefined && !folders.isError}
              />
              {readAt === null ? null : (
                <p className="flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  <span>{t("sharedFolders.readAt", { time: readAt })}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={list.refreshing}
                    onClick={list.refreshing ? undefined : () => void refresh()}
                  >
                    {list.refreshing
                      ? t("sharedFolders.refreshing")
                      : t("sharedFolders.refresh")}
                  </Button>
                </p>
              )}
            </div>
            <HelpDisclosure question={t("sharedFolders.what")}>
              <p>{t("shares.term.sharedFolder")}</p>
            </HelpDisclosure>
            <SmbOffLine kind={list.smb.kind} />
          </div>
        )}
        <p role="status" className="sr-only">
          {announcement}
        </p>

        {unfinished.map((work) => (
          <UnfinishedLine
            key={`${work.kind}:${work.folder.uuid}`}
            work={work}
          />
        ))}
      </PageHeader>

      <PageSection>
        {none ? (
          <NoFolder />
        ) : (
          <SharedFoldersTable
            items={items}
            failed={folders.isError}
            error={folders.error}
            refreshing={list.refreshing}
            onRetry={() => void refresh()}
            shares={{
              failed: list.shares.isError,
              error: list.shares.error,
              retrying: list.shares.isFetching,
              onRetry: () => void list.shares.refetch(),
            }}
            hostname={list.system.hostname}
            isPending={(uuid) => folderPending(memory, uuid, pending)}
            onChanged={() => void list.refresh()}
          />
        )}
      </PageSection>

      <footer className="flex flex-col gap-line text-sm">
        <p className="text-muted-foreground">{t("sharedFolders.footerLine")}</p>
        <p>
          <ExternalLink
            href={CLASSIC.sharedFolders}
            newTabLabel={t("app.newTab")}
          >
            {t("sharedFolders.classicLink")}
          </ExternalLink>
        </p>
      </footer>
    </Page>
  );
}

// ---- Windows and Mac sharing off (1.2 item 3) --------------------------------------------------------

/** Only when Windows and Mac sharing is off; nothing while it is on or not known. */
function SmbOffLine({ kind }: { kind: string }) {
  const { t } = useTranslation();
  if (kind !== "off") {
    return null;
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <StatusLabel status="disabled">{t("health.disabled")}</StatusLabel>
      <span>{t("sharedFolders.smbOff")}</span>
      <Link to="/services/smb" className={routerLinkClass}>
        {t("sharedFolders.smbOffLink")}
      </Link>
    </p>
  );
}

// ---- Unfinished work (1.5) ---------------------------------------------------------------------------

function UnfinishedLine({ work }: { work: UnfinishedWork }) {
  const { t } = useTranslation();
  const { folder } = work;
  const name = <FolderNameText value={folder.name} />;
  const linked = isFolderAddress(folder.uuid);
  return (
    <InlineAlert tone="neutral">
      <p>
        <Trans
          i18nKey={`sharedFolders.unfinished.${work.kind}`}
          components={{ folder: name }}
        />
      </p>
      {work.kind === "notSaved" || !linked ? null : (
        <p>
          <Link
            to="/storage/shared-folders/$folder"
            params={{ folder: folder.uuid }}
            hash={work.kind === "notShared" ? "sharing" : undefined}
            className={routerLinkClass}
          >
            {work.kind === "notShared"
              ? t("sharedFolders.unfinished.shareIt")
              : t("sharedFolders.unfinished.open", {
                  folder: inertBidi(folder.name),
                })}
          </Link>
        </p>
      )}
    </InlineAlert>
  );
}

// ---- No folder yet -----------------------------------------------------------------------------------

/**
 * A ghost folder on a ghost drive, what a shared folder is, and Add a shared folder (accent); with no
 * drive that can hold one (0.6, read only here), Add storage first in its place. While that is read,
 * or when it cannot be, Add a shared folder: its own page checks again and says why.
 */
function NoFolder() {
  const { t } = useTranslation();
  const candidates = useShareCandidates();
  const fileSystems = useShareFileSystems();
  const noStorage =
    candidates.data !== undefined &&
    fileSystems.data !== undefined &&
    fsChoices(candidates.data, fileSystems.data.data).offered.length === 0;
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <FolderGhostPicture muted={noStorage} />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("sharedFolders.empty.title")}
        </p>
        <p>{t("sharedFolders.empty.body")}</p>
        {noStorage ? (
          <>
            <p>{t("sharedFolders.empty.noStorage")}</p>
            <div className="my-pair">
              <Link
                to="/storage/filesystems/add"
                className={buttonClass({ variant: "primary" })}
              >
                <Icon name="file-system" mark="create" size={16} />
                {t("sharedFolders.empty.addStorage")}
              </Link>
            </div>
          </>
        ) : (
          <div className="my-pair">
            <Link
              to="/storage/shared-folders/add"
              className={buttonClass({ variant: "primary" })}
            >
              <Icon name="shared-folder" mark="create" size={16} />
              {t("sharedFolders.add")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- The summary -------------------------------------------------------------------------------------

/**
 * The summary (redesign-shares 2): the answer first in the body ink; a folder that cannot be reached
 * in the critical label with its status shape (never colour alone), with which and why when it is
 * one; how they are shared in secondary text. Whole sentences. A polite live region, so a change
 * after Refresh is heard once. While the list is read it says so; when it cannot be, the table says
 * it, once.
 */
function Summary({
  facts,
  loading,
}: {
  facts: SummaryFact[] | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  if (!loading && facts === undefined) {
    return null;
  }
  const sentence = (fact: SummaryFact): ReactNode => {
    switch (fact.kind) {
      case "count":
        return t("sharedFolders.summary.count", { count: fact.count });
      case "cannot":
        if (fact.count === fact.total) {
          return fact.total === 1
            ? t("sharedFolders.summary.cannotOnly")
            : t("sharedFolders.summary.cannotAll", { count: fact.total });
        }
        return t("sharedFolders.summary.cannot", {
          count: fact.count,
          total: fact.total,
        });
      case "why":
        return <WhySentence item={fact.item} />;
      case "sharing":
        return sharingSentence(fact, facts ?? []);
    }
  };
  const sharingSentence = (
    fact: Extract<SummaryFact, { kind: "sharing" }>,
    all: readonly SummaryFact[],
  ): string => {
    const total = all.reduce(
      (n, f) =>
        f.kind === "count" ? f.count : f.kind === "cannot" ? f.total : n,
      0,
    );
    if (total === 1) {
      const key =
        fact.smb > 0 && fact.linux > 0
          ? "both"
          : fact.smb > 0
            ? "smb"
            : fact.linux > 0
              ? "linux"
              : "none";
      return t(`sharedFolders.summary.one.${key}`);
    }
    if (fact.notShared === total) {
      return t("sharedFolders.summary.noneShared");
    }
    const parts: string[] = [];
    if (fact.smb > 0) {
      parts.push(t("sharedFolders.summary.smb", { count: fact.smb }));
    }
    if (fact.linux > 0) {
      parts.push(
        t(
          fact.smb > 0
            ? "sharedFolders.summary.linux"
            : "sharedFolders.summary.linuxFirst",
          { count: fact.linux },
        ),
      );
    }
    if (fact.notShared > 0) {
      parts.push(
        t("sharedFolders.summary.notShared", { count: fact.notShared }),
      );
    }
    return `${parts.join(", ")}.`;
  };
  return (
    <p
      role="status"
      className="flex max-w-[46rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {facts === undefined ? (
        <span>{t("sharedFolders.summary.reading")}</span>
      ) : (
        facts.map((fact, i, all) => {
          // A space after each sentence, so assistive technology reads them apart; at the end of a
          // flex item it draws nothing, and the gap spaces them on the screen.
          const space = i < all.length - 1 ? " " : null;
          if (fact.kind === "cannot") {
            return (
              <span
                key={fact.kind}
                className="inline-flex items-baseline gap-1.5 font-semibold text-critical-label"
              >
                <StatusIcon status="critical" className="size-4 self-center" />
                <span>
                  {sentence(fact)}
                  {space}
                </span>
              </span>
            );
          }
          return (
            <span
              key={fact.kind}
              className={
                fact.kind === "count"
                  ? "font-semibold text-foreground"
                  : fact.kind === "why"
                    ? "text-critical-label"
                    : undefined
              }
            >
              {sentence(fact)}
              {space}
            </span>
          );
        })
      )}
    </p>
  );
}

/** "Films: its drive Media drive is not mounted." */
function WhySentence({ item }: { item: FolderItem }) {
  const { t } = useTranslation();
  const { state, folder } = item;
  const key =
    state.status === "unknown"
      ? "unknown"
      : state.status === "critical"
        ? state.reason
        : null;
  if (key === null) {
    return null;
  }
  return (
    <Slotted
      sentence={(tokens) => t(`sharedFolders.summary.why.${key}`, tokens)}
      values={{
        folder: <FolderNameText value={folder.name} />,
        fs: <FsNameSlot fs={item.fs} fallback={folder.device} />,
      }}
    />
  );
}

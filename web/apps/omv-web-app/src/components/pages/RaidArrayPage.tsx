// SPDX-License-Identifier: GPL-3.0-or-later
// An array's page (redesign-raid 3; phase 5 RAID design 2), for administrators: are my files safe, and
// what do I do now. Composed as a disk's page: the answer first with the array drawn beside it, jump
// links, "What to do now" when there is something to do, then what it holds, its disks, adding a disk,
// checking it, its technical details, and deleting it apart at the end. Addressed by the array's kernel
// name, validated in the route; the row is found in MdMgmt.enumerateDevices and every later call uses
// its fields (UI-4). Its report (MdMgmt.getDetail) gives each member's role; its disks' sizes come from
// getSlaves; each disk's kind from OMV's per-user store, never from a disk. While it is busy the array
// and its report are read again every 30 seconds in the background (P9). Every action re-checks the
// array's UUID before it acts (D2): a different array under the same name closes every dialog. A
// normal user gets the "only administrators" page, and nothing is called first.
import {
  BreadcrumbItem,
  Breadcrumbs,
  EmptyState,
  InlineAlert,
  JobResult,
  Page,
  PageHeader,
  Skeleton,
} from "@omv-webui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import { Fragment, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useRaidDriveKinds } from "../../hooks/useRaidDriveKinds.ts";
import { useArraySlaves } from "../../hooks/useRaidReads.ts";
import { useArrayView } from "../../hooks/useRaidView.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { addDecision, keepsCopies, levelKey } from "../../raid/raidModel.ts";
import {
  isKnownLevel,
  pictureMembers,
  shortDevice,
} from "../../raid/raidPages.ts";
import { raidSession } from "../../raid/raidSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { RaidNotInstalled } from "../molecules/RaidNotInstalled.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ArrayAddSection } from "../organisms/ArrayAddSection.tsx";
import { ArrayCheckSection } from "../organisms/ArrayCheckSection.tsx";
import {
  ArrayDeleteSection,
  type Deleted,
} from "../organisms/ArrayDeleteSection.tsx";
import { ArrayDetails } from "../organisms/ArrayDetails.tsx";
import { ArrayDisks, type ArrayDisksHandle } from "../organisms/ArrayDisks.tsx";
import { ArrayNowCard } from "../organisms/ArrayNowCard.tsx";
import {
  ArrayAnswer,
  ArrayAside,
  ArrayOnThisPage,
} from "../organisms/ArraySummary.tsx";
import { ArrayUsedBy } from "../organisms/ArrayUsedBy.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function RaidArrayRoutePage() {
  const { array } = useParams({ from: "/_signedIn/storage/md/$array/" });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("raid.title")} />;
  }
  return <RaidArray address={array} />;
}

/** The parent page's link; the array's name is the title under it (redesign-raid 3.1). */
function Crumbs() {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/storage/md" />}>
        {t("array.breadcrumb")}
      </BreadcrumbItem>
    </Breadcrumbs>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("raid.title")}</PageTitle>}
      >
        <EmptyState
          action={
            <Link to="/storage/md" className={routerLinkClass}>
              {t("array.showAll")}
            </Link>
          }
        >
          {t("array.notFound")}
        </EmptyState>
      </PageHeader>
    </Page>
  );
}

function RaidArray({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const words = useRaidWords();
  const fsApi = useFsApi();
  const v = useArrayView(address);
  const disks = useDiskList();
  const shapeOf = useRaidDriveKinds(disks.data?.data, !v.missing);
  const row = v.view?.row;
  const slaves = useArraySlaves(row?.devicefile ?? "", row !== undefined);
  const info = useSystemInformation();
  const memory = useMemoryStore(raidSession);
  const disksRef = useRef<ArrayDisksHandle>(null);
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const [cut, setCut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // The array this page first showed, by its UUID (0.6, D2).
  const [seen, setSeen] = useState<string | null>(null);
  const [changedAlert, setChangedAlert] = useState(false);
  if (row !== undefined && seen === null) {
    setSeen(row.uuid);
  } else if (row !== undefined && seen !== null && seen !== row.uuid) {
    setSeen(row.uuid);
    setChangedAlert(true);
  }

  const refresh = async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await Promise.allSettled([
        v.arrays.refetch(),
        v.detail.refetch(),
        slaves.refetch(),
        v.configured.refetch(),
        v.detected.refetch(),
        disks.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  if (v.missing) {
    return (
      <Page>
        <PageHeader title={<PageTitle>{t("raid.title")}</PageTitle>}>
          <RaidNotInstalled />
        </PageHeader>
      </Page>
    );
  }
  if (deleted !== null) {
    return (
      <Page>
        <PageHeader
          before={<Crumbs />}
          title={<PageTitle>{t("raid.title")}</PageTitle>}
        >
          <JobResult
            result={{
              status: "succeeded",
              statusLabel: t("addStorage.state.succeeded"),
              message: (
                <>
                  <span className="block font-semibold">
                    {t("raidDelete.doneTitle", { array: deleted.devicefile })}
                  </span>
                  <span className="block">
                    {t("raidDelete.doneBody", {
                      list: deleted.disks.map((d) => d.device).join(", "),
                    })}
                  </span>
                </>
              ),
            }}
            dismissLabel={t("raidRemove.dismiss")}
            onDismiss={() => setDeleted(null)}
          />
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/storage/md" className={routerLinkClass}>
              {t("raidDelete.toList")}
            </Link>
            {deleted.disks.map((d) =>
              d.devicename === null ? null : (
                <Link
                  key={d.device}
                  to="/storage/disks/$disk"
                  params={{ disk: d.devicename }}
                  className={routerLinkClass}
                >
                  {t("raidRemove.openDisk", { device: d.device })}
                </Link>
              ),
            )}
          </p>
        </PageHeader>
      </Page>
    );
  }
  if (address === null) {
    return <NotFound />;
  }
  if (v.arrays.data === undefined) {
    return (
      <Page>
        {v.arrays.isError ? (
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("raid.title")}</PageTitle>}
          >
            <ReadFailed
              error={v.arrays.error}
              retrying={v.arrays.isFetching}
              onRetry={() => void v.arrays.refetch()}
            >
              {t("array.loadFailed")}
            </ReadFailed>
          </PageHeader>
        ) : (
          <div className="flex flex-col gap-pair">
            <Crumbs />
            <div
              role="status"
              aria-busy="true"
              className="flex flex-col gap-group"
            >
              <span className="sr-only">{t("array.loading")}</span>
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-6 w-full max-w-prose" />
              <Skeleton className="h-4 w-80" />
            </div>
          </div>
        )}
      </Page>
    );
  }
  const view = v.view;
  if (view === null || row === undefined) {
    return <NotFound />;
  }

  const pending = pendingModules(info.data?.dirtyModules);
  const marked =
    pending.includes("mdadm") && memory.changed.includes(row.devicefile);
  const changing = memory.changing.includes(row.uuid);
  const key = levelKey(row.level);
  const add = addDecision(key, view.state, view.report, changing);
  const pollFailed = v.arrays.isError || v.poll.isError;
  const level = isKnownLevel(key) ? key : null;
  const members = pictureMembers(view.report, view.state, shapeOf);
  const showNow =
    view.state.kind === "degraded" ||
    view.state.kind === "rebuilding" ||
    view.state.kind === "inactive" ||
    view.state.kind === "failed" ||
    view.state.kind === "ok";

  return (
    <Page className="max-w-4xl">
      <PageHeader
        before={
          <>
            <Crumbs />
            {changedAlert ? (
              <InlineAlert tone="neutral" title={t("array.changed")} />
            ) : null}
          </>
        }
        title={
          <PageTitle
            documentTitle={t("array.documentTitle", { device: row.devicefile })}
          >
            {/* Seen as "md0", named "RAID /dev/md0" (redesign-raid 3.1). */}
            <span aria-hidden="true">{shortDevice(row.devicefile)}</span>
            <span className="sr-only">
              {words.arrayNameText(row.devicefile)}
            </span>
          </PageTitle>
        }
        besideTitle={marked ? <PendingMark /> : undefined}
        subtitle={t("array.subtitle", {
          level: words.levelLine(row.level),
          size: words.sizeText(row.size),
        })}
        aside={
          level === null ? undefined : (
            <ArrayAside row={row} level={level} members={members} />
          )
        }
      >
        <ArrayAnswer
          view={view}
          at={v.arrays.dataUpdatedAt}
          pollFailed={pollFailed}
          polling={v.busy}
          onRetry={() => void refresh()}
        />
        <ArrayOnThisPage check={keepsCopies(key)} />
      </PageHeader>

      {cut ? (
        <InlineAlert tone="neutral" title={t("raidDelete.unknown")} />
      ) : null}

      {/* Keyed by the array's UUID: a different array under the same name starts afresh (D2). */}
      {showNow ? (
        <Fragment key={`now:${row.uuid}`}>
          <ArrayNowCard
            view={view}
            disks={disks.data?.data}
            slaves={slaves.data}
            shapeOf={shapeOf}
            addBlocked={!add.allowed}
            onTakeOut={(member) => disksRef.current?.takeOut(member)}
            onRescan={async () => {
              try {
                await fsApi.rescan();
              } finally {
                await refresh();
              }
            }}
          />
        </Fragment>
      ) : null}

      <Fragment key={row.uuid}>
        <ArrayUsedBy view={view} onRetry={() => void refresh()} />
        <ArrayDisks
          ref={disksRef}
          view={view}
          disks={disks.data?.data}
          slaves={slaves.data}
          shapeOf={shapeOf}
          level={level}
          members={members}
          changing={changing}
          onChanged={() => void refresh()}
        />
        <ArrayAddSection view={view} changing={changing} />
        {keepsCopies(key) ? (
          <ArrayCheckSection
            view={view}
            changing={changing}
            onChanged={() => void refresh()}
          />
        ) : null}
        <ArrayDetails
          row={row}
          detail={view.detail}
          failed={v.detail.isError}
          error={v.detail.error}
          retrying={v.detail.isFetching}
          onRetry={() => void v.detail.refetch()}
        />
        <ArrayDeleteSection
          view={view}
          disks={disks.data?.data}
          slaves={slaves.data}
          level={level}
          members={members}
          changing={changing}
          onRetry={() => void refresh()}
          onDeleted={(d) => {
            setDeleted(d);
            // The array is gone: its report and disks are not read again (they would answer 500).
            void Promise.allSettled([
              v.arrays.refetch(),
              v.configured.refetch(),
              v.detected.refetch(),
              disks.refetch(),
            ]);
          }}
          onCut={() => {
            setCut(true);
            void refresh();
          }}
        />
      </Fragment>
    </Page>
  );
}

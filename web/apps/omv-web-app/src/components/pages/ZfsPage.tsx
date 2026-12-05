// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > ZFS (redesign-zfs 2; phase 5 ZFS design 1), for administrators with the ZFS plugin
// installed: is every pool safe, which needs me, and is any nearly full. The summary under the title
// answers first, with when it was read and Refresh beside it; one table lists the pools, problems
// first, each with its disks drawn small in their basin and its space split by file system. With no
// pool yet, two ghost disks in a basin and Create pool. The pools and their reports are read when the
// page opens, on Refresh and after an action; only while a pool is being checked or rebuilt are they
// read again every 30 seconds, in the background (P13). Each disk's kind is the one kept in OMV's
// per-user store; this page reads no disk for it. Unfinished work from this session (R8) is offered as
// its next step. A normal user gets the "only administrators" page, and nothing is called first (UI-4).
import { useEmailNotificationGet } from "@omv-webui/react-api-omv/generated";
import {
  buttonClass,
  ExternalLink,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  PairStack,
  StatusIcon,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { emailSetUp } from "../../disks/smartSettingsForm.ts";
import { useFormat } from "../../format/useFormat.ts";
import { ON_OPEN, useDiskList } from "../../hooks/useDiskReads.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsPoolPicture } from "../../hooks/useZfsPoolPicture.ts";
import { useZfsListView } from "../../hooks/useZfsView.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { onPool } from "../../zfs/zfsModel.ts";
import { zfsSummary, type SummaryFact } from "../../zfs/zfsPages.ts";
import { zfsPending } from "../../zfs/zfsRun.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { Slotted } from "../atoms/Slotted.tsx";
import { ZfsGhostPicture } from "../molecules/ZfsGhostPicture.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";
import { ZfsPoolsTable } from "../organisms/ZfsPoolsTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function ZfsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return <Zfs />;
}

function Zfs() {
  const { t } = useTranslation();
  const format = useFormat();
  const list = useZfsListView();
  const disks = useDiskList();
  const pictureOf = useZfsPoolPicture(disks.data?.data, !list.missing);
  const email = useEmailNotificationGet({
    query: { ...ON_OPEN, retry: false },
  });
  const info = useSystemInformation();
  const memory = useMemoryStore(zfsSession);
  const [refreshing, setRefreshing] = useState(false);
  // Said once after Refresh; a poll is not announced (1.7).
  const [announcement, setAnnouncement] = useState("");

  const pending = pendingModules(info.data?.dirtyModules);
  const stillPending = zfsPending(pending);

  const title = (
    <div className="flex min-w-0 items-center gap-3.5">
      <span
        aria-hidden="true"
        className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
      >
        <Icon name="zfs-pool" size={24} />
      </span>
      <PageTitle>{t("zfs.title")}</PageTitle>
    </div>
  );

  if (list.missing) {
    return (
      <Page>
        <PageHeader title={title}>
          <ZfsNotInstalled />
        </PageHeader>
      </Page>
    );
  }

  const refresh = async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await Promise.allSettled([
        list.list.refetch(),
        ...list.reports.map((r) => r.refetch()),
        disks.refetch(),
      ]);
    } finally {
      setRefreshing(false);
      setAnnouncement(t("zfs.readAt", { time: format.clock(Date.now()) }));
    }
  };

  const views = list.views;
  const rows = list.list.data?.data;
  const none = views !== undefined && views.length === 0;

  // 1.6: what this session started and did not finish.
  const noFs = (views ?? []).filter(
    (v) =>
      memory.created.some((c) => c.withFs && c.pool === v.row.path) &&
      rows !== undefined &&
      onPool(rows, v.row.path).every((r) => r.poolroot === true),
  );
  const notSaved = stillPending
    ? (views ?? []).filter((v) => memory.touched.includes(v.row.path))
    : [];
  const pollFailed =
    list.list.data !== undefined && (list.list.isError || list.poll.isError);

  const create = (
    <Link
      to="/storage/zfs/create"
      className={buttonClass({ variant: "primary" })}
    >
      <Icon name="zfs-pool" mark="create" size={16} />
      {t("zfs.create")}
    </Link>
  );

  return (
    <Page>
      <PageHeader title={title}>
        <div className="flex flex-col gap-pair">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-pair">
            <Summary
              // A report still being read would call its pool fine too early.
              facts={
                views === undefined ||
                views.some((v) => v.reportRead === "loading")
                  ? undefined
                  : zfsSummary(views)
              }
              loading={views === undefined ? !list.list.isError : !none}
            />
            <ZfsReadAt
              at={list.list.dataUpdatedAt}
              pollFailed={pollFailed}
              polling={list.anyBusy}
              onRetry={() => void refresh()}
              onRefresh={() => void refresh()}
              refreshing={refreshing}
            />
          </div>
          <p className="max-w-prose text-muted-foreground">
            {t("zfs.pages.intro")}
          </p>
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>

        {noFs.map((v) => (
          <InlineAlert key={`nofs:${v.row.path}`} tone="neutral">
            <p>
              <Trans
                i18nKey="zfs.unfinished.noFs"
                components={{ pool: <IdentifierText value={v.row.path} /> }}
              />
            </p>
            <p className="mt-2">
              <Link
                to="/storage/zfs/pools/$pool/add"
                params={{ pool: v.row.path }}
                className={routerLinkClass}
              >
                {t("zfs.unfinished.addFs")}
              </Link>
            </p>
          </InlineAlert>
        ))}
        {notSaved.map((v) => (
          <InlineAlert key={`ns:${v.row.path}`} tone="neutral">
            <p>
              <Trans
                i18nKey="zfs.unfinished.notSaved"
                components={{ pool: <IdentifierText value={v.row.path} /> }}
              />
            </p>
          </InlineAlert>
        ))}
      </PageHeader>

      {none ? (
        <PageSection>
          <NoPool create={create} />
        </PageSection>
      ) : (
        <PageSection>
          <PairStack>
            <TableToolbar aria-label={t("zfs.pages.toolbar")}>
              {create}
            </TableToolbar>
            <ZfsPoolsTable
              views={views}
              rows={rows}
              pictureOf={(v) => pictureOf(v)}
              error={list.list.error}
              failed={list.list.isError}
              refreshing={refreshing}
              onRetry={() => void refresh()}
            />
            {email.data === undefined ? null : (
              <p className="max-w-prose text-sm">
                {emailSetUp(email.data)
                  ? t("zfs.alerts.on")
                  : t("zfs.alerts.off")}{" "}
                <ExternalLink
                  href={
                    emailSetUp(email.data)
                      ? CLASSIC.notificationEvents
                      : CLASSIC.notifications
                  }
                  newTabLabel={t("app.newTab")}
                >
                  {emailSetUp(email.data)
                    ? t("zfs.alerts.onLink")
                    : t("zfs.alerts.offLink")}
                </ExternalLink>
              </p>
            )}
          </PairStack>
        </PageSection>
      )}

      <footer className="flex flex-col gap-line text-sm">
        <p className="text-muted-foreground">{t("zfs.footerLine")}</p>
        <p>
          <ExternalLink href={CLASSIC.zfs} newTabLabel={t("app.newTab")}>
            {t("zfs.classicLink")}
          </ExternalLink>
        </p>
      </footer>
    </Page>
  );
}

// ---- No pool yet --------------------------------------------------------------------------------

/** Two ghost disks standing in a basin, what a pool is for, and Create pool (redesign-zfs 2). */
function NoPool({ create }: { create: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <ZfsGhostPicture />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("zfs.pages.empty.title")}
        </p>
        <p>{t("zfs.pages.empty.body")}</p>
        <div className="my-pair">{create}</div>
        <p className="text-muted-foreground">{t("zfs.pages.empty.import")}</p>
      </div>
    </div>
  );
}

// ---- The summary --------------------------------------------------------------------------------

const TONE = {
  critical: "text-critical-label",
  warning: "text-warning-label",
  unknown: "text-unknown-label",
} as const;

/**
 * The summary (redesign-zfs 2): the answer first in the body ink, each pool that needs the reader and
 * each nearly full one with its status's shape and label ink (never colour alone), the rest in
 * secondary text. Whole sentences. A polite live region, so a change after Refresh is heard once.
 * While the pools are read it says so; when they cannot be read, the table says it, once.
 */
function Summary({
  facts,
  loading,
}: {
  facts: SummaryFact[] | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const pool = (name: string) => <span dir="auto">{name}</span>;
  const percent = (n: number | null) => (n === null ? "" : `${String(n)}%`);
  const sentence = (fact: SummaryFact): ReactNode => {
    switch (fact.kind) {
      case "count":
        return t("zfs.pages.summary.count", { count: fact.count });
      case "needYou":
        return t("zfs.pages.summary.needYou", {
          count: fact.count,
          total: fact.total,
        });
      case "problem":
        return (
          <Slotted
            sentence={(tokens) =>
              fact.what === "rebuilding" && fact.percent !== null
                ? t("zfs.pages.summary.problem.rebuildingDone", {
                    ...tokens,
                    percent: percent(fact.percent),
                  })
                : t(`zfs.pages.summary.problem.${fact.what}`, {
                    ...tokens,
                    count: fact.disks,
                  })
            }
            values={{ pool: pool(fact.pool) }}
          />
        );
      case "full":
        return (
          <Slotted
            sentence={(tokens) =>
              t(`zfs.pages.summary.full.${fact.status}`, {
                ...tokens,
                percent: percent(fact.percent),
              })
            }
            values={{ pool: pool(fact.pool) }}
          />
        );
      case "busy":
        return (
          <Slotted
            sentence={(tokens) =>
              fact.percent === null
                ? t(`zfs.pages.summary.busy.${fact.what}`, tokens)
                : t(`zfs.pages.summary.busyDone.${fact.what}`, {
                    ...tokens,
                    percent: percent(fact.percent),
                  })
            }
            values={{ pool: pool(fact.pool) }}
          />
        );
      case "more":
        return t(`zfs.pages.summary.more.${fact.of}`, { count: fact.count });
      case "fine": {
        const kept = fact.kept ? "kept" : "bare";
        if (fact.others) {
          return t(`zfs.pages.summary.fine.others.${kept}`, {
            count: fact.count,
          });
        }
        const who = fact.count === 1 ? "it" : fact.count === 2 ? "both" : "all";
        return t(`zfs.pages.summary.fine.${who}.${kept}`);
      }
    }
  };
  if (!loading && facts === undefined) {
    return null;
  }
  return (
    <p
      role="status"
      className="flex max-w-[46rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {facts === undefined ? (
        <span>{t("zfs.pages.summary.reading")}</span>
      ) : (
        facts.map((fact, i, all) => {
          // A space after each sentence, so assistive technology reads them apart; at the end of a
          // flex item it draws nothing, and the gap spaces them on the screen.
          const space = i < all.length - 1 ? " " : null;
          return fact.kind === "problem" || fact.kind === "full" ? (
            <span
              key={`${fact.kind}-${String(i)}`}
              className={`inline-flex items-baseline gap-1.5 font-semibold ${TONE[fact.status]}`}
            >
              <StatusIcon status={fact.status} className="size-4 self-center" />
              <span>
                {sentence(fact)}
                {space}
              </span>
            </span>
          ) : (
            <span
              key={`${fact.kind}-${String(i)}`}
              className={i === 0 ? "font-semibold text-foreground" : undefined}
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

// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > RAID (redesign-raid 2; phase 5 RAID design 1), for administrators with the RAID plugin
// installed: is every array safe, and which one needs me. The summary under the title answers first,
// with when it was read and Refresh beside it; one table lists the arrays, problems first, each with
// its disks drawn small. With no array yet, two disks drawn joining into one bracket and Create array.
// The arrays and their reports are read when the page opens, on Refresh and after an action; only
// while an array is synchronising, rebuilding, reshaping or being checked are they read again every 30
// seconds, in the background (P9). Each disk's kind is the one kept in OMV's per-user store; this page
// reads no disk for it. Unfinished work from this session (R8) is offered as its next step. A normal
// user gets the "only administrators" page, and nothing is called first (UI-4).
import { useEmailNotificationGet } from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  ExternalLink,
  Icon,
  InlineAlert,
  Page,
  PageHeader,
  PageSection,
  PairStack,
  ServerMessage,
  StatusIcon,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { emailSetUp } from "../../disks/smartSettingsForm.ts";
import { handOffDisk } from "../../filesystems/fsSession.ts";
import { useFormat } from "../../format/useFormat.ts";
import { ON_OPEN, useDiskList } from "../../hooks/useDiskReads.ts";
import { useRaidDriveKinds } from "../../hooks/useRaidDriveKinds.ts";
import { useRaidList } from "../../hooks/useRaidView.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { raidSummary, type SummaryFact } from "../../raid/raidPages.ts";
import { forgetChanged, raidSession } from "../../raid/raidSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { Slotted } from "../atoms/Slotted.tsx";
import { RaidGhostPicture } from "../molecules/RaidGhostPicture.tsx";
import { RaidNotInstalled } from "../molecules/RaidNotInstalled.tsx";
import { RaidReadAt } from "../molecules/RaidReadAt.tsx";
import { RaidTable } from "../organisms/RaidTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function RaidPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("raid.title")} />;
  }
  return <Raid />;
}

function Raid() {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const list = useRaidList();
  const disks = useDiskList();
  const shapeOf = useRaidDriveKinds(disks.data?.data, !list.missing);
  const email = useEmailNotificationGet({
    query: { ...ON_OPEN, retry: false },
  });
  const info = useSystemInformation();
  const memory = useMemoryStore(raidSession);
  const [refreshing, setRefreshing] = useState(false);
  // Said once after Refresh; a poll is not announced (1.7).
  const [announcement, setAnnouncement] = useState("");

  const pending = pendingModules(info.data?.dirtyModules);
  const mdadmPending = pending.includes("mdadm");
  const written = info.data !== undefined && !mdadmPending;
  useEffect(() => {
    // The arrays are written down: this session's marks are forgotten (0.8).
    if (written) {
      forgetChanged();
    }
  }, [written]);

  const title = (
    <div className="flex min-w-0 items-center gap-3.5">
      <span
        aria-hidden="true"
        className="grid size-11 flex-none place-items-center rounded-md bg-muted-strong text-foreground"
      >
        <Icon name="raid-array" size={24} />
      </span>
      <PageTitle>{t("raid.title")}</PageTitle>
    </div>
  );

  if (list.missing) {
    return (
      <Page>
        <PageHeader title={title}>
          <RaidNotInstalled />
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
        list.arrays.refetch(),
        list.configured.refetch(),
        list.detected.refetch(),
        disks.refetch(),
      ]);
    } finally {
      setRefreshing(false);
      setAnnouncement(t("raid.readAt", { time: format.clock(Date.now()) }));
    }
  };

  const views = list.views;
  const none = views !== undefined && views.length === 0;

  // 1.6: what this session started and did not finish.
  const noFs = (views ?? []).filter(
    (v) =>
      memory.created.some((c) => c.forFiles && c.uuid === v.row.uuid) &&
      v.used.kind === "known" &&
      v.used.configured.length === 0 &&
      !v.used.creating &&
      !v.used.other,
  );
  const notWritten = mdadmPending
    ? (views ?? []).filter((v) => memory.changed.includes(v.row.devicefile))
    : [];

  const pollFailed =
    list.arrays.data !== undefined &&
    (list.arrays.isError || list.poll.isError);

  const create = (
    <Link
      to="/storage/md/create"
      className={buttonClass({ variant: "primary" })}
    >
      <Icon name="raid-array" mark="create" size={16} />
      {t("raid.create")}
    </Link>
  );

  return (
    <Page>
      <PageHeader title={title}>
        <div className="flex flex-col gap-pair">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-pair">
            <Summary
              facts={views === undefined ? undefined : raidSummary(views)}
              loading={views === undefined && !list.arrays.isError}
            />
            <RaidReadAt
              at={list.arrays.dataUpdatedAt}
              pollFailed={pollFailed}
              polling={list.anyBusy}
              onRetry={() => void refresh()}
              onRefresh={() => void refresh()}
              refreshing={refreshing}
            />
          </div>
          <p className="max-w-prose text-muted-foreground">{t("raid.intro")}</p>
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>

        {noFs.map((v) => (
          <InlineAlert key={`nofs:${v.row.uuid}`} tone="neutral">
            <p>{t("raid.unfinished.noFs", { device: v.row.devicefile })}</p>
            <p className="mt-2">
              <Button
                variant="neutral"
                size="sm"
                onClick={() => {
                  handOffDisk(v.row.devicefile);
                  void navigate({ to: "/storage/filesystems/add" });
                }}
              >
                {t("raid.unfinished.addStorage")}
              </Button>
            </p>
          </InlineAlert>
        ))}
        {notWritten.map((v) => (
          <InlineAlert key={`nw:${v.row.uuid}`} tone="neutral">
            <p>
              {t("raid.unfinished.notWritten", { device: v.row.devicefile })}
            </p>
          </InlineAlert>
        ))}
      </PageHeader>

      {none ? (
        <PageSection>
          <NoArray create={create} />
        </PageSection>
      ) : (
        <PageSection>
          <PairStack>
            <TableToolbar aria-label={t("raid.toolbar")}>{create}</TableToolbar>

            {list.usedFailed && views !== undefined ? (
              <InlineAlert tone="critical" title={t("raid.usedUnknown")}>
                {[list.configured.error, list.detected.error].map((error) =>
                  isRpcError(error) ? (
                    <ServerMessage
                      key={error.message}
                      label={t("app.serverMessage")}
                    >
                      {error.message}
                    </ServerMessage>
                  ) : null,
                )}
                <p>
                  <Button
                    variant="neutral"
                    size="sm"
                    onClick={() => void refresh()}
                  >
                    {t("common.tryAgain")}
                  </Button>
                </p>
              </InlineAlert>
            ) : null}

            <RaidTable
              rows={views}
              shapeOf={shapeOf}
              error={list.arrays.error}
              failed={list.arrays.isError}
              refreshing={refreshing}
              onRetry={() => void refresh()}
            />
          </PairStack>
        </PageSection>
      )}

      <footer className="flex flex-col gap-group text-sm">
        {email.data === undefined || none ? null : (
          <p className="max-w-prose">
            {emailSetUp(email.data)
              ? t("raid.alerts.on")
              : t("raid.alerts.off")}{" "}
            <ExternalLink
              href={
                emailSetUp(email.data)
                  ? CLASSIC.notificationEvents
                  : CLASSIC.notifications
              }
              newTabLabel={t("app.newTab")}
            >
              {emailSetUp(email.data)
                ? t("raid.alerts.onLink")
                : t("raid.alerts.offLink")}
            </ExternalLink>
          </p>
        )}

        <div className="flex flex-col gap-line">
          <p className="text-muted-foreground">{t("raid.footerLine")}</p>
          <p>
            <ExternalLink href={CLASSIC.raid} newTabLabel={t("app.newTab")}>
              {t("raid.classicLink")}
            </ExternalLink>
          </p>
        </div>
      </footer>
    </Page>
  );
}

// ---- No array yet -------------------------------------------------------------------------------

/** Two disks joining into one bracket, what an array is for, and Create array (redesign-raid 2). */
function NoArray({ create }: { create: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <RaidGhostPicture />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">{t("raid.empty")}</p>
        <p>{t("raid.emptyBody")}</p>
        <div className="my-pair">{create}</div>
        <p className="text-muted-foreground">
          <Slotted
            sentence={(tokens) => t("raid.emptyOther", tokens)}
            values={{
              link: (
                <Link to="/storage/filesystems/add" className={routerLinkClass}>
                  {t("raid.emptyOtherLink")}
                </Link>
              ),
            }}
          />
        </p>
      </div>
    </div>
  );
}

// ---- The summary --------------------------------------------------------------------------------

const TONE = {
  critical: "text-critical-label",
  unknown: "text-unknown-label",
} as const;

/**
 * The summary (redesign-raid 2): the answer first in the body ink, each array that needs the reader
 * with its status's shape and label ink (never colour alone), the rest in secondary text. Whole
 * sentences. A polite live region, so a change after Refresh is heard once. While the arrays are read
 * it says so; when they cannot be read, the table says it, once.
 */
function Summary({
  facts,
  loading,
}: {
  facts: SummaryFact[] | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const device = (name: string) => <span dir="auto">{name}</span>;
  const percent = (n: number | null) => (n === null ? "" : `${String(n)}%`);
  const sentence = (fact: SummaryFact): ReactNode => {
    switch (fact.kind) {
      case "count":
        return t("raid.summary.count", { count: fact.count });
      case "needYou":
        return t("raid.summary.needYou", {
          count: fact.count,
          total: fact.total,
        });
      case "problem":
        return (
          <Slotted
            sentence={(tokens) =>
              fact.what === "rebuilding" && fact.percent !== null
                ? t("raid.summary.problem.rebuildingDone", {
                    ...tokens,
                    percent: percent(fact.percent),
                  })
                : t(`raid.summary.problem.${fact.what}`, {
                    ...tokens,
                    count: fact.disks,
                  })
            }
            values={{ device: device(fact.device) }}
          />
        );
      case "busy":
        return (
          <Slotted
            sentence={(tokens) =>
              fact.percent === null || fact.what === "resyncWaiting"
                ? t(`raid.summary.busy.${fact.what}`, tokens)
                : t(`raid.summary.busyDone.${fact.what}`, {
                    ...tokens,
                    percent: percent(fact.percent),
                  })
            }
            values={{ device: device(fact.device) }}
          />
        );
      case "more":
        return t(`raid.summary.more.${fact.of}`, { count: fact.count });
      case "fine": {
        const kept = fact.kept ? "kept" : "bare";
        if (fact.others) {
          return t(`raid.summary.fine.others.${kept}`, { count: fact.count });
        }
        const who = fact.count === 1 ? "it" : fact.count === 2 ? "both" : "all";
        return t(`raid.summary.fine.${who}.${kept}`);
      }
    }
  };
  return (
    <p
      role="status"
      className="flex max-w-[44rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {loading ? (
        <span>{t("raid.summary.reading")}</span>
      ) : (
        (facts ?? []).map((fact, i, all) => {
          // A space after each sentence, so assistive technology reads them apart; at the end of a
          // flex item it draws nothing, and the gap spaces them on the screen.
          const space = i < all.length - 1 ? " " : null;
          return fact.kind === "problem" ? (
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

// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > File systems (redesign-add-storage 2, rethink 4.9), for administrators: how full each file
// system is and whether it is working. A summary under the title answers it in sentences, with when it
// was read and Refresh beside it; one table lists what is mounted and what is found on the disks, and
// the one action is Add storage. The reads, the shared folders among them, are made when the page
// opens, on Refresh and after an action; nothing polls (D13). Unfinished work from this session (R8) is
// offered as its next step. A normal user gets the "only administrators" page, and nothing is called
// first (UI-4).
import type { DetectedFilesystem } from "@atrium-ui/react-api-omv/generated";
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
  StatusIcon,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { belongsTo, diskNames } from "../../disks/diskUse.ts";
import {
  foundItems,
  listSummary,
  mountedItems,
  type MountedItem,
  type SummaryFact,
} from "../../filesystems/fsList.ts";
import {
  fsAddress,
  fsName,
  isZfs,
  listRows,
  sameUuid,
  usedBy,
} from "../../filesystems/fsModel.ts";
import { fsSession } from "../../filesystems/fsSession.ts";
import { useFormat } from "../../format/useFormat.ts";
import {
  useConfiguredFs,
  useDetectedFs,
  useDiskList,
} from "../../hooks/useDiskReads.ts";
import { useDriveKinds } from "../../hooks/useDriveKinds.ts";
import {
  useAllShares,
  useMountCandidates,
  useMountedWithRoot,
  useReadFileSystemsAgain,
} from "../../hooks/useFsReads.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsPlugin } from "../../hooks/useZfsReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FsNameView } from "../atoms/FsNameView.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { Slotted } from "../atoms/Slotted.tsx";
import { FileSystemsTable } from "../organisms/FileSystemsTable.tsx";
import { MountDialog } from "../organisms/MountDialog.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function FileSystemsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("filesystems.title")} />;
  }
  return <FileSystems />;
}

function FileSystems() {
  const { t } = useTranslation();
  const format = useFormat();
  const words = useFsWords();
  const configured = useConfiguredFs();
  const candidates = useMountCandidates();
  const mounted = useMountedWithRoot();
  const disks = useDiskList();
  const info = useSystemInformation();
  const memory = useMemoryStore(fsSession);
  // Read on opening: the Shared folders column needs it. A read, so UI-4 is untouched.
  const shares = useAllShares();
  const readAgain = useReadFileSystemsAgain();
  const refreshRef = useRef<HTMLButtonElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [mounting, setMounting] = useState<DetectedFilesystem | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const pending = pendingModules(info.data?.dirtyModules);
  const rows = configured.data ? listRows(configured.data.data) : undefined;
  const system = mounted.data?.find((fs) => fs.mountpoint === "/");
  const diskRows = disks.data?.data;
  // The kinds as kept or read this session; this page never reads a disk for one.
  const kinds = useDriveKinds(diskRows, true, { read: false });
  // ZFS file systems are never offered for mounting through OMV's settings (ZFS design 10.3): the
  // server's candidates leave them out today, and so does this page whatever it is sent.
  const found = candidates.data?.filter((fs) => !isZfs(fs));
  // ZFS file systems the system lists that OMV has no entry for yet (made by hand, ZFS design 10.3):
  // a line instead, pointing to the plugin's Discover in the classic interface.
  const zfsPlugin = useZfsPlugin(true) === "installed";
  const detected = useDetectedFs(zfsPlugin);
  const known = new Set(
    (configured.data?.data ?? []).filter(isZfs).map((fs) => fs.devicefile),
  );
  const zfsUnknown =
    configured.data === undefined
      ? 0
      : (detected.data ?? []).filter(
          (fs) => isZfs(fs) && !known.has(fs.devicefile),
        ).length;

  const refresh = async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await readAgain(true);
    } finally {
      setRefreshing(false);
    }
  };

  const items =
    rows === undefined ? undefined : mountedItems(system, rows, pending);
  const foundList = found === undefined ? undefined : foundItems(found);
  const sharesRead = {
    data: shares.data?.data,
    failed: shares.isError,
    error: shares.error,
  };

  // 1.6: what this session started and did not finish.
  const createdOn = new Set(memory.createdOn);
  const notMounted = (found ?? []).filter((fs) =>
    [fs.parentdevicefile, fs.canonicaldevicefile].some(
      (d) => d !== "" && (createdOn.has(d) || belongsTo(d, createdOn)),
    ),
  );
  const notShared = (rows ?? []).filter(
    (fs) =>
      fs.status === 1 &&
      fs.mounted &&
      memory.created.some((u) => sameUuid(u, fs.uuid)) &&
      ["none", "other"].includes(usedBy(fs, undefined, sharesRead).kind) &&
      fsAddress(fs) !== null,
  );

  const diskOfCandidate = (fs: DetectedFilesystem) =>
    diskRows?.find((d) => belongsTo(fs.parentdevicefile, diskNames(d)))
      ?.canonicaldevicefile ?? fs.parentdevicefile;

  const readAt =
    rows !== undefined && configured.dataUpdatedAt > 0
      ? format.clock(configured.dataUpdatedAt)
      : null;

  return (
    <Page>
      <PageHeader title={<PageTitle>{t("filesystems.title")}</PageTitle>}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <Summary
            facts={
              items === undefined
                ? undefined
                : listSummary(items, found?.length)
            }
            loading={rows === undefined && !configured.isError}
          />
          {readAt === null ? null : (
            <p className="flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
              <span role="status">
                {t("filesystems.readAt", { time: readAt })}
              </span>
              <Button
                ref={refreshRef}
                variant="ghost"
                size="sm"
                loading={refreshing}
                onClick={refreshing ? undefined : () => void refresh()}
              >
                {refreshing
                  ? t("filesystems.refreshing")
                  : t("filesystems.refresh")}
              </Button>
            </p>
          )}
        </div>

        {notMounted.map((fs) => (
          <InlineAlert key={`nm:${fs.uuid}:${fs.devicefile}`} tone="neutral">
            <p>
              <Trans
                i18nKey="filesystems.unfinished.notMounted"
                components={{
                  disk: <IdentifierText value={diskOfCandidate(fs)} />,
                }}
              />
            </p>
            <p className="mt-2">
              <Button
                variant="neutral"
                size="sm"
                aria-label={t("filesystems.found.mountName", {
                  name: words.nameText(fs),
                })}
                onClick={() => setMounting(fs)}
              >
                {t("filesystems.found.mount")}
              </Button>
            </p>
          </InlineAlert>
        ))}
        {notShared.map((fs) => (
          <InlineAlert key={`ns:${fs.uuid}`} tone="neutral">
            <p>
              {t("filesystems.unfinished.notShared", {
                name: words.nameText(fs),
              })}
            </p>
            <p className="mt-2">
              <Link
                to="/storage/filesystems/$fs"
                params={{ fs: fsAddress(fs) ?? "" }}
                className={routerLinkClass}
              >
                {t("filesystems.unfinished.howToShare")}
              </Link>
            </p>
          </InlineAlert>
        ))}
      </PageHeader>

      <PageSection>
        <PairStack>
          <TableToolbar aria-label={t("filesystems.toolbar")}>
            <Link
              to="/storage/filesystems/add"
              className={buttonClass({ variant: "primary" })}
            >
              <Icon name="file-system" mark="create" size={16} />
              {t("filesystems.add")}
            </Link>
          </TableToolbar>

          <FileSystemsTable
            mounted={items}
            failed={configured.isError}
            error={configured.error}
            refreshing={refreshing}
            onRetry={() => void refresh()}
            found={foundList}
            foundFailed={candidates.isError}
            foundError={candidates.error}
            foundRetrying={candidates.isFetching}
            onFoundRetry={() => void candidates.refetch()}
            disks={diskRows}
            kinds={kinds}
            shares={sharesRead}
            onMount={setMounting}
          />
        </PairStack>
      </PageSection>

      <footer className="flex flex-col gap-group text-sm">
        {zfsUnknown > 0 ? (
          <p className="max-w-prose">
            {t("filesystems.zfsUnknown", { count: zfsUnknown })}{" "}
            <ExternalLink href={CLASSIC.zfs} newTabLabel={t("app.newTab")}>
              {t("filesystems.zfsUnknownLink")}
            </ExternalLink>
          </p>
        ) : null}

        <div className="flex flex-col gap-line">
          <p className="text-muted-foreground">{t("filesystems.footerLine")}</p>
          <p>
            <ExternalLink
              href={CLASSIC.fileSystems}
              newTabLabel={t("app.newTab")}
            >
              {t("filesystems.classicLink")}
            </ExternalLink>
          </p>
        </div>
      </footer>

      <p role="status" className="sr-only">
        {announcement}
      </p>
      <MountDialog
        fs={mounting}
        disks={diskRows}
        finalFocus={refreshRef}
        onClose={() => setMounting(null)}
        onRefresh={() => void refresh()}
        onSaved={(name) => {
          setMounting(null);
          setAnnouncement(t("fsMount.saved", { name }));
          void refresh();
        }}
      />
    </Page>
  );
}

// ---- The summary --------------------------------------------------------------------------------

const TONE = {
  critical: "text-critical-label",
  warning: "text-warning-label",
  unknown: "text-unknown-label",
} as const;

/**
 * The summary (rethink 4.1): the answer first in the body ink, each problem with its status's shape
 * and label ink (never colour alone), the rest in secondary text. Whole sentences; each wraps as one.
 * A polite live region, so a change after Refresh is heard once. While the list is read it says so;
 * when it cannot be read, the table says it, once.
 */
function Summary({
  facts,
  loading,
}: {
  facts: SummaryFact[] | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const nameOf = (item: MountedItem) =>
    item.kind === "system" ? (
      t("filesystems.system.name")
    ) : (
      <FsNameView name={fsName(item.fs)} />
    );
  const sentence = (fact: SummaryFact) => {
    switch (fact.kind) {
      case "count":
        return t("filesystems.summary.count", { count: fact.count });
      case "onlySystem":
        return t("filesystems.summary.onlySystem");
      case "fullest":
        return t("filesystems.summary.fullest", {
          percent: format.percent(fact.percent),
        });
      case "found":
        return t("filesystems.summary.found", { count: fact.count });
      case "several":
        return t(`filesystems.summary.several.${fact.problem}`, {
          count: fact.count,
        });
      case "one":
        return (
          <Slotted
            sentence={(tokens) =>
              t(`filesystems.summary.one.${fact.problem}`, {
                ...tokens,
                percent: format.percent(fact.item.percent ?? 0),
                level: format.percent(fact.item.level),
              })
            }
            values={{ name: nameOf(fact.item) }}
          />
        );
    }
  };
  // Keys from the facts: none repeats a kind and problem.
  const keyOf = (fact: SummaryFact) =>
    fact.kind === "one" || fact.kind === "several"
      ? `${fact.kind}:${fact.problem}`
      : fact.kind;
  return (
    <p
      role="status"
      className="flex max-w-[44rem] flex-wrap items-baseline gap-x-[0.4em] gap-y-0.5 text-lg text-muted-foreground"
    >
      {loading ? (
        <span>{t("filesystems.summary.reading")}</span>
      ) : (
        (facts ?? []).map((fact, i, all) => {
          // A space after each sentence, so assistive technology reads them apart; at the end of a
          // flex item it draws nothing, and the gap spaces them on the screen.
          const space = i < all.length - 1 ? " " : null;
          return fact.kind === "one" || fact.kind === "several" ? (
            <span
              key={keyOf(fact)}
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
              key={keyOf(fact)}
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

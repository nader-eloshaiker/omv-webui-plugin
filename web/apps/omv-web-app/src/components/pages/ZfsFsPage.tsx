// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS file system's page (redesign-zfs 5; phase 5 ZFS design 4.3): how much it holds, what uses it,
// and which snapshots keep its older files. The answer first (whether it can be reached, and the pool's
// state when the pool is not OK), its share of the pool's space drawn with the others muted, jump links,
// then the shared folders on it, its snapshots on their line, its size limit and compression, its
// technical details on request, and deleting it. Addressed by its full name, validated in the route; the row is
// found in Zfs.listPools and every later call uses its fields (UI-4). What uses it is found by its
// folder: FsTab.getByFsName refuses a ZFS name (HTTP 400, observed), so it is never called here. A
// volume has no page. A normal user gets the "only administrators" page, and nothing is called first.
import type { ZfsObject } from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  buttonClass,
  CopyButton,
  DeletePicture,
  EmptyState,
  ExternalLink,
  FactList,
  FactListItem,
  FactListLabel,
  FactListSkeleton,
  FactListValue,
  Identifier,
  JobResult,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
  StatusIcon,
  UsedByPanel,
} from "@omv-webui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useConfiguredFs } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useAllShares } from "../../hooks/useFsReads.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import { useZfsFsDetails, useZfsSnapshots } from "../../hooks/useZfsReads.ts";
import { useZfsPoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { CLASSIC } from "../../navigation/navigation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { handOverFs } from "../../sharedFolders/sharesSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { deleteRunOf, isDeleting, zfsActions } from "../../zfs/zfsActions.ts";
import {
  findFs,
  findPool,
  fsDeleteBlockers,
  fsUsedBy,
  isEncrypted,
  isLocked,
  isUnknown,
  isUnusable,
  isVolumeRow,
  originOf,
  poolOf,
  snapshotsOf,
  type FsUsedBy,
} from "../../zfs/zfsModel.ts";
import { nameOnPool, otherFileSystems, poolSpace } from "../../zfs/zfsPages.ts";
import { ZFS_SETTING_MODULES } from "../../zfs/zfsRun.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { ZfsDeleteBlockers } from "../organisms/ZfsDeleteBlockers.tsx";
import {
  ZfsDeleteDialog,
  type DeleteCheck,
} from "../organisms/ZfsDeleteDialog.tsx";
import { ZfsDetails } from "../organisms/ZfsDetails.tsx";
import { ZfsFsSettings } from "../organisms/ZfsFsSettings.tsx";
import { OnThisPage } from "../organisms/ZfsPoolTop.tsx";
import { ZfsSnapshots } from "../organisms/ZfsSnapshots.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { ZfsCrumbs } from "./ZfsPoolPage.tsx";

export function ZfsFsRoutePage() {
  const { _splat } = useParams({ from: "/_signedIn/storage/zfs/fs/$" });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return (
    <ZfsFs address={_splat === "" || _splat === undefined ? null : _splat} />
  );
}

function NotFound({ pool }: { pool: string | null }) {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<ZfsCrumbs pool={null} />}
        title={<PageTitle>{t("zfs.title")}</PageTitle>}
      >
        <EmptyState
          action={
            pool === null ? (
              <Link to="/storage/zfs" className={routerLinkClass}>
                {t("zfsFs.showAll")}
              </Link>
            ) : (
              <Link
                to="/storage/zfs/pools/$pool"
                params={{ pool }}
                className={routerLinkClass}
              >
                {t("zfsFs.showPool", { pool })}
              </Link>
            )
          }
        >
          {t("zfsFs.notFound")}
        </EmptyState>
      </PageHeader>
    </Page>
  );
}

function FsUsedByPanel({
  used,
  onRetry,
}: {
  used: FsUsedBy;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const title = t("zfs.pages.fs.shared.title");
  if (used.kind === "loading") {
    return (
      <UsedByPanel
        title={title}
        referrers={[]}
        emptyText={t("zfsFs.usedBy.nothing")}
        loading={{ label: t("zfsFs.usedBy.checking") }}
      />
    );
  }
  if (used.kind === "unchecked") {
    return (
      <UsedByPanel
        title={title}
        referrers={[]}
        emptyText={t("zfsFs.usedBy.nothing")}
        error={{
          message: t("zfsFs.usedBy.unread"),
          serverMessage: isRpcError(used.error)
            ? { label: t("app.serverMessage"), text: used.error.message }
            : undefined,
          retryLabel: t("common.tryAgain"),
          onRetry,
        }}
      />
    );
  }
  const referrers = [
    ...used.shares.map((s) => ({
      id: `share:${s.uuid}`,
      kind: t("zfsFs.usedBy.share"),
      name: s.name,
      action: (
        <Link
          to="/storage/shared-folders/$folder"
          params={{ folder: s.uuid }}
          aria-label={t("zfsFs.usedBy.openShare", { name: s.name })}
          className={routerLinkClass}
        >
          {t("filesystem.usedBy.openShared")}
        </Link>
      ),
    })),
    ...used.inside.map((r) => ({
      id: `inside:${r.path}`,
      kind: isVolumeRow(r)
        ? t("zfsFs.usedBy.volume")
        : t("zfsFs.usedBy.inside"),
      name: r.path,
      action: isVolumeRow(r) ? undefined : (
        <Link
          to="/storage/zfs/fs/$"
          params={{ _splat: r.path }}
          aria-label={t("zfsFs.usedBy.openFs", { fs: r.path })}
          className={routerLinkClass}
        >
          {t("zfsPool.fs.open", { fs: r.path })}
        </Link>
      ),
    })),
    ...used.clones.map(({ clone, snapshot }) => ({
      id: `clone:${clone.path}`,
      kind: t("zfsFs.usedBy.cloneKind"),
      name: `${clone.path} (${snapshot})`,
    })),
  ];
  return (
    <UsedByPanel
      title={title}
      referrers={referrers}
      emptyText={t("zfsFs.usedBy.nothing")}
      unknownUse={
        used.other || used.sharedUnnamed
          ? {
              message: used.sharedUnnamed
                ? t("zfsFs.usedBy.sharedUnnamed")
                : t("zfsFs.usedBy.other"),
              classicLink: (
                <ExternalLink
                  href={CLASSIC.fileSystems}
                  newTabLabel={t("app.newTab")}
                >
                  {t("zfsFs.usedBy.otherLink")}
                </ExternalLink>
              ),
            }
          : undefined
      }
    />
  );
}

const FS_SECTIONS = {
  shared: "zfs-shared",
  snapshots: "zfs-snapshots",
  settings: "zfs-settings",
  details: "zfs-details",
  delete: "zfs-delete",
} as const;

const INK = {
  ok: "text-ok-label",
  warning: "text-warning-label",
  critical: "text-critical-label",
  unknown: "text-unknown-label",
} as const;

function ZfsFs({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const pageWords = useZfsPageWords();
  const fsApi = useFsApi();
  const zfsApi = useZfsApi();
  const pool = address === null ? null : (address.split("/")[0] ?? null);
  const v = useZfsPoolView(pool);
  const row: ZfsObject | undefined =
    address === null || v.rows === undefined
      ? undefined
      : findFs(v.rows, address);
  const page = row !== undefined && !isVolumeRow(row);
  const snapshots = useZfsSnapshots(page);
  const shares = useAllShares(page);
  const configured = useConfiguredFs();
  const details = useZfsFsDetails(row?.path ?? "");
  const info = useSystemInformation();
  const memory = useMemoryStore(zfsSession);
  useMemoryStore(zfsActions);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleted, setDeleted] = useState<{ fs: string; pool: string } | null>(
    null,
  );
  const [cut, setCut] = useState(false);

  const refresh = () =>
    Promise.allSettled([
      v.list.refetch(),
      v.report?.refetch(),
      snapshots.refetch(),
      shares.refetch(),
      configured.refetch(),
    ]);

  // The deletion's dialog, kept open while its run lasts, also once the file system is gone from the
  // list (a finished task reads everything again).
  const deleteDialog = (
    path: string,
    onPool: string,
    check: () => Promise<DeleteCheck>,
  ) => (
    <ZfsDeleteDialog
      open={deleteOpen || deleteRunOf(path) !== undefined}
      onClose={() => setDeleteOpen(false)}
      kind="fs"
      pool={onPool}
      name={path}
      check={check}
      openerRef={openerRef}
      words={{
        checkingTitle: t("zfsDelete.fs.dialogTitle", { fs: path }),
        checking: t("zfsDelete.fs.checking"),
        title: t("zfsDelete.fs.dialogTitle", { fs: path }),
        description: "",
        typed: {
          confirmText: path,
          prompt: t("zfsDelete.fs.typePrompt", { fs: path }),
        },
        confirm: t("zfsDelete.fs.confirm"),
        goneBody: t("zfsDelete.fs.gone"),
        stepDelete: t("zfsDelete.fs.step.delete"),
        task: t("zfsDelete.fs.task", { fs: path }),
        failed: t("zfsDelete.fs.failed", { fs: path }),
        goneAnyway: t("zfsDelete.fs.goneAnyway"),
        unknown: t("zfsDelete.fs.unknown", { fs: path }),
      }}
      onDone={(outcome) => {
        setDeleteOpen(false);
        if (outcome === "unknown") {
          setCut(true);
        } else {
          setDeleted({ fs: path, pool: onPool });
        }
        void refresh();
      }}
    />
  );

  if (v.missing) {
    return (
      <Page>
        <PageHeader title={<PageTitle>{t("zfs.title")}</PageTitle>}>
          <ZfsNotInstalled />
        </PageHeader>
      </Page>
    );
  }
  if (
    deleted === null &&
    address !== null &&
    deleteRunOf(address) !== undefined &&
    (v.rows === undefined || findFs(v.rows, address) === undefined)
  ) {
    return (
      <Page>
        <PageHeader
          before={<ZfsCrumbs pool={pool} current={address} />}
          title={<PageTitle>{t("zfs.title")}</PageTitle>}
        >
          {deleteDialog(address, pool ?? "", () =>
            Promise.resolve({ kind: "gone" }),
          )}
        </PageHeader>
      </Page>
    );
  }
  if (deleted !== null) {
    return (
      <Page>
        <PageHeader
          before={<ZfsCrumbs pool={deleted.pool} current={deleted.fs} />}
          title={<PageTitle>{t("zfs.title")}</PageTitle>}
        >
          <JobResult
            result={{
              status: "succeeded",
              statusLabel: t("addStorage.state.succeeded"),
              message: (
                <>
                  <span className="block font-semibold">
                    {t("zfsDelete.fs.doneTitle", { fs: deleted.fs })}
                  </span>
                  <span className="block">
                    <Trans
                      i18nKey="zfsDelete.fs.doneBody"
                      components={{
                        pool: <IdentifierText value={deleted.pool} />,
                      }}
                    />
                  </span>
                </>
              ),
            }}
            dismissLabel={t("zfsDelete.dismiss")}
            onDismiss={() => setDeleted(null)}
          />
          <p>
            <Link
              to="/storage/zfs/pools/$pool"
              params={{ pool: deleted.pool }}
              className={routerLinkClass}
            >
              {t("zfsFs.openPool", { pool: deleted.pool })}
            </Link>
          </p>
        </PageHeader>
      </Page>
    );
  }
  if (address === null) {
    return <NotFound pool={null} />;
  }
  if (v.rows === undefined) {
    return (
      <Page>
        {v.list.isError ? (
          <PageHeader
            before={<ZfsCrumbs pool={null} />}
            title={<PageTitle>{t("zfs.title")}</PageTitle>}
          >
            <ReadFailed
              error={v.list.error}
              retrying={v.list.isFetching}
              onRetry={() => void v.list.refetch()}
            >
              {t("zfsFs.loadFailed")}
            </ReadFailed>
          </PageHeader>
        ) : (
          <div className="flex flex-col gap-pair">
            <ZfsCrumbs pool={null} />
            <div
              role="status"
              aria-busy="true"
              className="flex flex-col gap-group"
            >
              <span className="sr-only">{t("zfsFs.loading")}</span>
              <Skeleton className="h-8 w-48" />
              <FactListSkeleton rows={4} />
            </div>
          </div>
        )}
      </Page>
    );
  }
  if (row === undefined) {
    return <NotFound pool={pool !== null && v.view !== null ? pool : null} />;
  }
  const poolName = poolOf(row);
  if (isVolumeRow(row)) {
    return (
      <Page>
        <PageHeader
          before={<ZfsCrumbs pool={poolName} current={row.path} />}
          title={<PageTitle>{t("zfs.title")}</PageTitle>}
        >
          <EmptyState
            action={
              <ExternalLink href={CLASSIC.zfs} newTabLabel={t("app.newTab")}>
                {t("zfs.classicLink")}
              </ExternalLink>
            }
          >
            {t("zfsFs.volumeNoPage")}
          </EmptyState>
        </PageHeader>
      </Page>
    );
  }

  const view = v.view;
  const state = view?.state ?? null;
  const poolRow = v.rows === undefined ? undefined : findPool(v.rows, poolName);
  const pending = pendingModules(info.data?.dirtyModules);
  const marked =
    memory.saved.includes(row.path) &&
    pending.some((m) => (ZFS_SETTING_MODULES as readonly string[]).includes(m));
  const omvRow = configured.data?.data.find(
    (c) => c.type === "zfs" && c.devicefile === row.path,
  );
  const used = fsUsedBy(row, v.rows, {
    shares: {
      data: shares.data?.data,
      failed: shares.isError,
      error: shares.error,
    },
    omvUsed: {
      value:
        configured.data === undefined ? undefined : (omvRow?._used ?? false),
      failed: configured.isError,
      error: configured.error,
    },
    snapshots: {
      data: snapshots.data?.data,
      failed: snapshots.isError,
      error: snapshots.error,
    },
  });
  const running = isDeleting(deleteRunOf(row.path));
  const blockers = fsDeleteBlockers(
    row,
    used,
    state !== null && state.kind === "unrecognised",
    memory.changing.includes(poolName) && !running,
  );
  // Seen as "tank/media", named "ZFS file system tank/media" (redesign-zfs 5.1).
  const title =
    row.poolroot === true ? (
      <span dir="auto" className="[overflow-wrap:anywhere]">
        {t("zfs.pages.fs.rootTitle", { pool: row.path })}
      </span>
    ) : (
      <span dir="auto" className="[overflow-wrap:anywhere]">
        {row.path}
      </span>
    );
  const poolSpaceNow =
    poolRow === undefined ? null : poolSpace(v.rows, poolRow);
  const partName = nameOnPool(row.path, poolName);
  const isPart =
    poolSpaceNow !== null &&
    poolSpaceNow.parts.some((p) => p.name === partName);
  const others = otherFileSystems(v.rows, row, poolName);
  const noFolder = row.mountpoint.trim() === "" || row.mountpoint === "none";
  const fsStatus =
    isLocked(row) || (!noFolder && row.mounted !== true)
      ? ("critical" as const)
      : ("ok" as const);
  const handover =
    used.kind === "known" &&
    used.shares.length === 0 &&
    !used.sharedUnnamed &&
    omvRow !== undefined &&
    row.mounted === true &&
    !isLocked(row);

  const check = async (): Promise<DeleteCheck> => {
    const settle = <T,>(p: Promise<T>) =>
      p.then(
        (value) => ({ data: value, failed: false as const }),
        (error: unknown) => ({ data: undefined, failed: true as const, error }),
      );
    const [list, all, sharesNow, configuredNow, pendingNow] = await Promise.all(
      [
        zfsApi.list(),
        settle(zfsApi.snapshots()),
        settle(fsApi.shares()),
        settle(fsApi.configured()),
        fsApi.pending(),
      ],
    );
    const now = findFs(list, row.path);
    if (now === undefined) {
      return { kind: "gone" };
    }
    const nowOmv = configuredNow.data?.find(
      (c) => c.type === "zfs" && c.devicefile === now.path,
    );
    const nowUsed = fsUsedBy(now, list, {
      shares: sharesNow,
      omvUsed: {
        value: configuredNow.failed ? undefined : (nowOmv?._used ?? false),
        failed: configuredNow.failed,
        error: configuredNow.failed ? configuredNow.error : undefined,
      },
      snapshots: all,
    });
    const nowBlockers = fsDeleteBlockers(now, nowUsed, false, false) ?? [];
    if (nowBlockers.length > 0) {
      return {
        kind: "refused",
        body: <ZfsDeleteBlockers blockers={nowBlockers} of="fs" />,
      };
    }
    if (pendingNow.length > 0) {
      return { kind: "preflight", modules: pendingNow };
    }
    const mine = snapshotsOf(all.data ?? [], now.path);
    const held = mine.reduce((n, s) => n + s.used, 0);
    return {
      kind: "confirm",
      request: {
        type: "Filesystem",
        name: now.path,
        mp: now.mountpoint,
        recursive: false,
      },
      details: (
        <div className="flex flex-col gap-pair">
          {/* What goes with it (redesign-zfs 5.3): its snapshots struck through with it. */}
          <div className="flex justify-center rounded-md bg-muted px-3 pt-4 pb-3">
            <DeletePicture
              item={<span dir="auto">{now.path}</span>}
              dependents={[
                ...mine
                  .slice(-4)
                  .reverse()
                  .map((snap) => ({
                    id: snap.path,
                    label: t("zfs.pages.fs.delete.snapshot", {
                      name: snap.name,
                    }),
                  })),
                ...(mine.length > 4
                  ? [
                      {
                        id: "older",
                        label: t("zfs.pages.line.older", {
                          count: mine.length - 4,
                        }),
                      },
                    ]
                  : []),
              ]}
              caption={t("zfs.pages.fs.delete.caption", {
                fs: now.path,
                count: mine.length,
              })}
            />
          </div>
          <p>
            <Trans
              i18nKey="zfsDelete.fs.facts"
              values={{ used: formatBytes(now.used) }}
              components={{
                pool: <IdentifierText value={poolOf(now)} />,
                folder: <IdentifierText value={now.mountpoint} />,
              }}
            />
          </p>
          <p>
            {t("zfsDelete.fs.snapshots", {
              count: mine.length,
              size: formatBytes(held),
            })}
          </p>
          <p>
            <Trans
              i18nKey="zfsDelete.fs.consequence"
              values={{ count: mine.length }}
              components={{ fs: <IdentifierText value={now.path} /> }}
            />
          </p>
        </div>
      ),
    };
  };

  const limitBytes = row.size;
  return (
    <Page className="max-w-4xl">
      <PageHeader
        before={<ZfsCrumbs pool={poolName} current={row.path} />}
        title={
          <PageTitle documentTitle={t("zfsFs.documentTitle", { fs: row.path })}>
            <span aria-hidden="true">{title}</span>
            <span className="sr-only">
              {t("zfs.pages.fs.name", { fs: row.path })}
            </span>
          </PageTitle>
        }
        besideTitle={marked ? <PendingMark /> : undefined}
        subtitle={t("zfs.pages.fs.subtitle", {
          pool: poolName,
          used: formatBytes(row.used),
        })}
      >
        <div className="flex max-w-prose flex-col items-start gap-pair">
          {/* The answer (5.1): whether its files can be reached; then the pool's state, when not OK. */}
          <p role="status" className="text-lg text-foreground">
            <span
              className={`me-1 inline-flex items-center gap-1.5 align-top font-semibold ${INK[fsStatus]}`}
            >
              <StatusIcon status={fsStatus} className="size-5 self-center" />
              {words.statusWord(fsStatus)}
              <span className="sr-only">.</span>
            </span>{" "}
            {isLocked(row)
              ? t("zfsPool.fs.locked")
              : noFolder
                ? t("zfs.pages.fs.answer.noFolder")
                : row.mounted !== true
                  ? t("zfsPool.fs.notMounted")
                  : t("zfs.pages.fs.answer.ok")}
          </p>
          {state !== null && state.status !== "ok" ? (
            <p className="flex items-start gap-1.5">
              <StatusIcon
                status={state.status}
                className={`mt-1 size-4 flex-none ${INK[state.status]}`}
              />
              <span>
                <Trans
                  i18nKey="zfs.pages.fs.answer.poolState"
                  values={{ status: words.statusWord(state.status) }}
                  components={{
                    pool: (
                      <Link
                        to="/storage/zfs/pools/$pool"
                        params={{ pool: poolName }}
                        className={routerLinkClass}
                      >
                        <Identifier>{poolName}</Identifier>
                      </Link>
                    ),
                    reason: (
                      <span>
                        {view === null
                          ? null
                          : words.stateReason(state, view.report)}
                      </span>
                    ),
                  }}
                />
              </span>
            </p>
          ) : null}
        </div>
        {cut ? (
          <p role="status">{t("zfsDelete.fs.unknown", { fs: row.path })}</p>
        ) : null}

        {/* Its space (5.1): it lit, the others muted, the pool's free part. */}
        <div className="flex min-w-0 flex-col gap-pair">
          {isPart && poolSpaceNow !== null ? (
            <PoolSpaceBar
              total={poolSpaceNow.total}
              parts={poolSpaceNow.parts}
              ownFolder={poolSpaceNow.own}
              highlight={partName}
              format={formatBytes}
              words={pageWords.spaceWords(true)}
              className="max-w-full"
            />
          ) : null}
          <p className="max-w-prose text-muted-foreground">
            {others > 0
              ? t("zfs.pages.fs.sharesSpace", { pool: poolName, count: others })
              : t("zfs.pages.fs.alone", { pool: poolName })}
            {limitBytes === null
              ? null
              : ` ${t("zfs.pages.fs.limit", { limit: formatBytes(limitBytes) })}`}
          </p>
        </div>

        <OnThisPage
          items={[
            [FS_SECTIONS.shared, t("zfs.pages.fs.jump.shared")],
            [FS_SECTIONS.snapshots, t("zfs.pages.fs.jump.snapshots")],
            [FS_SECTIONS.settings, t("zfs.pages.fs.jump.settings")],
            [FS_SECTIONS.details, t("zfs.pages.fs.jump.details")],
            [FS_SECTIONS.delete, t("zfs.pages.fs.jump.delete")],
          ]}
        />
      </PageHeader>

      <div id={FS_SECTIONS.shared} className="flex flex-col gap-pair">
        <FsUsedByPanel used={used} onRetry={() => void refresh()} />
        {handover && omvRow !== undefined ? (
          <p>
            <Link
              to="/storage/shared-folders/add"
              className={buttonClass({
                variant:
                  used.kind === "known" &&
                  used.inside.length === 0 &&
                  used.clones.length === 0 &&
                  !used.other
                    ? "primary"
                    : "neutral",
              })}
              onClick={() => handOverFs(omvRow.devicefile)}
            >
              {t("zfs.pages.fs.shared.button")}
            </Link>
          </p>
        ) : null}
      </div>

      <ZfsSnapshots
        id={FS_SECTIONS.snapshots}
        row={row}
        rows={v.rows}
        pool={poolName}
        state={state}
        snapshots={{
          data: snapshots.data?.data,
          isError: snapshots.isError,
          error: snapshots.error,
          isFetching: snapshots.isFetching,
          refetch: () => snapshots.refetch(),
        }}
        shares={shares.data?.data}
        onChanged={() => void refresh()}
      />

      <ZfsFsSettings
        id={FS_SECTIONS.settings}
        pool={poolName}
        row={row}
        readOnly={
          state === null ||
          isUnknown(state) ||
          isUnusable(state) ||
          poolRow === undefined
        }
        onSaved={() => void refresh()}
      />

      <ZfsDetails
        id={FS_SECTIONS.details}
        facts={<FsFacts row={row} />}
        label={t("zfsFs.details.label", { fs: row.path })}
        intro={t("zfsFs.details.readsPool")}
        introVisible
        text={typeof details.data === "string" ? details.data : null}
        failed={details.isError}
        error={details.error}
        retrying={details.isFetching}
        onRetry={() => void details.refetch()}
        onOpen={() => {
          if (details.data === undefined && !details.isFetching) {
            void details.refetch();
          }
        }}
      />

      <PageSection
        id={FS_SECTIONS.delete}
        heading={t("zfsDelete.fs.title")}
        lead={row.poolroot === true ? undefined : t("zfsDelete.fs.intro")}
        // What deleting loses stays in view.
        leadVisible
        className="border-t border-border pt-6"
      >
        {row.poolroot === true ? (
          <p className="max-w-prose">
            {t("zfsFs.poolFolderNote")}{" "}
            <Link
              to="/storage/zfs/pools/$pool"
              params={{ pool: poolName }}
              className={routerLinkClass}
            >
              {t("zfsFs.openPool", { pool: poolName })}
            </Link>
          </p>
        ) : (
          <>
            {blockers === null ? (
              <p
                role="status"
                aria-busy="true"
                className="text-muted-foreground"
              >
                {t("zfsDelete.fs.checking")}
              </p>
            ) : null}
            <div className="flex flex-wrap items-start gap-3">
              <Button
                ref={openerRef}
                variant="neutral"
                disabled={
                  blockers === null || (blockers.length > 0 && !running)
                }
                focusableWhenDisabled
                aria-describedby={
                  blockers !== null && blockers.length > 0
                    ? "zfs-fs-delete-why"
                    : undefined
                }
                onClick={
                  running || (blockers !== null && blockers.length === 0)
                    ? () => setDeleteOpen(true)
                    : undefined
                }
              >
                {t("zfsDelete.fs.open")}
              </Button>
              {blockers !== null && blockers.length > 0 && !running ? (
                <div id="zfs-fs-delete-why" className="flex flex-col gap-pair">
                  <ZfsDeleteBlockers blockers={blockers} of="fs" />
                  {blockers.some((b) => b.kind === "unread") ? (
                    <p>
                      <Button
                        variant="neutral"
                        size="sm"
                        onClick={() => void refresh()}
                      >
                        {t("common.tryAgain")}
                      </Button>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            {deleteDialog(row.path, poolName, check)}
          </>
        )}
      </PageSection>
    </Page>
  );
}

/** Its facts, above ZFS's report (5.3): its folder, limit, compression, encryption and origin. */
function FsFacts({ row }: { row: ZfsObject }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  return (
    <FactList>
      {row.mountpoint.trim() === "" || row.mountpoint === "none" ? null : (
        <FactListItem>
          <FactListLabel>{t("zfsFs.fact.folder")}</FactListLabel>
          <FactListValue className="flex flex-wrap items-center gap-2">
            <Identifier className="[overflow-wrap:anywhere]">
              {row.mountpoint}
            </Identifier>
            <CopyButton
              text={row.mountpoint}
              label={t("filesystem.fact.copyFolder")}
              copiedLabel={t("common.copied")}
              selectedLabel={t("common.copySelected")}
            />
          </FactListValue>
        </FactListItem>
      )}
      <FactListItem>
        <FactListLabel>{t("zfsFs.fact.limit")}</FactListLabel>
        <FactListValue>
          {row.size === null ? t("zfsFs.noLimit") : formatBytes(row.size)}
        </FactListValue>
      </FactListItem>
      <FactListItem>
        <FactListLabel>{t("zfsFs.fact.compression")}</FactListLabel>
        <FactListValue>{words.compressionText(row)}</FactListValue>
      </FactListItem>
      {isEncrypted(row) ? (
        <FactListItem>
          <FactListLabel>{t("zfsFs.fact.encryption")}</FactListLabel>
          <FactListValue>
            <span className="block">
              {isLocked(row)
                ? t("zfsFs.encryptedLocked")
                : t("zfsFs.encryptedUnlocked")}
            </span>
            <span className="block text-sm text-muted-foreground">
              {t("zfsPool.encryptionClassic")}
            </span>
          </FactListValue>
        </FactListItem>
      ) : null}
      {originOf(row) === null ? null : (
        <FactListItem>
          <FactListLabel>{t("zfsFs.fact.origin")}</FactListLabel>
          <FactListValue>
            <Trans
              i18nKey="zfsFs.origin"
              components={{
                origin: <IdentifierText value={originOf(row) ?? ""} />,
              }}
            />
          </FactListValue>
        </FactListItem>
      )}
    </FactList>
  );
}

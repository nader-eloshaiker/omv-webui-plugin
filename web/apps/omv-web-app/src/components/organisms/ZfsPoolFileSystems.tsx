// SPDX-License-Identifier: GPL-3.0-or-later
// What a pool holds (redesign-zfs 3.3; phase 5 ZFS design 2.6): its space split by file system, then
// its file systems and volumes as a table, each with its state (mounted, locked, not mounted, or no
// folder), what it holds, the snapshot count once its page has counted them this session (the snapshot
// list is not read here, 0.6), and how many shared folders use it; the pool's own folder last. "Add a
// file system" under it, in the accent while the pool holds none, unavailable with the reason when
// refused. "What is a file system?" once, as a disclosure. A narrow table stacks: the name on top, each
// other column a line under it after its word.
import type {
  SharedFolder,
  ZfsObject,
} from "@omv-webui/react-api-omv/generated";
import {
  Button,
  buttonClass,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Icon,
  Identifier,
  PageSection,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import {
  hasNoFolder,
  hasPage,
  isLocked,
  isVolumeRow,
  onPool,
  sharesOn,
  type PoolBlocker,
} from "../../zfs/zfsModel.ts";
import type { PoolSpace } from "../../zfs/zfsPages.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";

/** A file system's name in the list: its full name, or the pool's own folder said as such. */
export function FsName({ row }: { row: ZfsObject }) {
  const { t } = useTranslation();
  const name =
    row.poolroot === true ? (
      <Trans
        i18nKey="zfsPool.fs.poolFolder"
        components={{ pool: <IdentifierText value={row.path} /> }}
      />
    ) : (
      <Identifier dir="auto">{row.path}</Identifier>
    );
  if (isVolumeRow(row) || !hasPage(row)) {
    return <span>{name}</span>;
  }
  return (
    <Link
      to="/storage/zfs/fs/$"
      params={{ _splat: row.path }}
      aria-label={t("zfsPool.fs.open", { fs: row.path })}
      className={routerLinkClass}
    >
      {name}
    </Link>
  );
}

/**
 * A file system's state: a problem as its icon and word in its label ink with why beside it; OK as
 * the word alone in secondary text, since a healthy row needs no mark (style guide 10).
 */
export function FsState({ row }: { row: ZfsObject }) {
  const { t } = useTranslation();
  if (isVolumeRow(row)) {
    return (
      <span className="text-muted-foreground">
        {t("zfsPool.fs.volumeClassic")}
      </span>
    );
  }
  if (hasNoFolder(row)) {
    return <span>{t("zfsPool.fs.noFolder")}</span>;
  }
  if (isLocked(row) || row.mounted !== true) {
    return (
      <span className="flex flex-col items-start gap-line">
        <StatusLabel status="critical" className="whitespace-nowrap">
          {t("health.critical")}
        </StatusLabel>
        <span className="text-sm">
          {isLocked(row) ? t("zfsPool.fs.locked") : t("zfsPool.fs.notMounted")}
        </span>
      </span>
    );
  }
  return <span className="text-muted-foreground">{t("health.ok")}</span>;
}

export function ZfsPoolFileSystems({
  id,
  pool,
  rows,
  space,
  shares,
  addBlocker,
}: {
  id: string;
  pool: string;
  rows: readonly ZfsObject[];
  /** Null when the pool's own folder is not listed. */
  space: PoolSpace | null;
  shares: readonly SharedFolder[] | undefined;
  addBlocker: PoolBlocker | null;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const page = useZfsPageWords();
  const reasonId = useId();
  const memory = useMemoryStore(zfsSession);
  const [whatOpen, setWhatOpen] = useState(false);
  const all = onPool(rows, pool);
  // The pool's own folder last (3.3): what is kept in file systems comes first.
  const list = [
    ...all.filter((r) => r.poolroot !== true),
    ...all.filter((r) => r.poolroot === true),
  ];
  // The pool's own folder counts only what it keeps outside its file systems, as the bar above does;
  // ZFS's own figure for it includes every file system on the pool.
  const usedText = (row: ZfsObject) =>
    row.poolroot === true && space !== null
      ? formatBytes(space.own)
      : row.size !== null && !isVolumeRow(row)
        ? t("zfsPool.fs.usedOf", {
            used: formatBytes(row.used),
            limit: formatBytes(row.size),
          })
        : formatBytes(row.used);
  const onlyRoot = all.every((r) => r.poolroot === true);
  return (
    <PageSection id={id} heading={t("zfs.pages.pool.holds.title")}>
      {space === null ? null : (
        <PoolSpaceBar
          total={space.total}
          parts={space.parts}
          ownFolder={space.own}
          format={formatBytes}
          words={page.spaceWords()}
          className="max-w-full"
        />
      )}
      {onlyRoot ? (
        <p className="max-w-prose">{t("zfs.pages.pool.holds.none")}</p>
      ) : null}
      <Table
        aria-label={t("zfsPool.fs.tableLabel", { pool })}
        frameLabel={t("zfsPool.fs.tableLabel", { pool })}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{t("zfsPool.fs.col.name")}</TableHead>
            <TableHead>{t("zfsPool.fs.col.state")}</TableHead>
            <TableHead className="text-end">
              {t("zfsPool.fs.col.used")}
            </TableHead>
            <TableHead>{t("zfsPool.fs.col.snapshots")}</TableHead>
            <TableHead>{t("zfsPool.fs.col.shared")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((row) => {
            const found = sharesOn(row, shares);
            const count = memory.snapshotCounts[row.path];
            return (
              <TableRow key={row.path}>
                <TableCell
                  narrow="title"
                  className="[overflow-wrap:anywhere] @min-[40rem]:min-w-40"
                >
                  <span className="flex items-start gap-2">
                    <Icon
                      name="file-system"
                      size={16}
                      className="mt-0.5 flex-none text-muted-foreground"
                    />
                    <span className="min-w-0">
                      <FsName row={row} />
                      {isVolumeRow(row) ? (
                        <span className="block text-sm text-muted-foreground">
                          {t("zfsPool.fs.volume")}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </TableCell>
                {/* A line, not an aside: a locked or unmounted file system says why. */}
                <TableCell
                  label={t("zfsPool.fs.col.state")}
                  className="@min-[40rem]:min-w-40"
                >
                  <FsState row={row} />
                </TableCell>
                <TableCell
                  label={t("zfsPool.fs.col.used")}
                  className="text-end whitespace-nowrap tabular-nums"
                >
                  {usedText(row)}
                </TableCell>
                <TableCell
                  label={t("zfsPool.fs.col.snapshots")}
                  className="tabular-nums"
                >
                  {count === undefined ? "" : String(count)}
                </TableCell>
                <TableCell label={t("zfsPool.fs.col.shared")}>
                  {isVolumeRow(row)
                    ? ""
                    : found === undefined
                      ? row.hasshares
                        ? t("zfsPool.fs.shared", { count: 1 })
                        : t("zfsPool.fs.sharedUnknown")
                      : found.length > 0
                        ? t("zfsPool.fs.shared", { count: found.length })
                        : row.hasshares
                          ? t("zfsPool.fs.shared", { count: 1 })
                          : t("zfsPool.fs.notShared")}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center gap-3">
        {addBlocker === null ? (
          <Link
            to="/storage/zfs/pools/$pool/add"
            params={{ pool }}
            className={buttonClass({
              variant: onlyRoot ? "primary" : "neutral",
            })}
          >
            <Icon name="file-system" mark="create" size={16} />
            {t("zfsPool.fs.add")}
          </Link>
        ) : (
          <>
            <Button
              variant="neutral"
              disabled
              focusableWhenDisabled
              aria-describedby={reasonId}
            >
              {t("zfsPool.fs.add")}
            </Button>
            <p id={reasonId} className="max-w-prose">
              {words.blockerText(addBlocker)}
            </p>
          </>
        )}
      </div>
      <Disclosure open={whatOpen} onOpenChange={setWhatOpen}>
        <DisclosureTrigger>{t("zfsPool.fs.what")}</DisclosureTrigger>
        <DisclosurePanel>
          <p className="max-w-prose">{t("zfs.term.fileSystem")}</p>
          <p className="mt-2 max-w-prose">{t("zfs.term.poolFolder")}</p>
        </DisclosurePanel>
      </Disclosure>
    </PageSection>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a pool's page (redesign-zfs 3.1), composed as RAID's array page: the answer first (the
// status's icon and word, and what it means for the files as one sentence, with how full it is), a
// check's or rebuild's bar under it with when it was read, jump links to the sections, and the pool
// drawn beside it: its disks in their basin, each as its kind and wearing its role, under each group's
// bracket. When the report could not be read the picture claims nothing and is left out. Also the
// pool's facts for its technical details: its folder, compression, and encryption when encrypted.
import type { ZfsObject } from "@omv-webui/react-api-omv/generated";
import {
  CopyButton,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Identifier,
  panelClass,
  ProgressBar,
  Skeleton,
  StatusIcon,
} from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useZfsPageWords } from "../../hooks/useZfsPageWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { isBusy, isEncrypted, isLocked } from "../../zfs/zfsModel.ts";
import { POOL_SECTIONS, type PoolPictureData } from "../../zfs/zfsPages.ts";
import { PoolPicture } from "../molecules/PoolPicture.tsx";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";

const INK = {
  ok: "text-ok-label",
  warning: "text-warning-label",
  critical: "text-critical-label",
  unknown: "text-unknown-label",
} as const;

/** The answer (3.1): the status's icon and word leading one sentence; a work's bar; when read. */
export function ZfsPoolAnswer({
  view,
  at,
  pollFailed,
  polling,
  onRetry,
  onRefresh,
  refreshing,
}: {
  view: PoolView;
  /** When the pools were read (dataUpdatedAt). */
  at: number;
  pollFailed: boolean;
  polling: boolean;
  onRetry: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const page = useZfsPageWords();
  const { row, state, report } = view;
  const rebuild = state.scan?.kind === "rebuild";
  return (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      {view.reportRead === "loading" ? (
        <Skeleton className="h-6 w-72 max-w-full" />
      ) : (
        // Polite: a poll that changes the state is heard once; the moving figures are on the bar.
        <p role="status" className="text-lg text-foreground">
          <span
            className={`me-1 inline-flex items-center gap-1.5 align-top font-semibold ${INK[state.status]}`}
          >
            <StatusIcon status={state.status} className="size-5 self-center" />
            {words.statusWord(state.status)}
            <span className="sr-only">.</span>
          </span>{" "}
          {page.poolAnswer(state, report, row.capacity)}
        </p>
      )}
      {isBusy(state) ? (
        <ProgressBar
          aria-label={t(
            rebuild
              ? "zfs.pages.pool.progress.rebuild"
              : "zfs.pages.pool.progress.check",
            { pool: row.path },
          )}
          value={state.scan?.percent ?? null}
          valueText={words.progressText(state.scan)}
          className="mt-line w-full max-w-96"
        />
      ) : null}
      <ZfsReadAt
        at={at}
        pollFailed={pollFailed}
        polling={polling}
        pollingText={t(
          rebuild
            ? "zfs.pages.pool.polling.rebuild"
            : "zfs.pages.pool.polling.check",
        )}
        onRetry={onRetry}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
    </div>
  );
}

/** The pool drawn (1.1), large, on its plate beside the answer. */
export function ZfsPoolAside({ picture }: { picture: PoolPictureData }) {
  const page = useZfsPageWords();
  return (
    <div
      className={panelClass({
        ground: "plate",
        className:
          "flex max-w-full justify-center overflow-x-auto px-7 pt-5 pb-4",
      })}
    >
      <PoolPicture
        groups={picture.groups}
        spares={picture.spares}
        classes={picture.classes}
        words={page.pictureWords}
        scale={1.15}
      />
    </div>
  );
}

/** Jump links to the sections, as RAID's array page has. */
export function ZfsPoolOnThisPage() {
  const { t } = useTranslation();
  const items = [
    [POOL_SECTIONS.holds, t("zfs.pages.pool.jump.holds")],
    [POOL_SECTIONS.disks, t("zfs.pages.pool.jump.disks")],
    [POOL_SECTIONS.check, t("zfs.pages.pool.jump.check")],
    [POOL_SECTIONS.details, t("zfs.pages.pool.jump.details")],
    [POOL_SECTIONS.delete, t("zfs.pages.pool.jump.delete")],
  ] as const;
  return <OnThisPage items={items} />;
}

/** Jump links: one line of in-page links in a named navigation region. */
export function OnThisPage({
  items,
}: {
  items: readonly (readonly [string, string])[];
}) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("zfs.pages.pool.onThisPage")}>
      <ul className="flex flex-wrap gap-x-5 gap-y-pair text-sm">
        {items.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className={routerLinkClass}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A pool's facts (3.3): its folder with copy, compression, and encryption when encrypted. */
export function ZfsPoolFacts({ root }: { root: ZfsObject | undefined }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  if (root === undefined) {
    return null;
  }
  return (
    <FactList>
      {root.mountpoint.trim() === "" ? null : (
        <FactListItem>
          <FactListLabel>{t("zfsPool.fact.folder")}</FactListLabel>
          <FactListValue className="flex flex-wrap items-center gap-2">
            <Identifier className="[overflow-wrap:anywhere]">
              {root.mountpoint}
            </Identifier>
            <CopyButton
              text={root.mountpoint}
              label={t("filesystem.fact.copyFolder")}
              copiedLabel={t("common.copied")}
              selectedLabel={t("common.copySelected")}
            />
          </FactListValue>
        </FactListItem>
      )}
      <FactListItem>
        <FactListLabel>{t("zfsPool.fact.compression")}</FactListLabel>
        <FactListValue>
          <span className="block">{words.compressionText(root)}</span>
          <span className="block text-sm text-muted-foreground">
            {t("zfsPool.compressionInherit")}
          </span>
        </FactListValue>
      </FactListItem>
      {isEncrypted(root) ? (
        <FactListItem>
          <FactListLabel>{t("zfsPool.fact.encryption")}</FactListLabel>
          <FactListValue>
            <span className="block">
              {t("zfsPool.encrypted")},{" "}
              {isLocked(root) ? t("zfsPool.locked") : t("zfsPool.unlocked")}
            </span>
            <span className="block text-sm text-muted-foreground">
              {t("zfsPool.encryptionClassic")}
            </span>
          </FactListValue>
        </FactListItem>
      ) : null}
    </FactList>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Replace a disk of a pool (docs/design/redesign-zfs.md 7; phase 5 ZFS design 7.2, Flow F; owner,
// P10). The disk to replace comes from the pool's page in memory (the session store), never from the
// address; opening the address without one shows the disks section 7.1 allows as cards, nothing
// chosen. The title names the disk once it is known. The new disk is one the stricter of the plugin's
// list and the disk-use model offers, at least as large as the one it replaces; chosen for the person
// only when it is the only one. There is no apply (nothing is marked pending), so no pre-flight. The
// refusals stay: the disks' roles not known, a pool not imported by ID, nothing that may be replaced.
// A normal user gets the "only administrators" page.
import {
  EmptyState,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useZfsPoolView } from "../../hooks/useZfsView.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { poolDiskName } from "../../zfs/zfsForm.ts";
import { isBroken, replaceDecision } from "../../zfs/zfsModel.ts";
import { zfsFlowStore } from "../../zfs/zfsRun.ts";
import { takeHandoff, zfsSession } from "../../zfs/zfsSession.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { ZfsReplaceDecisions } from "../organisms/ZfsReplaceDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { OtherZfsRun, ZfsFormCrumbs } from "./ZfsCreatePage.tsx";

export function ZfsReplaceRoutePage() {
  const { pool } = useParams({
    from: "/_signedIn/storage/zfs/pools/$pool/replace",
  });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return <ZfsReplace address={pool} />;
}

const NOTE = "flex max-w-160 flex-col gap-pair";

function ZfsReplace({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const v = useZfsPoolView(address);
  const { run } = useMemoryStore(zfsFlowStore);
  const memory = useMemoryStore(zfsSession);
  const omv = useDiskList();
  const pool = v.view?.row.path ?? address ?? "";
  const titleRef = usePageTitle<HTMLSpanElement>(
    t("zfsReplace.documentTitle", { pool }),
  );
  const ownRun =
    run !== null && run.choices.kind === "replace" && run.choices.pool === pool
      ? run
      : null;
  const changing = memory.changing.includes(pool);
  const view = v.view;
  const allowed =
    view === null || !v.disks.known
      ? []
      : v.disks.disks.filter(
          (d) => replaceDecision(d, view.state, v.disks, changing).allowed,
        );
  // The disk handed over from the pool's page, taken once as the page opens (P10).
  const [oldPath, setOldPath] = useState<string | null>(() =>
    takeHandoff(pool),
  );
  const old =
    ownRun?.choices.kind === "replace"
      ? ownRun.choices.old
      : allowed.find((d) => d.path === oldPath);
  const oldName = old === undefined ? null : poolDiskName(old, omv.data?.data);

  const toPool = (
    <Link
      to="/storage/zfs/pools/$pool"
      params={{ pool }}
      className={routerLinkClass}
    >
      {t("zfsReplace.openPool", { pool })}
    </Link>
  );

  let content: ReactNode;
  if (v.missing) {
    content = <ZfsNotInstalled />;
  } else if (run !== null && ownRun === null) {
    content = <OtherZfsRun run={run} />;
  } else if (address === null || (v.rows !== undefined && view === null)) {
    content = (
      <EmptyState
        action={
          <Link to="/storage/zfs" className={routerLinkClass}>
            {t("zfsPool.showAll")}
          </Link>
        }
      >
        {t("zfsPool.notFound")}
      </EmptyState>
    );
  } else if (v.list.isError) {
    content = (
      <ReadFailed error={v.list.error} onRetry={() => void v.list.refetch()}>
        {t("zfsPool.loadFailed")}
      </ReadFailed>
    );
  } else if (
    view === null ||
    view.reportRead === "loading" ||
    (v.devices.data === undefined && !v.devices.isError)
  ) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (!v.disks.known) {
    content = (
      <div className={NOTE}>
        <p className="max-w-prose">{t("zfsRole.notKnownBlocks")}</p>
        <p>{toPool}</p>
      </div>
    );
  } else if (!v.disks.byId) {
    content = (
      <div className={NOTE}>
        <p className="max-w-prose">{t("zfsBlock.notById")}</p>
        <p>{toPool}</p>
      </div>
    );
  } else if (allowed.length === 0 && ownRun === null) {
    content = (
      <div className={NOTE}>
        <p className="max-w-prose">{t("zfsReplace.nothingToReplace")}</p>
        <p>{toPool}</p>
      </div>
    );
  } else {
    content = (
      <ZfsReplaceDecisions
        view={view}
        poolDisks={v.disks.disks}
        allowed={allowed}
        oldPath={old?.path ?? null}
        onOld={setOldPath}
        run={ownRun}
        onReread={() => {
          void v.list.refetch();
          void v.devices.refetch();
        }}
      />
    );
  }

  const line =
    old === undefined || oldName === null
      ? t("zfsReplace.line.any", { pool })
      : isBroken(old.role)
        ? t("zfsReplace.line.broken", { device: oldName, pool })
        : t("zfsReplace.line.working", { device: oldName, pool });

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={<ZfsFormCrumbs pool={address} />}
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {oldName === null
                ? t("zfsReplace.titleAny", { pool })
                : t("zfsReplace.titleDisk", { device: oldName, pool })}
            </span>
          }
          line={line}
          icon={<Icon name="disk" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}

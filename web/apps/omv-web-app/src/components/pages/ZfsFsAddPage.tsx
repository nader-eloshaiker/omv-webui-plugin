// SPDX-License-Identifier: GPL-3.0-or-later
// Add a file system to a pool (docs/design/redesign-zfs.md 6; phase 5 ZFS design 4.2): the form with
// its rail, without a typed field (nothing is erased); the steps run in the rail: check the pool and
// the name again, make it, set its limit, save its settings at a named checkpoint (R10) and check it
// is mounted. Refused, in place of the form, while the pool is Unknown, cannot be used or is full.
// Opening it only reads (R9); while anything is pending it does not start (R1). A normal user gets
// the "only administrators" page.
import {
  EmptyState,
  FormHeader,
  Icon,
  Page,
} from "@omv-webui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsPoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { addFsBlocker } from "../../zfs/zfsModel.ts";
import { zfsFlowStore } from "../../zfs/zfsRun.ts";
import { zfsSession } from "../../zfs/zfsSession.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { ZfsFsAddDecisions } from "../organisms/ZfsFsAddDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { OtherZfsRun, ZfsFormCrumbs } from "./ZfsCreatePage.tsx";

export function ZfsFsAddRoutePage() {
  const { pool } = useParams({
    from: "/_signedIn/storage/zfs/pools/$pool/add",
  });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return <ZfsFsAdd address={pool} />;
}

function ZfsFsAdd({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const words = useZfsWords();
  const info = useSystemInformation();
  const v = useZfsPoolView(address);
  const { run } = useMemoryStore(zfsFlowStore);
  const memory = useMemoryStore(zfsSession);
  const pending = pendingModules(info.data?.dirtyModules);
  const pool = v.view?.row.path ?? address ?? "";
  const titleRef = usePageTitle<HTMLSpanElement>(
    t("zfsFsAdd.documentTitle", { pool }),
  );
  const ownRun =
    run !== null && run.choices.kind === "addFs" && run.choices.pool === pool
      ? run
      : null;
  const view = v.view;
  const blocker =
    view === null
      ? null
      : addFsBlocker(
          view.state,
          view.row.capacity,
          memory.changing.includes(pool),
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
  } else if (ownRun !== null && view !== null && v.rows !== undefined) {
    content = <ZfsFsAddDecisions view={view} rows={v.rows} run={ownRun} />;
  } else if (
    info.data === undefined ||
    view === null ||
    v.rows === undefined ||
    view.reportRead === "loading"
  ) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("zfsFsAdd.preflightBody")} />
      </div>
    );
  } else if (blocker !== null) {
    content = (
      <div className="flex max-w-160 flex-col gap-pair">
        <p className="font-semibold">{t("zfsFsAdd.refused")}</p>
        <p className="max-w-prose">{words.blockerText(blocker)}</p>
        <p>
          <Link
            to="/storage/zfs/pools/$pool"
            params={{ pool }}
            className={routerLinkClass}
          >
            {t("zfsFsAdd.backToPool", { pool })}
          </Link>
        </p>
      </div>
    );
  } else {
    content = <ZfsFsAddDecisions view={view} rows={v.rows} run={null} />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={<ZfsFormCrumbs pool={address} />}
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("zfsFsAdd.titlePool", { pool })}
            </span>
          }
          line={t("zfsFsAdd.line")}
          icon={
            <Icon name="file-system" mark="create" size={24} motion="none" />
          }
        />
        {content}
      </div>
    </Page>
  );
}

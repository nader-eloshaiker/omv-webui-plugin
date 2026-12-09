// SPDX-License-Identifier: GPL-3.0-or-later
// Create a ZFS pool (docs/design/redesign-zfs.md 4; phase 5 ZFS design 3; UX audit R1 to R10), for
// administrators: the RAID form with the pool's own questions. Opening it only reads (R9). While
// anything is pending the flow does not start (R1, Q2). A create run of this session, under way or
// ended and not dismissed, is shown in the form; another ZFS run is named, with its page: one ZFS run
// at a time. A normal user gets the "only administrators" page, and nothing is called first (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { useZfsPlugin } from "../../hooks/useZfsReads.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { zfsFlowStore, type ZfsRun } from "../../zfs/zfsRun.ts";
import { ZfsNotInstalled } from "../molecules/ZfsNotInstalled.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { ZfsCreateDecisions } from "../organisms/ZfsCreateDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function ZfsCreatePage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("zfs.title")} />;
  }
  return <ZfsCreate />;
}

/** Another ZFS run of this session is under way: where to see it. */
export function OtherZfsRun({ run }: { run: ZfsRun }) {
  const { t } = useTranslation();
  const { choices } = run;
  return (
    <div className="flex max-w-160 flex-col gap-pair">
      <p className="max-w-prose">{t("zfs.otherRun")}</p>
      <p>
        {choices.kind === "create" ? (
          <Link to="/storage/zfs/create" className={routerLinkClass}>
            {t("zfs.otherRunLink")}
          </Link>
        ) : (
          <Link
            to={
              choices.kind === "addFs"
                ? "/storage/zfs/pools/$pool/add"
                : "/storage/zfs/pools/$pool/replace"
            }
            params={{ pool: choices.pool }}
            className={routerLinkClass}
          >
            {t("zfs.otherRunLink")}
          </Link>
        )}
      </p>
    </div>
  );
}

/** "ZFS" back to the list, as the forms' breadcrumb; a pool's form adds the pool. */
export function ZfsFormCrumbs({ pool }: { pool: string | null }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/storage/zfs" />}>
        {t("zfs.title")}
      </BreadcrumbItem>
      {pool === null ? null : (
        <BreadcrumbItem
          render={<Link to="/storage/zfs/pools/$pool" params={{ pool }} />}
        >
          {pool}
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

function ZfsCreate() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const plugin = useZfsPlugin(true);
  const { run } = useMemoryStore(zfsFlowStore);
  const titleRef = usePageTitle<HTMLSpanElement>(t("zfsCreate.documentTitle"));
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (plugin === "missing") {
    content = <ZfsNotInstalled />;
  } else if (run !== null && run.choices.kind === "create") {
    content = <ZfsCreateDecisions />;
  } else if (run !== null) {
    content = <OtherZfsRun run={run} />;
  } else if (info.data === undefined || plugin === "checking") {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("zfsCreate.preflightBody")} />
      </div>
    );
  } else {
    content = <ZfsCreateDecisions />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={<ZfsFormCrumbs pool={null} />}
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("zfsCreate.title")}
            </span>
          }
          line={t("zfsCreate.line")}
          icon={<Icon name="zfs-pool" mark="create" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}

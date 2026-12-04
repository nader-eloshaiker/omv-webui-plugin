// SPDX-License-Identifier: GPL-3.0-or-later
// Create a RAID array (docs/design/redesign-raid.md 4; phase 5 RAID design 3), for administrators:
// Add storage's form with one more question. Opening it only reads (R9). While anything is pending the
// flow does not start (R1, Q2). A create run of this session, under way or ended and not dismissed, is
// shown in the form; a run adding a disk is named, with its page. A normal user gets the "only
// administrators" page, and nothing is called first (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  FormHeader,
  Icon,
  Page,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useArraysRead } from "../../hooks/useRaidView.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { raidFlowStore } from "../../raid/raidRun.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { RaidNotInstalled } from "../molecules/RaidNotInstalled.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { RaidCreateDecisions } from "../organisms/RaidCreateDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { OtherRaidRun } from "./RaidAddPage.tsx";

export function RaidCreatePage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("raid.title")} />;
  }
  return <RaidCreate />;
}

function RaidCreate() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const { missing } = useArraysRead();
  const { run } = useMemoryStore(raidFlowStore);
  const titleRef = usePageTitle<HTMLSpanElement>(t("raidCreate.documentTitle"));
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (missing) {
    content = <RaidNotInstalled />;
  } else if (run !== null && run.choices.kind === "create") {
    content = <RaidCreateDecisions />;
  } else if (run !== null) {
    content = <OtherRaidRun run={run} />;
  } else if (info.data === undefined) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("raidCreate.preflightBody")} />
      </div>
    );
  } else {
    content = <RaidCreateDecisions />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/storage/md" />}>
                {t("array.breadcrumb")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("raidCreate.title")}
            </span>
          }
          line={t("raidCreate.line")}
          icon={
            <Icon name="raid-array" mark="create" size={24} motion="none" />
          }
        />
        {content}
      </div>
    </Page>
  );
}

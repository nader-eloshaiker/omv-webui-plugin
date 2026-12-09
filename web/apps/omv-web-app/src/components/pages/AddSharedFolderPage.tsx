// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a shared folder" (docs/design/redesign-shares.md 4; phase 5 shares design 6), for
// administrators: one form, as Add storage built the pattern. Opening it only reads (R9). While
// anything is pending the flow does not start (R1, Q2). A run of this session, under way or ended and
// not dismissed, is shown in the form's rail, so leaving the page does not lose it. The storage Flow A
// handed over is in the session store (sharesSession), never in the address. A normal user gets the
// "only administrators" page, and nothing is called first (UI-4).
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
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { addFlowStore } from "../../sharedFolders/addFlow.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { AddShareDecisions } from "../organisms/AddShareDecisions.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function AddSharedFolderPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("sharedFolders.title")} />;
  }
  return <AddSharedFolder />;
}

function AddSharedFolder() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const { run } = useMemoryStore(addFlowStore);
  const titleRef = usePageTitle<HTMLSpanElement>(t("addShare.title"));
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (run !== null) {
    content = <AddShareDecisions />;
  } else if (info.data === undefined) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addShare.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("addShare.preflightBody")} />
      </div>
    );
  } else {
    content = <AddShareDecisions />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/storage/shared-folders" />}>
                {t("sharedFolders.title")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("addShare.title")}
            </span>
          }
          line={t("addShare.line")}
          icon={
            <Icon name="shared-folder" mark="create" size={24} motion="none" />
          }
        />
        {content}
      </div>
    </Page>
  );
}

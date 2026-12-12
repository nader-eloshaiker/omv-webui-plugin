// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a job" (redesign-services 9; phase 5 services design 5), for administrators. Opening it only
// reads (R9). While anything is pending the pre-flight says so above the form, and the form's start
// is refused until nothing is (5.1). A run of this session, under way or ended and not dismissed, is
// shown in the form's rail, so leaving the page does not lose it. A source chosen on a shared folder's
// page arrives through the session store, never the address. A normal user gets the "only
// administrators" page, and nothing is called first (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  FormHeader,
  Icon,
  InlineAlert,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useJobFormReads } from "../../hooks/useJobFormReads.ts";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useSharesSystem } from "../../hooks/useSharesReads.ts";
import { jobFlowStore } from "../../services/addJobFlow.ts";
import { newJobChoices } from "../../services/jobModel.ts";
import { clearHandover, handedOverSource } from "../../services/jobsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { AddJobDecisions } from "../organisms/AddJobDecisions.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function AddCopyJobPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("rsync.jobs")} />;
  }
  return <AddCopyJob />;
}

function AddCopyJob() {
  const { t } = useTranslation();
  const system = useSharesSystem();
  const { run } = useMemoryStore(jobFlowStore);
  const reads = useJobFormReads();
  const titleRef = usePageTitle<HTMLSpanElement>(t("addJob.title"));
  const [initial] = useState(() => newJobChoices(handedOverSource()));
  useEffect(() => {
    clearHandover();
  }, []);
  const pending = system.pending;

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/services/rsync" />}>
                {t("rsync.jobs")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("addJob.title")}
            </span>
          }
          about={t("addJob.line")}
          icon={<Icon name="copy-job" mark="create" size={24} motion="none" />}
        />
        {run === null && pending !== undefined && pending.length > 0 ? (
          <div
            id="job-preflight"
            tabIndex={-1}
            className="max-w-160 outline-hidden"
          >
            <FlowPreflight modules={pending} body={t("addJob.preflightBody")} />
          </div>
        ) : null}
        {run === null && system.failed ? (
          <InlineAlert tone="critical" className="max-w-160">
            {t("addJob.err.reads")}
          </InlineAlert>
        ) : null}
        <AddJobDecisions initial={initial} reads={reads} pending={pending} />
      </div>
    </Page>
  );
}

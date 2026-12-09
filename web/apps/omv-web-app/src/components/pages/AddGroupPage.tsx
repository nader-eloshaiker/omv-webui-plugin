// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a group" (redesign-users 7; phase 5 users design 10), for administrators: one form, as "Add a
// shared folder" is built (AddGroupDecisions). Opening it only reads (R9). While
// anything is pending the flow does not start (R1, Q2): a new group marks nothing, but the access it
// is given is applied at the end, and that apply must not carry anyone else's changes. A run of this
// session, under way or ended and not dismissed, is shown in the form's rail, so leaving the page
// does not lose it. A normal user gets the "only administrators" page, and nothing is called first
// (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { addGroupStore } from "../../groups/addGroupFlow.ts";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { AddGroupDecisions } from "../organisms/AddGroupDecisions.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function AddGroupPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("groups.title")} />;
  }
  return <AddGroup />;
}

function AddGroup() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const { run } = useMemoryStore(addGroupStore);
  const titleRef = usePageTitle<HTMLSpanElement>(t("addGroup.title"));
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (run !== null) {
    content = <AddGroupDecisions />;
  } else if (info.data === undefined) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addGroup.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("addGroup.preflightBody")} />
      </div>
    );
  } else {
    content = <AddGroupDecisions />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/usermgmt/groups" />}>
                {t("groups.title")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("addGroup.title")}
            </span>
          }
          line={t("groups.noGroup.body")}
          icon={<Icon name="group" mark="create" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}

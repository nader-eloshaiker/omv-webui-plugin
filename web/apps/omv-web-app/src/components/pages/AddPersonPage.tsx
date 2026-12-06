// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a person" (redesign-users 4; phase 5 users design 6, Flow B), for administrators, in the form
// pattern of "Add a shared folder". Opening it only reads (R9). While anything is pending the flow does
// not start (R1, Q2). A run of this session, under way or ended, is shown in the form's rail, so
// leaving the page does not lose it. A normal user gets the "only administrators" page, and nothing is
// called first (UI-4).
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
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { addPersonStore } from "../../users/addPersonFlow.ts";
import { AddPersonDecisions } from "../organisms/AddPersonDecisions.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function AddPersonPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("users.title")} />;
  }
  return <AddPerson />;
}

function AddPerson() {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const { run } = useMemoryStore(addPersonStore);
  const titleRef = usePageTitle<HTMLSpanElement>(t("addPerson.title"));
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (run !== null) {
    content = <AddPersonDecisions />;
  } else if (info.data === undefined) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addPerson.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("addPerson.preflightBody")} />
      </div>
    );
  } else {
    content = <AddPersonDecisions />;
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/usermgmt/users" />}>
                {t("users.title")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("addPerson.title")}
            </span>
          }
          line={t("addPersonForm.line")}
          icon={<Icon name="person" mark="create" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}

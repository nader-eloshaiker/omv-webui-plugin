// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage (docs/design/redesign-add-storage.md 1; phase 5 file-systems design 6, 7; UX audit R1 to
// R10), for administrators: one form for one disk or several combined. `/storage/filesystems/add`
// opens it with one disk, `/storage/filesystems/add-multi` with several. Opening it only reads (R9).
// While anything is pending the flow does not start (R1, Q2): the reader applies or undoes it first,
// with the band's own confirmations. A run of this session, under way or ended and not dismissed, is
// shown in the form, whichever of the two addresses is opened: one run at a time (7.3). A normal user
// gets the "only administrators" page, and nothing is called first (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { flowStore, type FlowKind } from "../../filesystems/flowRun.ts";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { useSession } from "../../session/sessionContext.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { AddStorageDecisions } from "../organisms/AddStorageDecisions.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

/** The route /storage/filesystems/add. */
export function AddStorageRoutePage() {
  return <AddStoragePage kind="single" />;
}

/** The route /storage/filesystems/add-multi. */
export function CombineDisksRoutePage() {
  return <AddStoragePage kind="multi" />;
}

export function AddStoragePage({ kind }: { kind: FlowKind }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("filesystems.title")} />;
  }
  return <AddStorage requested={kind} />;
}

function AddStorage({ requested }: { requested: FlowKind }) {
  const { t } = useTranslation();
  const info = useSystemInformation();
  const { run } = useMemoryStore(flowStore);
  const [mode, setMode] = useState<FlowKind>(
    () => flowStore.getState().run?.choices.kind ?? requested,
  );
  const shownMode = run?.choices.kind ?? mode;
  const titleRef = usePageTitle<HTMLSpanElement>(
    shownMode === "multi"
      ? t("addStorage.multi.documentTitle")
      : t("addStorage.documentTitle"),
  );
  const pending = pendingModules(info.data?.dirtyModules);

  let content;
  if (run !== null) {
    content = (
      <AddStorageDecisions requested={requested} onModeChange={setMode} />
    );
  } else if (info.data === undefined) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addStorage.loading")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("addStorage.preflightBody")} />
      </div>
    );
  } else {
    content = (
      <AddStorageDecisions requested={requested} onModeChange={setMode} />
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              <BreadcrumbItem render={<Link to="/storage/filesystems" />}>
                {t("filesystem.breadcrumb")}
              </BreadcrumbItem>
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {t("addStorage.title")}
            </span>
          }
          line={t("addStorage.line")}
          icon={
            <Icon name="file-system" mark="create" size={24} motion="none" />
          }
        />
        {content}
      </div>
    </Page>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Add a disk to an array (docs/design/redesign-raid.md 5; phase 5 RAID design 4; owner, P1, P2, P5):
// to replace a missing or failed one, to keep as a spare, or, for an OK, idle RAID5 or RAID6, to make
// it bigger (irreversible; no default between spare and bigger, D15). One disk at a time, several only
// to make it bigger (D14). Opening it only reads (R9); nothing is chosen from the address, and every
// disk needs the typed confirmation. While anything is pending the flow does not start (R1). A run of
// this session adding a disk to this array is shown in the form. A normal user gets the "only
// administrators" page, and nothing is called first.
import {
  BreadcrumbItem,
  Breadcrumbs,
  EmptyState,
  FormHeader,
  Icon,
  Page,
} from "@atrium-ui/react-ui-components";
import { Link, useParams } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "../../hooks/usePageTitle.ts";
import { useAddBlockerText } from "../../hooks/useRaidBlockers.tsx";
import { useArraySlaves } from "../../hooks/useRaidReads.ts";
import { useArrayView } from "../../hooks/useRaidView.ts";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";
import { pendingModules } from "../../pending/modules.ts";
import { smallestMember } from "../../raid/raidChoices.ts";
import { modeOfRun, runFor } from "../../raid/raidForm.ts";
import {
  addDecision,
  arrayAddress,
  levelKey,
  type AddMode,
} from "../../raid/raidModel.ts";
import { raidFlowStore, type RaidRun } from "../../raid/raidRun.ts";
import { raidSession } from "../../raid/raidSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { RaidNotInstalled } from "../molecules/RaidNotInstalled.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { RaidAddDecisions } from "../organisms/RaidAddDecisions.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function RaidAddRoutePage() {
  const { array } = useParams({ from: "/_signedIn/storage/md/$array/add" });
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("raid.title")} />;
  }
  return <RaidAdd address={array} />;
}

/** Another RAID run of this session is under way or not dismissed: say so, and link to it. */
export function OtherRaidRun({ run }: { run: RaidRun }) {
  const { t } = useTranslation();
  const address =
    run.choices.kind === "add" ? arrayAddress(run.choices.array) : null;
  return (
    <div className="flex max-w-160 flex-col gap-pair">
      <p className="max-w-prose">{t("raid.otherRun")}</p>
      <p>
        {address === null ? (
          <Link to="/storage/md/create" className={routerLinkClass}>
            {t("raid.otherRunLink")}
          </Link>
        ) : (
          <Link
            to="/storage/md/$array/add"
            params={{ array: address }}
            className={routerLinkClass}
          >
            {t("raid.otherRunLink")}
          </Link>
        )}
      </p>
    </div>
  );
}

function RaidAdd({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const v = useArrayView(address);
  const info = useSystemInformation();
  const memory = useMemoryStore(raidSession);
  const { run } = useMemoryStore(raidFlowStore);
  const blockerText = useAddBlockerText();
  const row = v.view?.row;
  const slaves = useArraySlaves(row?.devicefile ?? "", row !== undefined);
  const pending = pendingModules(info.data?.dirtyModules);
  const name = address ?? "";
  const titleRef = usePageTitle<HTMLSpanElement>(
    t("raidAdd.documentTitle", { name }),
  );

  const mine = row === undefined ? null : runFor(run, row);
  const report = v.view?.report ?? null;
  const failed =
    report !== null &&
    report.known &&
    report.members.some((m) => m.role === "failed");
  let mode: AddMode | null = null;
  let content: ReactNode;
  if (v.missing) {
    content = <RaidNotInstalled />;
  } else if (mine?.choices.kind === "add" && v.view !== null) {
    // The form shows what the run was started with, whatever the array allows now.
    mode = modeOfRun(mine.choices.purpose, mine.choices.array.level);
    content = (
      <RaidAddDecisions
        view={v.view}
        mode={mode}
        minSize={smallestMember(slaves.data)}
        name={name}
      />
    );
  } else if (run !== null && mine === null && row !== undefined) {
    content = <OtherRaidRun run={run} />;
  } else if (
    address === null ||
    (v.arrays.data !== undefined && v.view === null)
  ) {
    content = (
      <EmptyState
        action={
          <Link to="/storage/md" className={routerLinkClass}>
            {t("array.showAll")}
          </Link>
        }
      >
        {t("array.notFound")}
      </EmptyState>
    );
  } else if (v.arrays.isError && v.arrays.data === undefined) {
    content = (
      <ReadFailed
        error={v.arrays.error}
        onRetry={() => void v.arrays.refetch()}
      >
        {t("array.loadFailed")}
      </ReadFailed>
    );
  } else if (
    v.view === null ||
    info.data === undefined ||
    (v.view.report === null && !v.detail.isError) ||
    (slaves.data === undefined && !slaves.isError)
  ) {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("raidAdd.looking")}
      </p>
    );
  } else if (pending.length > 0 || info.data.configDirty === true) {
    content = (
      <div className="max-w-160">
        <FlowPreflight modules={pending} body={t("raidCreate.preflightBody")} />
      </div>
    );
  } else {
    const decision = addDecision(
      levelKey(v.view.row.level),
      v.view.state,
      v.view.report,
      memory.changing.includes(v.view.row.uuid),
    );
    if (decision.allowed) {
      mode = decision.mode;
      content = (
        <RaidAddDecisions
          view={v.view}
          mode={decision.mode}
          minSize={smallestMember(slaves.data)}
          name={name}
        />
      );
    } else {
      content = (
        <div className="flex max-w-160 flex-col gap-pair">
          <p className="max-w-prose">
            {blockerText(decision.blocker, v.view.row.level)}
          </p>
          {address === null ? null : (
            <p>
              <Link
                to="/storage/md/$array"
                params={{ array: address }}
                className={routerLinkClass}
              >
                {t("raid.open", { device: v.view.row.devicefile })}
              </Link>
            </p>
          )}
        </div>
      );
    }
  }

  // The line under the title says what this disk does for the array, once that is known.
  const replacesFailed =
    mine?.choices.kind === "add" ? mine.choices.takeOut !== null : failed;
  const line =
    mode === "replace"
      ? replacesFailed
        ? t("raidAdd.line.replaceFailed", { name })
        : t("raidAdd.line.replace", { name })
      : mode === "either"
        ? t("raidAdd.line.either", { name })
        : mode === "spare"
          ? t("raidAdd.line.spare", { name })
          : t("raidAdd.line.any");

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <FormHeader
          parent={
            <Breadcrumbs aria-label={t("app.breadcrumb")}>
              {address === null ? (
                <BreadcrumbItem render={<Link to="/storage/md" />}>
                  {t("array.breadcrumb")}
                </BreadcrumbItem>
              ) : (
                <BreadcrumbItem
                  render={
                    <Link to="/storage/md/$array" params={{ array: address }} />
                  }
                >
                  {name}
                </BreadcrumbItem>
              )}
            </Breadcrumbs>
          }
          title={
            <span ref={titleRef} tabIndex={-1} className="outline-hidden">
              {address === null
                ? t("raidAdd.section")
                : t("raidAdd.title", { name })}
            </span>
          }
          line={line}
          icon={<Icon name="disk" mark="create" size={24} motion="none" />}
        />
        {content}
      </div>
    </Page>
  );
}

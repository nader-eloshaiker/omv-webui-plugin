// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync jobs at /services/rsync (redesign-services 7): which copies the NAS makes, of what,
// to where and when. The title with the copy job icon on its area tile, and what an Rsync job is
// behind its (i). The summary answers first: how many jobs and how many run on a schedule; then one
// line per job that also deletes at its destination or only does trial runs (warning), and per job
// that cannot run because a shared folder of its cannot be reached (critical), each naming the job as
// its link. The log line stays in view, so a job whose last run is not known is never read as fine,
// and the pending line while `rsync` waits to be applied. Then the toolbar and one table grouped by
// where the copies go (CopyJobsTable). With no job yet: the ghost copy picture, one line and Add a job.
//
// Reads Rsync.getList (whole; each job's stored password replaced by whether one is set, 0.8), the
// shared folders and file systems (whether a job's folders can be reached), the shell's pending
// modules and the NAS's time zone. Opening it only reads (UI-4). Every action follows the reader's
// own press: Run now and Delete through their confirmations, Change on the job's page. A normal user
// who types the address gets the "only administrators" page, and nothing is called first.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  buttonClass,
  CopyGhostPicture,
  ExternalLink,
  Icon,
  Page,
  PageHeader,
  PageSection,
  StatusIcon,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import { useNasTime, useRsyncJobs } from "../../hooks/useJobsReads.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useSharesSystem,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  INITIAL_JOBS_VIEW,
  jobItems,
  jobsSummary,
  scheduleSplit,
  type JobItem,
  type JobsSummary,
  type JobsView,
} from "../../services/jobsList.ts";
import { jobPending, jobsSession } from "../../services/jobsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { JobLink } from "../atoms/JobLink.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { CopyJobsTable } from "../organisms/CopyJobsTable.tsx";
import {
  DeleteJobDialog,
  type DeleteTarget,
} from "../organisms/DeleteJobDialog.tsx";
import { RunJobConfirm, type RunTarget } from "../organisms/RunJob.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function CopyJobsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("rsync.jobs")} />;
  }
  return <CopyJobs />;
}

function CopyJobs() {
  const { t } = useTranslation();
  const jobs = useRsyncJobs({ focus: true });
  const folders = useSharedFoldersAll({ focus: true });
  const fileSystems = useShareFileSystems();
  const time = useNasTime();
  const system = useSharesSystem();
  const memory = useMemoryStore(jobsSession);
  const words = useJobWords(time.data?.timezone);
  const pending = system.pending;
  const [view, setView] = useState<JobsView>(INITIAL_JOBS_VIEW);
  const [running, setRunning] = useState<RunTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const rows = jobs.data?.data;
  const items =
    rows === undefined
      ? undefined
      : jobItems(
          rows,
          words.rowName,
          folders.data?.data,
          fileSystems.data?.data,
        );
  const none = items !== undefined && items.length === 0;
  const rsyncPending = pending?.includes("rsync") === true;

  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("rsync.jobs")}</PageTitle>}
        about={t("services.term.job")}
      >
        {items === undefined || none ? null : (
          <Summary summary={jobsSummary(items)} folders={folders.data?.data} />
        )}
        {items === undefined || none ? null : (
          <p className="max-w-[65ch] text-sm text-muted-foreground">
            {t("jobs.logLine")}{" "}
            <Link to="/diagnostics/system-logs" className={routerLinkClass}>
              {t("jobs.logLink")}
            </Link>
          </p>
        )}
        {rsyncPending ? (
          <p className="flex max-w-[65ch] items-start gap-2 text-sm text-pending-label">
            <StatusIcon status="pending" className="mt-0.5 size-4 shrink-0" />
            <span>{t("jobs.pendingBlocksRun")}</span>
          </p>
        ) : null}
      </PageHeader>

      <PageSection>
        {none ? (
          <NothingYet />
        ) : (
          <CopyJobsTable
            items={items}
            failed={jobs.isError}
            error={jobs.error}
            refreshing={jobs.isFetching}
            onRetry={() => void jobs.refetch()}
            folders={folders.data?.data}
            pending={pending}
            marked={(uuid) =>
              pending !== undefined && jobPending(memory, uuid, pending)
            }
            runs={memory.runs}
            nasZone={time.data?.timezone}
            view={view}
            onView={(change) => setView((v) => ({ ...v, ...change }))}
            onRun={setRunning}
            onDelete={setDeleting}
          />
        )}
        <RunJobConfirm
          target={running}
          folders={folders.data?.data}
          onClose={() => setRunning(null)}
        />
        <DeleteJobDialog
          target={deleting}
          folders={folders.data?.data}
          onClose={() => setDeleting(null)}
        />
      </PageSection>

      <footer className="text-sm text-muted-foreground">
        <p>
          {t("jobs.footerLine")}{" "}
          <ExternalLink href={CLASSIC.rsyncTasks} newTabLabel={t("app.newTab")}>
            {t("jobs.classicLink")}
          </ExternalLink>
        </p>
      </footer>
    </Page>
  );
}

// ---- The summary -------------------------------------------------------------------------------------

/**
 * The count and when the jobs run, in the body ink; then one sentence per job that cannot run, in
 * the critical label, and per job that also deletes or only does trial runs, in the warning label,
 * each with its shape (never colour alone) and the job's name as its link. Whole sentences, in a
 * polite live region, so a change after a save is heard once.
 */
function Summary({
  summary,
  folders,
}: {
  summary: JobsSummary;
  folders: readonly SharedFolder[] | undefined;
}) {
  const { t } = useTranslation();
  const split = scheduleSplit(summary);
  const when =
    split.kind === "allScheduled"
      ? t("jobs.summary.allScheduled", { count: split.count })
      : split.kind === "allManual"
        ? t("jobs.summary.allManual", { count: split.count })
        : `${t("jobs.summary.scheduled", { count: split.scheduled })} ${t("jobs.summary.manual", { count: split.manual })}`;
  const link = (item: JobItem) => (
    <JobLink uuid={item.row.uuid} name={item.name} />
  );
  return (
    <div role="status" className="flex flex-col gap-line">
      <p className="max-w-[46rem] text-lg text-muted-foreground">
        <span className="font-semibold text-foreground">
          {t("jobs.summary.count", { count: summary.count })}
        </span>{" "}
        <span>{when}</span>
      </p>
      {summary.unreachable.map(({ item, folder }) => (
        <SummaryLine key={`unreachable-${item.row.uuid}`} tone="critical">
          <Trans
            i18nKey="jobs.summary.unreachable"
            components={{
              job: link(item),
              folder: (
                <FolderWords
                  name={
                    folderName(item, folder, folders) || t("job.folderGone")
                  }
                />
              ),
            }}
          />
        </SummaryLine>
      ))}
      {summary.deleting.map((item) => (
        <SummaryLine key={`deletes-${item.row.uuid}`} tone="warning">
          <Trans
            i18nKey="jobs.summary.deletes"
            components={{ job: link(item) }}
          />
        </SummaryLine>
      ))}
      {summary.trial.map((item) => (
        <SummaryLine key={`trial-${item.row.uuid}`} tone="warning">
          <Trans
            i18nKey="jobs.summary.trial"
            components={{ job: link(item) }}
          />
        </SummaryLine>
      ))}
    </div>
  );
}

function SummaryLine({
  tone,
  children,
}: {
  tone: "warning" | "critical";
  children: ReactNode;
}) {
  return (
    <p
      className={`flex max-w-[65ch] items-start gap-2 font-medium ${
        tone === "critical" ? "text-critical-label" : "text-warning-label"
      }`}
    >
      <StatusIcon status={tone} className="mt-1 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** A folder's name in a sentence. As a Trans slot its words come in as a prop. */
function FolderWords({ name }: { name: string }) {
  return <bdi dir="auto">{inertBidi(name)}</bdi>;
}

/** The unreachable folder's name: listed, or the job's own name for that side, or "Deleted shared folder". */
function folderName(
  item: JobItem,
  uuid: string,
  folders: readonly SharedFolder[] | undefined,
): string {
  const listed = folders?.find((f) => f.uuid === uuid)?.name;
  if (listed !== undefined) {
    return listed;
  }
  const { sides, row } = item;
  if (sides?.from.kind === "folder" && sides.from.uuid === uuid) {
    return row.srcname;
  }
  if (sides?.to.kind === "folder" && sides.to.uuid === uuid) {
    return row.destname;
  }
  return "";
}

// ---- No job yet ----------------------------------------------------------------------------------------

function NothingYet() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <div className="w-full max-w-96 min-w-0 flex-[0_1_24rem]">
        <CopyGhostPicture />
      </div>
      <div className="flex max-w-[34rem] flex-[1_1_16rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">{t("jobs.empty")}</p>
        <div className="my-pair">
          <Link
            to="/services/rsync/jobs/add"
            className={buttonClass({ variant: "primary" })}
          >
            <Icon name="copy-job" mark="create" size={16} />
            {t("jobs.add")}
          </Link>
        </div>
      </div>
    </div>
  );
}

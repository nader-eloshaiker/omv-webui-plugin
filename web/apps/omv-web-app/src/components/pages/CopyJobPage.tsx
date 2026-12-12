// SPDX-License-Identifier: GPL-3.0-or-later
// An Rsync job's page (redesign-services 8; phase 5 services design 4, 6, 7, 8): the answer (what it
// copies from where to where, when, what happens to files only at the destination) with "Run now…"
// and the copy picture beside it, what to do now, the run started here with its output, what it
// copies as Add a job's questions, how it signs in, and Delete. Addressed by the job's UUID (D3), which
// the route checks before anything is read; the page then reads Rsync.get (its password replaced by
// whether one is set, 0.8) and the jobs list, and a UUID the list does not hold is "no longer exists".
// Opening it only reads (UI-4); every action follows the reader's own press.
//
// One save bar counts every change (8.5, services 6). Only When, email or the note changed: "Save"
// writes the job, read-change-write (0.11). A side, the direction, or deletion turned on: "Save and try
// it" runs 5.6's steps in a panel over the bar, after 5.1's pre-flight and the refusals of 0.10.
// Deletion turned off is a save that says "Files the job deleted before stay deleted." A job that signs
// in to an rsync server with a password asks for it in the bar on every save; it is never filled and is
// dropped after the request (0.8, UI-6). While the page holds changes nothing reads again on focus, and
// leaving asks first.
import type { RsyncJob } from "@atrium-ui/react-api-omv/generated";
import {
  getRsyncGetListQueryKey,
  getRsyncGetQueryKey,
  useRsyncSet,
} from "@atrium-ui/react-api-omv/generated";
import { useTask } from "@atrium-ui/react-api-omv/tasks";
import {
  AreaTile,
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  Explain,
  ExplainText,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  Icon,
  Identifier,
  Page,
  PageHeader,
  PageSection,
  ScheduleField,
  SecretField,
  Skeleton,
  StatementRow,
  Switch,
  useToast,
} from "@atrium-ui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { KeyRound, Monitor, Trash2 } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import {
  useJobFormReads,
  type JobFormReads,
} from "../../hooks/useJobFormReads.ts";
import { refusalPlace, useJobRefusals } from "../../hooks/useJobRefusals.tsx";
import { useJobsApi } from "../../hooks/useJobsApi.ts";
import { useJobScheduleField } from "../../hooks/useJobScheduleField.ts";
import { useRsyncJob, useRsyncJobs } from "../../hooks/useJobsReads.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
  type ServiceSaveProblem,
} from "../../hooks/useServiceSaveFlow.ts";
import { useServiceWords } from "../../hooks/useServiceWords.ts";
import { useSharesSystem } from "../../hooks/useSharesReads.ts";
import {
  clearJobFlow,
  jobFlowStore,
  startJobFlow,
  startTurnOn,
} from "../../services/addJobFlow.ts";
import {
  asksPassword,
  choicesFromJob,
  deletionOf,
  extraOptionFacts,
  jobRefusals,
  jobRequest,
  NOTE_MAX,
  otherOptionsSet,
  runBlock,
  sideOfChoice,
  sidesOf,
  trialKey,
  trialOnly,
  unreachableFolders,
  type JobChoices,
  type Side,
  type SideChoice,
} from "../../services/jobModel.ts";
import { jobPageChanges, type JobChange } from "../../services/jobPage.ts";
import {
  changeRequested,
  clearChangeRequest,
  jobPending,
  jobsSession,
  recordJobSaved,
} from "../../services/jobsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import {
  JobSentence,
  JobSideView,
  SlotText,
} from "../molecules/JobDirection.tsx";
import { JobPicture } from "../molecules/JobPicture.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { NowNotice } from "../molecules/NowNotice.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import {
  AddJobRun,
  TurnOnDeleteDialog,
  TurnOnDialog,
} from "../organisms/AddJobRun.tsx";
import { DeleteJobDialog } from "../organisms/DeleteJobDialog.tsx";
import { FlowPreflight } from "../organisms/FlowPreflight.tsx";
import { JobOnlyThereQuestion } from "../organisms/JobOnlyThereQuestion.tsx";
import { JobSideQuestion } from "../organisms/JobSideQuestion.tsx";
import {
  JobTask,
  RunBlockReason,
  RunJobConfirm,
  type RunTarget,
} from "../organisms/RunJob.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function CopyJobRoutePage() {
  const { job } = useParams({ from: "/_signedIn/services/rsync/jobs/$job" });
  return <CopyJobPage address={job} />;
}

export function CopyJobPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("rsync.jobs")} />;
  }
  return address === null ? <Gone /> : <JobView uuid={address} />;
}

function Crumbs() {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/services/rsync" />}>
        {t("rsync.jobs")}
      </BreadcrumbItem>
    </Breadcrumbs>
  );
}

function Gone() {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("job.gone")}</PageTitle>}
      >
        <p>
          <Link to="/services/rsync" className={routerLinkClass}>
            {t("job.goneLink")}
          </Link>
        </p>
      </PageHeader>
    </Page>
  );
}

function JobView({ uuid }: { uuid: string }) {
  const { t } = useTranslation();
  // While the page holds changes, nothing reads again on focus: the reader's work stays.
  const [draft, setDraft] = useState<JobChoices | null>(null);
  const focus = draft === null;
  const job = useRsyncJob(uuid, { focus });
  const list = useRsyncJobs({ focus });
  const reads = useJobFormReads();
  const system = useSharesSystem();

  const listed = list.data?.data.some((j) => j.uuid === uuid);
  if (list.data !== undefined && listed === false && job.data === undefined) {
    return <Gone />;
  }
  if (job.data === undefined && job.isError) {
    return (
      <Page>
        <PageHeader
          before={<Crumbs />}
          title={<PageTitle>{t("job.subtitle")}</PageTitle>}
        />
        <PageSection>
          <ReadFailed
            error={job.error}
            onRetry={() => void job.refetch()}
            retrying={job.isFetching}
          >
            {t("job.loadFailed")}
          </ReadFailed>
        </PageSection>
      </Page>
    );
  }
  if (job.data === undefined) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="flex min-w-0 flex-col gap-group"
      >
        <span className="sr-only">{t("job.loading")}</span>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  return (
    <JobLoaded
      job={job.data}
      reads={reads}
      pending={system.pending}
      draft={draft}
      setDraft={setDraft}
    />
  );
}

/** The bar's words for a change: "the source changed", "deletion turned on". */
const CHANGE_WORD = {
  from: "job.save.word.from",
  to: "job.save.word.to",
  deletesOn: "job.save.word.deletesOn",
  deletesOff: "job.save.word.deletesOff",
  when: "job.save.word.when",
  email: "job.save.word.email",
  note: "job.save.word.note",
} as const satisfies Record<JobChange, string>;

const PLACE_ID = {
  from: "job-copies-from",
  to: "job-copies-to",
  note: "job-note",
} as const;

function JobLoaded({
  job,
  reads,
  pending,
  draft,
  setDraft,
}: {
  job: RsyncJob;
  reads: JobFormReads;
  pending: readonly string[] | undefined;
  draft: JobChoices | null;
  setDraft: (draft: JobChoices | null) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const words = useJobWords(reads.nasZone);
  const schedule = useJobScheduleField(reads.nasZone);
  const serviceWords = useServiceWords();
  const refusalWords = useJobRefusals(reads.folders);
  const memory = useMemoryStore(jobsSession);
  const { run } = useMemoryStore(jobFlowStore);
  const api = useJobsApi();
  const fsApi = useFsApi();
  const rsyncSet = useRsyncSet();
  const save = useServiceSaveFlow();
  const queryClient = useQueryClient();
  const folders = reads.folders;
  const name = words.name(job, folders);
  const sides = sidesOf(job);
  const deletion = deletionOf(job);
  const extra = extraOptionFacts(job.extraoptions);
  const trial = trialOnly(job);
  const marked = pending !== undefined && jobPending(memory, job.uuid, pending);
  const runTaskId = memory.runs[job.uuid];
  const { task } = useTask(runTaskId);
  const running = task?.state === "running";
  const unreachable =
    sides === null
      ? undefined
      : unreachableFolders(sides, folders, reads.fileSystems);
  const block = runBlock({
    pending,
    runningTask: running ? task.id : undefined,
    unreachable,
  });
  const ownRun =
    run !== null && (run.uuid === job.uuid || run.flow.base?.uuid === job.uuid)
      ? run
      : null;

  const [open, setOpen] = useState<"from" | "to" | null>(null);
  // The password, only while typed: dropped after every request (0.8).
  const [password, setPassword] = useState("");
  const [secretKey, setSecretKey] = useState(0);
  const [askPending, setAskPending] = useState(false);
  const [runTarget, setRunTarget] = useState<RunTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [turningOn, setTurningOn] = useState(false);
  const [focusTask, setFocusTask] = useState(false);
  const [refusedAt, setRefusedAt] = useState(0);
  const copiesRef = useRef<HTMLHeadingElement>(null);
  const passwordId = useId();
  const emailId = useId();
  const onlyThereId = useId();
  const sideRowId = useId();

  // "Change the job" from the list or a trial's result opens this page at What it copies. Read once,
  // so the request holds after it is cleared (the page's title takes focus on a navigation first).
  const [toCopies] = useState(() => changeRequested(job.uuid));
  useEffect(() => {
    if (toCopies) {
      copiesRef.current?.focus();
      copiesRef.current?.scrollIntoView?.({ block: "start" });
    }
    clearChangeRequest();
  }, [toCopies]);

  const before = choicesFromJob(job);
  const values = draft ?? before;
  const changed =
    before === null || values === null
      ? null
      : jobPageChanges(before, values, job.extraoptions);
  const count = changed?.changes.length ?? 0;
  const needsTrial = changed?.need === "trial" && count > 0;
  const askPassword = values !== null && asksPassword(values);
  const passwordStored = job.password === true;

  const edit = (patch: Partial<JobChoices>) => {
    if (values === null || before === null) {
      return;
    }
    save.reset();
    const next = { ...values, ...patch };
    setDraft(
      jobPageChanges(before, next, job.extraoptions).changes.length === 0
        ? null
        : next,
    );
  };

  const target: RunTarget | null =
    sides === null
      ? null
      : {
          uuid: job.uuid,
          name,
          sides,
          trialOnly: trial,
          deletes: deletion !== "no",
          trialKey: trialKey(job),
        };
  const seen = memory.trials[job.uuid];
  const triedNow = seen !== undefined && seen.key === trialKey(job);
  const canTurnOn = !(deletion !== "no" && !triedNow);
  const onSchedule = memory.intended[job.uuid] ?? true;
  const labels = {
    apply: t("addJob.task.apply", { job: isolateName(name) }),
    trial: t("runJob.task.title", { job: isolateName(name) }),
  };
  const flowApi = { ...api, apply: fsApi.apply };

  const dropPassword = () => {
    setPassword("");
    setSecretKey((k) => k + 1);
  };

  // ---- The save (8.5) ----
  const refusals =
    values === null || before === null || refusedAt === 0
      ? []
      : jobRefusals(
          values,
          { folders: folders ?? [], fileSystems: reads.fileSystems ?? [] },
          {
            from: changed?.changes.includes("from") === true,
            to: changed?.changes.includes("to") === true,
          },
        );

  const problemsNow = (): ServiceSaveProblem[] => {
    if (values === null || before === null) {
      return [];
    }
    const problems: ServiceSaveProblem[] = [];
    if (folders === undefined || reads.fileSystems === undefined) {
      problems.push({ id: "reads", message: t("addJob.err.reads") });
    } else {
      const found = jobRefusals(
        values,
        { folders, fileSystems: reads.fileSystems },
        {
          from: changed?.changes.includes("from") === true,
          to: changed?.changes.includes("to") === true,
        },
      );
      for (const [i, r] of found.entries()) {
        const place = refusalPlace(r, values);
        problems.push({
          id: `${place}-${String(i)}`,
          message: refusalWords.message(r),
          fieldId: PLACE_ID[place],
        });
      }
      const sidesRefused = found.find((r) => {
        const place = refusalPlace(r, values);
        return place === "from" || place === "to";
      });
      if (sidesRefused !== undefined) {
        const place = refusalPlace(sidesRefused, values);
        if (place === "from" || place === "to") {
          setOpen(place);
        }
      }
    }
    if (askPassword && passwordStored && password === "") {
      problems.push({
        id: "password",
        message: t("job.save.passwordMissing"),
        fieldId: passwordId,
      });
    }
    if (needsTrial && (pending === undefined || pending.length > 0)) {
      setAskPending(true);
      problems.push({
        id: "pending",
        message: t("job.save.pending"),
        fieldId: "job-preflight",
      });
    }
    return problems;
  };

  const onSave = () => {
    if (values === null || before === null || changed === null) {
      return;
    }
    setRefusedAt((n) => n + 1);
    const problems = problemsNow();
    if (needsTrial) {
      if (problems.length > 0) {
        void save.save({
          problems,
          steps: [],
          write: async () => undefined,
          onSaved: () => undefined,
        });
        return;
      }
      const typed = askPassword ? password : "";
      dropPassword();
      save.reset();
      setOpen(null);
      setAskPending(false);
      startJobFlow(
        flowApi,
        labels,
        { choices: values, name, base: job },
        "try",
        typed,
      );
      return;
    }
    void save.save({
      problems,
      steps: [{ id: "job", label: t("job.save.step") }],
      write: async () => {
        const typed = askPassword ? password : "";
        dropPassword();
        // Read immediately before the write (0.11): the job is written back as it is stored now.
        const base = await api.job(job.uuid);
        const request = jobRequest({
          uuid: base.uuid,
          choices: values,
          enable: values.schedule.mode === "schedule" && !trialOnly(base),
          dryrun: base.optiondryrun === true,
          password: typed,
          base,
        });
        if (request === null) {
          throw new ServiceSaveRefused({
            id: "request",
            message: t("changeJob.failed"),
          });
        }
        await rsyncSet.mutateAsync({ data: request });
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: getRsyncGetListQueryKey().slice(0, 2),
          }),
          queryClient.invalidateQueries({
            queryKey: getRsyncGetQueryKey({ uuid: job.uuid }),
          }),
        ]).catch(() => undefined);
      },
      onSaved: () => {
        recordJobSaved(job.uuid);
        setDraft(null);
        setOpen(null);
        setRefusedAt(0);
        toast.show({ title: t("changeJob.saved") });
      },
    });
  };

  const discard = () => {
    save.reset();
    dropPassword();
    setDraft(null);
    setOpen(null);
    setRefusedAt(0);
    setAskPending(false);
  };

  // "Change the job" in the run: the run closes and What it copies holds what it was started with.
  const changeAgain = () => {
    const choices = ownRun?.flow.choices ?? null;
    clearJobFlow();
    if (choices !== null && before !== null) {
      setDraft(
        jobPageChanges(before, choices, job.extraoptions).changes.length === 0
          ? null
          : choices,
      );
    }
    requestAnimationFrame(() => copiesRef.current?.focus());
  };

  const sentence = serviceWords.list(
    (changed?.changes ?? []).map((change) =>
      change === "email"
        ? t(
            values?.sendemail === true
              ? "job.save.word.emailOn"
              : "job.save.word.emailOff",
          )
        : t(CHANGE_WORD[change]),
    ),
    { isolate: false },
  );
  const barNote =
    changed === null ? null : needsTrial ? (
      <ServiceWarnLine>{t("job.save.needsTrial")}</ServiceWarnLine>
    ) : changed.deletionOff ? (
      <span className="flex flex-col gap-0.5">
        <span>{t("changeJob.deletedStay")}</span>
        {changed.extraStillDeletes ? (
          <span>{t("changeJob.extraStillDeletes")}</span>
        ) : null}
      </span>
    ) : null;
  const passwordRefused =
    refusedAt > 0 && askPassword && passwordStored && password === "";

  // ---- The words of the answer and the sentences' slots ----
  const sideSlot = (side: Side | null, placeholder: string): ReactElement =>
    side === null ? (
      <SlotText value={placeholder} />
    ) : (
      <JobSideView side={side} folders={folders} />
    );
  const src =
    sides === null ? (
      <span />
    ) : (
      <JobSideView side={sides.from} folders={folders} />
    );
  const dest =
    sides === null ? (
      <span />
    ) : (
      <JobSideView side={sides.to} folders={folders} />
    );
  const draftSrc = sideSlot(
    values === null ? null : sideOfChoice(values.from),
    t("addJob.placeholder.src"),
  );
  const draftDest = sideSlot(
    values === null ? null : sideOfChoice(values.to),
    t("addJob.placeholder.dest"),
  );
  const destName =
    sides === null
      ? ""
      : sides.to.kind === "folder"
        ? (folders?.find(
            (f) => sides.to.kind === "folder" && f.uuid === sides.to.uuid,
          )?.name ?? "")
        : before?.to.kind === "remote"
          ? before.to.remote.host
          : "";
  const remote =
    before?.from.kind === "remote"
      ? before.from.remote
      : before?.to.kind === "remote"
        ? before.to.remote
        : undefined;

  const pictureState = running
    ? "running"
    : marked
      ? "pending"
      : job.enable && !trial
        ? "on"
        : "off";
  const picture =
    sides === null ? null : (
      // Sized as the other pages' pictures beside the answer (SharedFolderAside): the aside takes
      // only what its child asks for.
      <div className="flex w-full max-w-full min-w-0 justify-center lg:w-[31rem]">
        <JobPicture
          from={{ side: sides.from }}
          to={{ side: sides.to }}
          folders={folders}
          unreachable={unreachable}
          state={pictureState}
          when={
            running
              ? t("job.pic.running")
              : trial
                ? t("jobs.trialOnly")
                : words.when(job)
          }
          deletes={deletion !== "no"}
        />
      </div>
    );

  const runBlocked = block !== null || target === null;
  const runReasonId = useId();
  const deleteReasonId = useId();

  return (
    <Page className="pb-section">
      <PageHeader
        before={<Crumbs />}
        title={
          <div className="flex min-w-0 items-center gap-3.5">
            <AreaTile>
              <Icon name="copy-job" size={24} />
            </AreaTile>
            <PageTitle documentTitle={t("app.documentTitleJob", { job: name })}>
              <bdi dir="auto">{inertBidi(name)}</bdi>
            </PageTitle>
          </div>
        }
        aside={picture}
      >
        <div className="flex min-w-0 flex-col gap-line">
          <p className="text-lg text-foreground">
            {sides === null ? (
              t("job.sentence.unknown")
            ) : (
              <JobSentence sides={sides} folders={folders} />
            )}
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              {trial
                ? t("job.answer.trialOnly")
                : t("job.answer.when", { when: words.when(job) })}
            </span>
            {marked ? <PendingMark /> : null}
          </p>
          {words.whenNote(job) === null ? null : (
            <p className="text-sm text-muted-foreground">
              {words.whenNote(job)}
            </p>
          )}
          {deletion === "no" ? (
            <p>{t("job.answer.kept")}</p>
          ) : (
            <ServiceWarnLine>
              <Trans
                i18nKey={
                  deletion === "option"
                    ? "job.deletes.yes"
                    : "job.deletes.extra"
                }
                components={{ src, dest }}
              />
            </ServiceWarnLine>
          )}
          {extra.removesSource && sides !== null ? (
            <ServiceWarnLine>
              <Trans i18nKey="job.removesSource" components={{ src }} />
            </ServiceWarnLine>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button
            variant="primary"
            disabled={runBlocked}
            focusableWhenDisabled
            aria-describedby={block === null ? undefined : runReasonId}
            onClick={() => {
              if (!runBlocked) {
                setRunTarget(target);
              }
            }}
          >
            {t("jobs.action.run")}
          </Button>
          {block === null ? null : (
            <span id={runReasonId} className="text-sm text-muted-foreground">
              <RunBlockReason block={block} folders={folders} />
            </span>
          )}
        </div>
        {runTaskId === undefined ? (
          <p className="text-sm text-muted-foreground">
            {t("jobs.lastRunUnknown")}{" "}
            <Link to="/diagnostics/system-logs" className={routerLinkClass}>
              {t("jobs.logLink")}
            </Link>
          </p>
        ) : null}
      </PageHeader>

      {trial ? (
        <NowNotice tone="warning" heading={t("job.now.trialTitle")}>
          <p className="max-w-prose">{t("job.now.trialOnly")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={!canTurnOn || marked}
              focusableWhenDisabled
              onClick={() => {
                if (canTurnOn && !marked) {
                  setTurningOn(true);
                }
              }}
            >
              {t("job.now.turnOn")}
            </Button>
            {canTurnOn ? null : (
              <span className="text-sm text-muted-foreground">
                {t("job.turnOn.needsTrial")}
              </span>
            )}
          </div>
        </NowNotice>
      ) : null}
      {marked ? (
        <NowNotice tone="warning" heading={t("job.now.notAppliedTitle")}>
          <p className="max-w-prose">{t("job.now.notApplied")}</p>
        </NowNotice>
      ) : null}
      {(unreachable ?? []).map((uuid) => {
        const folder = folders?.find((f) => f.uuid === uuid);
        return (
          <NowNotice
            key={uuid}
            tone="critical"
            heading={t("job.now.unreachableTitle")}
          >
            <p className="max-w-prose">
              <Trans
                i18nKey="job.now.unreachable"
                components={{
                  folder:
                    folder === undefined ? (
                      <SlotText value={t("job.folderGone")} />
                    ) : (
                      <FolderLink uuid={folder.uuid} name={folder.name} />
                    ),
                }}
              />
            </p>
          </NowNotice>
        );
      })}

      {runTaskId === undefined ? null : (
        <PageSection heading={t("job.run.title")}>
          <JobTask
            taskId={runTaskId}
            name={name}
            focusOnMount={focusTask}
            onRunAgain={
              target === null ? undefined : () => setRunTarget(target)
            }
          />
        </PageSection>
      )}

      {askPending && pending !== undefined && pending.length > 0 ? (
        <div
          id="job-preflight"
          tabIndex={-1}
          className="max-w-160 outline-hidden"
        >
          <FlowPreflight modules={pending} body={t("job.save.preflightBody")} />
        </div>
      ) : null}

      <section
        aria-labelledby="job-copies-title"
        className="flex min-w-0 flex-col gap-group"
      >
        <h2
          id="job-copies-title"
          ref={copiesRef}
          tabIndex={-1}
          className="text-section text-foreground outline-hidden"
        >
          {t("job.copies.title")}
        </h2>
        {values === null || before === null ? (
          <p>{t("job.sentence.unknown")}</p>
        ) : (
          <div className="flex max-w-3xl min-w-0 flex-col gap-section">
            <div className="flex min-w-0 flex-col gap-group">
              {(["from", "to"] as const).map((which) => {
                const side = values[which];
                const other = values[which === "from" ? "to" : "from"];
                const isOpen = open === which;
                const rowId = `${sideRowId}-${which}`;
                return (
                  <div
                    key={which}
                    id={PLACE_ID[which]}
                    className="flex min-w-0 flex-col gap-3"
                  >
                    <StatementRow
                      icon={<SideIcon side={side} />}
                      action={
                        <Button
                          variant="plain"
                          size="sm"
                          aria-expanded={isOpen}
                          aria-describedby={rowId}
                          disabled={ownRun !== null}
                          onClick={() => setOpen(isOpen ? null : which)}
                        >
                          {isOpen
                            ? t("job.copies.close")
                            : t("job.copies.change")}
                        </Button>
                      }
                    >
                      <span id={rowId} className="flex min-w-0 flex-col">
                        <span className="text-sm text-muted-foreground">
                          {t(
                            which === "from" ? "job.fromLabel" : "job.toLabel",
                          )}
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          <SideWords side={side} folders={folders} />
                        </span>
                      </span>
                    </StatementRow>
                    {isOpen ? (
                      <div className="ms-0 border-s-2 border-border ps-4 sm:ms-8">
                        <JobSideQuestion
                          which={which}
                          value={side}
                          other={other}
                          reads={reads}
                          busy={save.running}
                          errors={refusalWords.sideErrors(
                            refusals,
                            which,
                            values,
                          )}
                          onChange={(next: SideChoice) =>
                            edit({ [which]: next })
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <h3 className="inline-flex items-center gap-1 font-semibold text-foreground">
                <span id={onlyThereId}>{t("addJob.q.onlyThere")}</span>
                <Explain nameId={onlyThereId}>
                  <Trans
                    i18nKey="addJob.replace"
                    components={{ src: draftSrc, dest: draftDest }}
                  />
                </Explain>
              </h3>
              <ExplainText>
                <Trans
                  i18nKey="addJob.replace"
                  components={{ src: draftSrc, dest: draftDest }}
                />
              </ExplainText>
              <JobOnlyThereQuestion
                deletes={values.deletes}
                src={draftSrc}
                dest={draftDest}
                labelledBy={onlyThereId}
                busy={save.running}
                onChange={(deletes) => edit({ deletes })}
              />
              {deletion === "extra" && !values.deletes ? (
                <ServiceWarnLine>
                  {t("changeJob.extraStillDeletes")}
                </ServiceWarnLine>
              ) : null}
            </div>
            <ScheduleField
              labels={schedule.labels}
              weekdayNames={schedule.weekdayNames}
              weekdayShortNames={schedule.weekdayShortNames}
              monthNames={schedule.monthNames}
              value={values.schedule}
              onValueChange={(value) => edit({ schedule: value })}
              storedNote={schedule.storedNote(values.schedule, before.schedule)}
              clock={schedule.clock}
              disabled={save.running}
            />
            <div className="flex min-w-0 flex-col">
              <ServiceSettingRow
                label={t("addJob.email")}
                about={t("addJob.emailAbout")}
                labelFor={emailId}
                warning={
                  values.sendemail && reads.emailSetUp === false
                    ? t("job.email.notSetUp")
                    : undefined
                }
              >
                <Switch
                  id={emailId}
                  checked={values.sendemail}
                  onCheckedChange={(sendemail) => edit({ sendemail })}
                />
              </ServiceSettingRow>
              <ServiceSettingRow
                label={t("addJob.note")}
                about={t("addJob.noteHint", {
                  auto: words.auto(
                    sides === null ? "" : words.sideText(sides.from, folders),
                    sides === null ? "" : words.sideText(sides.to, folders),
                  ),
                })}
              >
                <Field
                  id={PLACE_ID.note}
                  invalid={
                    refusals.some((r) => r.kind === "note") ? true : undefined
                  }
                >
                  <FieldLabel className="sr-only">
                    {t("addJob.note")}
                  </FieldLabel>
                  <FieldControl
                    width="wide"
                    dir="auto"
                    autoComplete="off"
                    maxLength={NOTE_MAX}
                    readOnly={save.running}
                    value={values.comment}
                    onValueChange={(comment) => edit({ comment })}
                  />
                  {refusals.some((r) => r.kind === "note") ? (
                    <FieldError>{t("addJob.err.note")}</FieldError>
                  ) : null}
                </Field>
              </ServiceSettingRow>
              {otherOptionsSet(job) ? (
                <ServiceSettingRow
                  label={t("job.fact.other")}
                  about={t("job.other")}
                >
                  {(job.extraoptions ?? "").trim() === "" ? (
                    <span className="text-muted-foreground">
                      {t("job.otherSet")}
                    </span>
                  ) : (
                    <Identifier>{inertBidi(job.extraoptions ?? "")}</Identifier>
                  )}
                </ServiceSettingRow>
              ) : null}
            </div>
          </div>
        )}
      </section>

      {remote === undefined ? null : (
        <PageSection heading={t("job.signIn.title")}>
          <SignIn job={job} reads={reads} via={remote.via} />
        </PageSection>
      )}

      <div className="flex max-w-3xl flex-wrap items-start justify-between gap-x-6 gap-y-3 border-t border-border pt-6">
        <div className="flex min-w-0 flex-[1_1_20rem] items-start gap-3">
          <Trash2
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
          />
          <div className="flex min-w-0 flex-col gap-line">
            <h2 className="font-semibold text-foreground">
              {t("job.delete.title")}
            </h2>
            {sides === null ? null : (
              <p className="max-w-prose text-muted-foreground">
                <Trans i18nKey="job.delete.line" components={{ src, dest }} />
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            variant="neutral"
            disabled={running}
            focusableWhenDisabled
            aria-describedby={running ? deleteReasonId : undefined}
            onClick={() => {
              if (!running) {
                setDeleting(true);
              }
            }}
          >
            {t("job.delete.button")}
          </Button>
          {running ? (
            <span id={deleteReasonId} className="text-sm text-muted-foreground">
              {t("deleteJob.running")}
            </span>
          ) : null}
        </div>
      </div>

      {ownRun !== null ? (
        <div
          role="region"
          aria-label={t("job.run.panel")}
          className="sticky bottom-3 z-10 flex max-h-[80vh] flex-col gap-3 overflow-y-auto rounded-lg border border-border-control bg-surface px-4 py-4 shadow-raised animate-slot-in"
        >
          <AddJobRun
            run={ownRun}
            folders={folders}
            nasZone={reads.nasZone}
            onChange={changeAgain}
            onJobPage
          />
        </div>
      ) : (
        <ServiceSaveBar
          count={count}
          words={
            sentence === ""
              ? null
              : `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
          }
          flow={save.flow}
          onSave={onSave}
          onDiscard={discard}
          saveLabel={needsTrial ? t("addJob.saveTry") : undefined}
          note={barNote}
          extra={
            askPassword ? (
              <SecretField
                key={secretKey}
                id={passwordId}
                label={t("job.save.password")}
                hint={passwordStored ? t("job.save.passwordHint") : undefined}
                revealLabel={t("password.show")}
                error={
                  passwordRefused ? t("job.save.passwordMissing") : undefined
                }
                disabled={save.running}
                onChange={(event) => setPassword(event.target.value)}
              />
            ) : undefined
          }
        />
      )}

      <LeaveGuard
        when={count > 0 && ownRun === null}
        words={{
          title: t("services.unsaved.title"),
          body: t("services.unsaved.leaveBody"),
          confirm: t("services.unsaved.leave"),
          cancel: t("services.unsaved.keep"),
        }}
      />
      <RunJobConfirm
        target={runTarget}
        folders={folders}
        onClose={() => setRunTarget(null)}
        onStarted={() => setFocusTask(true)}
      />
      <DeleteJobDialog
        target={deleting ? { uuid: job.uuid, name, sides } : null}
        folders={folders}
        onClose={() => setDeleting(false)}
        onDeleted={() => void navigate({ to: "/services/rsync" })}
      />
      {sides === null ? null : deletion !== "no" ? (
        <TurnOnDeleteDialog
          open={turningOn}
          name={name}
          destName={destName}
          count={seen?.deleteCount ?? 0}
          src={src}
          dest={dest}
          asksPassword={
            job.authentication === "password" && job.type === "remote"
          }
          onClose={() => setTurningOn(false)}
          onConfirm={(typed) => {
            setTurningOn(false);
            startTurnOn(flowApi, labels, job, {
              name,
              onSchedule,
              tried: seen?.key ?? null,
              password: typed ?? "",
            });
          }}
        />
      ) : (
        <TurnOnDialog
          open={turningOn}
          name={name}
          sentence={<JobSentence sides={sides} folders={folders} />}
          when={
            onSchedule
              ? words.when({ ...job, enable: true })
              : t("jobs.when.manual")
          }
          asksPassword={
            job.authentication === "password" && job.type === "remote"
          }
          onClose={() => setTurningOn(false)}
          onConfirm={(typed) => {
            setTurningOn(false);
            startTurnOn(flowApi, labels, job, {
              name,
              onSchedule,
              tried: trialKey(job),
              password: typed ?? "",
            });
          }}
        />
      )}
    </Page>
  );
}

/** A side's glyph on its row: a shared folder, or another computer. */
function SideIcon({ side }: { side: SideChoice }) {
  return side.kind === "remote" ? (
    <Monitor aria-hidden="true" className="size-5" />
  ) : (
    <Icon name="shared-folder" size={20} />
  );
}

/** A side's words on its row: the folder (linked), the other computer's address, or not chosen. */
function SideWords({
  side,
  folders,
}: {
  side: SideChoice;
  folders: JobFormReads["folders"];
}) {
  const { t } = useTranslation();
  const chosen = sideOfChoice(side);
  if (chosen === null) {
    return (
      <span className="text-muted-foreground">{t("job.copies.notChosen")}</span>
    );
  }
  return <JobSideView side={chosen} folders={folders} link />;
}

/** 8.6: the key and its public half, or the rsync server's sign-in. */
function SignIn({
  job,
  reads,
  via,
}: {
  job: RsyncJob;
  reads: JobFormReads;
  via: "ssh" | "rsyncd";
}) {
  const { t } = useTranslation();
  const keyRow = reads.keys?.find((k) => k.uuid === job.sshcertificateref);
  let words: ReactNode;
  if (via === "ssh") {
    words =
      keyRow === undefined ? (
        <p>{t("job.signIn.keyUnread")}</p>
      ) : (
        <div className="flex min-w-0 flex-col gap-1">
          <p>
            <Trans
              i18nKey="job.signIn.key"
              components={{ key: <FolderNameText value={keyRow.comment} /> }}
            />
          </p>
          <Disclosure>
            <DisclosureTrigger>{t("job.signIn.showKey")}</DisclosureTrigger>
            <DisclosurePanel>
              <span className="flex items-start gap-1">
                <Identifier className="break-all whitespace-pre-wrap">
                  {keyRow.publickey}
                </Identifier>
                <CopyButton
                  text={keyRow.publickey}
                  label={t("job.signIn.copyKey", {
                    key: inertBidi(keyRow.comment),
                  })}
                  copiedLabel={t("common.copied")}
                  selectedLabel={t("common.copySelected")}
                  size="icon-sm"
                />
              </span>
            </DisclosurePanel>
          </Disclosure>
        </div>
      );
  } else {
    words = (
      <div className="flex min-w-0 flex-col gap-1">
        <p>
          {job.password === true
            ? t("job.signIn.passwordSet")
            : job.password === false
              ? t("job.signIn.none")
              : t("job.signIn.passwordMaybe")}
        </p>
        <ServiceWarnLine>{t("addJob.noEncryption")}</ServiceWarnLine>
      </div>
    );
  }
  return (
    <div className="flex max-w-3xl min-w-0 items-start gap-3">
      <KeyRound
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-muted-foreground"
      />
      {words}
    </div>
  );
}

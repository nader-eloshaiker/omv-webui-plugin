// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a shared folder" as one form (redesign-shares 4; phase 5 shares design 6.1, 6.2, 6.8; 0.5, 0.6,
// 0.9), as Add storage built the pattern: the questions on the left, the rail on the right with the
// reach picture, "What this does" and the action bar, and on a narrow page the bar with Review. Every
// read the rules need comes first, and when any of them fails nothing is offered (0.6, fail closed);
// Linux sharing's reads and the NAS's own network only decide Linux's own choices. The primary,
// "Create Photos" ("Create shared folder" before a name), checks everything in the order of the form,
// shows the error summary when something is refused, and otherwise starts the run at once: nothing is
// erased, so no confirmation (UI-8). The run then happens in place: the questions stay, read only,
// and the rail shows its steps, its decisions and its end (AddShareRun). Nothing here is chosen from
// the address; the storage Flow A handed over is in memory (sharesSession).
import type {
  ConfiguredFilesystem,
  ShareCandidate,
  SharedFolder,
  UserAccount,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import {
  ActionBar,
  ConsequenceList,
  EmptyState,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  ReachPicture,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import {
  useAddShareWords,
  type AddShareFacts,
} from "../../hooks/useAddShareWords.tsx";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useConnection } from "../../hooks/useNetworkReads.ts";
import { useNfsApi } from "../../hooks/useNfsApi.ts";
import { useNfsSettings } from "../../hooks/useNfsReads.ts";
import { useSharesApi } from "../../hooks/useSharesApi.ts";
import {
  useShareCandidates,
  useSharedFoldersAll,
  useShareFileSystems,
  useShareServices,
  useSharesSystem,
  useSmbSettings,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { hasVersions } from "../../services/nfsModel.ts";
import { accessModel } from "../../sharedFolders/accessModel.ts";
import {
  addFlowStore,
  clearAddDraft,
  clearAddFlow,
  saveAddDraft,
  startAddFlow,
  type AddChoices,
} from "../../sharedFolders/addFlow.ts";
import {
  addShareProblems,
  defaultStorage,
  initialAddForm,
  privilegesOf,
  relDirPath,
  type AddShareForm,
  type AddShareProblem,
} from "../../sharedFolders/addForm.ts";
import { homeNetwork } from "../../sharedFolders/homeNetwork.ts";
import { reachClient } from "../../sharedFolders/nfsReach.ts";
import { fsChoices } from "../../sharedFolders/shareActions.ts";
import { sharesSession } from "../../sharedFolders/sharesSession.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { hostRule } from "../../sharedFolders/smbModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import {
  AddShareQuestions,
  type MoreOpen,
  type NfsFacts,
} from "./AddShareQuestions.tsx";
import { AddShareRun } from "./AddShareRun.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

/** The reads of 6.1, each with what the page says when it fails. */
export function AddShareDecisions() {
  const { t } = useTranslation();
  const candidates = useShareCandidates();
  const fileSystems = useShareFileSystems();
  const folders = useSharedFoldersAll();
  const users = useUserAccounts();
  const groups = useUserGroups();
  const settings = useSmbSettings();
  const shares = useSmbShares();
  const services = useShareServices();
  const system = useSharesSystem();
  const { run } = useMemoryStore(addFlowStore);

  const reads = [
    { q: candidates, words: t("addShare.fs.loadFailed") },
    { q: fileSystems, words: t("addShare.fs.loadFailed") },
    { q: folders, words: t("sharedFolders.loadFailed") },
    { q: users, words: t("access.loadFailed") },
    { q: groups, words: t("access.loadFailed") },
    { q: settings, words: t("smb.unread") },
    { q: shares, words: t("smb.shared.loadFailed") },
    { q: services, words: t("smb.state.unknownWords") },
  ];
  const failed = reads.find((r) => r.q.isError);
  // A run shows what it was started with, whatever a read says now.
  if (failed !== undefined && run === null) {
    return (
      <div className="max-w-160">
        <ReadFailed
          error={failed.q.error}
          onRetry={() => {
            for (const r of reads) {
              if (r.q.isError) {
                void r.q.refetch();
              }
            }
          }}
          retrying={reads.some((r) => r.q.isFetching)}
        >
          {failed.words}
        </ReadFailed>
      </div>
    );
  }
  if (
    candidates.data === undefined ||
    fileSystems.data === undefined ||
    folders.data === undefined ||
    users.data === undefined ||
    groups.data === undefined ||
    settings.data === undefined ||
    shares.data === undefined ||
    services.data === undefined ||
    system.hostname === undefined ||
    system.pending === undefined
  ) {
    return (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("addShare.loading")}
      </p>
    );
  }
  return (
    <AddShareForm_
      candidates={candidates.data}
      fileSystems={fileSystems.data.data}
      folders={folders.data.data}
      users={users.data.data}
      groups={groups.data.data}
      smbEnabled={settings.data.enable}
      hostname={system.hostname}
      pending={system.pending}
    />
  );
}

function AddShareForm_({
  candidates,
  fileSystems,
  folders,
  users,
  groups,
  smbEnabled,
  hostname,
  pending,
}: {
  candidates: readonly ShareCandidate[];
  fileSystems: readonly ConfiguredFilesystem[];
  folders: readonly SharedFolder[];
  users: readonly UserAccount[];
  groups: readonly UserGroup[];
  smbEnabled: boolean;
  hostname: string;
  pending: readonly string[];
}) {
  const { t } = useTranslation();
  const words = useAddShareWords();
  const fsWords = useFsWords();
  const navigate = useNavigate();
  const sharesApi = useSharesApi();
  const nfsApi = useNfsApi();
  const fsApi = useFsApi();
  const { run, draft } = useMemoryStore(addFlowStore);
  const { handover } = useMemoryStore(sharesSession);
  const nfsSettings = useNfsSettings();
  const connection = useConnection();

  const choices = useMemo(
    () => fsChoices(candidates, fileSystems, folders, pending),
    [candidates, fileSystems, folders, pending],
  );
  const model = useMemo(
    () => accessModel(users, groups, undefined),
    [users, groups],
  );
  const home = homeNetwork(connection.connection, connection.devices);
  const host = hostRule(hostname);
  const smbBlocked = !smbEnabled && !host.ok;

  const fresh = (): AddShareForm =>
    initialAddForm({
      fs: defaultStorage(choices.offered, handover)?.fs.devicefile ?? null,
      model,
      smbBlocked,
      home,
    });
  const [form, setForm] = useState<AddShareForm>(() => {
    const saved = addFlowStore.getState().draft;
    // A form opened again keeps its answers, but guest access is never preselected (Q6) and sharing
    // cannot be chosen while the NAS's name forbids it.
    return saved === null
      ? fresh()
      : { ...saved, smb: saved.smb && !smbBlocked, guest: false };
  });
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const [more, setMore] = useState<MoreOpen>({
    name: false,
    where: false,
    how: false,
  });
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const storageRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLInputElement>(null);
  const whoRef = useRef<HTMLDivElement>(null);
  const nfsRef = useRef<HTMLDivElement>(null);
  const computerRef = useRef<HTMLInputElement>(null);
  const refs = {
    name: nameRef,
    storage: storageRef,
    path: pathRef,
    comment: commentRef,
    who: whoRef,
    nfs: nfsRef,
    computer: computerRef,
  };
  const railHeadingId = useId();

  // The form opens at its first question (redesign-shares 4: "name focused"), once its reads are in;
  // a run shown again keeps focus where the rail puts it.
  useEffect(() => {
    if (addFlowStore.getState().run === null) {
      nameRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // While a run lasts, the questions show what it was started with.
  const shown = run !== null && draft !== null ? draft : form;
  const chosen = choices.offered.find((o) => o.fs.devicefile === shown.fs);
  const nfsKnown = nfsSettings.data;
  const nfs: NfsFacts =
    nfsKnown !== undefined
      ? {
          state: "known",
          enabled: nfsKnown.enable,
          versionsOk: hasVersions(nfsKnown),
        }
      : nfsSettings.isError
        ? {
            state: "failed",
            error: nfsSettings.error,
            retry: () => void nfsSettings.refetch(),
            retrying: nfsSettings.isFetching,
          }
        : { state: "loading" };
  const facts: AddShareFacts = {
    chosen,
    model,
    hostname,
    smbEnabled,
    nfsEnabled: nfsKnown?.enable ?? true,
    home,
  };
  const context = {
    model,
    folders,
    mntentref: chosen?.candidate.uuid ?? "",
    nfsNoVersions:
      nfsKnown !== undefined && !nfsKnown.enable && !hasVersions(nfsKnown),
  };
  const found = (f: AddShareForm): AddShareProblem[] => [
    ...addShareProblems(f, context),
    // Linux sharing's settings could not be read: it cannot be chosen until they are.
    ...(f.nfs && nfsKnown === undefined
      ? [{ field: "nfsVersions" } as const]
      : []),
  ];
  const problems = attempt > 0 && run === null ? found(form) : [];
  const primary = words.primaryLabel(shown);
  const items = words.consequences(shown, facts);

  const change = (patch: Partial<AddShareForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    const refused = found(form);
    const client = form.nfs ? reachClient(form.linux, home) : null;
    if (
      refused.length > 0 ||
      chosen === undefined ||
      (form.nfs && client === null)
    ) {
      if (refused.some((p) => p.field === "path")) {
        setMore((m) => ({ ...m, where: true }));
      }
      if (refused.some((p) => p.field === "comment")) {
        setMore((m) => ({ ...m, name: true }));
      }
      setAttempt((a) => a + 1);
      return;
    }
    const start: AddChoices = {
      fs: chosen.fs,
      mntentref: chosen.candidate.uuid,
      name: form.name,
      reldirpath: relDirPath(form),
      comment: form.comment,
      privileges: privilegesOf(form, model),
      smb: form.smb
        ? {
            browseable: form.browseable,
            readonly: form.readonly,
            guest: form.guest ? "allow" : "no",
          }
        : null,
      turnOn: form.smb && !smbEnabled,
      nfs:
        form.nfs && client !== null
          ? { client, access: form.linux.access }
          : null,
      nfsTurnOn: form.nfs && nfsKnown?.enable === false,
      nfsVersions: nfsKnown?.versions ?? [],
      hostname,
    };
    setReview(false);
    saveAddDraft(form);
    startAddFlow(
      { shares: sharesApi, nfs: nfsApi, apply: fsApi.apply },
      { apply: t("addShare.task.apply", { name: form.name }) },
      start,
    );
  };

  /** "Change choices": back to the form with every answer kept. */
  const back = () => {
    clearAddFlow();
  };

  /** "Add another shared folder": a fresh form. */
  const again = () => {
    clearAddFlow();
    clearAddDraft();
    setForm(fresh());
    setAttempt(0);
    setMore({ name: false, where: false, how: false });
    requestAnimationFrame(() => {
      refs.name.current?.focus();
    });
  };

  const goTo = (id: string) => {
    const focus = (el: HTMLElement | null | undefined) => {
      el?.focus();
      el?.scrollIntoView?.({ block: "nearest" });
    };
    const firstCard = (root: HTMLElement | null, checked: boolean) =>
      root?.querySelector<HTMLElement>(
        checked
          ? "[data-slot=choice-card-control][data-checked]"
          : "[data-slot=choice-card-control]:not([data-disabled])",
      );
    switch (id as AddShareProblem["field"]) {
      case "name":
        focus(refs.name.current);
        return;
      case "fs":
        focus(firstCard(refs.storage.current, false));
        return;
      case "path":
        setMore((m) => ({ ...m, where: true }));
        requestAnimationFrame(() => focus(refs.path.current));
        return;
      case "comment":
        setMore((m) => ({ ...m, name: true }));
        requestAnimationFrame(() => focus(refs.comment.current));
        return;
      case "who":
        focus(
          firstCard(refs.who.current, true) ??
            firstCard(refs.who.current, false),
        );
        return;
      case "nfsComputer":
        focus(refs.computer.current);
        return;
      case "nfsSpace":
      case "nfsVersions":
        focus(refs.nfs.current ?? refs.name.current);
        return;
    }
  };

  if (run === null && choices.offered.length === 0) {
    return (
      <div className="flex max-w-160 flex-col gap-5">
        <EmptyState
          action={
            <Link to="/storage/filesystems/add" className={routerLinkClass}>
              {t("addShare.fs.addStorage")}
            </Link>
          }
        >
          {t("addShare.fs.none")}
        </EmptyState>
        {choices.cannot.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {choices.cannot.map(({ fs, reason }) => (
              <li key={fs.devicefile} className="flex flex-col">
                <span className="font-semibold">
                  {fsWords.nameOf(shownFsName(fs))}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t(`addShare.fs.reason.${reason}`)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  const errorSummary = (
    <ErrorSummary
      title={t("addShare.problems", { count: problems.length })}
      problems={problems.map((p) => ({
        id: p.field,
        message: words.problemText(p, form.name),
      }))}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );
  const picture = (
    <ReachPicture
      {...words.picture(shown, facts, run?.phase.kind === "done")}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addShare.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/shared-folders" });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel={t("addShare.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addShare.review") : undefined}
      onReview={
        placement === "bar"
          ? () => {
              setReview(true);
            }
          : undefined
      }
    />
  );

  let rail: ReactNode;
  if (run === null) {
    rail = (
      <>
        {picture}
        {wide ? errorSummary : null}
        <h2
          id={railHeadingId}
          tabIndex={-1}
          className="text-section text-foreground outline-hidden"
        >
          {t("addShare.whatThisDoes")}
        </h2>
        {summary}
        {wide ? actionBar("rail") : null}
      </>
    );
  } else {
    rail = (
      <>
        {picture}
        <AddShareRun
          run={run}
          headingId={railHeadingId}
          onBack={back}
          onAgain={again}
        />
      </>
    );
  }

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={run !== null}
        railLabel={t("addShare.whatThisDoes")}
        questions={
          <div className="flex flex-col">
            <a
              href={`#${railHeadingId}`}
              className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
            >
              {t("addShare.skipToSummary")}
            </a>
            {wide ? null : errorSummary}
            <AddShareQuestions
              form={shown}
              onChange={change}
              choices={choices}
              // While a run lasts, the name it made is in the list: no live check then.
              folders={run === null ? folders : []}
              model={model}
              handedOver={handover}
              problems={problems}
              attempt={attempt}
              more={more}
              onMore={(patch) => {
                setMore((m) => ({ ...m, ...patch }));
              }}
              smb={{
                enabled: smbEnabled,
                blocked: smbBlocked
                  ? { host: host.host, length: host.length }
                  : null,
              }}
              nfs={nfs}
              home={home}
              refs={refs}
            />
          </div>
        }
        rail={rail}
        bar={run === null ? actionBar("bar") : undefined}
      />
      <FormReviewSheet
        open={review && run === null}
        onOpenChange={setReview}
        title={t("addShare.whatThisDoes")}
      >
        {picture}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => {
            setReview(false);
            press();
          }}
          cancelLabel={t("addShare.cancel")}
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
    </>
  );
}

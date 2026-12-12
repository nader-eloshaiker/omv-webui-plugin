// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's page (redesign-shares 3; phase 5 shares design 2), for administrators: can my
// computers open it, who can, and where are its files. `address` is the folder's UUID from the route,
// already checked against the pattern (null when it failed): a null address makes no call (UI-4).
// Otherwise the page reads, in parallel, the whole-list reads of 2.1 and finds the row whose `uuid`
// matches exactly; every later call uses that row's fields, never the address. A normal user gets the
// "only administrators" page, and nothing is called first.
//
// Composed as the pool's and the array's pages: the header with the breadcrumb, the answer, the reach
// picture on its plate to the right at 1024px and wider, "Read at" with Refresh and the jump links;
// "What to do now" when the path is broken; Who can open it, Windows and Mac, Linux and media players
// as settings rows; Copies and Details; Remove or delete after a rule. Every change on the page is one
// draft (folderDraft), counted and saved by one save bar (3.7): while it holds anything the page does
// not read again on window focus, Refresh asks first, and leaving asks through the router's block.
// After a deletion its result takes the place of the page's content. The folder's name is shown with
// its bidirectional controls as "�" in the breadcrumb, the title and the document title.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  BreadcrumbItem,
  Breadcrumbs,
  ConfirmDialog,
  EmptyState,
  FactListSkeleton,
  JobResult,
  Page,
  PageHeader,
  PageSection,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { inertBidi } from "../../format/isolate.ts";
import { holdsHomeFolders } from "../../homeFolders/homeModel.ts";
import { useFolderSaveFlow } from "../../hooks/useFolderSaveFlow.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import {
  useSharedFolderView,
  type SharedFolderView,
} from "../../hooks/useSharedFolderView.ts";
import { serviceUses } from "../../services/folderUses.ts";
import { nfsFolderPending, nfsSession } from "../../services/nfsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { accessModel, rebaseChoices } from "../../sharedFolders/accessModel.ts";
import {
  shareDeleteOf,
  shareDeletes,
  type DeleteWay,
  type ShareDeleteWords,
} from "../../sharedFolders/deleteRun.ts";
import {
  draftEmpty,
  EMPTY_DRAFT,
  folderChanges,
  smbChoiceOf,
  type FolderBase,
  type FolderDraft,
} from "../../sharedFolders/folderDraft.ts";
import {
  FOLDER_SECTIONS,
  folderUse,
  NO_ACCESS_DRAFT,
} from "../../sharedFolders/folderPage.ts";
import {
  breakOf,
  folderAnswer,
  linuxReach,
  nfsWay,
  smbWay,
  whoCanOpen,
  type ReachModel,
} from "../../sharedFolders/folderReach.ts";
import { reachClient } from "../../sharedFolders/nfsReach.ts";
import {
  clearSmbHandover,
  sectionPending,
  sharesSession,
  smbHandedOver,
} from "../../sharedFolders/sharesSession.ts";
import { guestMode, smbOn } from "../../sharedFolders/smbModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { FolderAccessSection } from "../organisms/FolderAccessSection.tsx";
import { FolderDetails } from "../organisms/FolderDetails.tsx";
import { FolderNfsSection } from "../organisms/FolderNfsSection.tsx";
import { FolderSaveBar } from "../organisms/FolderSaveBar.tsx";
import { FolderSmbSection } from "../organisms/FolderSmbSection.tsx";
import { FolderTodoCard } from "../organisms/FolderTodoCard.tsx";
import { RepointDialog } from "../organisms/RepointDialog.tsx";
import { ShareDeleteDialog } from "../organisms/ShareDeleteDialog.tsx";
import { ShareDeleteSection } from "../organisms/ShareDeleteSection.tsx";
import {
  SharedFolderAnswer,
  SharedFolderAside,
  SharedFolderOnThisPage,
} from "../organisms/SharedFolderSummary.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SharedFolderRoutePage() {
  const { folder } = useParams({
    from: "/_signedIn/storage/shared-folders/$folder",
  });
  return <SharedFolderPage address={folder} />;
}

export function SharedFolderPage({ address }: { address: string | null }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("sharedFolders.title")} />;
  }
  // A value that failed the address pattern never reaches a call (UI-4).
  return address === null ? <NotFound /> : <Found address={address} />;
}

function Crumbs({ current }: { current?: string }) {
  const { t } = useTranslation();
  return (
    <Breadcrumbs aria-label={t("app.breadcrumb")}>
      <BreadcrumbItem render={<Link to="/storage/shared-folders" />}>
        {t("sharedFolders.title")}
      </BreadcrumbItem>
      {current === undefined ? null : (
        <BreadcrumbItem current>
          <bdi dir="auto">{inertBidi(current)}</bdi>
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("sharedFolders.title")}</PageTitle>}
      />
      <PageSection>
        <EmptyState
          action={
            <Link to="/storage/shared-folders" className={routerLinkClass}>
              {t("sharedFolder.toList")}
            </Link>
          }
        >
          {t("sharedFolder.notFound")}
        </EmptyState>
      </PageSection>
    </Page>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <Page aria-busy="true">
      <p role="status" className="sr-only">
        {t("sharedFolder.loading")}
      </p>
      <div className="flex flex-col gap-group lg:flex-row lg:justify-between">
        <div aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton className="w-24" />
          <Skeleton shape="block" className="h-8 w-56" />
          <Skeleton className="w-40" />
          <Skeleton className="mt-4 h-6 w-80 max-w-full" />
        </div>
        <Skeleton shape="block" className="h-44 w-full max-w-md rounded-lg" />
      </div>
      <FactListSkeleton rows={3} />
      {["access", "sharing"].map((part) => (
        <div key={part} aria-hidden="true" className="flex flex-col gap-pair">
          <Skeleton shape="block" className="h-6 w-48" />
          <Skeleton className="w-2/3" />
        </div>
      ))}
    </Page>
  );
}

interface Deleted {
  way: DeleteWay;
  /** "Stop here": the folder is removed and its change stays pending. */
  pending: boolean;
  words: ShareDeleteWords;
}

/** 8.5's result, in place of the page's content. */
function DeletedResult({ deleted }: { deleted: Deleted }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { words } = deleted;
  return (
    <Page>
      <PageHeader
        before={<Crumbs />}
        title={<PageTitle>{t("sharedFolders.title")}</PageTitle>}
      />
      <PageSection>
        <JobResult
          result={{
            status: "succeeded",
            statusLabel: t("addStorage.state.succeeded"),
            message: (
              <>
                <span className="block">
                  <Trans
                    i18nKey={
                      deleted.way === "keep"
                        ? "shareDelete.done.keep"
                        : "shareDelete.done.files"
                    }
                    components={{
                      folder: <FolderNameText value={words.folder} />,
                      fs: <FolderNameText value={words.fs} />,
                      path: (
                        <IdentifierText value={inertBidi(words.fullPath)} />
                      ),
                    }}
                  />
                </span>
                {deleted.pending ? (
                  <span className="block">
                    {t("shareDelete.failed.saveBody")}
                  </span>
                ) : null}
              </>
            ),
          }}
          dismissLabel={t("zfsDelete.dismiss")}
          onDismiss={() => void navigate({ to: "/storage/shared-folders" })}
        />
        <p>
          <Link to="/storage/shared-folders" className={routerLinkClass}>
            {t("shareDelete.done.toList")}
          </Link>
        </p>
      </PageSection>
    </Page>
  );
}

/**
 * The page's first draft: empty, or with sharing over SMB turned on as a change when the SMB page's
 * "Share a folder…" handed this folder over (redesign-services 3: in memory, never in the address).
 */
const firstDraft = (handed: boolean): FolderDraft =>
  handed
    ? { ...EMPTY_DRAFT, smb: { ...smbChoiceOf(undefined), shared: true } }
    : EMPTY_DRAFT;

function Found({ address }: { address: string }) {
  const { t } = useTranslation();
  const [handed] = useState(() => smbHandedOver(address));
  const [draft, setDraft] = useState<FolderDraft>(() => firstDraft(handed));
  // The hand-over is taken once: a later visit to the page starts empty.
  useEffect(() => {
    clearSmbHandover();
  }, []);
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  useMemoryStore(shareDeletes);
  // While the page holds changes, nothing reads again on focus (2.1): the reader's work stays.
  const v = useSharedFolderView(address, draftEmpty(draft));

  if (deleted !== null) {
    return <DeletedResult deleted={deleted} />;
  }
  if (v.folders.data === undefined) {
    if (v.folders.isError) {
      return (
        <Page>
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("sharedFolders.title")}</PageTitle>}
          />
          <PageSection>
            <ReadFailed
              error={v.folders.error}
              retrying={v.folders.isFetching}
              onRetry={() => void v.folders.refetch()}
            >
              {t("sharedFolder.loadFailed")}
            </ReadFailed>
          </PageSection>
        </Page>
      );
    }
    return <Loading />;
  }
  const run = shareDeleteOf(address);
  if (v.row === undefined) {
    if (run !== undefined) {
      // The folder is gone from the list while its deletion's run lasts: its dialog stays (8.5).
      return (
        <Page>
          <PageHeader
            before={<Crumbs />}
            title={<PageTitle>{t("sharedFolders.title")}</PageTitle>}
          />
          <ShareDeleteDialog
            open
            onClose={() => undefined}
            uuid={address}
            name={run.words.folder}
            way={run.way}
            onWayChange={() => undefined}
            check={() => Promise.resolve({ kind: "gone" })}
            onDone={(outcome, way, words) => {
              if (outcome === "unknown") {
                void v.refresh();
                return;
              }
              setDeleted({ way, pending: outcome === "pending", words });
            }}
          />
        </Page>
      );
    }
    return <NotFound />;
  }
  return (
    <Sections
      v={v}
      draft={draft}
      setDraft={setDraft}
      onDeleted={setDeleted}
      toSmb={handed}
    />
  );
}

const listRead = <T,>(q: {
  data: { data: T[] } | undefined;
  isError: boolean;
  error: unknown;
}) => ({
  data: q.data?.data,
  failed: q.isError && q.data === undefined,
  error: q.error,
});

/** A read's failure for a section: its error and Try again, or null. */
const failure = (
  qs: readonly {
    data: unknown;
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    refetch: () => Promise<unknown>;
  }[],
) => {
  const failed = qs.find((q) => q.isError && q.data === undefined);
  return failed === undefined
    ? null
    : {
        error: failed.error,
        retrying: qs.some((q) => q.isFetching),
        onRetry: () => {
          for (const q of qs) {
            void q.refetch();
          }
        },
      };
};

function Sections({
  v,
  draft,
  setDraft,
  onDeleted,
  toSmb,
}: {
  v: SharedFolderView;
  draft: FolderDraft;
  setDraft: Dispatch<SetStateAction<FolderDraft>>;
  onDeleted: (deleted: Deleted) => void;
  /** Opened from the SMB page's "Share a folder…": move to the SMB switch once. */
  toSmb: boolean;
}) {
  const { t } = useTranslation();
  const fsWords = useFsWords();
  const memory = useMemoryStore(sharesSession);
  const nfsMemory = useMemoryStore(nfsSession);
  const repointRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const whoRef = useRef<HTMLDivElement>(null);
  const smbSwitchRef = useRef<HTMLElement>(null);
  const guestRef = useRef<HTMLElement>(null);
  const [repointOpen, setRepointOpen] = useState(false);
  const [askRefresh, setAskRefresh] = useState(false);

  const row = v.row;
  const state = v.state;
  // The stored access the rows were changed on: kept while the draft holds changes (0.10).
  const openedOn = draft.access.base?.privileges ?? row?.privileges;
  const users = v.users.data?.data;
  const groups = v.groups.data?.data;
  const model =
    users === undefined || groups === undefined
      ? undefined
      : accessModel(users, groups, openedOn);
  const entries = v.entries;
  const smbOnNow = smbOn(v.smb);
  const nfsOn = v.nfsSettings.data?.enable;
  const folderOk = state?.pill === "ok";
  const base: FolderBase | null =
    row === undefined
      ? null
      : { folder: row, model, share: v.share, entries: entries ?? [] };
  const flow = useFolderSaveFlow({
    folder: row ?? ({ uuid: "", name: "" } as SharedFolder),
    base: base ?? {
      folder: { uuid: "", name: "" } as SharedFolder,
      model: undefined,
      share: undefined,
      entries: [],
    },
    draft,
    setDraft,
    openedOn,
    smbOn: smbOnNow,
    nfsOn,
    hostname: v.system.hostname,
    homeNetwork: v.homeNetwork,
    folderOk,
  });

  // Opened from the SMB page's "Share a folder…": once its switch is drawn, move to it.
  const smbReady = v.shares.data !== undefined && v.settings.data !== undefined;
  const movedToSmbRef = useRef(!toSmb);
  useEffect(() => {
    if (movedToSmbRef.current || !smbReady) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const element = smbSwitchRef.current;
      if (element === null) {
        return;
      }
      movedToSmbRef.current = true;
      element.scrollIntoView?.({ block: "center" });
      element.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [smbReady]);

  if (row === undefined || state === undefined || base === null) {
    return null;
  }
  const changes = folderChanges(base, draft);
  const unsaved = changes.count > 0;
  const edit = (next: (d: FolderDraft) => FolderDraft) => {
    if (flow.flow.kind !== "failed") {
      flow.reset();
    }
    setDraft(next);
  };
  const refresh = () => {
    if (unsaved) {
      setAskRefresh(true);
      return;
    }
    void v.refresh();
  };
  const pending = v.pending;
  const mark = (section: "access" | "sharing" | "description") =>
    sectionPending(memory, row.uuid, section, pending);
  const nfsPending = nfsFolderPending(nfsMemory, row.uuid, pending);
  const shares = listRead(v.shares);
  const holdsHomes = holdsHomeFolders(v.home.data, row.uuid);
  const use = folderUse({
    used: row._used,
    homeFolders: holdsHomes,
    hasShare: v.share !== undefined,
    shares: {
      ready: shares.data !== undefined,
      failed: shares.failed,
      error: shares.error,
    },
    services: serviceUses(row.uuid, v.serviceReads.reads),
  });

  // The answer and the picture follow what is stored, never the draft (3.1).
  const answer = folderAnswer({
    state,
    todo: v.todo,
    share: v.share,
    smb: v.smb,
    privileges: row.privileges,
    model: v.model,
    entries: entries ?? [],
  });
  const free = v.fs === undefined ? null : parseByteCount(v.fs.available);
  const linux = linuxReach(entries ?? []);
  const reach: ReachModel = {
    storage: {
      name: v.fs === undefined ? inertBidi(row.device) : fsWords.nameText(v.fs),
      free: free === null || free < 0 ? null : formatBytes(free),
    },
    folder: inertBidi(row.name),
    smb: smbWay(v.share, v.smb, mark("sharing")),
    nfs: nfsWay(entries?.length ?? 0, nfsOn, nfsPending),
    nfsWho:
      linux?.kind === "network" || linux?.kind === "one"
        ? inertBidi(linux.value)
        : undefined,
    who: v.model === undefined ? null : whoCanOpen(v.model),
    guest:
      v.share !== undefined &&
      v.share.enable &&
      guestMode(v.share.guest) !== "no",
    broken: breakOf(answer),
    accessPending: mark("access"),
  };
  const anyPending =
    mark("access") || mark("sharing") || mark("description") || nfsPending;

  const smbChoice = draft.smb ?? smbChoiceOf(v.share);
  const problems = flow.flow.kind === "problems" ? flow.flow.problems : [];
  const flagged =
    problems.some((p) => p.kind === "nobody") ||
    (flow.flow.kind === "refused" && flow.flow.refusal.kind === "nobody");

  const go = (target: "who" | "guest" | "smb") => {
    const element =
      target === "who"
        ? whoRef.current
        : target === "guest"
          ? (guestRef.current ?? smbSwitchRef.current)
          : smbSwitchRef.current;
    element?.scrollIntoView?.({ block: "center" });
    element?.focus();
  };

  const showCurrent = () => {
    if (
      flow.flow.kind !== "refused" ||
      flow.flow.refusal.kind !== "accessChanged" ||
      model === undefined
    ) {
      return;
    }
    const now = flow.flow.refusal.now;
    const after = accessModel(users ?? [], groups ?? [], now);
    const choices = rebaseChoices(model, after, draft.access.choices);
    flow.reset();
    setDraft((d) => ({
      ...d,
      access:
        Object.keys(choices).length === 0
          ? NO_ACCESS_DRAFT
          : { choices, base: { privileges: now } },
    }));
  };

  const readAt = v.folders.dataUpdatedAt;

  return (
    <Page aria-busy={v.refreshing || undefined} className="pb-section">
      <PageHeader
        before={<Crumbs current={row.name} />}
        title={
          <PageTitle
            documentTitle={t("sharedFolder.docTitle", {
              folder: inertBidi(row.name),
            })}
          >
            <bdi dir="auto" className="[overflow-wrap:anywhere]">
              {inertBidi(row.name)}
            </bdi>
          </PageTitle>
        }
        subtitle={
          <p>
            <Trans
              i18nKey={
                v.fs === undefined
                  ? "sharedFolder.page.subtitleNoFs"
                  : reach.storage.free === null
                    ? "sharedFolder.page.subtitleNoFree"
                    : "sharedFolder.page.subtitle"
              }
              values={{
                type: v.fs === undefined ? "" : fsWords.typeWord(v.fs.type),
                free: reach.storage.free ?? "",
              }}
              components={{
                fs: <FsNameSlot fs={v.fs} fallback={row.device} />,
              }}
            />
            {row.comment === "" ? null : (
              <>
                {" "}
                <bdi dir="auto" className="[overflow-wrap:anywhere]">
                  {inertBidi(row.comment)}
                </bdi>
              </>
            )}
          </p>
        }
        aside={<SharedFolderAside model={reach} />}
      >
        <div ref={headerRef} tabIndex={-1} className="outline-hidden">
          <SharedFolderAnswer
            answer={answer}
            folder={row}
            fs={v.fs}
            pending={anyPending}
            hostname={v.system.hostname}
            readAt={readAt}
            onRefresh={refresh}
            refreshing={v.refreshing}
          />
        </div>
        <SharedFolderOnThisPage />
      </PageHeader>

      {v.todo === null ? null : (
        <FolderTodoCard
          todo={v.todo}
          folder={row}
          fs={v.fs}
          repointRef={repointRef}
          onRepoint={() => setRepointOpen(true)}
          onChooseWho={() => go("who")}
        />
      )}

      <FolderAccessSection
        id={FOLDER_SECTIONS.who}
        folder={row}
        model={model}
        failed={failure([v.users, v.groups])}
        choices={draft.access.choices}
        onChoicesChange={(choices) =>
          edit((d) => ({
            ...d,
            access:
              Object.keys(choices).length === 0
                ? NO_ACCESS_DRAFT
                : {
                    choices,
                    base: d.access.base ?? { privileges: row.privileges },
                  },
          }))
        }
        pending={mark("access")}
        flagged={flagged}
        guests={
          smbChoice.shared && !smbChoice.forget && smbChoice.guest !== "no"
        }
        onGoToGuest={() => go("guest")}
        saving={flow.running}
        focusRef={whoRef}
      />

      <FolderSmbSection
        id={FOLDER_SECTIONS.smb}
        folder={row}
        share={v.share}
        failed={failure([v.shares, v.settings])}
        ready={v.shares.data !== undefined && v.settings.data !== undefined}
        smb={v.smb}
        hostname={v.system.hostname}
        choice={smbChoice}
        changed={changes.smb.length > 0}
        onChoiceChange={(choice) => edit((d) => ({ ...d, smb: choice }))}
        pending={mark("sharing")}
        pendingModules={v.system.pending}
        shareRef={smbSwitchRef}
        guestRef={guestRef}
        nasOnChosen={draft.smbOnOwed}
        onTurnOnForNas={() => edit((d) => ({ ...d, smbOnOwed: true }))}
      />

      <FolderNfsSection
        id={FOLDER_SECTIONS.nfs}
        folder={row}
        folderOk={folderOk}
        entries={entries}
        failed={failure([v.nfsShares, v.nfsSettings])}
        nfsOn={nfsOn}
        versions={v.nfsSettings.data?.versions ?? []}
        hostname={v.system.hostname}
        draft={draft.nfs}
        onDraftChange={(nfs) => edit((d) => ({ ...d, nfs }))}
        homeNetwork={v.homeNetwork}
        problems={problems}
        pending={nfsPending}
        saving={flow.running}
        nasOnChosen={draft.nfsOnOwed}
        onTurnOnForNas={() => edit((d) => ({ ...d, nfsOnOwed: true }))}
      />

      <FolderDetails
        id={FOLDER_SECTIONS.details}
        folder={row}
        fs={v.fs}
        description={draft.description}
        onDescriptionChange={(description) =>
          edit((d) => ({ ...d, description }))
        }
        descriptionPending={mark("description")}
        saving={flow.running}
        use={use}
        onUseRetry={() => {
          void v.shares.refetch();
          void v.serviceReads.refetch();
        }}
      />

      <ShareDeleteSection
        id={FOLDER_SECTIONS.gone}
        folder={row}
        fs={v.fs}
        folders={listRead(v.folders)}
        shares={shares}
        fileSystems={listRead(v.fileSystems)}
        pending={pending}
        homeFolders={holdsHomes}
        services={v.serviceReads.reads}
        recheckServices={v.serviceReads.recheck}
        onRetry={() => void v.refresh()}
        onStopSharing={() => {
          // The switch goes off as a change (7.5); a share turned off in the classic interface goes too.
          edit((d) => ({
            ...d,
            smb: {
              ...(d.smb ?? smbChoiceOf(v.share)),
              shared: false,
              forget: v.share !== undefined && !v.share.enable,
            },
          }));
          requestAnimationFrame(() => go("smb"));
        }}
        onDone={(outcome, way, words) => {
          if (outcome === "unknown") {
            void v.refresh();
            return;
          }
          onDeleted({ way, pending: outcome === "pending", words });
        }}
      />

      <FolderSaveBar
        folder={row.name}
        changes={changes}
        smb={draft.smb}
        clientOf={(entry) => reachClient(entry, v.homeNetwork)}
        flow={flow.flow}
        targets={{
          who: whoRef.current?.id ?? FOLDER_SECTIONS.who,
          smb: FOLDER_SECTIONS.smb,
          nfs: FOLDER_SECTIONS.nfs,
          description: FOLDER_SECTIONS.details,
        }}
        onSave={flow.save}
        onDiscard={() => {
          flow.reset();
          setDraft(EMPTY_DRAFT);
        }}
        onShowCurrent={showCurrent}
      />

      <RepointDialog
        open={repointOpen}
        onOpenChange={setRepointOpen}
        folder={row}
        folders={v.folders.data?.data ?? []}
        fileSystems={v.fileSystems.data?.data}
        share={v.share}
        pending={pending}
        finalFocus={headerRef}
        onSaved={() => void v.refresh()}
      />

      <ConfirmDialog
        open={askRefresh}
        onOpenChange={setAskRefresh}
        title={t("sharedFolder.unsaved.title")}
        description={t("sharedFolder.unsaved.body")}
        cancelLabel={t("sharedFolder.unsaved.keep")}
        confirmLabel={t("sharedFolder.unsaved.refresh")}
        onConfirm={() => {
          setAskRefresh(false);
          flow.reset();
          setDraft(EMPTY_DRAFT);
          void v.refresh();
        }}
      />

      <LeaveGuard
        when={unsaved}
        words={{
          title: t("sharedFolder.unsaved.title"),
          body: t("sharedFolder.unsaved.leaveBody"),
          confirm: t("sharedFolder.unsaved.leave"),
          cancel: t("sharedFolder.unsaved.keep"),
        }}
      />
    </Page>
  );
}

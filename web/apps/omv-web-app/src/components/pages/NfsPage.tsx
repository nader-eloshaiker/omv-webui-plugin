// SPDX-License-Identifier: GPL-3.0-or-later
// Services > NFS (docs/design/redesign-services.md 2 and 4, names per style guide 11.0), for
// administrators: is it on, and which computers can open which shared folders. The header says the
// state once (its status and the one count, a warning line while any computer can open a folder) with
// the cable picture beside it, and holds the switch; the shared folders follow, grouped by folder, with
// "Share a folder…", then the NFS versions as a statement and the link to the classic interface. That
// NFS asks for no password waits behind the title's (i) (owner, 2026-12-10). A normal user who types
// the address gets the "only administrators" page, and nothing is called first.
//
// The switch, each entry's access and Remove, and each entry added from "Share a folder…" are one
// draft, counted by one save bar (ServiceSaveBar): turning NFS off says there what it cuts, and each
// entry change says what it lets in or stops. The writes run in a fixed order, each read-change-write
// (services 0.11): NFS.setSettings with the versions read just before, then NFS.deleteShare,
// NFS.setShare on the entry read with NFS.getShare, and NFS.setShare for each new entry. 0.10's checks
// run before the save and again on fresh reads before the first write. Turning NFS on is refused while
// no NFS version is chosen: the switch is unavailable with its reason. While the page holds changes
// nothing reads again on focus, and leaving asks first.
import type {
  NfsSettings,
  ServiceStatus,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ExternalLink,
  Icon,
  Page,
  PageSection,
  PairStack,
  Skeleton,
  StatementRow,
  TableToolbar,
  useToast,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Network } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { useConnection } from "../../hooks/useNetworkReads.ts";
import { useNfsApi } from "../../hooks/useNfsApi.ts";
import { useNfsSettings, useNfsShares } from "../../hooks/useNfsReads.ts";
import { useNfsWords } from "../../hooks/useNfsWords.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
  type ServiceSaveProblem,
} from "../../hooks/useServiceSaveFlow.ts";
import { useServiceWords } from "../../hooks/useServiceWords.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useShareServices,
  useSharesSystem,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { classifyStored } from "../../services/clientRules.ts";
import {
  changedShareRequest,
  entryClient,
  hasVersions,
  newShareRequest,
  NFS_MODULE,
  nfsState,
  settingsRequest,
  type NfsState,
  type Read,
} from "../../services/nfsModel.ts";
import {
  afterNfsStep,
  anyComputerNames,
  EMPTY_NFS_DRAFT,
  lastOfFolder,
  nextAddedKey,
  nfsDraftEmpty,
  nfsGroups,
  nfsPageChanges,
  nfsPageProblems,
  nfsPageRecheck,
  nfsPageSteps,
  REFUSAL_KEY,
  sharedNames,
  type NfsAddedEntry,
  type NfsPageDraft,
  type NfsPageProblem,
  type NfsPageStep,
} from "../../services/nfsPage.ts";
import {
  nfsFolderPending,
  nfsSession,
  nfsSwitchPending,
  recordNfsSaved,
  recordNfsSwitch,
} from "../../services/nfsSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { homeNetwork } from "../../sharedFolders/homeNetwork.ts";
import { reachClient } from "../../sharedFolders/nfsReach.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { NowNotice } from "../molecules/NowNotice.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ServiceClassicLine } from "../molecules/ServiceClassicLine.tsx";
import { ServiceGoLine } from "../molecules/ServiceGoLine.tsx";
import { ServiceNothingYet } from "../molecules/ServiceNothingYet.tsx";
import type { PictureState } from "../molecules/ServicePicture.tsx";
import { ServiceSwitch } from "../molecules/ServiceSwitch.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import { NfsShareDialog } from "../organisms/NfsShareDialog.tsx";
import { NfsSharesList } from "../organisms/NfsSharesList.tsx";
import { ServiceHeader } from "../organisms/ServiceHeader.tsx";
import { ServiceLoadingPage } from "../organisms/ServiceLoadingPage.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { ServiceUnreadPage } from "../organisms/ServiceUnreadPage.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function NfsPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("nfs.title")} />;
  }
  return <Nfs />;
}

/** The cable picture's state from the service's (1.1); none while it is not known. */
const PICTURE: Partial<Record<NfsState["kind"], PictureState>> = {
  on: "running",
  off: "off",
  down: "notRunning",
  pendingOn: "pending",
};

const quietly = (read: Promise<unknown>) => read.catch(() => undefined);

function Nfs() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<NfsPageDraft>(EMPTY_NFS_DRAFT);
  // While the page holds changes, nothing reads again on focus: the reader's work stays.
  const focus = nfsDraftEmpty(draft);
  const settings = useNfsSettings({ focus });

  if (settings.data === undefined) {
    if (settings.isError) {
      return (
        <ServiceUnreadPage
          title={t("nfs.title")}
          about={t("nfs.about")}
          service="nfs"
          error={settings.error}
          onRetry={() => void settings.refetch()}
          retrying={settings.isFetching}
        >
          {t("nfs.unread")}
        </ServiceUnreadPage>
      );
    }
    return (
      <ServiceLoadingPage
        title={t("nfs.title")}
        service="nfs"
        loading={t("nfs.loading")}
        table={t("nfs.shared.title")}
        columns={3}
      />
    );
  }
  return (
    <NfsView
      stored={settings.data}
      draft={draft}
      setDraft={setDraft}
      focus={focus}
    />
  );
}

/** A step of the save with its line in the bar. */
interface Step {
  id: string;
  label: string;
  step: NfsPageStep;
}

function NfsView({
  stored,
  draft,
  setDraft,
  focus,
}: {
  stored: NfsSettings;
  draft: NfsPageDraft;
  setDraft: (draft: NfsPageDraft | ((d: NfsPageDraft) => NfsPageDraft)) => void;
  focus: boolean;
}) {
  const { t } = useTranslation();
  const nfs = useNfsApi();
  const toast = useToast();
  const words = useServiceWords();
  const nfsWords = useNfsWords();
  const save = useServiceSaveFlow();
  const services = useShareServices({ focus });
  const shares = useNfsShares({ focus });
  const folders = useSharedFoldersAll({ focus });
  const fileSystems = useShareFileSystems({ focus });
  const network = useConnection({ focus });
  const system = useSharesSystem();
  const memory = useMemoryStore(nfsSession);
  const [sharing, setSharing] = useState(false);
  const pending = system.pending ?? [];

  const servicesRead: Read<ServiceStatus[]> = {
    data: services.data?.data,
    failed: services.isError && services.data === undefined,
    error: services.error,
  };
  const state = nfsState(
    { data: stored, failed: false },
    servicesRead,
    pending,
  );
  const shareRows = shares.data?.data;
  const folderRows = folders.data?.data;
  const fsRows = fileSystems.data?.data;
  const foldersFailed = folders.isError && folderRows === undefined;
  const home = homeNetwork(network.connection, network.devices);
  const stable = shareRows ?? [];

  const changes = nfsPageChanges(stored, stable, draft);
  const enable = changes.enable ?? stored.enable;
  const blocked = !stored.enable && !hasVersions(stored);
  const groups =
    shareRows === undefined
      ? undefined
      : nfsGroups(shareRows, folderRows, draft.added);
  const named =
    shareRows === undefined ? [] : sharedNames(shareRows, folderRows);
  const nameOf = (folderUuid: string) =>
    groups?.find((g) => g.folderUuid === folderUuid)?.name ??
    folderRows?.find((f) => f.uuid === folderUuid)?.name ??
    "";
  const whoShort = (client: string) => nfsWords.short(classifyStored(client));

  const edit = (next: (d: NfsPageDraft) => NfsPageDraft) => {
    save.reset();
    setDraft(next);
  };

  // ---- The answer (2.1, 4) ----
  const switchPending = nfsSwitchPending(memory, pending);
  let answer: ReactNode;
  switch (state.kind) {
    case "off":
      answer = (
        <ServiceAnswer
          status="disabled"
          word={t("nfs.state.off")}
          pending={switchPending}
        >
          {named.length === 0
            ? null
            : t("nfs.state.setUp", { count: named.length })}
        </ServiceAnswer>
      );
      break;
    case "pendingOn":
      answer = (
        <ServiceAnswer status="pending" word={t("nfs.state.pendingOn")} />
      );
      break;
    case "down":
      answer = <ServiceAnswer status="critical" word={t("nfs.state.down")} />;
      break;
    case "unread":
      answer = (
        <ServiceAnswer status="unknown" word={t("nfs.state.unknown")}>
          {t("nfs.state.unknownWords")}
        </ServiceAnswer>
      );
      break;
    case "on": {
      const wide =
        shareRows === undefined ? [] : anyComputerNames(shareRows, folderRows);
      answer = (
        <ServiceAnswer
          status="ok"
          word={t("nfs.state.on")}
          pending={switchPending}
          after={
            wide.length === 0 ? null : (
              <ServiceWarnLine>
                {t("nfs.state.any", { list: words.list(wide) })}
              </ServiceWarnLine>
            )
          }
        >
          {shareRows === undefined
            ? null
            : named.length === 0
              ? t("nfs.state.none")
              : t("nfs.state.shared", { count: named.length })}
        </ServiceAnswer>
      );
      break;
    }
    case "loading":
      answer = (
        <p role="status" className="flex items-center gap-3">
          <span className="sr-only">{t("nfs.loading")}</span>
          <Skeleton aria-hidden="true" className="h-6 w-56" />
        </p>
      );
      break;
  }

  // ---- The save (2.4) ----
  const toProblem = (problem: NfsPageProblem): ServiceSaveProblem => {
    switch (problem.kind) {
      case "noVersions":
        return { id: "noVersions", message: t("nfs.save.err.noVersions") };
      case "changed":
        return { id: "changed", message: t("nfs.save.err.changed") };
      case "gone":
        return {
          id: `gone-${problem.key}`,
          message: t("nfs.save.err.gone", {
            folder: isolateName(nameOf(problem.folderUuid)),
          }),
        };
      case "added": {
        const folder = isolateName(nameOf(problem.folderUuid));
        const { refusal } = problem;
        const message =
          refusal.kind === "address"
            ? t("nfs.save.err.address")
            : refusal.kind === "home"
              ? t("nfs.save.err.home")
              : refusal.kind === "duplicate"
                ? t("nfs.save.err.duplicate", {
                    client: isolateName(refusal.client),
                    folder,
                  })
                : t("nfs.save.err.folder", {
                    folder,
                    why: t(REFUSAL_KEY[refusal.refusal]),
                  });
        return { id: `added-${problem.key}`, message };
      }
    }
  };

  const stepLabel = (step: NfsPageStep): string => {
    if (step.kind === "settings") {
      return t("nfs.save.step.settings");
    }
    return t(`nfs.save.step.${step.kind}`, {
      who: whoShort(step.client),
      folder: isolateName(nameOf(step.folderUuid)),
    });
  };

  const writeStep = async (step: NfsPageStep) => {
    switch (step.kind) {
      case "settings": {
        const now = await nfs.settings();
        if (step.enable && !hasVersions(now)) {
          throw new ServiceSaveRefused(toProblem({ kind: "noVersions" }));
        }
        await nfs.setSettings(settingsRequest(now, step.enable));
        recordNfsSwitch();
        await quietly(Promise.all([nfs.settings(), nfs.services()]));
        return;
      }
      case "remove":
        await nfs.deleteShare(step.uuid);
        break;
      case "access": {
        const entry = await nfs.share(step.uuid);
        await nfs.setShare(
          changedShareRequest(entry, { options: step.access }),
        );
        break;
      }
      case "add":
        await nfs.setShare(
          newShareRequest(step.folderUuid, step.client, step.access),
        );
        break;
    }
    recordNfsSaved(step.folderUuid);
    // Read again after the write, so the list shows what is stored now.
    await quietly(nfs.shares());
  };

  const onSave = () => {
    const steps = nfsPageSteps(changes, home);
    let checked = false;
    void save.save<Step>({
      problems: nfsPageProblems({
        changes,
        draft,
        settings: stored,
        shares: stable,
        folders: folderRows,
        homeNetwork: home,
      }).map(toProblem),
      steps: steps.map((step, i) => ({
        id: `${step.kind}-${String(i)}`,
        label: stepLabel(step),
        step,
      })),
      write: async ({ step }) => {
        if (!checked) {
          // 0.10: checked again on what is stored now, just before the first write.
          const [nowFolders, nowShares, nowSettings] = await Promise.all([
            nfs.folders(),
            nfs.shares(),
            nfs.settings(),
          ]);
          const refused = nfsPageRecheck(steps.slice(steps.indexOf(step)), {
            folders: nowFolders,
            shares: nowShares,
            settings: nowSettings,
          });
          if (refused !== null) {
            throw new ServiceSaveRefused(toProblem(refused));
          }
          checked = true;
        }
        await writeStep(step);
        // A written part leaves the draft: "Try again" starts at the write that failed.
        setDraft((d) => afterNfsStep(d, step));
      },
      onSaved: () => {
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  // ---- What the bar says ----
  const parts = [
    changes.enable === undefined
      ? null
      : t(changes.enable ? "nfs.save.on" : "nfs.save.off"),
    changes.count - (changes.enable === undefined ? 0 : 1) > 0
      ? t("nfs.save.shares", {
          count: changes.count - (changes.enable === undefined ? 0 : 1),
        })
      : null,
  ].filter((w): w is string => w !== null);
  const sentence = words.list(parts, { isolate: false });
  const sentenceOf = (client: string) =>
    nfsWords.sentence(classifyStored(client, "any"));
  const cuts: { id: string; text: string }[] = [];
  if (changes.enable === false && named.length > 0) {
    cuts.push(
      { id: "off", text: t("nfs.save.cuts", { list: words.list(named) }) },
      { id: "close", text: t("nfs.save.close") },
    );
  }
  for (const entry of changes.removed) {
    const folder = isolateName(nameOf(entry.sharedfolderref));
    const text = t("nfs.save.remove", {
      who: nfsWords.sentence(entryClient(entry)),
      folder,
    });
    cuts.push({
      id: `remove-${entry.uuid}`,
      text: lastOfFolder(entry, stable, draft)
        ? `${text} ${t("nfs.save.last", { folder })}`
        : text,
    });
  }
  for (const { entry, access } of changes.access) {
    cuts.push({
      id: `access-${entry.uuid}`,
      text: t(`nfs.save.${access}`, {
        who: nfsWords.sentence(entryClient(entry)),
        folder: isolateName(nameOf(entry.sharedfolderref)),
      }),
    });
  }
  for (const entry of changes.added) {
    const client = reachClient(entry, home);
    cuts.push({
      id: `add-${entry.key}`,
      text: t("nfs.save.add", {
        who:
          client === null
            ? t("sharedFolder.page.save.nfsSomeone")
            : sentenceOf(client),
        folder: isolateName(nameOf(entry.folderUuid)),
      }),
    });
  }

  const onAdd = (entry: Omit<NfsAddedEntry, "key">) =>
    edit((d) => ({
      ...d,
      added: [...d.added, { ...entry, key: nextAddedKey(d.added) }],
      // As on a folder's page: a computer let in while NFS is off turns it on, as a change of its own.
      enable:
        !stored.enable && d.enable === null && hasVersions(stored)
          ? true
          : d.enable,
    }));

  const shareButton = (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="primary"
        disabled={foldersFailed || folderRows === undefined}
        focusableWhenDisabled
        aria-describedby={foldersFailed ? "nfs-folders-failed" : undefined}
        onClick={() => {
          if (folderRows !== undefined) {
            setSharing(true);
          }
        }}
      >
        <Icon name="shared-folder" mark="create" size={16} />
        {t("nfs.share.button")}
      </Button>
      {foldersFailed ? (
        <p id="nfs-folders-failed" className="text-sm text-muted-foreground">
          {t("nfs.shared.foldersFailed")}
        </p>
      ) : null}
    </div>
  );
  const fsOf = (folder: SharedFolder) =>
    fsRows === undefined ? undefined : folderFs(folder, fsRows);
  const versions = stored.versions;

  return (
    <Page className="pb-section">
      <ServiceHeader
        title={t("nfs.title")}
        about={t("nfs.about")}
        service="nfs"
        picture={PICTURE[state.kind]}
      >
        {answer}
        <ServiceSwitch
          label={t("nfs.switch")}
          checked={enable}
          changed={changes.enable !== undefined}
          onCheckedChange={(next) =>
            edit((d) => ({
              ...d,
              enable: next === stored.enable ? null : next,
            }))
          }
          unavailable={
            blocked ? (
              <>
                {t("nfs.noVersions")}{" "}
                <ExternalLink
                  href={CLASSIC.nfsSettings}
                  newTabLabel={t("app.newTab")}
                >
                  {t("nfs.noVersionsLink")}
                </ExternalLink>
              </>
            ) : undefined
          }
        />
      </ServiceHeader>

      {state.kind === "down" ? (
        <NowNotice tone="critical" heading={t("nfs.down.title")}>
          <p>
            <Link to="/diagnostics/services/nfs" className={routerLinkClass}>
              {t("nfs.down.open")}
            </Link>
          </p>
        </NowNotice>
      ) : null}

      <PageSection
        heading={t("nfs.shared.title")}
        besideHeading={
          memory.saved.length > 0 && pending.includes(NFS_MODULE) ? (
            <PendingMark />
          ) : null
        }
      >
        {groups === undefined && shares.isError ? (
          <ReadFailed
            error={shares.error}
            onRetry={() => void shares.refetch()}
            retrying={shares.isFetching}
          >
            {t("nfs.shared.loadFailed")}
          </ReadFailed>
        ) : groups === undefined ? (
          <div
            role="status"
            aria-busy="true"
            className="flex max-w-[56rem] flex-col gap-pair"
          >
            <span className="sr-only">{t("app.loading")}</span>
            {[0, 1, 2].map((i) => (
              <Skeleton
                key={i}
                aria-hidden="true"
                shape="block"
                className="h-12 w-full"
              />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <ServiceNothingYet
            title={t("nfs.shared.empty")}
            action={shareButton}
          />
        ) : (
          <PairStack>
            <TableToolbar aria-label={t("nfs.shared.title")}>
              {shareButton}
            </TableToolbar>
            <NfsSharesList
              groups={groups}
              hostname={system.hostname}
              versions={versions}
              foldersFailed={foldersFailed}
              fsOf={fsOf}
              draft={draft}
              onDraftChange={edit}
              homeNetwork={home}
              saving={save.running}
              pendingFolder={(uuid) => nfsFolderPending(memory, uuid, pending)}
            />
          </PairStack>
        )}
        {stored.enable ? (
          <ServiceGoLine icon={<Network className="size-5" />}>
            <Link to="/diagnostics/services/nfs" className={routerLinkClass}>
              {t("nfs.shared.now")}
            </Link>
          </ServiceGoLine>
        ) : null}
      </PageSection>

      <PageSection heading={t("nfs.settings.title")}>
        <div className="flex max-w-3xl flex-col gap-group">
          {versions.length === 0 ? (
            <ServiceWarnLine>{t("nfs.settings.noVersions")}</ServiceWarnLine>
          ) : (
            <StatementRow icon={<Icon name="service-nfs" size={20} />}>
              {t("nfs.settings.versions", {
                versions: words.list(
                  versions.map((v) => `NFSv${v}`),
                  { isolate: false },
                ),
              })}
            </StatementRow>
          )}
        </div>
        <ServiceClassicLine href={CLASSIC.nfsSettings}>
          {t("nfs.settings.classic")}
        </ServiceClassicLine>
      </PageSection>

      <ServiceSaveBar
        count={changes.count}
        words={
          sentence === ""
            ? null
            : `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
        }
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          setDraft(EMPTY_NFS_DRAFT);
        }}
      />

      <NfsShareDialog
        open={sharing}
        onOpenChange={setSharing}
        folders={folderRows}
        fsOf={fsOf}
        shares={stable}
        draft={draft}
        homeNetwork={home}
        onAdd={onAdd}
      />

      <LeaveGuard
        when={changes.count > 0}
        words={{
          title: t("services.unsaved.title"),
          body: t("services.unsaved.leaveBody"),
          confirm: t("services.unsaved.leave"),
          cancel: t("services.unsaved.keep"),
        }}
      />
    </Page>
  );
}

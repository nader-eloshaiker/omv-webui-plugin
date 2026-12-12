// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync server at /services/rsync/server (docs/design/redesign-services.md 2 and 5, names per
// style guide 11.0; phase 5 services design 9 and 10), for administrators: is it on, and which shared
// folders it offers to rsync clients, for whom. The header says the state once (its status and the one
// count, the port it listens on, a warning line per folder that needs no password, and that nothing is
// encrypted) with the cable picture beside it, and holds the switch; the folders offered follow as a
// table with "Offer a folder…", then the link to the classic interface. A normal user who types the
// address gets the "only administrators" page, and nothing is called first (13.1).
//
// The switch is the page's one draft, counted by one save bar (ServiceSaveBar): turning the server off
// says there what it cuts, up to five folders by name (services 9.3's line). Saving is one write,
// read-change-write: Rsyncd.getSettings just before, then Rsyncd.setSettings with `port` and
// `extraoptions` as read and only `enable` changed (0.11). Offering, changing and stopping a folder
// keep their dialogs, which write when their button is pressed: a sign-in holds a password, which
// never waits in a save bar (0.8, UI-6). While the page holds a change nothing reads again on focus,
// and leaving asks first.
//
// Reads: Rsyncd.getSettings, Rsyncd.getModuleList (every sign-in's password replaced by whether it is
// set, by the transport), ShareMgmt.getList, FileSystemMgmt.getList (where a folder is kept, in the
// offer dialog), Services.getStatus and the shell's System.getInformation.
import type {
  RsyncdModuleRow,
  RsyncdSettings,
  ServiceStatus,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  Icon,
  Page,
  PageSection,
  PairStack,
  Skeleton,
  Table,
  TableBody,
  TableSkeletonRows,
  TableToolbar,
  useToast,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { LockOpen } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useRsyncdApi } from "../../hooks/useRsyncdApi.ts";
import {
  useRsyncdModules,
  useRsyncdSettings,
} from "../../hooks/useRsyncdReads.ts";
import { useServiceSaveFlow } from "../../hooks/useServiceSaveFlow.ts";
import { useServiceWords } from "../../hooks/useServiceWords.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useShareServices,
  useSharesSystem,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  rsyncdSettingsRequest,
  rsyncdState,
  type Read,
  type RsyncdState,
} from "../../services/rsyncdModel.ts";
import {
  EMPTY_RSYNCD_DRAFT,
  openWithoutPassword,
  reachableRows,
  rsyncdChanges,
  rsyncdRows,
  type RsyncdDraft,
  type RsyncdRow,
} from "../../services/rsyncdPage.ts";
import {
  moduleRowPending,
  recordSwitchSaved,
  rsyncdSession,
  rsyncdSwitchPending,
} from "../../services/rsyncdSession.ts";
import { useSession } from "../../session/sessionContext.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { NowNotice } from "../molecules/NowNotice.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ServiceClassicLine } from "../molecules/ServiceClassicLine.tsx";
import { ServiceNothingYet } from "../molecules/ServiceNothingYet.tsx";
import type { PictureState } from "../molecules/ServicePicture.tsx";
import { ServiceSwitch } from "../molecules/ServiceSwitch.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import {
  RsyncModuleDialog,
  type ModuleDialogTarget,
} from "../organisms/RsyncModuleDialog.tsx";
import { RsyncModulesTable } from "../organisms/RsyncModulesTable.tsx";
import { RsyncStopOffering } from "../organisms/RsyncStopOffering.tsx";
import { ServiceHeader } from "../organisms/ServiceHeader.tsx";
import { ServiceLoadingPage } from "../organisms/ServiceLoadingPage.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { ServiceUnreadPage } from "../organisms/ServiceUnreadPage.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function RsyncServerPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("rsync.server")} />;
  }
  return <RsyncServer />;
}

/** The cable picture's state from the server's (1.1); none while it is not known. */
const PICTURE: Partial<Record<RsyncdState["kind"], PictureState>> = {
  on: "running",
  off: "off",
  down: "notRunning",
  pendingOn: "pending",
};

function RsyncServer() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<RsyncdDraft>(EMPTY_RSYNCD_DRAFT);
  // While the page holds a change, nothing reads again on focus: the reader's work stays.
  const focus = draft.enable === null;
  const settings = useRsyncdSettings({ focus });

  if (settings.data === undefined) {
    if (settings.isError) {
      return (
        <ServiceUnreadPage
          title={t("rsync.server")}
          about={t("rsyncd.about")}
          service="rsync"
          error={settings.error}
          onRetry={() => void settings.refetch()}
          retrying={settings.isFetching}
        >
          {t("rsyncd.unread")}
        </ServiceUnreadPage>
      );
    }
    return (
      <ServiceLoadingPage
        title={t("rsync.server")}
        service="rsync"
        loading={t("rsyncd.loading")}
        table={t("rsyncd.modules.title")}
        columns={5}
      />
    );
  }
  return (
    <RsyncServerView
      stored={settings.data}
      draft={draft}
      setDraft={setDraft}
      focus={focus}
    />
  );
}

function RsyncServerView({
  stored,
  draft,
  setDraft,
  focus,
}: {
  stored: RsyncdSettings;
  draft: RsyncdDraft;
  setDraft: (draft: RsyncdDraft) => void;
  focus: boolean;
}) {
  const { t } = useTranslation();
  const api = useRsyncdApi();
  const toast = useToast();
  const words = useServiceWords();
  const save = useServiceSaveFlow();
  const services = useShareServices({ focus });
  const modules = useRsyncdModules({ focus });
  const folders = useSharedFoldersAll({ focus });
  const fileSystems = useShareFileSystems({ focus });
  const system = useSharesSystem();
  const memory = useMemoryStore(rsyncdSession);
  const offerRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<ModuleDialogTarget | null>(null);
  const [stopping, setStopping] = useState<RsyncdRow | null>(null);
  const pending = system.pending ?? [];

  const servicesRead: Read<ServiceStatus[]> = {
    data: services.data?.data,
    failed: services.isError && services.data === undefined,
    error: services.error,
  };
  const state = rsyncdState(
    { data: stored, failed: false },
    servicesRead,
    pending,
  );
  const moduleRows: RsyncdModuleRow[] | undefined = modules.data?.data;
  const folderRows = folders.data?.data;
  const fsRows = fileSystems.data?.data;
  const rows =
    moduleRows === undefined ? undefined : rsyncdRows(moduleRows, folderRows);
  const reachable = rows === undefined ? undefined : reachableRows(rows);

  const changes = rsyncdChanges(stored, draft);
  const enable = changes.enable ?? stored.enable;

  // ---- The answer (2.1, 5) ----
  const switchPending = rsyncdSwitchPending(memory, pending);
  const notEncrypted = (
    <ServiceWarnLine plain icon={<LockOpen />}>
      {t("rsyncd.state.notEncrypted")}
    </ServiceWarnLine>
  );
  let answer: ReactNode;
  switch (state.kind) {
    case "off":
      answer = (
        <ServiceAnswer
          status="disabled"
          word={t("rsyncd.state.off")}
          pending={switchPending}
        >
          {reachable === undefined || reachable.length === 0
            ? null
            : t("rsyncd.state.setUp", { count: reachable.length })}
        </ServiceAnswer>
      );
      break;
    case "pendingOn":
      answer = (
        <ServiceAnswer
          status="pending"
          word={t("rsyncd.state.pendingOn")}
          after={notEncrypted}
        />
      );
      break;
    case "down":
      answer = (
        <ServiceAnswer
          status="critical"
          word={t("rsyncd.state.down")}
          after={notEncrypted}
        />
      );
      break;
    case "unread":
      answer = (
        <ServiceAnswer status="unknown" word={t("rsyncd.state.unknown")}>
          {t("rsyncd.state.unknownWords")}
        </ServiceAnswer>
      );
      break;
    case "on":
      answer = (
        <ServiceAnswer
          status="ok"
          word={t("rsyncd.state.on")}
          pending={switchPending}
          after={
            <>
              <p className="text-sm text-muted-foreground tabular-nums">
                {t("rsyncd.state.port", { port: stored.port })}
              </p>
              {openWithoutPassword(rows ?? []).map((r) => (
                <ServiceWarnLine key={r.module.uuid}>
                  <Trans
                    i18nKey="rsyncd.state.open"
                    components={{ folder: <FolderNameText value={r.name} /> }}
                  />
                </ServiceWarnLine>
              ))}
              {notEncrypted}
            </>
          }
        >
          {reachable === undefined
            ? null
            : reachable.length === 0
              ? t("rsyncd.state.none")
              : t("rsyncd.state.offered", { count: reachable.length })}
        </ServiceAnswer>
      );
      break;
    case "loading":
      answer = (
        <p role="status" className="flex items-center gap-3">
          <span className="sr-only">{t("rsyncd.loading")}</span>
          <Skeleton aria-hidden="true" className="h-6 w-56" />
        </p>
      );
      break;
  }

  // ---- The save (2.4) ----
  const onSave = () => {
    const wanted = changes.enable;
    if (wanted === undefined) {
      return;
    }
    void save.save({
      problems: [],
      steps: [{ id: "settings", label: t("rsyncd.save.step") }],
      write: async () => {
        const now = await api.settings();
        await api.setSettings(rsyncdSettingsRequest(now, wanted));
        recordSwitchSaved();
        // Read again after the save, so the page says what is stored now.
        await Promise.all([api.settings(), api.services()]).catch(
          () => undefined,
        );
      },
      onSaved: () => {
        setDraft(EMPTY_RSYNCD_DRAFT);
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const cutNames = (reachable ?? []).map((r) => r.name);
  const cuts =
    changes.enable === false && cutNames.length > 0
      ? [
          {
            id: "off",
            text: t("rsyncd.save.cuts", { list: words.list(cutNames) }),
          },
        ]
      : [];

  const offerButton = (
    <Button
      ref={offerRef}
      variant="primary"
      onClick={() => {
        openerRef.current = offerRef.current;
        setDialog({ kind: "new" });
      }}
    >
      <Icon name="shared-folder" mark="create" size={16} />
      {t("rsyncd.modules.add")}
    </Button>
  );

  return (
    <Page className="pb-section">
      <ServiceHeader
        title={t("rsync.server")}
        about={t("rsyncd.about")}
        service="rsync"
        picture={PICTURE[state.kind]}
      >
        {answer}
        <ServiceSwitch
          label={t("rsyncd.switch")}
          checked={enable}
          changed={changes.enable !== undefined}
          onCheckedChange={(next) => {
            save.reset();
            setDraft({ enable: next === stored.enable ? null : next });
          }}
        />
      </ServiceHeader>

      {state.kind === "down" ? (
        <NowNotice tone="critical" heading={t("rsyncd.down.title")}>
          <p>
            <Link to="/diagnostics/system-logs" className={routerLinkClass}>
              {t("rsyncd.down.open")}
            </Link>
          </p>
        </NowNotice>
      ) : null}

      <PageSection heading={t("rsyncd.modules.title")}>
        {rows === undefined && modules.isError ? (
          <ReadFailed
            error={modules.error}
            onRetry={() => void modules.refetch()}
            retrying={modules.isFetching}
          >
            {t("rsyncd.modules.loadFailed")}
          </ReadFailed>
        ) : rows === undefined ? (
          <Table frameLabel={t("rsyncd.modules.title")} aria-busy="true">
            <TableBody>
              <TableSkeletonRows rows={3} columns={5} />
            </TableBody>
          </Table>
        ) : rows.length === 0 ? (
          <ServiceNothingYet
            title={t("rsyncd.modules.empty")}
            action={offerButton}
          />
        ) : (
          <PairStack>
            <TableToolbar aria-label={t("rsyncd.modules.title")}>
              {offerButton}
            </TableToolbar>
            <RsyncModulesTable
              rows={rows}
              hostname={system.hostname}
              port={stored.port}
              pending={(folderUuid) =>
                moduleRowPending(memory, folderUuid, pending)
              }
              onChange={(row, opener) => {
                openerRef.current = opener;
                setDialog({ kind: "change", row: row.module });
              }}
              onStop={(row, opener) => {
                openerRef.current = opener;
                setStopping(row);
              }}
            />
          </PairStack>
        )}
      </PageSection>

      <PageSection heading={t("rsyncd.settings.title")}>
        <ServiceClassicLine href={CLASSIC.rsyncServerSettings}>
          {t("rsyncd.settings.classic")}
        </ServiceClassicLine>
      </PageSection>

      <ServiceSaveBar
        count={changes.count}
        words={
          changes.enable === undefined
            ? null
            : `${t(changes.enable ? "rsyncd.save.on" : "rsyncd.save.off")}.`
        }
        cuts={cuts}
        flow={save.flow}
        onSave={onSave}
        onDiscard={() => {
          save.reset();
          setDraft(EMPTY_RSYNCD_DRAFT);
        }}
      />

      <RsyncModuleDialog
        target={dialog}
        onClose={() => setDialog(null)}
        folders={folderRows ?? []}
        modules={moduleRows ?? []}
        fsOf={(folder) =>
          fsRows === undefined ? undefined : folderFs(folder, fsRows)
        }
        hostname={system.hostname}
        port={stored.port}
        serverOff={!stored.enable}
        finalFocus={openerRef}
      />
      <RsyncStopOffering
        row={stopping?.module ?? null}
        folder={stopping?.name ?? ""}
        hostname={system.hostname}
        port={stored.port}
        onClose={() => {
          setStopping(null);
          openerRef.current?.focus();
        }}
        onStopped={() => {
          setStopping(null);
          offerRef.current?.focus();
        }}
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

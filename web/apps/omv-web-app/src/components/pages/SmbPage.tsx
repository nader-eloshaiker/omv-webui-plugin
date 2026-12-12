// SPDX-License-Identifier: GPL-3.0-or-later
// Services > SMB (docs/design/redesign-services.md 2 and 3, names per style guide 11.0), for
// administrators: is it on, and which shared folders it shares. The header says the state once (its
// status and the one count, a warning line per folder open to guests) with the cable picture beside
// it, and holds the switch; the shared folders follow as a table with "Share a folder…", then the
// workgroup as a settings row and the link to the classic interface. A normal user who types the
// address gets the "only administrators" page, and nothing is called first.
//
// The switch and the workgroup are one draft, counted by one save bar (ServiceSaveBar): turning SMB
// off says there what it cuts, up to five folders by name. Saving is one write, read-change-write:
// SMB.getSettings just before, then SMB.setSettings with that whole reply and only `enable` and
// `workgroup` changed (services 0.11). Turning it on is refused while the NAS's name is longer than 15
// characters (shares 4.4): the switch is unavailable with its reason, and the save reads the name
// again. While the page holds changes nothing reads again on focus, and leaving asks first.
import type {
  ServiceStatus,
  SmbSettings,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ExternalLink,
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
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
import { MonitorSmartphone } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
} from "../../hooks/useServiceSaveFlow.ts";
import { useServiceWords } from "../../hooks/useServiceWords.ts";
import { useSharesApi } from "../../hooks/useSharesApi.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useShareServices,
  useSharesSystem,
  useSmbSettings,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "../../hooks/useSharesReads.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import {
  EMPTY_SMB_DRAFT,
  notSharedFolders,
  openRows,
  smbChanges,
  smbProblems,
  smbRows,
  smbSaveRequest,
  type SmbDraft,
  type SmbProblem,
} from "../../services/smbPage.ts";
import { useSession } from "../../session/sessionContext.ts";
import { peopleIndex } from "../../sharedFolders/accessModel.ts";
import { folderFs } from "../../sharedFolders/shareActions.ts";
import {
  recordSmbSaved,
  recordWorkgroupSaved,
  sharesSession,
  smbSwitchPending,
} from "../../sharedFolders/sharesSession.ts";
import {
  guestMode,
  hostRule,
  smbOn,
  smbState,
  workgroupValid,
  type Read,
  type SmbState,
} from "../../sharedFolders/smbModel.ts";
import { reachOf, whoCanOpen } from "../../sharedFolders/table.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { LeaveGuard } from "../molecules/LeaveGuard.tsx";
import { NowNotice } from "../molecules/NowNotice.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ServiceAnswer } from "../molecules/ServiceAnswer.tsx";
import { ServiceClassicLine } from "../molecules/ServiceClassicLine.tsx";
import { ServiceGoLine } from "../molecules/ServiceGoLine.tsx";
import { ServiceNothingYet } from "../molecules/ServiceNothingYet.tsx";
import type { PictureState } from "../molecules/ServicePicture.tsx";
import { ServiceSettingRow } from "../molecules/ServiceSettingRow.tsx";
import { ServiceSwitch } from "../molecules/ServiceSwitch.tsx";
import { ServiceWarnLine } from "../molecules/ServiceWarnLine.tsx";
import { ServiceHeader } from "../organisms/ServiceHeader.tsx";
import { ServiceLoadingPage } from "../organisms/ServiceLoadingPage.tsx";
import { ServiceSaveBar } from "../organisms/ServiceSaveBar.tsx";
import { ServiceUnreadPage } from "../organisms/ServiceUnreadPage.tsx";
import { SmbShareDialog } from "../organisms/SmbShareDialog.tsx";
import { SmbSharesTable } from "../organisms/SmbSharesTable.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";

export function SmbPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("smb.title")} />;
  }
  return <Smb />;
}

/** The cable picture's state from the service's (1.1); none while it is not known. */
const PICTURE: Partial<Record<SmbState["kind"], PictureState>> = {
  on: "running",
  off: "off",
  down: "notRunning",
  pendingOn: "pending",
};

function Smb() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SmbDraft>(EMPTY_SMB_DRAFT);
  // While the page holds changes, nothing reads again on focus: the reader's work stays.
  const focus = draft.enable === null && draft.workgroup === null;
  const settings = useSmbSettings({ focus });

  if (settings.data === undefined) {
    if (settings.isError) {
      return (
        <ServiceUnreadPage
          title={t("smb.title")}
          about={t("smb.about")}
          service="smb"
          error={settings.error}
          onRetry={() => void settings.refetch()}
          retrying={settings.isFetching}
        >
          {t("smb.unread")}
        </ServiceUnreadPage>
      );
    }
    return (
      <ServiceLoadingPage
        title={t("smb.title")}
        service="smb"
        loading={t("smb.loading")}
        table={t("smb.shared.title")}
        columns={4}
      />
    );
  }
  return (
    <SmbView
      stored={settings.data}
      draft={draft}
      setDraft={setDraft}
      focus={focus}
    />
  );
}

function SmbView({
  stored,
  draft,
  setDraft,
  focus,
}: {
  stored: SmbSettings;
  draft: SmbDraft;
  setDraft: (draft: SmbDraft | ((d: SmbDraft) => SmbDraft)) => void;
  focus: boolean;
}) {
  const { t } = useTranslation();
  const api = useSharesApi();
  const toast = useToast();
  const words = useServiceWords();
  const save = useServiceSaveFlow();
  const services = useShareServices({ focus });
  const shares = useSmbShares({ focus });
  const folders = useSharedFoldersAll({ focus });
  const fileSystems = useShareFileSystems({ focus });
  const users = useUserAccounts({ focus });
  const groups = useUserGroups({ focus });
  const system = useSharesSystem();
  const memory = useMemoryStore(sharesSession);
  const [sharing, setSharing] = useState(false);
  const [checked, setChecked] = useState(false);
  const workgroupId = useId();
  const pending = system.pending ?? [];

  const servicesRead: Read<ServiceStatus[]> = {
    data: services.data?.data,
    failed: services.isError && services.data === undefined,
    error: services.error,
  };
  const state = smbState(
    { data: stored, failed: false },
    servicesRead,
    pending,
  );
  const shareRows = shares.data?.data;
  const folderRows = folders.data?.data;
  const fsRows = fileSystems.data?.data;
  const rows =
    shareRows === undefined ? undefined : smbRows(shareRows, folderRows);
  const open = rows === undefined ? undefined : openRows(rows);
  const people =
    users.data !== undefined && groups.data !== undefined
      ? peopleIndex(users.data.data, groups.data.data)
      : (users.isError && users.data === undefined) ||
          (groups.isError && groups.data === undefined)
        ? ("failed" as const)
        : ("loading" as const);
  const sharesRead = {
    data: shareRows,
    failed: shares.isError && shareRows === undefined,
  };
  const on = smbOn(state);

  const changes = smbChanges(stored, draft);
  const enable = changes.enable ?? stored.enable;
  const workgroup = draft.workgroup ?? stored.workgroup ?? "";
  const workgroupBad = !workgroupValid(workgroup);
  const host = system.hostname === undefined ? null : hostRule(system.hostname);
  const blocked = !stored.enable && host !== null && !host.ok;

  const edit = (next: (d: SmbDraft) => SmbDraft) => {
    save.reset();
    setDraft(next);
  };

  // ---- The answer (2.1, 3) ----
  const switchPending = smbSwitchPending(memory, pending);
  let answer: ReactNode;
  switch (state.kind) {
    case "off":
      answer = (
        <ServiceAnswer
          status="disabled"
          word={t("smb.state.off")}
          pending={switchPending}
        >
          {open === undefined || open.length === 0
            ? null
            : t("smb.state.setUp", { count: open.length })}
        </ServiceAnswer>
      );
      break;
    case "pendingOn":
      answer = (
        <ServiceAnswer status="pending" word={t("smb.state.pendingOn")} />
      );
      break;
    case "down":
      answer = <ServiceAnswer status="critical" word={t("smb.state.down")} />;
      break;
    case "unread":
      answer = (
        <ServiceAnswer status="unknown" word={t("smb.state.unknown")}>
          {t("smb.state.unknownWords")}
        </ServiceAnswer>
      );
      break;
    case "on":
      answer = (
        <ServiceAnswer
          status="ok"
          word={t("smb.state.on")}
          pending={switchPending}
          after={(open ?? [])
            .filter((r) => guestMode(r.share.guest) !== "no")
            .map((r) => (
              <ServiceWarnLine key={r.share.uuid}>
                <Trans
                  i18nKey="smb.state.guests"
                  components={{ folder: <FolderNameText value={r.name} /> }}
                />
              </ServiceWarnLine>
            ))}
        >
          {open === undefined
            ? null
            : open.length === 0
              ? t("smb.state.none")
              : t("smb.state.shared", { count: open.length })}
        </ServiceAnswer>
      );
      break;
    case "loading":
      answer = (
        <p role="status" className="flex items-center gap-3">
          <span className="sr-only">{t("smb.loading")}</span>
          <Skeleton aria-hidden="true" className="h-6 w-56" />
        </p>
      );
      break;
  }

  // ---- The save (2.4) ----
  const toProblem = (problem: SmbProblem) =>
    problem.kind === "workgroup"
      ? {
          id: "workgroup",
          message: t("smb.settings.workgroupErr"),
          fieldId: workgroupId,
        }
      : {
          id: "hostTooLong",
          message: <HostTooLong host={problem.host} length={problem.length} />,
        };

  const onSave = () => {
    setChecked(true);
    const wanted = { enable: changes.enable, workgroup: changes.workgroup };
    void save.save({
      problems: smbProblems(wanted, system.hostname).map(toProblem),
      steps: [{ id: "settings", label: t("smb.save.step") }],
      write: async () => {
        const now = await api.settings();
        if (wanted.enable === true) {
          // The name is read again: it can have changed in the classic interface.
          const [refused] = smbProblems({ enable: true }, await api.hostname());
          if (refused !== undefined) {
            throw new ServiceSaveRefused(toProblem(refused));
          }
        }
        await api.setSmbSettings(smbSaveRequest(now, wanted));
        if (wanted.enable !== undefined) {
          recordSmbSaved();
        }
        if (wanted.workgroup !== undefined) {
          recordWorkgroupSaved();
        }
        // Read again after the save, so the page says what is stored now.
        await Promise.all([api.settings(), api.services()]).catch(
          () => undefined,
        );
      },
      onSaved: () => {
        setDraft(EMPTY_SMB_DRAFT);
        setChecked(false);
        toast.show({ title: t("services.save.saved") });
      },
    });
  };

  const changeWords = [
    changes.enable === undefined
      ? null
      : t(changes.enable ? "smb.save.on" : "smb.save.off"),
    changes.workgroup === undefined ? null : t("smb.save.workgroup"),
  ].filter((w): w is string => w !== null);
  const sentence = words.list(changeWords, { isolate: false });
  const cutNames = (open ?? []).map((r) => r.name);
  const cuts =
    changes.enable === false && cutNames.length > 0
      ? [
          {
            id: "off",
            text: t("smb.save.cuts", { list: words.list(cutNames) }),
          },
        ]
      : [];

  const shareButton = (
    <Button variant="primary" onClick={() => setSharing(true)}>
      <Icon name="shared-folder" mark="create" size={16} />
      {t("smb.share.button")}
    </Button>
  );
  const fsOf = (folder: Parameters<typeof folderFs>[0]) =>
    fsRows === undefined ? undefined : folderFs(folder, fsRows);

  return (
    <Page className="pb-section">
      <ServiceHeader
        title={t("smb.title")}
        about={t("smb.about")}
        service="smb"
        picture={PICTURE[state.kind]}
      >
        {answer}
        <ServiceSwitch
          label={t("smb.switch")}
          checked={enable}
          changed={changes.enable !== undefined}
          onCheckedChange={(next) =>
            edit((d) => ({
              ...d,
              enable: next === stored.enable ? null : next,
            }))
          }
          unavailable={
            blocked && host !== null ? (
              <HostTooLong host={host.host} length={host.length} />
            ) : undefined
          }
        />
      </ServiceHeader>

      {state.kind === "down" ? (
        <NowNotice tone="critical" heading={t("smb.down.title")}>
          <p>
            <Link to="/diagnostics/services/smb" className={routerLinkClass}>
              {t("smb.down.open")}
            </Link>
          </p>
        </NowNotice>
      ) : null}

      <PageSection heading={t("smb.shared.title")}>
        {rows === undefined && shares.isError ? (
          <ReadFailed
            error={shares.error}
            onRetry={() => void shares.refetch()}
            retrying={shares.isFetching}
          >
            {t("smb.shared.loadFailed")}
          </ReadFailed>
        ) : rows === undefined ? (
          <Table frameLabel={t("smb.shared.title")} aria-busy="true">
            <TableBody>
              <TableSkeletonRows rows={3} columns={4} />
            </TableBody>
          </Table>
        ) : rows.length === 0 ? (
          <ServiceNothingYet
            title={t("smb.shared.empty")}
            action={shareButton}
          />
        ) : (
          <PairStack>
            <TableToolbar aria-label={t("smb.shared.title")}>
              {shareButton}
            </TableToolbar>
            <SmbSharesTable
              rows={rows}
              hostname={system.hostname}
              fsOf={fsOf}
              whoOf={(folder) =>
                whoCanOpen(
                  folder,
                  reachOf(
                    folder.uuid,
                    sharesRead,
                    { data: [], failed: false },
                    on,
                  ),
                  people,
                )
              }
            />
          </PairStack>
        )}
        {stored.enable ? (
          <ServiceGoLine icon={<MonitorSmartphone className="size-5" />}>
            <Link to="/diagnostics/services/smb" className={routerLinkClass}>
              {t("smb.shared.connected")}
            </Link>
          </ServiceGoLine>
        ) : null}
      </PageSection>

      <PageSection
        heading={t("smb.settings.title")}
        besideHeading={
          memory.workgroupSaved && pending.includes("samba") ? (
            <PendingMark />
          ) : null
        }
      >
        <div className="flex max-w-3xl flex-col">
          <ServiceSettingRow
            label={t("smb.settings.workgroup")}
            about={t("smb.settings.workgroupAbout")}
          >
            <Field invalid={checked && workgroupBad ? true : undefined}>
              <FieldLabel className="sr-only">
                {t("smb.settings.workgroup")}
              </FieldLabel>
              <FieldControl
                id={workgroupId}
                width="name"
                value={workgroup}
                readOnly={save.running}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onChange={(event) => {
                  const value = event.target.value;
                  edit((d) => ({
                    ...d,
                    workgroup:
                      value === (stored.workgroup ?? "") ? null : value,
                  }));
                }}
                onBlur={() => setChecked(true)}
              />
              {checked && workgroupBad ? (
                <FieldError>{t("smb.settings.workgroupErr")}</FieldError>
              ) : null}
            </Field>
          </ServiceSettingRow>
        </div>
        <ServiceClassicLine href={CLASSIC.smbSettings}>
          {t("smb.settings.classic")}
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
          setChecked(false);
          setDraft(EMPTY_SMB_DRAFT);
        }}
      />

      <SmbShareDialog
        open={sharing}
        onOpenChange={setSharing}
        folders={
          folderRows === undefined || shareRows === undefined
            ? undefined
            : notSharedFolders(folderRows, shareRows)
        }
        fsOf={fsOf}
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

/** The name rule's sentence (shares 4.4), with its link to Network in the classic interface. */
function HostTooLong({ host, length }: { host: string; length: number }) {
  const { t } = useTranslation();
  return (
    <>
      <Trans
        i18nKey="folderSmb.form.hostTooLong"
        values={{ count: length }}
        components={{ host: <IdentifierText value={inertBidi(host)} /> }}
      />{" "}
      <ExternalLink href={CLASSIC.networkGeneral} newTabLabel={t("app.newTab")}>
        {t("folderSmb.form.hostLink")}
      </ExternalLink>
    </>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Why a shared folder cannot be deleted now, in words (phase 5 shares design 8.1, 0.9; P15): each
// blocker with what to do about it, where there is something this interface can do. A blocker this
// interface does not manage (an add-on) names it with no classic link. An NFS entry, the rsync server
// folder and a copy job each say what to do here (phase 5 services design 2.7).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import { Button, ServerMessage } from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useJobWords } from "../../hooks/useJobWords.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { fsPage } from "../../sharedFolders/folderPage.ts";
import { displayPath } from "../../sharedFolders/nameRules.ts";
import type { DeleteBlocker } from "../../sharedFolders/shareActions.ts";
import { shownFsName } from "../../sharedFolders/shownNames.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { FolderFsName } from "../molecules/FolderFsName.tsx";

export function ShareDeleteBlockers({
  blockers,
  folder,
  onRetry,
  onStopSharing,
  fromList = false,
}: {
  blockers: readonly DeleteBlocker[];
  folder: SharedFolder;
  /** "Try again" after a failed read. */
  onRetry?: () => void;
  /** "Stop sharing…", in place (4.5). */
  onStopSharing?: () => void;
  /**
   * Shown from the Shared folders list (redesign-shares 2): the SMB refusal says where sharing is
   * turned off, and links to the folder's sharing, in place of "above".
   */
  fromList?: boolean;
}) {
  const { t } = useTranslation();
  const { rowName } = useJobWords();
  const words = useFsWords();
  const fsSlot = (fs: ConfiguredFilesystem | undefined) => (
    <FsNameSlot fs={fs} fallback={folder.device} />
  );
  return (
    <ul className="flex flex-col gap-2">
      {blockers.map((b) => {
        switch (b.kind) {
          case "smb":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>{t("shareDelete.blocked.smb")}</span>
                <span>
                  {t(
                    fromList
                      ? "shareDelete.blocked.smbDoList"
                      : "shareDelete.blocked.smbDo",
                  )}
                </span>
                {fromList && isFolderAddress(folder.uuid) ? (
                  <Link
                    to="/storage/shared-folders/$folder"
                    params={{ folder: folder.uuid }}
                    hash="sharing"
                    className={routerLinkClass}
                  >
                    {t("shareDelete.blocked.smbOpen", {
                      folder: inertBidi(folder.name),
                    })}
                  </Link>
                ) : null}
                {onStopSharing === undefined ? null : (
                  <Button variant="neutral" size="sm" onClick={onStopSharing}>
                    {t("sharedFolder.page.gone.turnOff")}
                  </Button>
                )}
              </li>
            );
          case "nfs":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>{t("folderDelete.blocker.nfs")}</span>
                <span>{t("folderDelete.fix.nfs")}</span>
              </li>
            );
          case "rsyncModule":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>
                  <Trans
                    i18nKey="folderDelete.blocker.rsyncModule"
                    components={{
                      name: <IdentifierText value={inertBidi(b.module.name)} />,
                    }}
                  />
                </span>
                <Link to="/services/rsync/server" className={routerLinkClass}>
                  {t("folderDelete.fix.rsyncModule")}
                </Link>
              </li>
            );
          case "job": {
            const name = rowName(b.job);
            return (
              <li
                key={`job-${b.job.uuid}-${b.into ? "to" : "from"}`}
                className="flex flex-col items-start gap-1"
              >
                <span>
                  <Trans
                    i18nKey={
                      b.into
                        ? "folderDelete.blocker.jobTo"
                        : "folderDelete.blocker.jobFrom"
                    }
                    components={{ job: <FolderNameText value={name} /> }}
                  />
                </span>
                <Link
                  to="/services/rsync/jobs/$job"
                  params={{ job: b.job.uuid }}
                  aria-label={t("usedBy.openJobLabel", {
                    job: inertBidi(name),
                  })}
                  className={routerLinkClass}
                >
                  {t("folderDelete.fix.job")}
                </Link>
              </li>
            );
          }
          case "other":
            return <li key={b.kind}>{t("usedBy.addOn")}</li>;
          case "homeFolders":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>{t("shareDelete.blocked.homeFolders")}</span>
                <Link to="/usermgmt/settings" className={routerLinkClass}>
                  {t("shareDelete.blocked.homeFoldersLink")}
                </Link>
              </li>
            );
          case "unread":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-2">
                <span>{t("shareDelete.blocked.unread")}</span>
                {isRpcError(b.error) ? (
                  <ServerMessage label={t("app.serverMessage")}>
                    {b.error.message}
                  </ServerMessage>
                ) : null}
                {onRetry === undefined ? null : (
                  <Button variant="neutral" size="sm" onClick={onRetry}>
                    {t("common.tryAgain")}
                  </Button>
                )}
              </li>
            );
          case "loading":
            return (
              <li key={b.kind} className="text-muted-foreground">
                {t("shareDelete.checking")}
              </li>
            );
          case "running":
            return (
              <li key={b.kind}>
                {t("shareDelete.blocked.running", {
                  action: t(`shares.action.${b.action}`),
                })}
              </li>
            );
          case "notOk":
            return <li key={b.kind}>{t("shareDelete.blocked.notOk")}</li>;
          case "fsNotMounted":
            return (
              <li key={b.kind}>
                <Trans
                  i18nKey="shareDelete.blocked.fsNotMounted"
                  components={{ fs: fsSlot(b.fs) }}
                />
              </li>
            );
          case "whole":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>
                  <Trans
                    i18nKey="shareDelete.blocked.whole"
                    components={{ fs: fsSlot(b.fs) }}
                  />
                </span>
                <span>{t("shareDelete.blocked.wholeDo")}</span>
                {b.fs !== undefined && fsPage(b.fs) !== null ? (
                  <FolderFsName fs={b.fs}>
                    {t("sharedFolder.todo.openFs", {
                      fs: words.nameOf(shownFsName(b.fs)),
                    })}
                  </FolderFsName>
                ) : null}
              </li>
            );
          case "inside":
            return (
              <li key={b.kind} className="flex flex-col items-start gap-1">
                <span>
                  <Trans
                    i18nKey="shareDelete.blocked.inside"
                    components={{
                      other: <FolderNameText value={b.other.name} />,
                      path: (
                        <IdentifierText
                          value={inertBidi(displayPath(b.other.reldirpath))}
                        />
                      ),
                    }}
                  />
                </span>
                <Link
                  to="/storage/shared-folders/$folder"
                  params={{ folder: b.other.uuid }}
                  className={routerLinkClass}
                >
                  {t("shareDelete.blocked.insideDo", {
                    other: inertBidi(b.other.name),
                  })}
                </Link>
              </li>
            );
          case "system":
            return <li key={b.kind}>{t("shareDelete.blocked.system")}</li>;
        }
      })}
    </ul>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// "Remove or delete", last on its page after a rule (redesign-shares 3.8; phase 5 shares design 8.1,
// 8.2; 0.7, 0.9; P13, P15): two rows, each an icon, a title, one sentence and its neutral button,
// "Remove…" and "Delete…" (the destructive form is only on the dialog's confirm button), each unavailable (aria-disabled, still focusable) with
// its blockers in words beside it, from the page's reads, failing closed. Pressing one opens the dialog,
// which reads ShareMgmt.getList, SMB.getShareList, FileSystemMgmt.getList and the pending modules again
// before it shows anything (8.2), and the home-folder setting (phase 5 users design 13.1): the folder
// that holds them is refused with "Turn home folders off first.". The folder's NFS entries, the rsync
// server folder that offers it and the copy jobs that use it refuse it too, each named with what to do
// (phase 5 services design 2.7), and the check reads those three lists again.
import type {
  ConfiguredFilesystem,
  SharedFolder,
  SmbShareRow,
} from "@omv-webui/react-api-omv/generated";
import { Button, PageSection } from "@omv-webui/react-ui-components";
import { Trash2, Unlink } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useShareDeleteCheck } from "../../hooks/useShareDeleteCheck.tsx";
import type { ServiceReads } from "../../services/folderUses.ts";
import {
  isShareDeleting,
  shareDeleteOf,
  shareDeletes,
  type DeleteWay,
  type ShareDeleteWords,
} from "../../sharedFolders/deleteRun.ts";
import {
  deleteBlockers,
  type ListRead,
} from "../../sharedFolders/shareActions.ts";
import { runningOn, sharesSession } from "../../sharedFolders/sharesSession.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { ShareDeleteBlockers } from "./ShareDeleteBlockers.tsx";
import {
  ShareDeleteDialog,
  type ShareDeleteCheck,
  type ShareDeleteOutcome,
} from "./ShareDeleteDialog.tsx";

export function ShareDeleteSection({
  id,
  folder,
  fs,
  folders,
  shares,
  fileSystems,
  pending,
  homeFolders = false,
  services,
  recheckServices,
  onRetry,
  onStopSharing,
  onDone,
}: {
  id?: string;
  folder: SharedFolder;
  /** The folder's file system, for the rows' sentences. */
  fs: ConfiguredFilesystem | undefined;
  folders: ListRead<SharedFolder>;
  shares: ListRead<SmbShareRow>;
  fileSystems: ListRead<ConfiguredFilesystem>;
  pending: readonly string[];
  /** It holds the home folders now, as the page read the setting. */
  homeFolders?: boolean;
  /** The NFS entries, rsync server folders and copy jobs, as the page read them (2.7). */
  services?: ServiceReads;
  /** Reads those three again, for the check before the dialog. */
  recheckServices?: () => Promise<ServiceReads>;
  onRetry: () => void;
  /** Turns the Windows and Mac switch off in the section above (redesign-shares 3.8, 7.5). */
  onStopSharing: () => void;
  onDone: (
    outcome: ShareDeleteOutcome,
    way: DeleteWay,
    words: ShareDeleteWords,
  ) => void;
}) {
  const { t } = useTranslation();
  const checkDelete = useShareDeleteCheck();
  useMemoryStore(shareDeletes);
  useMemoryStore(sharesSession);
  const keepRef = useRef<HTMLButtonElement>(null);
  const filesRef = useRef<HTMLButtonElement>(null);
  const keepId = useId();
  const filesId = useId();
  const [open, setOpen] = useState(false);
  const [way, setWay] = useState<DeleteWay>("keep");
  const run = shareDeleteOf(folder.uuid);
  const deleting = isShareDeleting(run) || run !== undefined;
  const running = runningOn(folder.uuid);

  const blockers = deleteBlockers({
    folder,
    folders,
    shares,
    fileSystems,
    running: deleting ? null : running,
    pending,
    homeFolders,
    services,
  });
  // The files-only blockers: the shared ones are said once, beside the first button.
  const filesOnly = blockers.files.filter(
    (b) => !blockers.keep.some((k) => k.kind === b.kind),
  );
  const keepBlocked = !deleting && blockers.keep.length > 0;
  const filesBlocked = !deleting && blockers.files.length > 0;

  const check = (forWay: DeleteWay): Promise<ShareDeleteCheck> =>
    checkDelete(folder, forWay, {
      recheckServices,
      onStopSharing: () => {
        setOpen(false);
        onStopSharing();
      },
    });

  const openWith = (next: DeleteWay) => {
    setWay(next);
    setOpen(true);
  };

  const fsSlot = { fs: <FsNameSlot fs={fs} fallback={folder.device} /> };
  const folderSlot = { folder: <FolderNameText value={folder.name} /> };
  return (
    <PageSection
      id={id}
      heading={t("sharedFolder.page.gone.title")}
      icon={<Trash2 />}
      className="border-t border-border pt-6"
    >
      <div className="flex max-w-[44rem] flex-col">
        <GoneRow
          icon={<Unlink aria-hidden="true" className="size-5" />}
          title={t("sharedFolder.page.gone.keepTitle")}
          line={
            <Trans
              i18nKey="sharedFolder.page.gone.keepLine"
              components={fsSlot}
            />
          }
          blockedId={keepId}
          blocked={
            keepBlocked ? (
              <ShareDeleteBlockers
                blockers={blockers.keep}
                folder={folder}
                onRetry={onRetry}
                onStopSharing={onStopSharing}
              />
            ) : null
          }
          button={
            <Button
              ref={keepRef}
              variant="neutral"
              disabled={keepBlocked}
              focusableWhenDisabled
              aria-describedby={keepBlocked ? keepId : undefined}
              onClick={
                keepBlocked ? undefined : () => openWith(run?.way ?? "keep")
              }
            >
              {t("sharedFolder.page.gone.keepButton")}
            </Button>
          }
        />
        <GoneRow
          warn
          icon={<Trash2 aria-hidden="true" className="size-5" />}
          title={t("sharedFolder.page.gone.filesTitle")}
          line={
            <Trans
              i18nKey="sharedFolder.page.gone.filesLine"
              components={{ ...fsSlot, ...folderSlot }}
            />
          }
          blockedId={filesId}
          blocked={
            filesBlocked && filesOnly.length > 0 ? (
              <ShareDeleteBlockers
                blockers={filesOnly}
                folder={folder}
                onRetry={onRetry}
              />
            ) : null
          }
          button={
            <Button
              ref={filesRef}
              variant="neutral"
              disabled={filesBlocked}
              focusableWhenDisabled
              aria-describedby={
                filesBlocked
                  ? [
                      keepBlocked ? keepId : null,
                      filesOnly.length > 0 ? filesId : null,
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  : undefined
              }
              onClick={
                filesBlocked ? undefined : () => openWith(run?.way ?? "files")
              }
            >
              {t("sharedFolder.page.gone.filesButton")}
            </Button>
          }
        />
      </div>
      <ShareDeleteDialog
        open={open}
        onClose={() => setOpen(false)}
        uuid={folder.uuid}
        name={folder.name}
        way={way}
        onWayChange={setWay}
        check={check}
        openerRef={way === "keep" ? keepRef : filesRef}
        onDone={(outcome, doneWay, words) => {
          setOpen(false);
          onDone(outcome, doneWay, words);
        }}
      />
    </PageSection>
  );
}

/** One way to delete it (redesign-shares 3.8): an icon, a title, one sentence, its button. */
function GoneRow({
  icon,
  title,
  line,
  blocked,
  blockedId,
  button,
  warn = false,
}: {
  icon: ReactNode;
  title: string;
  line: ReactNode;
  blocked: ReactNode;
  blockedId: string;
  button: ReactNode;
  warn?: boolean;
}) {
  return (
    <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2 border-t border-border py-3.5 first:border-t-0 first:pt-0 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center">
      <span
        className={`grid size-9 place-items-center rounded-md bg-muted-strong ${warn ? "text-warning-stroke" : "text-muted-foreground"}`}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        <p className="text-sm text-muted-foreground">{line}</p>
        {blocked === null ? null : (
          <div id={blockedId} className="mt-1 text-sm text-foreground">
            {blocked}
          </div>
        )}
      </div>
      <div className="col-start-2 sm:col-start-3">{button}</div>
    </div>
  );
}

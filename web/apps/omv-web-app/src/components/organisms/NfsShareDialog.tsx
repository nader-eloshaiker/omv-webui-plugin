// SPDX-License-Identifier: GPL-3.0-or-later
// "Share a folder…" on the NFS page (docs/design/redesign-services.md 4): the shared folder as choice
// cards with their storage (a folder 0.10 refuses stays listed, unavailable, with the reason), then
// the folder page's "Which computers?" (NfsReachChoice: "My home network" chosen when the NAS's own
// network is known, 7.4) and what they can do. "Add" puts the entry in the page's list as a new row,
// counted by the save bar; nothing is written here. 0.10's checks run on Add, and again on fresh reads
// before the write. Folder names are text (UI-2).
import type {
  ConfiguredFilesystem,
  NfsShareRow,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import {
  addRefusal,
  firstFolderChoice,
  nfsFolderChoices,
  REFUSAL_KEY,
  type AddRefusal,
  type NfsAddedEntry,
  type NfsPageDraft,
} from "../../services/nfsPage.ts";
import {
  firstNfsReach,
  type NfsReachAnswer,
} from "../../sharedFolders/nfsReach.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { NfsReachChoice } from "./NfsReachChoice.tsx";

/** Why a folder cannot be shared over NFS, in words (0.10). */
interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Every shared folder; undefined until read. */
  folders: readonly SharedFolder[] | undefined;
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
  /** The entries as stored, and the page's draft: an entry already let in is refused. */
  shares: readonly NfsShareRow[];
  draft: Pick<NfsPageDraft, "removed" | "added">;
  /** The NAS's own network, "192.0.2.0/24", or null when this page cannot tell. */
  homeNetwork: string | null;
  onAdd: (entry: Omit<NfsAddedEntry, "key">) => void;
}

export function NfsShareDialog({ open, onOpenChange, ...rest }: DialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("nfs.share.title")}</DialogTitle>
        </DialogHeader>
        {/* Mounted with the dialog: each opening starts fresh. */}
        <ShareForm onClose={() => onOpenChange(false)} {...rest} />
      </DialogContent>
    </Dialog>
  );
}

function ShareForm({
  folders,
  fsOf,
  shares,
  draft,
  homeNetwork,
  onAdd,
  onClose,
}: Omit<DialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { t } = useTranslation();
  const choices = folders === undefined ? [] : nfsFolderChoices(folders);
  const [chosen, setChosen] = useState<string | null>(null);
  const [answer, setAnswer] = useState<NfsReachAnswer>(() =>
    firstNfsReach(homeNetwork),
  );
  const [refused, setRefused] = useState<AddRefusal | null>(null);
  const [attempt, setAttempt] = useState(0);
  const uuid = chosen ?? firstFolderChoice(choices, shares, draft.added);
  const current = choices.find((c) => c.folder.uuid === uuid);

  const add = () => {
    if (current === undefined) {
      return;
    }
    const checked = addRefusal({
      folder: current.folder,
      answer,
      homeNetwork,
      shares,
      draft,
    });
    if ("refusal" in checked) {
      setRefused(checked.refusal);
      setAttempt((n) => n + 1);
      return;
    }
    onAdd({ folderUuid: current.folder.uuid, ...answer });
    onClose();
  };

  const folderName = <FolderNameText value={current?.folder.name ?? ""} />;
  const error =
    refused === null ? undefined : refused.kind === "duplicate" ? (
      <Trans
        i18nKey="folderNfs.err.duplicate"
        components={{
          client: <IdentifierText value={inertBidi(refused.client)} />,
          folder: folderName,
        }}
      />
    ) : refused.kind === "home" ? (
      t("nfs.save.err.home")
    ) : refused.kind === "address" ? (
      t("nfs.save.err.address")
    ) : (
      t(REFUSAL_KEY[refused.refusal])
    );

  if (folders === undefined) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-pair">
        {[0, 1].map((i) => (
          <Skeleton key={i} shape="block" className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (choices.length === 0) {
    return (
      <>
        <div className="flex flex-col gap-pair">
          <p>{t("nfs.share.none")}</p>
          <p>
            <Link to="/storage/shared-folders/add" className={routerLinkClass}>
              {t("nfs.share.addFolder")}
            </Link>
          </p>
        </div>
        <DialogFooter>
          <Button variant="neutral" onClick={onClose}>
            {t("nfs.share.cancel")}
          </Button>
        </DialogFooter>
      </>
    );
  }
  return (
    <>
      <div className="flex min-w-0 flex-col gap-section">
        <div className="flex flex-col gap-2">
          <p className="font-semibold text-foreground">
            {t("nfs.share.folder")}
          </p>
          <ChoiceCards<string>
            aria-label={t("nfs.share.folder")}
            value={uuid}
            onValueChange={(next) => {
              setChosen(next);
              setRefused(null);
            }}
          >
            {choices.map(({ folder, refusal }) => (
              <ChoiceCard
                key={folder.uuid}
                value={folder.uuid}
                title={<bdi dir="auto">{inertBidi(folder.name)}</bdi>}
                line={
                  <Trans
                    i18nKey="sharedFolders.onDrive"
                    components={{
                      fs: (
                        <FsNameSlot
                          fs={fsOf(folder)}
                          fallback={folder.device}
                        />
                      ),
                    }}
                  />
                }
                unavailable={
                  refusal === null ? undefined : t(REFUSAL_KEY[refusal])
                }
              />
            ))}
          </ChoiceCards>
        </div>
        <NfsReachChoice
          value={answer}
          onChange={(patch) => {
            setAnswer((a) => ({ ...a, ...patch }));
            setRefused(null);
          }}
          homeNetwork={homeNetwork}
          folder={folderName}
          error={error}
          errorKey={attempt}
        />
      </div>
      <DialogFooter>
        <Button variant="neutral" onClick={onClose}>
          {t("nfs.share.cancel")}
        </Button>
        {current === undefined ? null : (
          <Button variant="primary" onClick={add}>
            {t("nfs.share.add")}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}

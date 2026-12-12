// SPDX-License-Identifier: GPL-3.0-or-later
// "Share a folder…" on the SMB page (docs/design/redesign-services.md 3): the shared folders with no
// SMB share yet, as choice cards with their storage. Choosing one opens its page at its SMB section
// with sharing turned on as a change, where the reader picks the options and saves. The folder is
// handed over in memory (sharesSession), never in the address (UI-4): the address names only the
// folder's page and the section to show. With every folder shared, it says so and offers to add one.
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { isFolderAddress } from "../../sharedFolders/folderAddress.ts";
import { FOLDER_SECTIONS } from "../../sharedFolders/folderPage.ts";
import { handOverSmbShare } from "../../sharedFolders/sharesSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";

export function SmbShareDialog({
  open,
  onOpenChange,
  folders,
  fsOf,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The shared folders with no SMB share, by name; undefined until read. */
  folders: readonly SharedFolder[] | undefined;
  fsOf: (folder: SharedFolder) => ConfiguredFilesystem | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const choices = (folders ?? []).filter((f) => isFolderAddress(f.uuid));
  const [chosen, setChosen] = useState<string | null>(null);
  const current =
    choices.find((f) => f.uuid === chosen) ?? choices[0] ?? undefined;

  const go = () => {
    if (current === undefined) {
      return;
    }
    handOverSmbShare(current.uuid);
    onOpenChange(false);
    void navigate({
      to: "/storage/shared-folders/$folder",
      params: { folder: current.uuid },
      hash: FOLDER_SECTIONS.smb,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("smb.share.title")}</DialogTitle>
          {choices.length > 0 ? (
            <DialogDescription>{t("smb.share.body")}</DialogDescription>
          ) : null}
        </DialogHeader>
        {folders === undefined ? (
          <div aria-hidden="true" className="flex flex-col gap-pair">
            {[0, 1].map((i) => (
              <Skeleton key={i} shape="block" className="h-12 w-full" />
            ))}
          </div>
        ) : choices.length === 0 ? (
          <div className="flex flex-col gap-pair">
            <p>{t("smb.share.none")}</p>
            <p>
              <Link
                to="/storage/shared-folders/add"
                className={routerLinkClass}
              >
                {t("smb.share.add")}
              </Link>
            </p>
          </div>
        ) : (
          <ChoiceCards<string>
            aria-label={t("smb.share.label")}
            value={current?.uuid ?? null}
            onValueChange={setChosen}
          >
            {choices.map((folder) => (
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
              />
            ))}
          </ChoiceCards>
        )}
        <DialogFooter>
          <Button variant="neutral" onClick={() => onOpenChange(false)}>
            {t("smb.share.cancel")}
          </Button>
          {current === undefined ? null : (
            <Button variant="primary" onClick={go}>
              {t("smb.share.open", { folder: inertBidi(current.name) })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

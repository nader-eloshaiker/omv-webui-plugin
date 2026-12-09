// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's Copies and Details (redesign-shares 3.6): "Keep a copy of this folder…" as a row
// with the copy job icon; then the facts that were the summary card: the storage (linked to its page),
// the folder on it ("The whole file system" when it is), the full path with copy, the description (a
// field counted by the save bar), "Why can't I rename it?", and Used by (old 2.5) when anything besides
// its own shares uses it. Server text as text (UI-2).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Icon,
  Identifier,
  PageSection,
} from "@atrium-ui/react-ui-components";
import { FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatBytes, parseByteCount } from "../../format/format.ts";
import { inertBidi } from "../../format/isolate.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import type { FolderUse } from "../../sharedFolders/folderPage.ts";
import { displayPath, isWholeFs } from "../../sharedFolders/nameRules.ts";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { FolderDescription } from "../molecules/FolderDescription.tsx";
import { FolderFsName } from "../molecules/FolderFsName.tsx";
import { KeepCopyLine } from "../molecules/KeepCopyLine.tsx";
import { FolderUsedBy } from "./FolderUsedBy.tsx";

export function FolderDetails({
  id,
  folder,
  fs,
  description,
  onDescriptionChange,
  descriptionPending,
  saving,
  use,
  onUseRetry,
}: {
  id: string;
  folder: SharedFolder;
  fs: ConfiguredFilesystem | undefined;
  description: string | null;
  onDescriptionChange: (value: string | null) => void;
  descriptionPending: boolean;
  saving: boolean;
  use: FolderUse | null;
  onUseRetry: () => void;
}) {
  const { t } = useTranslation();
  const words = useFsWords();
  const free = fs === undefined ? null : parseByteCount(fs.available);
  const fullPath = folder.absdirpath ?? "";
  return (
    <>
      <PageSection heading={t("sharedFolder.page.details.copies")}>
        <div className="flex items-start gap-3">
          <Icon
            name="copy-job"
            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
          />
          <div className="flex flex-col gap-0.5">
            <KeepCopyLine uuid={folder.uuid} />
            <p className="text-sm text-muted-foreground">
              {t("sharedFolder.page.details.copiesLine")}
            </p>
          </div>
        </div>
      </PageSection>
      <PageSection
        id={id}
        heading={t("sharedFolder.page.details.title")}
        icon={<FileText />}
        besideHeading={descriptionPending ? <PendingMark /> : undefined}
      >
        <FactList>
          <FactListItem>
            <FactListLabel>
              {t("sharedFolder.page.details.keptOn")}
            </FactListLabel>
            <FactListValue>
              {fs === undefined ? (
                <bdi dir="auto">{inertBidi(folder.device)}</bdi>
              ) : (
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <FolderFsName fs={fs} />
                  <span className="text-sm text-muted-foreground">
                    {free === null || free < 0
                      ? words.typeWord(fs.type)
                      : t("sharedFolder.fact.fsValue", {
                          type: words.typeWord(fs.type),
                          free: formatBytes(free),
                        })}
                  </span>
                </span>
              )}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>
              {t("sharedFolder.page.details.folder")}
            </FactListLabel>
            <FactListValue>
              {isWholeFs(folder.reldirpath) ? (
                t("sharedFolder.fact.wholeFs")
              ) : (
                <Identifier dir="auto" className="[overflow-wrap:anywhere]">
                  {inertBidi(displayPath(folder.reldirpath))}
                </Identifier>
              )}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("sharedFolder.fact.fullPath")}</FactListLabel>
            <FactListValue>
              {fullPath === "" ? (
                <span className="text-muted-foreground">
                  {t("common.notAvailable")}
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-2">
                  <Identifier dir="auto" className="[overflow-wrap:anywhere]">
                    {inertBidi(fullPath)}
                  </Identifier>
                  <CopyButton
                    text={fullPath}
                    label={t("sharedFolders.copyPath", {
                      name: inertBidi(folder.name),
                    })}
                    copiedLabel={t("common.copied")}
                    selectedLabel={t("common.copySelected")}
                    size="icon-sm"
                  />
                </span>
              )}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>{t("sharedFolder.fact.description")}</FactListLabel>
            <FactListValue>
              <FolderDescription
                stored={folder.comment}
                value={description}
                onChange={onDescriptionChange}
                saving={saving}
              />
            </FactListValue>
          </FactListItem>
        </FactList>
        <Disclosure>
          <DisclosureTrigger>{t("sharedFolder.rename.why")}</DisclosureTrigger>
          <DisclosurePanel>
            <p className="max-w-prose text-sm text-muted-foreground">
              {t("sharedFolder.rename.body")}
            </p>
          </DisclosurePanel>
        </Disclosure>
        {use === null ? null : (
          <FolderUsedBy use={use} onRetry={onUseRetry} headingLevel={3} />
        )}
      </PageSection>
    </>
  );
}

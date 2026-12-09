// SPDX-License-Identifier: GPL-3.0-or-later
// What "Remove, keep the files" does, drawn for its dialog (redesign-shares 3.8): the folder on its
// storage, kept, and the way from computers to it cut. The names are HTML so they reflow and are read as
// text (UI-2); the lines are drawn. The figure's caption says the whole picture for a screen reader.
import { IconPlate } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";

function Node({
  icon,
  name,
  line,
  faded = false,
}: {
  icon: "file-system" | "shared-folder" | "service-smb";
  name: string;
  line?: string;
  faded?: boolean;
}) {
  return (
    <div
      className={`flex w-[4.5rem] shrink-0 flex-col items-center gap-1 text-center sm:w-24 ${faded ? "opacity-60" : ""}`}
    >
      <IconPlate name={icon} />
      <span className="max-w-full text-caption font-semibold text-foreground [overflow-wrap:break-word]">
        {name}
      </span>
      {line === undefined ? null : (
        <span className="text-caption text-muted-foreground">{line}</span>
      )}
    </div>
  );
}

export function FolderKeptPicture({
  folder,
  fs,
}: {
  folder: string;
  fs: string;
}) {
  const { t } = useTranslation();
  return (
    <figure className="m-0 flex items-start justify-center-safe gap-0 overflow-x-auto">
      <div aria-hidden="true" className="flex items-start">
        <Node icon="file-system" name={fs} />
        <svg
          viewBox="0 0 40 32"
          preserveAspectRatio="none"
          className="h-8 w-3 shrink-0 sm:w-10"
        >
          <path
            d="M2 16H38"
            fill="none"
            strokeWidth={1.5}
            className="stroke-art-line"
          />
        </svg>
        <Node
          icon="shared-folder"
          name={t("sharedFolder.page.gone.keptFiles")}
          line={t("sharedFolder.page.gone.keptStay")}
        />
        <div className="flex w-14 shrink-0 flex-col items-center sm:w-20">
          <svg viewBox="0 0 64 32" className="h-auto w-12 sm:w-16">
            <path
              d="M2 16H26M38 16H62"
              fill="none"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              className="stroke-art-faint"
            />
            <path
              d="M28 10l8 12M36 10l-8 12"
              fill="none"
              strokeWidth={2}
              strokeLinecap="round"
              className="stroke-muted-foreground"
            />
          </svg>
          <span className="text-center text-caption text-muted-foreground">
            {t("sharedFolder.page.gone.keptCut1")}
            <br />
            {t("sharedFolder.page.gone.keptCut2")}
          </span>
        </div>
        <Node
          icon="service-smb"
          name={t("sharedFolder.page.gone.keptComputers")}
          faded
        />
      </div>
      <figcaption className="sr-only">
        {t("sharedFolder.page.gone.keptCaption", { fs, folder })}
      </figcaption>
    </figure>
  );
}

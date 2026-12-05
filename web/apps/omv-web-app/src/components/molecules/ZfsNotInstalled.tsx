// SPDX-License-Identifier: GPL-3.0-or-later
// What every ZFS address shows when the ZFS plugin is not installed (phase 5 ZFS design 0.11;
// redesign-zfs 2): the empty state's picture greyed, the words that say what is missing and where to
// install it, and the classic Plugins page as a fixed link (UI-3). No other call is made and no pool or
// file system is resolved.
import { ExternalLink } from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { NAV_PAGES } from "../../navigation/navigation.ts";
import { ZfsGhostPicture } from "./ZfsGhostPicture.tsx";

const PLUGINS =
  NAV_PAGES.find((p) => p.item === "plugins")?.classic ?? "/#/system/plugins";

export function ZfsNotInstalled() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <ZfsGhostPicture muted />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("zfs.notInstalled.title")}
        </p>
        <p>{t("zfs.notInstalled.body")}</p>
        <p className="mt-pair">
          <ExternalLink href={PLUGINS} newTabLabel={t("app.newTab")}>
            {t("zfs.notInstalled.link")}
          </ExternalLink>
        </p>
      </div>
    </div>
  );
}

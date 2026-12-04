// SPDX-License-Identifier: GPL-3.0-or-later
// What every RAID address shows when the RAID plugin is not installed (phase 5 RAID design 0.10;
// redesign-raid 2): the empty state's picture greyed, the words that say what is missing and where to
// install it, and the classic Plugins page as a fixed link (UI-3). No other call is made and no array
// is resolved.
import { ExternalLink } from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { NAV_PAGES } from "../../navigation/navigation.ts";
import { RaidGhostPicture } from "./RaidGhostPicture.tsx";

const PLUGINS =
  NAV_PAGES.find((p) => p.item === "plugins")?.classic ?? "/#/system/plugins";

export function RaidNotInstalled() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-12 gap-y-group py-2">
      <RaidGhostPicture muted />
      <div className="flex max-w-[34rem] flex-[1_1_18rem] flex-col items-start gap-pair">
        <p className="text-section text-foreground">
          {t("raid.notInstalled.title")}
        </p>
        <p>{t("raid.notInstalled.body")}</p>
        <p className="mt-pair">
          <ExternalLink href={PLUGINS} newTabLabel={t("app.newTab")}>
            {t("raid.notInstalled.link")}
          </ExternalLink>
        </p>
      </div>
    </div>
  );
}

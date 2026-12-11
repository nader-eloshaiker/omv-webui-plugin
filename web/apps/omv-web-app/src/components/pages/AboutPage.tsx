// SPDX-License-Identifier: GPL-3.0-or-later
// What this interface is, why it exists and who makes it. It calls nothing (UI-4), and every link is a
// fixed address in this file (UI-3).
import {
  ExternalLink,
  Page,
  PageHeader,
  PageSection,
} from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { PageTitle } from "../atoms/PageTitle.tsx";

const REPO = "https://github.com/nader-eloshaiker/openmediavault-atrium-ui";
const ISSUES =
  "https://github.com/nader-eloshaiker/openmediavault-atrium-ui/issues";
const QNAP = "https://nader-eloshaiker.github.io/openmediavault-qnap/";
const SPINDOWN = "https://github.com/nader-eloshaiker/openmediavault-spindown";
const UPSTREAM = "https://www.openmediavault.org/";

export function AboutPage() {
  const { t } = useTranslation();
  const link = (href: string, words: string) => (
    <ExternalLink href={href} newTabLabel={t("app.newTab")}>
      {words}
    </ExternalLink>
  );
  return (
    <Page className="max-w-3xl">
      <PageHeader title={<PageTitle>{t("about.title")}</PageTitle>}>
        <p className="max-w-prose text-lead">{t("about.lead")}</p>
        <p className="max-w-prose">
          {t("about.unofficial")} {t("about.classic")}
        </p>
      </PageHeader>

      <PageSection heading={t("about.why.heading")}>
        <p className="max-w-prose">{t("about.why.aim")}</p>
        <p className="max-w-prose">
          {t("about.why.base")} {t("about.why.classic")}
        </p>
      </PageSection>

      <PageSection heading={t("about.who.heading")}>
        <p className="max-w-prose">{t("about.who.qnap")}</p>
        <p className="max-w-prose">{t("about.who.plugins")}</p>
        <p className="max-w-prose">{t("about.who.atrium")}</p>
      </PageSection>

      <PageSection heading={t("about.links.heading")}>
        <ul className="flex flex-col gap-line">
          <li>{link(REPO, t("about.links.repo"))}</li>
          <li>{link(ISSUES, t("about.links.issues"))}</li>
          <li>{link(QNAP, t("about.links.qnap"))}</li>
          <li>{link(SPINDOWN, t("about.links.spindown"))}</li>
          <li>{link(UPSTREAM, t("about.links.upstream"))}</li>
        </ul>
      </PageSection>
    </Page>
  );
}

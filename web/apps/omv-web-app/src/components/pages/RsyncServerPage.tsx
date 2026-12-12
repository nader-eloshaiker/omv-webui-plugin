// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync server at /services/rsync/server (phase 5 services design 9; redesign-services 7
// and 10): its own page and menu item, with its own title and the service's cable picture beside it.
// What the rsync server is waits behind the title's (i). The body is the server's switch and the
// folders it offers (RsyncServerTab), until its own redesign. Every method behind it is
// administrator-only, so a normal user who types the address gets the "only administrators" page and
// the body is never mounted: nothing is called first (13.1).
import { Page, PageHeader } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";
import { useSession } from "../../session/sessionContext.ts";
import { PageTitle } from "../atoms/PageTitle.tsx";
import { ServicePicture } from "../molecules/ServicePicture.tsx";
import { AdminOnlyPage } from "./AdminOnlyPage.tsx";
import { RsyncServerTab } from "./RsyncServerTab.tsx";

export function RsyncServerPage() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.status !== "signedIn") {
    return null;
  }
  if (session.role !== "admin") {
    return <AdminOnlyPage title={t("rsync.server")} />;
  }
  return (
    <Page>
      <PageHeader
        title={<PageTitle>{t("rsync.server")}</PageTitle>}
        aside={<ServicePicture service="rsync" />}
        about={t("services.term.rsyncd")}
      />
      <RsyncServerTab />
    </Page>
  );
}

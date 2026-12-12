// SPDX-License-Identifier: GPL-3.0-or-later
// Services > Rsync jobs (redesign-services 7): its own page and menu item. A static route with no
// parameter; opening it only reads (UI-4). Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { CopyJobsPage } from "../../../../components/pages/CopyJobsPage.tsx";

export const Route = createFileRoute("/_signedIn/services/rsync/")({
  component: CopyJobsPage,
});

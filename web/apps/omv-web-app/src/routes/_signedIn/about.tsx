// SPDX-License-Identifier: GPL-3.0-or-later
import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "../../components/pages/AboutPage.tsx";

export const Route = createFileRoute("/_signedIn/about")({
  component: AboutPage,
});

// SPDX-License-Identifier: GPL-3.0-or-later
// What makes a heading the page's title (style guide 5.1): it names the browser tab, and after a
// navigation it takes focus, so the reader starts at the top of the new page (pageFocus.ts). For
// PageTitle, and for a heading another component renders (the form pattern's FormHeader), which
// gives the returned ref to an element inside its h1.
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { usePageFocus } from "../shell/pageFocus.ts";

export function usePageTitle<E extends HTMLElement = HTMLHeadingElement>(
  page: string,
) {
  const { t } = useTranslation();
  const ref = useRef<E>(null);
  const focus = usePageFocus();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    document.title = t("app.documentTitle", { page });
  }, [page, t]);

  useEffect(() => {
    if (focus.navigated()) {
      ref.current?.focus();
    }
  }, [pathname, focus]);

  return ref;
}

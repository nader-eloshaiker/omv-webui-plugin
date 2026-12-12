// SPDX-License-Identifier: GPL-3.0-or-later
// The options a service page leaves to the classic interface (docs/design/redesign-services.md 2.3):
// one link after the settings rows, visibly external. The address is a literal of the navigation's
// CLASSIC table, never built from data (UI-3).
import { ExternalLink } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";

export function ServiceClassicLine({
  href,
  children,
}: {
  href: string;
  children: string;
}) {
  const { t } = useTranslation();
  return (
    <p className="text-sm">
      <ExternalLink href={href} newTabLabel={t("app.newTab")}>
        {children}
      </ExternalLink>
    </p>
  );
}

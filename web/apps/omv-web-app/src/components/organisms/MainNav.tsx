// SPDX-License-Identifier: GPL-3.0-or-later
// The side navigation for the session's role (navigation.ts; foundation 10): the dashboard, then OMV's
// groups as folding groups, the current page's group open and the others folded, then Add-ons. Used
// beside the content from 1024px and in the drawer below it. Pages built here link to their own
// route; pages that exist only in the classic interface stay listed, in the secondary ink, and say so.
import type { Role } from "@atrium-ui/react-api-omv/generated";
import {
  SideNavGroup,
  SideNavItem,
  SideNavList,
} from "@atrium-ui/react-ui-components";
import { Link, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useNavGroups } from "../../hooks/useNavGroups.ts";
import {
  builtRoute,
  isCurrent,
  isCurrentPage,
} from "../../navigation/navigation.ts";
import {
  ADD_ONS_ICON,
  DASHBOARD_ICON,
  GROUP_AREA,
  GROUP_ICONS,
} from "../../navigation/pageLook.tsx";

export function MainNav({
  role,
  onNavigate,
}: {
  role: Role;
  /** Called when an item is followed (the drawer closes). */
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const classic = { label: t("nav.classic") };
  const groups = useNavGroups(role);
  return (
    <>
      <SideNavList className="mb-1">
        <SideNavItem
          icon={DASHBOARD_ICON}
          area="brand"
          current={pathname === "/"}
          render={<Link to="/" onClick={onNavigate} />}
        >
          {t("nav.dashboard")}
        </SideNavItem>
      </SideNavList>
      {groups.map(({ group, pages }) => (
        <SideNavGroup
          key={group}
          label={t(`nav.groups.${group}`)}
          icon={GROUP_ICONS[group]}
          area={GROUP_AREA[group]}
          current={pages.some((page) => isCurrentPage(pathname, page))}
          // A role that sees one group (a normal user: Account) finds it open.
          defaultOpen={groups.length === 1}
        >
          {pages.map((page) => {
            const built = builtRoute(page);
            return built ? (
              <SideNavItem
                key={page.item}
                current={isCurrent(pathname, built)}
                // Exact: `isCurrent` alone says which item is current. The router would also mark
                // Rsync jobs (/services/rsync) on the Rsync server's page under it.
                render={
                  <Link
                    to={built}
                    activeOptions={{ exact: true }}
                    onClick={onNavigate}
                  />
                }
              >
                {t(page.labelKey)}
              </SideNavItem>
            ) : (
              <SideNavItem
                key={page.item}
                classicOnly={classic}
                current={pathname === `/${page.group}/${page.item}`}
                render={
                  <Link
                    to="/$group/$item"
                    params={{ group: page.group, item: page.item }}
                    onClick={onNavigate}
                  />
                }
              >
                {t(page.labelKey)}
              </SideNavItem>
            );
          })}
        </SideNavGroup>
      ))}
      {role === "admin" ? (
        <SideNavList className="mt-1">
          <SideNavItem
            icon={ADD_ONS_ICON}
            area="system"
            classicOnly={classic}
            current={pathname === "/add-ons"}
            render={<Link to="/add-ons" onClick={onNavigate} />}
          >
            {t("nav.addOns")}
          </SideNavItem>
        </SideNavList>
      ) : null}
    </>
  );
}

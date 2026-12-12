// SPDX-License-Identifier: GPL-3.0-or-later
// How each area and page looks (owner, 2026-12-07: "plainly obvious what you are looking at"): the
// hue of each menu group (design/tokens.css, "Areas") and the icon each built page shows
// beside its title. Presentation only: the icons are the library's own drawings where it has one, and
// lucide's for the rest.
import { type Area, Icon } from "@atrium-ui/react-ui-components";
import {
  Activity,
  Cpu,
  Globe,
  HardDrive,
  LayoutDashboard,
  ListTree,
  Network,
  Puzzle,
  ScrollText,
  Share2,
  ShieldCheck,
  UserRound,
  Users,
  Waypoints,
} from "lucide-react";
import type { ReactElement } from "react";
import type { BuiltRoute, NavGroup } from "./navigation.ts";

/** Each menu group's hue. */
export const GROUP_AREA: Record<NavGroup, Area> = {
  system: "system",
  network: "network",
  storage: "storage",
  services: "services",
  usermgmt: "users",
  diagnostics: "brand",
  account: "users",
};

/** Each menu group's icon, beside the group's name. */
export const GROUP_ICONS: Record<NavGroup, ReactElement> = {
  system: <Cpu />,
  network: <Network />,
  storage: <HardDrive />,
  services: <Share2 />,
  usermgmt: <Users />,
  diagnostics: <Activity />,
  account: <UserRound />,
};

export const DASHBOARD_ICON = <LayoutDashboard />;
export const ADD_ONS_ICON = <Puzzle />;

/** The icon of each built page, beside its title. */
export const PAGE_ICONS: Record<BuiltRoute, ReactElement> = {
  "/network/general": <Globe />,
  "/network/interfaces": <Icon name="net-ethernet" size={24} />,
  "/network/proxy": <Waypoints />,
  "/network/firewall": <ShieldCheck />,
  "/services/ssh": <Icon name="service-ssh" size={24} />,
  "/services/smb": <Icon name="service-smb" size={24} />,
  "/services/nfs": <Icon name="service-nfs" size={24} />,
  "/services/rsync": <Icon name="copy-job" size={24} />,
  "/services/rsync/server": <Icon name="service-rsync" size={24} />,
  "/storage/shared-folders": <Icon name="shared-folder" size={24} />,
  "/storage/disks": <Icon name="disk-hdd" size={24} />,
  "/storage/smart": <Icon name="check-health" size={24} />,
  "/storage/md": <Icon name="raid-array" size={24} />,
  "/storage/zfs": <Icon name="zfs-pool" size={24} />,
  "/storage/filesystems": <Icon name="file-system" size={24} />,
  "/account/settings": <Icon name="person" size={24} />,
  "/diagnostics/system-logs": <ScrollText />,
  "/diagnostics/processes": <ListTree />,
  "/diagnostics/services": <Activity />,
  "/usermgmt/users": <Icon name="person" size={24} />,
  "/usermgmt/groups": <Icon name="group" size={24} />,
  "/usermgmt/settings": <Icon name="home-folder" size={24} />,
};

/** The area a path is in, by its first segment: the dashboard and unknown paths take the brand. */
export function areaOf(pathname: string): Area {
  const group = pathname.split("/")[1] as NavGroup | undefined;
  return group !== undefined && group in GROUP_AREA
    ? GROUP_AREA[group]
    : "brand";
}

/** The icon for a built page's own path, or null for any other path (a detail page). */
export function pageIcon(pathname: string): ReactElement | null {
  const path = pathname.replace(/\/+$/, "") as BuiltRoute;
  return path in PAGE_ICONS ? PAGE_ICONS[path] : null;
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The side navigation: OMV's own menu, as the stock interface groups and orders it (read from
// openmediavault's workbench/navigation.d/*.yaml, 8.6.x), so existing users find things. Each entry
// names its page in the classic interface as a literal path written here, never built from data or
// the URL (UI-3, UI-4). An entry's group and item are the two path segments of its route under /ui/,
// so a URL only selects which of these pages is shown.
//
// Roles, as the stock files set them: every group except Account is for administrators. Account has
// one item here, "Your account", for everyone: the stock "Settings" (normal users) and "Password"
// (everyone) are one page in this interface, and two items for one page would both be current
// (phase 3 design 6.1). A normal user sees the dashboard and Account. This is presentation only; the
// backend decides what is allowed.
//
// The classic interface routes by hash (its router's `useHash`), so each of its pages is at
// `/#/<group>/<item>`; a path without the hash reaches the stock 404 page.
//
// A page built in this interface names its own route in `route`: the menu then links there as to any
// in-app page. It keeps its `classic` path for anything that still links out. Items that installed
// plugins add are not listed: they exist only at run time, and the "Add-ons" entry sends the reader to
// the classic interface for them.
import type { Role } from "@atrium-ui/react-api-omv/generated";

export const NAV_GROUPS = [
  "system",
  "network",
  "storage",
  "services",
  "usermgmt",
  "diagnostics",
  "account",
] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export interface NavPage {
  group: NavGroup;
  /** The second path segment, the same as the classic interface's. */
  item: string;
  /** The page's name in the catalogue. */
  labelKey: `nav.items.${string}`;
  /** The page in the classic interface: a literal path on this server, in the hash form (UI-3). */
  classic: `/#/${string}`;
  /** The page's own route in this interface, once it is built here. */
  route?: BuiltRoute;
  /**
   * Shown only when something known at run time says so: "raidPlugin", only when the RAID plugin is
   * installed (phase 5 RAID design 0.10, D1; Q8); "zfsPlugin", only when the ZFS plugin is (phase 5
   * ZFS design 0.11).
   */
  when?: "raidPlugin" | "zfsPlugin";
  roles: readonly Role[];
}

/** The routes of the pages built in this interface, more specific than `/$group/$item`. */
export type BuiltRoute =
  | "/network/general"
  | "/network/interfaces"
  | "/network/proxy"
  | "/network/firewall"
  | "/services/ssh"
  | "/services/smb"
  | "/services/nfs"
  | "/services/rsync"
  | "/services/rsync/server"
  | "/storage/shared-folders"
  | "/storage/disks"
  | "/storage/smart"
  | "/storage/md"
  | "/storage/zfs"
  | "/storage/filesystems"
  | "/account/settings"
  | "/diagnostics/system-logs"
  | "/diagnostics/processes"
  | "/diagnostics/services"
  | "/usermgmt/users"
  | "/usermgmt/groups"
  | "/usermgmt/settings";

const ADMIN = ["admin"] as const satisfies readonly Role[];
const EVERYONE = ["admin", "user"] as const satisfies readonly Role[];

/** In the stock order: by group, then by each item's `position` (ties and unpositioned by name). */
export const NAV_PAGES = [
  {
    group: "system",
    item: "workbench",
    labelKey: "nav.items.system.workbench",
    classic: "/#/system/workbench",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "date-time",
    labelKey: "nav.items.system.date-time",
    classic: "/#/system/date-time",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "notification",
    labelKey: "nav.items.system.notification",
    classic: "/#/system/notification",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "powermgmt",
    labelKey: "nav.items.system.powermgmt",
    classic: "/#/system/powermgmt",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "monitoring",
    labelKey: "nav.items.system.monitoring",
    classic: "/#/system/monitoring",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "cron",
    labelKey: "nav.items.system.cron",
    classic: "/#/system/cron",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "certificate",
    labelKey: "nav.items.system.certificate",
    classic: "/#/system/certificate",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "updatemgmt",
    labelKey: "nav.items.system.updatemgmt",
    classic: "/#/system/updatemgmt",
    roles: ADMIN,
  },
  {
    group: "system",
    item: "plugins",
    labelKey: "nav.items.system.plugins",
    classic: "/#/system/plugins",
    roles: ADMIN,
  },
  {
    group: "network",
    item: "general",
    labelKey: "nav.items.network.general",
    classic: "/#/network/general",
    route: "/network/general",
    roles: ADMIN,
  },
  {
    group: "network",
    item: "interfaces",
    labelKey: "nav.items.network.interfaces",
    classic: "/#/network/interfaces",
    route: "/network/interfaces",
    roles: ADMIN,
  },
  {
    group: "network",
    item: "proxy",
    labelKey: "nav.items.network.proxy",
    classic: "/#/network/proxy",
    route: "/network/proxy",
    roles: ADMIN,
  },
  {
    group: "network",
    item: "firewall",
    labelKey: "nav.items.network.firewall",
    classic: "/#/network/firewall",
    route: "/network/firewall",
    roles: ADMIN,
  },
  {
    group: "storage",
    item: "disks",
    labelKey: "nav.items.storage.disks",
    classic: "/#/storage/disks",
    route: "/storage/disks",
    roles: ADMIN,
  },
  {
    group: "storage",
    item: "smart",
    labelKey: "nav.items.storage.smart",
    classic: "/#/storage/smart",
    route: "/storage/smart",
    roles: ADMIN,
  },
  {
    group: "storage",
    item: "md",
    labelKey: "nav.items.storage.md",
    classic: "/#/storage/md",
    route: "/storage/md",
    roles: ADMIN,
    when: "raidPlugin",
  },
  {
    group: "storage",
    item: "zfs",
    labelKey: "nav.items.storage.zfs",
    classic: "/#/storage/zfs/pools",
    route: "/storage/zfs",
    roles: ADMIN,
    when: "zfsPlugin",
  },
  {
    group: "storage",
    item: "filesystems",
    labelKey: "nav.items.storage.filesystems",
    classic: "/#/storage/filesystems",
    route: "/storage/filesystems",
    roles: ADMIN,
  },
  {
    group: "storage",
    item: "shared-folders",
    labelKey: "nav.items.storage.shared-folders",
    classic: "/#/storage/shared-folders",
    route: "/storage/shared-folders",
    roles: ADMIN,
  },
  // Services in the order a home NAS needs them, not the stock order (redesign-services 10), named
  // by their standard terms (style guide 11.0). Rsync jobs and the Rsync server are two pages here,
  // so they are two items.
  {
    group: "services",
    item: "smb",
    labelKey: "nav.items.services.smb",
    classic: "/#/services/smb",
    route: "/services/smb",
    roles: ADMIN,
  },
  {
    group: "services",
    item: "nfs",
    labelKey: "nav.items.services.nfs",
    classic: "/#/services/nfs",
    route: "/services/nfs",
    roles: ADMIN,
  },
  {
    group: "services",
    item: "rsync",
    labelKey: "nav.items.services.rsync",
    classic: "/#/services/rsync",
    route: "/services/rsync",
    roles: ADMIN,
  },
  {
    group: "services",
    // Not a path segment of its own: the page is at /services/rsync/server (findNavPage).
    item: "rsync-server",
    labelKey: "nav.items.services.rsync-server",
    classic: "/#/services/rsync/server",
    route: "/services/rsync/server",
    roles: ADMIN,
  },
  {
    group: "services",
    item: "ssh",
    labelKey: "nav.items.services.ssh",
    classic: "/#/services/ssh",
    route: "/services/ssh",
    roles: ADMIN,
  },
  {
    group: "usermgmt",
    item: "settings",
    labelKey: "nav.items.usermgmt.settings",
    classic: "/#/usermgmt/settings",
    route: "/usermgmt/settings",
    roles: ADMIN,
  },
  {
    group: "usermgmt",
    item: "users",
    labelKey: "nav.items.usermgmt.users",
    classic: "/#/usermgmt/users",
    route: "/usermgmt/users",
    roles: ADMIN,
  },
  {
    group: "usermgmt",
    item: "groups",
    labelKey: "nav.items.usermgmt.groups",
    classic: "/#/usermgmt/groups",
    route: "/usermgmt/groups",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "system-information",
    labelKey: "nav.items.diagnostics.system-information",
    classic: "/#/diagnostics/system-information",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "system-logs",
    labelKey: "nav.items.diagnostics.system-logs",
    // The stock group page has two sub-pages; the logs one is meant.
    classic: "/#/diagnostics/system-logs/logs",
    route: "/diagnostics/system-logs",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "processes",
    labelKey: "nav.items.diagnostics.processes",
    classic: "/#/diagnostics/processes",
    route: "/diagnostics/processes",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "services",
    labelKey: "nav.items.diagnostics.services",
    classic: "/#/diagnostics/services",
    route: "/diagnostics/services",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "performance-statistics",
    labelKey: "nav.items.diagnostics.performance-statistics",
    classic: "/#/diagnostics/performance-statistics",
    roles: ADMIN,
  },
  {
    group: "diagnostics",
    item: "report",
    labelKey: "nav.items.diagnostics.report",
    classic: "/#/diagnostics/report",
    roles: ADMIN,
  },
  {
    group: "account",
    item: "settings",
    labelKey: "nav.items.account.settings",
    classic: "/#/account/settings",
    route: "/account/settings",
    roles: EVERYONE,
  },
] as const satisfies readonly NavPage[];

export type NavPageEntry = (typeof NAV_PAGES)[number];

const isNavGroup = (value: string): value is NavGroup =>
  (NAV_GROUPS as readonly string[]).includes(value);

/** The page a path's two segments select, or undefined: a URL only ever selects one of these. */
export function findNavPage(
  group: string,
  item: string,
): NavPageEntry | undefined {
  if (!isNavGroup(group)) {
    return undefined;
  }
  // An item whose page lives at another address (the Rsync server) is not also at /group/item.
  return NAV_PAGES.find(
    (p) =>
      p.group === group &&
      p.item === item &&
      (!("route" in p) || p.route === `/${group}/${item}`),
  );
}

export const mayOpen = (page: NavPage, role: Role): boolean =>
  page.roles.includes(role);

/** The entry's own route, when the page is built in this interface. */
export const builtRoute = (page: NavPage): BuiltRoute | undefined => page.route;

/**
 * Whether the menu entry for `route` is the current page. `/account/password` is a second address of
 * the account page (the set-up checklist and stock users know it), so it marks "Your account"; every
 * tab of the Services page (`/diagnostics/services/smb`, ...) marks "Services"; a disk's page
 * (`/storage/disks/sdb`) marks "Disks", and every Disk health page (`/storage/smart/overview`, the
 * set-up page) marks "Disk health"; a file system's page and the two add-storage flows mark "File
 * systems"; an array's page and the RAID flows mark "RAID"; a shared folder's page and "Add a shared
 * folder" mark "Shared folders"; a person's page and "Add a person" mark "Users", and a group's page
 * and "Add a group" mark "Groups"; an Rsync job's page and "Add a job" (under
 * `/services/rsync/jobs/`) mark "Rsync jobs", and the Rsync server marks only "Rsync server"; an
 * interface's page and the set-up forms mark "Interfaces".
 */
export function isCurrent(pathname: string, route: BuiltRoute): boolean {
  return (
    pathname === route ||
    (route === "/account/settings" && pathname === "/account/password") ||
    (route === "/diagnostics/services" &&
      pathname.startsWith("/diagnostics/services/")) ||
    (route === "/services/rsync" &&
      pathname.startsWith("/services/rsync/jobs/")) ||
    (route === "/storage/disks" && pathname.startsWith("/storage/disks/")) ||
    (route === "/storage/shared-folders" &&
      pathname.startsWith("/storage/shared-folders/")) ||
    (route === "/storage/smart" && pathname.startsWith("/storage/smart/")) ||
    (route === "/storage/filesystems" &&
      pathname.startsWith("/storage/filesystems/")) ||
    (route === "/storage/md" && pathname.startsWith("/storage/md/")) ||
    (route === "/storage/zfs" && pathname.startsWith("/storage/zfs/")) ||
    (route === "/usermgmt/users" && pathname.startsWith("/usermgmt/users/")) ||
    (route === "/usermgmt/groups" &&
      pathname.startsWith("/usermgmt/groups/")) ||
    (route === "/network/interfaces" &&
      pathname.startsWith("/network/interfaces/"))
  );
}

/** What is known at run time about the items with a condition. */
export interface NavConditions {
  /** The RAID plugin is known to be installed (not while that is still being checked). */
  raidPlugin: boolean;
  /** The ZFS plugin is known to be installed (phase 5 ZFS design 0.11, 11.2). */
  zfsPlugin: boolean;
}

const shownBy = (page: NavPage, conditions: NavConditions): boolean =>
  page.when === undefined || conditions[page.when];

/** The groups and their items a role sees, in order; empty groups are left out. */
export function navFor(
  role: Role,
  conditions: NavConditions = { raidPlugin: false, zfsPlugin: false },
): { group: NavGroup; pages: NavPageEntry[] }[] {
  return NAV_GROUPS.map((group) => ({
    group,
    pages: NAV_PAGES.filter(
      (p) => p.group === group && mayOpen(p, role) && shownBy(p, conditions),
    ),
  })).filter((g) => g.pages.length > 0);
}

/** Whether the menu entry for `page` is the current page: its own route, or its classic-only page. */
export const isCurrentPage = (pathname: string, page: NavPage): boolean =>
  page.route === undefined
    ? pathname === `/${page.group}/${page.item}`
    : isCurrent(pathname, page.route);

/**
 * The jump keys (foundation 13): `g` then the letter goes to the page from anywhere, and the command
 * palette shows the pair beside the page so it teaches them. Only the pages people reach most often;
 * a letter is never reused. "/" is the dashboard.
 */
export const JUMP_KEYS = {
  "/": "o",
  "/storage/disks": "d",
  "/storage/filesystems": "f",
  "/storage/shared-folders": "s",
  "/network/interfaces": "n",
  "/usermgmt/users": "u",
  "/diagnostics/system-logs": "l",
  "/account/settings": "a",
} as const satisfies Partial<Record<BuiltRoute | "/", string>>;

export const jumpKeyFor = (route: BuiltRoute | "/"): string | undefined =>
  (JUMP_KEYS as Partial<Record<BuiltRoute | "/", string>>)[route];

/** The classic interface's start page. */
export const CLASSIC_HOME = "/";
/** The page with OMV's HTTPS setting (UI-12). */
export const CLASSIC_HTTPS_SETTINGS = "/#/system/workbench/settings";

/** Other pages of the classic interface the new pages link to: literal paths, in the hash form. */
export const CLASSIC = {
  systemInformation: "/#/diagnostics/system-information",
  updates: "/#/system/updatemgmt/updates",
  dateTime: "/#/system/date-time",
  notifications: "/#/system/notification/settings",
  networkGeneral: "/#/network/general",
  addSharedFolder: "/#/storage/shared-folders/create",
  sharedFolders: "/#/storage/shared-folders",
  smbAddShare: "/#/services/smb/shares/create",
  users: "/#/usermgmt/users",
  groups: "/#/usermgmt/groups",
  userSettings: "/#/usermgmt/settings",
  fileSystems: "/#/storage/filesystems",
  smartSettings: "/#/storage/smart/settings",
  smartDevices: "/#/storage/smart/devices",
  smartTasks: "/#/storage/smart/tasks",
  disks: "/#/storage/disks",
  raid: "/#/storage/md",
  zfs: "/#/storage/zfs/pools",
  notificationEvents: "/#/system/notification/events",
  networkInterfaces: "/#/network/interfaces",
  firewall: "/#/network/firewall/rules",
  proxy: "/#/network/proxy",
  smbSettings: "/#/services/smb/settings",
  nfsSettings: "/#/services/nfs/settings",
  rsyncServerSettings: "/#/services/rsync/server/settings",
  rsyncTasks: "/#/services/rsync/tasks",
  sshCertificates: "/#/system/certificates/ssh",
  rsyncServerModules: "/#/services/rsync/server/modules",
  systemLogs: "/#/diagnostics/system-logs/logs",
  remoteLogging: "/#/diagnostics/system-logs/remote",
} as const satisfies Record<string, `/#/${string}`>;

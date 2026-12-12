// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  builtRoute,
  CLASSIC,
  CLASSIC_HOME,
  CLASSIC_HTTPS_SETTINGS,
  findNavPage,
  isCurrent,
  isCurrentPage,
  JUMP_KEYS,
  NAV_PAGES,
  navFor,
} from "./navigation.ts";

describe("navFor", () => {
  it("gives an administrator every group, in the stock order, with one account item", () => {
    const nav = navFor("admin");
    expect(nav.map((g) => g.group)).toEqual([
      "system",
      "network",
      "storage",
      "services",
      "usermgmt",
      "diagnostics",
      "account",
    ]);
    expect(nav.at(-1)?.pages.map((p) => p.item)).toEqual(["settings"]);
  });

  it("shows RAID only when the plugin is known to be installed, between S.M.A.R.T. and File systems", () => {
    const storage = (raidPlugin: boolean) =>
      navFor("admin", { raidPlugin, zfsPlugin: false })
        .find((g) => g.group === "storage")
        ?.pages.map((p) => p.item);
    expect(storage(false)).toEqual([
      "disks",
      "smart",
      "filesystems",
      "shared-folders",
    ]);
    expect(storage(true)).toEqual([
      "disks",
      "smart",
      "md",
      "filesystems",
      "shared-folders",
    ]);
    expect(navFor("user", { raidPlugin: true, zfsPlugin: true })).toHaveLength(
      1,
    );
  });

  it("shows ZFS only when its plugin is known to be installed, after RAID", () => {
    const storage = (zfsPlugin: boolean) =>
      navFor("admin", { raidPlugin: true, zfsPlugin })
        .find((g) => g.group === "storage")
        ?.pages.map((p) => p.item);
    expect(storage(false)).not.toContain("zfs");
    expect(storage(true)).toEqual([
      "disks",
      "smart",
      "md",
      "zfs",
      "filesystems",
      "shared-folders",
    ]);
  });

  it("marks ZFS current on a pool's page, a file system's page and the ZFS flows", () => {
    expect(isCurrent("/storage/zfs", "/storage/zfs")).toBe(true);
    expect(isCurrent("/storage/zfs/pools/tank", "/storage/zfs")).toBe(true);
    expect(isCurrent("/storage/zfs/fs/tank/media", "/storage/zfs")).toBe(true);
    expect(isCurrent("/storage/zfs/create", "/storage/zfs")).toBe(true);
    expect(isCurrent("/usermgmt/groups/family", "/usermgmt/groups")).toBe(true);
    expect(isCurrent("/usermgmt/groups/add", "/usermgmt/groups")).toBe(true);
    expect(isCurrent("/usermgmt/users/alex", "/usermgmt/users")).toBe(true);
    expect(isCurrent("/usermgmt/groups/family", "/usermgmt/users")).toBe(false);
    expect(isCurrent("/storage/zfsx", "/storage/zfs")).toBe(false);
    // A shared folder's page and "Add a shared folder" mark Shared folders (phase 5 shares 10.2).
    expect(
      isCurrent(
        "/storage/shared-folders/00000000-0000-4000-8000-000000000005",
        "/storage/shared-folders",
      ),
    ).toBe(true);
    expect(
      isCurrent("/storage/shared-folders/add", "/storage/shared-folders"),
    ).toBe(true);
    expect(
      isCurrent("/storage/shared-foldersx", "/storage/shared-folders"),
    ).toBe(false);
  });

  it("lists SMB, NFS, Rsync jobs, Rsync server and SSH, in that order (redesign-services 10)", () => {
    const services = navFor("admin").find((g) => g.group === "services");
    expect(services?.pages.map((p) => p.item)).toEqual([
      "smb",
      "nfs",
      "rsync",
      "rsync-server",
      "ssh",
    ]);
    expect(services?.pages.map((p) => builtRoute(p))).toEqual([
      "/services/smb",
      "/services/nfs",
      "/services/rsync",
      "/services/rsync/server",
      "/services/ssh",
    ]);
  });

  it("marks Rsync jobs on a job's page and Add a job, and only Rsync server on the server's page", () => {
    const jobs = "/services/rsync";
    const server = "/services/rsync/server";
    expect(isCurrent(jobs, jobs)).toBe(true);
    expect(isCurrent("/services/rsync/jobs/add", jobs)).toBe(true);
    expect(
      isCurrent(
        "/services/rsync/jobs/00000000-0000-4000-8000-00000000000f",
        jobs,
      ),
    ).toBe(true);
    expect(isCurrent(server, jobs)).toBe(false);
    expect(isCurrent(server, server)).toBe(true);
    expect(isCurrent(jobs, server)).toBe(false);
    expect(isCurrent("/services/rsync/jobs/add", server)).toBe(false);
    expect(isCurrent("/services/rsyncd", jobs)).toBe(false);
    const marked = (pathname: string) =>
      NAV_PAGES.filter((p) => isCurrentPage(pathname, p)).map((p) => p.item);
    expect(marked(server)).toEqual(["rsync-server"]);
    expect(marked(jobs)).toEqual(["rsync"]);
    expect(marked("/services/rsync/jobs/add")).toEqual(["rsync"]);
  });

  it("marks RAID current on an array's page and the RAID flows", () => {
    expect(isCurrent("/storage/md", "/storage/md")).toBe(true);
    expect(isCurrent("/storage/md/md0", "/storage/md")).toBe(true);
    expect(isCurrent("/storage/md/create", "/storage/md")).toBe(true);
    expect(isCurrent("/storage/md/md0/add", "/storage/md")).toBe(true);
    expect(isCurrent("/storage/mdx", "/storage/md")).toBe(false);
  });

  it("gives a normal user only their account", () => {
    const nav = navFor("user");
    expect(nav).toHaveLength(1);
    expect(nav[0]?.group).toBe("account");
    expect(nav[0]?.pages.map((p) => p.item)).toEqual(["settings"]);
  });
});

describe("findNavPage", () => {
  it("selects a page only from the table", () => {
    expect(findNavPage("services", "nfs")?.classic).toBe("/#/services/nfs");
    expect(findNavPage("services", "telnet")).toBeUndefined();
    expect(findNavPage("constructor", "toString")).toBeUndefined();
    expect(findNavPage("__proto__", "x")).toBeUndefined();
    expect(findNavPage("account", "password")).toBeUndefined();
    // The Rsync server's page is at /services/rsync/server, not also at /services/rsync-server.
    expect(findNavPage("services", "rsync-server")).toBeUndefined();
  });
});

describe("the table", () => {
  it("names each classic page in the hash form the classic interface routes by", () => {
    for (const page of NAV_PAGES) {
      // System logs names its "Logs" sub-page: the stock group page has two. ZFS names its "Pools"
      // sub-page: the plugin's group page has eight. The Rsync server is a sub-page of Rsync there.
      expect(page.classic).toBe(
        page.item === "system-logs"
          ? "/#/diagnostics/system-logs/logs"
          : page.item === "zfs"
            ? "/#/storage/zfs/pools"
            : page.item === "rsync-server"
              ? "/#/services/rsync/server"
              : `/#/${page.group}/${page.item}`,
      );
      expect(page.labelKey).toBe(`nav.items.${page.group}.${page.item}`);
    }
  });

  it("gives the pages built here their own routes", () => {
    expect(
      NAV_PAGES.flatMap((p) => {
        const route = builtRoute(p);
        return route ? [route] : [];
      }),
    ).toEqual([
      "/network/general",
      "/network/interfaces",
      "/network/proxy",
      "/network/firewall",
      "/storage/disks",
      "/storage/smart",
      "/storage/md",
      "/storage/zfs",
      "/storage/filesystems",
      "/storage/shared-folders",
      "/services/smb",
      "/services/nfs",
      "/services/rsync",
      "/services/rsync/server",
      "/services/ssh",
      "/usermgmt/settings",
      "/usermgmt/users",
      "/usermgmt/groups",
      "/diagnostics/system-logs",
      "/diagnostics/processes",
      "/diagnostics/services",
      "/account/settings",
    ]);
  });

  it("keeps every other classic link in the hash form, and the start page as it is", () => {
    expect(CLASSIC_HOME).toBe("/");
    expect(CLASSIC_HTTPS_SETTINGS).toBe("/#/system/workbench/settings");
    for (const path of Object.values(CLASSIC)) {
      expect(path).toMatch(/^\/#\/[a-z-]+(\/[a-z-]+)+$/);
    }
  });
});

describe("isCurrent", () => {
  it("marks Interfaces on an interface's page and on the set-up forms, and General on its own", () => {
    for (const path of [
      "/network/interfaces",
      "/network/interfaces/enp2s0",
      "/network/interfaces/add/port",
      "/network/interfaces/add/bond",
    ]) {
      expect(isCurrent(path, "/network/interfaces")).toBe(true);
    }
    expect(isCurrent("/network/interfacesx", "/network/interfaces")).toBe(
      false,
    );
    expect(isCurrent("/network/general", "/network/interfaces")).toBe(false);
    expect(isCurrent("/network/general", "/network/general")).toBe(true);
    expect(isCurrent("/network/general/x", "/network/general")).toBe(false);
  });

  it("marks File systems on a file system's page and on both add-storage flows", () => {
    for (const path of [
      "/storage/filesystems",
      "/storage/filesystems/00000000-0000-4000-8000-000000000001",
      "/storage/filesystems/add",
      "/storage/filesystems/add-multi",
    ]) {
      expect(isCurrent(path, "/storage/filesystems")).toBe(true);
    }
    expect(isCurrent("/storage/disks", "/storage/filesystems")).toBe(false);
    expect(isCurrent("/storage/filesystemsx", "/storage/filesystems")).toBe(
      false,
    );
  });

  it("marks the account item at both of its addresses", () => {
    expect(isCurrent("/account/settings", "/account/settings")).toBe(true);
    expect(isCurrent("/account/password", "/account/settings")).toBe(true);
    expect(isCurrent("/services/ssh", "/account/settings")).toBe(false);
    expect(isCurrent("/services/ssh", "/services/ssh")).toBe(true);
  });

  it("marks Services on every one of its tabs, and nothing else under Diagnostics", () => {
    for (const tab of ["smb", "nfs", "ssh"]) {
      expect(
        isCurrent(`/diagnostics/services/${tab}`, "/diagnostics/services"),
      ).toBe(true);
    }
    expect(isCurrent("/diagnostics/services", "/diagnostics/services")).toBe(
      true,
    );
    expect(isCurrent("/diagnostics/services-x", "/diagnostics/services")).toBe(
      false,
    );
    expect(isCurrent("/diagnostics/processes", "/diagnostics/services")).toBe(
      false,
    );
  });

  it("marks Disks on a disk's page and S.M.A.R.T. on each of its pages", () => {
    expect(isCurrent("/storage/disks/sdb", "/storage/disks")).toBe(true);
    expect(isCurrent("/storage/disks", "/storage/disks")).toBe(true);
    expect(isCurrent("/storage/disks-x", "/storage/disks")).toBe(false);
    for (const page of ["overview", "self-tests", "settings", "set-up"]) {
      expect(isCurrent(`/storage/smart/${page}`, "/storage/smart")).toBe(true);
    }
    expect(isCurrent("/storage/smart/overview", "/storage/disks")).toBe(false);
  });
});

describe("the jump keys", () => {
  it("use each letter once, never g, and only for pages that exist", () => {
    const letters = Object.values(JUMP_KEYS);
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters).not.toContain("g");
    for (const route of Object.keys(JUMP_KEYS)) {
      expect(
        route === "/" ||
          NAV_PAGES.some((p) => "route" in p && p.route === route),
      ).toBe(true);
    }
  });
});

describe("isCurrentPage", () => {
  it("marks a built page by its routes and a classic-only page by its own address", () => {
    const disks = findNavPage("storage", "disks")!;
    const cron = findNavPage("system", "cron")!;
    expect(isCurrentPage("/storage/disks/sdb", disks)).toBe(true);
    expect(isCurrentPage("/system/cron", cron)).toBe(true);
    expect(isCurrentPage("/system/cron", disks)).toBe(false);
  });
});

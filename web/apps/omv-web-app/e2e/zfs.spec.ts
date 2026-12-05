// SPDX-License-Identifier: GPL-3.0-or-later
// A NAS with a ZFS pool, in the production build under the snippet's headers, on the mock's fsZfs
// scenario: the test VM's captured lists with the mirror tank on sdb and sdc and its file system
// tank/media, each listed with no UUID (null). The dashboard, File systems, Disks, a member disk's page
// and Add storage all load without a page error (support/fixtures.ts fails the test on any page error,
// console error or CSP violation), show the ZFS file systems with their usage and no page of their own,
// and never offer the pool's disks. Then the rebuilt ZFS pages on the remembering ZFS mock
// (redesign-zfs.md 2 to 4): the list's summary, a pool's page, creating a pool from one form whose
// primary opens the shared erase confirmation where every device name is typed, a snapshot, and the
// typed deletes.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard, openNavGroup } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";
const ZFS_LINE =
  "Part of the ZFS pool tank. It is managed with the pool in the classic interface, not here.";
const ZFS_BLOCKER =
  "It is part of the ZFS pool tank. Wiping it would damage the pool.";

/** A locale string with its {{tokens}} filled, as i18next would. */
function say(template: string, values: Record<string, string | number>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    String(values[key]),
  );
}

async function signInWithZfs(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
  // The storage calls are the scenario's from a fresh load of the start page on.
  const calls = await answerWithScenario(page, "fsZfs", STORAGE_CALLS);
  await page.goto("/ui/");
  await expectDashboard(page);
  return calls;
}

test("the dashboard, File systems and Disks load with a ZFS pool present", async ({
  page,
  rpc,
}) => {
  const calls = await signInWithZfs(page);
  expect(rpc.calls).toContain("Session.login");

  // Dashboard: the pool is one row of the map for its file systems (ZFS design 10.1), as text: this
  // story has no ZFS plugin answering, so the pool has no page here.
  const map = page.getByRole("list", { name: copy.dashboard.map.rowsLabel });
  const pool = map.getByRole("listitem", { name: /^tank: / });
  await expect(
    pool.getByRole("meter", {
      name: say(copy.dashboard.map.space, { name: "tank" }),
    }),
  ).toBeVisible();
  // Its file systems are not rows of their own.
  await expect(map.getByRole("listitem", { name: /^tank\// })).toHaveCount(0);
  await expect(
    page.getByRole("main").locator('a[href^="/ui/storage/zfs"]'),
  ).toHaveCount(0);
  expect(calls).toContain("FileSystemMgmt.enumerateMountedFilesystems");

  // File systems: listed, said to be managed with the pool, no page and no action.
  await openNavGroup(page, "storage");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.storage.filesystems })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.filesystems.title }),
  ).toBeVisible();
  const table = page.getByRole("table", {
    name: copy.filesystems.tableLabel,
    exact: true,
  });
  const media = table.getByRole("row").filter({ hasText: "tank/media" });
  await expect(media).toContainText(ZFS_LINE);
  await expect(media).toContainText("ZFS");
  // Its disks are links to their pages; nothing leads to a page of its own.
  await expect(media.locator('a[href^="/ui/storage/filesystems"]')).toHaveCount(
    0,
  );
  await expect(media.getByRole("button")).toHaveCount(0);
  await expect(
    table.getByRole("link", { name: "Open file system EXT4 on /dev/sda1" }),
  ).toBeVisible();
  // Never in the group found on the disks, and never offered for mounting.
  await expect(page.getByRole("button", { name: /^Mount tank/ })).toHaveCount(
    0,
  );

  // Disks: the pool's disks are part of it.
  await openNavGroup(page, "storage");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.storage.disks, exact: true })
    .click();
  const disks = page.getByRole("table", { name: copy.disks.tableLabel });
  for (const device of ["/dev/sdb", "/dev/sdc"]) {
    await expect(
      disks.getByRole("row").filter({
        has: page.getByRole("link", { name: `Open disk ${device}` }),
      }),
    ).toContainText("Part of ZFS pool tank");
  }

  // A member's page refuses the wipe, naming the pool.
  await disks.getByRole("link", { name: "Open disk /dev/sdb" }).click();
  const wipe = page.getByRole("region", { name: "Wipe this disk" });
  await expect(wipe).toContainText(ZFS_BLOCKER);
  await expect(
    wipe.getByRole("button", { name: "Wipe disk…" }),
  ).toHaveAttribute("aria-disabled", "true");
  expect(calls).not.toContain("DiskMgmt.wipe");
});

test("Add storage never offers a ZFS pool's disks", async ({ page, rpc }) => {
  const calls = await signInWithZfs(page);
  expect(rpc.calls).toContain("Session.login");
  await page.goto("/ui/storage/filesystems/add");
  await expect(
    page.getByRole("heading", { level: 1, name: copy.addStorage.title }),
  ).toBeVisible();
  // A drive card's name ends with its device: "8.0 GiB disk, /dev/sdd".
  await expect(
    page.getByRole("radio", { name: /, \/dev\/sdd$/ }),
  ).toBeVisible();
  for (const device of ["sdb", "sdc"]) {
    await expect(
      page.getByRole("radio", { name: new RegExp(`, /dev/${device}$`) }),
    ).toHaveCount(0);
  }
  await page
    .getByRole("button", { name: /^Disks that cannot be used/ })
    .click();
  await expect(page.getByText(ZFS_BLOCKER)).toHaveCount(2);
  expect(calls).not.toContain("FileSystemMgmt.create");
});

// ---- The ZFS pages on the remembering ZFS mock (phase 5 ZFS design 1 to 9, 15.1) ----------------

async function signInWith(
  page: Page,
  rpc: { calls: readonly string[] },
  scenario: Parameters<typeof answerWithScenario>[1],
) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
  expect(rpc.calls).toContain("Session.login");
  const calls = await answerWithScenario(page, scenario, STORAGE_CALLS);
  await page.goto("/ui/");
  await expectDashboard(page);
  return calls;
}

/** A page change runs in a view transition; resizing during one aborts it, and the router leaves that
 * rejection unhandled. Waits until no transition is running. */
async function transitionEnded(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) =>
          (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith(
            "::view-transition",
          ),
        )
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

async function expectNoSidewaysScroll(page: Page, tables: string[] = []) {
  await transitionEnded(page);
  await page.setViewportSize({ width: 320, height: 800 });
  // The forms and tables choose their layout from their own width, a frame after a resize: the page
  // is measured once it has had that frame.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      { message: "the page scrolls sideways at 320px", timeout: 2_000 },
    )
    .toBeLessThanOrEqual(0);
  // The named tables keep their key facts on screen: their frames do not scroll sideways either.
  for (const name of tables) {
    const frame = page.getByRole("region", { name, exact: true });
    await expect
      .poll(() => frame.evaluate((el) => el.scrollWidth - el.clientWidth), {
        message: `${name} scrolls sideways at 320px`,
        timeout: 2_000,
      })
      .toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}

test("at a phone's width the pools, a pool's file systems and the snapshots keep their key facts on screen", async ({
  page,
  rpc,
}) => {
  await signInWith(page, rpc, "zfsHostile");
  await page.goto("/ui/storage/zfs");
  await expect(
    page.getByRole("table", { name: copy.zfs.tableLabel }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page, [copy.zfs.tableLabel]);
  await answerWithScenario(page, "zfsMirror", STORAGE_CALLS);
  await page.goto("/ui/storage/zfs/pools/tank");
  await expect(
    page.getByRole("table", { name: "File systems on pool tank" }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page, ["File systems on pool tank"]);
  await page.goto("/ui/storage/zfs/fs/tank/media");
  await expect(
    page.getByRole("table", { name: "Snapshots of tank/media" }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page, ["Snapshots of tank/media"]);
});

const ZFS_CHANGES = [
  "Zfs.addPool",
  "Zfs.addObject",
  "Zfs.setProperties",
  "Zfs.quickSnapshot",
  "Zfs.rollbackSnapshot",
  "Zfs.deleteObjectBg",
  "Zfs.scrubPool",
  "Zfs.stopScrub",
  "Zfs.deviceReplace",
  "Zfs.deviceOffline",
  "Zfs.deviceOnline",
  "Zfs.clearPool",
];

test("the ZFS menu item, the list and a pool's page, changing nothing; the dashboard row", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "zfsDegraded");
  // The dashboard reads getPoolStatus once, and names the degraded pool with its page (10.1, P14).
  const needs = page
    .getByRole("region", { name: copy.dashboard.needs.label })
    .getByRole("listitem")
    .filter({ hasText: copy.dashboard.attention.zfsDegraded });
  await expect(needs).toContainText("tank");
  await expect(
    needs.getByRole("link", { name: say(copy.zfs.open, { pool: "tank" }) }),
  ).toHaveAttribute("href", "/ui/storage/zfs/pools/tank");
  expect(calls).not.toContain("Zfs.listPools");
  await openNavGroup(page, "storage");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.storage.zfs })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.zfs.title }),
  ).toBeVisible();
  // The summary under the title counts the pools and names the one that needs the reader.
  const summary = page
    .getByRole("status")
    .filter({ hasText: say(copy.zfs.pages.summary.count_one, { count: 1 }) });
  await expect(summary).toContainText(
    say(copy.zfs.pages.summary.problem.offlineDisk_one, { pool: "tank" }),
  );
  await expectNoSidewaysScroll(page);
  await page
    .getByRole("table", { name: copy.zfs.tableLabel })
    .getByRole("link", { name: say(copy.zfs.open, { pool: "tank" }) })
    .click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: say(copy.zfs.pages.pool.name, { pool: "tank" }),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: copy.zfsPool.todo.offlineTitle }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
  for (const call of ZFS_CHANGES) {
    expect(calls).not.toContain(call);
  }
});

test("creates a mirror with the file system data at one checkpoint, after the typed names", async ({
  page,
  rpc,
}) => {
  test.setTimeout(90_000);
  const calls = await signInWith(page, rpc, "zfsNone");
  await page.goto("/ui/storage/zfs/create");
  await expect(
    page.getByRole("heading", { level: 1, name: copy.zfsCreate.title }),
  ).toBeVisible();
  const layouts = page.getByRole("radiogroup", {
    name: copy.zfsCreate.layoutLabel,
  });
  const mirror = layouts.getByRole("radio", {
    name: copy.zfsCreate.layouts.mirror.title,
    exact: true,
  });
  const stripe = layouts.getByRole("radio", {
    name: copy.zfsCreate.layouts.basic.title,
    exact: true,
  });
  // Nothing is chosen until disks are, and Stripe never is (P3).
  await expect(mirror).not.toBeChecked();
  await expect(stripe).not.toBeChecked();
  // The first free name, and a first file system "data" for shared folders.
  const name = page.getByRole("textbox", { name: copy.zfsCreate.name });
  await expect(name).toHaveValue("pool1");
  await expect(page.getByText(/^A file system named/)).toHaveText(
    "A file system named data, for shared folders.",
  );
  await expectNoSidewaysScroll(page);
  // A drive card's name is its size and kind, then its device: "8.0 GiB disk, /dev/sdb".
  const disks = page.getByRole("group", { name: copy.zfsCreate.disksLabel });
  await disks.getByRole("checkbox", { name: /, \/dev\/sdb$/ }).click();
  await disks.getByRole("checkbox", { name: /, \/dev\/sdc$/ }).click();
  // Two disks: the mirror is the layout shown.
  await expect(mirror).toBeChecked();
  await expect(stripe).not.toBeChecked();
  await name.fill("tank");
  const primary = say(copy.zfsCreate.confirm_other, { count: 2 });
  await page.getByRole("button", { name: primary }).first().click();
  const dialog = page.getByRole("alertdialog", {
    name: say(copy.addStorage.erase.titleSeveral, { count: 2 }),
  });
  await expect(dialog).toBeVisible();
  // Focus starts on Cancel; the destructive button waits for every typed name.
  await expect(
    dialog.getByRole("button", { name: copy.addStorage.cancel }),
  ).toBeFocused();
  const confirm = dialog.getByRole("button", { name: primary });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  const field = dialog.getByRole("textbox", {
    name: say(copy.addStorage.multi.typePrompt, {
      devices: "/dev/sdb /dev/sdc",
    }),
  });
  await field.fill("/dev/sdb");
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await field.fill("/dev/sdb /dev/sdc");
  await field.press("Enter");
  expect(calls).not.toContain("Zfs.addPool");
  const before = calls.length;
  await confirm.click();
  await expect(
    page.getByRole("heading", {
      name: say(copy.zfsCreate.done.title, { name: "tank" }),
    }),
  ).toBeVisible({ timeout: 60_000 });
  const run = calls.slice(before);
  expect(run.indexOf("Zfs.getEmptyCandidates")).toBeLessThan(
    run.indexOf("Zfs.addPool"),
  );
  expect(run.indexOf("Zfs.addPool")).toBeLessThan(run.indexOf("Zfs.addObject"));
  expect(run.filter((c) => c === "Config.applyChangesBg")).toHaveLength(1);
  // The end leads to "Share a folder on it" (shares design 6.7).
  await expect(
    page.getByRole("link", { name: copy.addStorage.handover.button }),
  ).toHaveAttribute("href", "/ui/storage/shared-folders/add");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: copy.zfsCreate.done.open }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: say(copy.zfs.pages.pool.name, { pool: "tank" }),
    }),
  ).toBeVisible();
});

test("a file system's snapshot is taken, then its file system and the pool are deleted", async ({
  page,
  rpc,
}) => {
  test.setTimeout(120_000);
  const calls = await signInWith(page, rpc, "zfsMirror");
  await page.goto("/ui/storage/zfs/fs/tank/media");
  await expect(
    page.getByRole("heading", { level: 2, name: copy.zfsSnap.title }),
  ).toBeVisible();
  await page.getByRole("button", { name: copy.zfsSnap.take }).click();
  await expect
    .poll(() => calls.filter((c) => c === "Zfs.quickSnapshot"))
    .toHaveLength(1);
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: copy.zfsDelete.fs.open }).click();
  let dialog = page.getByRole("alertdialog");
  await expect(
    dialog.getByRole("button", { name: copy.zfsDelete.cancel }),
  ).toBeFocused();
  await dialog.getByRole("textbox").fill("tank/media");
  await dialog.getByRole("button", { name: copy.zfsDelete.fs.confirm }).click();
  await expect(page.getByText("tank/media was deleted.")).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole("link", { name: "Open pool tank" }).click();
  await page.getByRole("button", { name: copy.zfsDelete.pool.open }).click();
  dialog = page.getByRole("alertdialog");
  await dialog.getByRole("textbox").fill("tank");
  await dialog
    .getByRole("button", { name: copy.zfsDelete.pool.confirm })
    .click();
  await expect(page.getByText("Pool tank was deleted.")).toBeVisible({
    timeout: 60_000,
  });
  expect(calls.filter((c) => c === "Zfs.deleteObjectBg")).toHaveLength(2);
  expect(calls.filter((c) => c === "Config.applyChangesBg")).toHaveLength(2);
});

test("without the plugin: no menu item and the page says what to install", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "zfsNoPlugin");
  await page.goto("/ui/storage/zfs");
  await expect(page.getByText(copy.zfs.notInstalled.title)).toBeVisible();
  await openNavGroup(page, "storage");
  await expect(
    page
      .getByRole("navigation", { name: copy.app.navigation })
      .getByRole("link", { name: copy.nav.items.storage.zfs }),
  ).toHaveCount(0);
  for (const call of ZFS_CHANGES) {
    expect(calls).not.toContain(call);
  }
});

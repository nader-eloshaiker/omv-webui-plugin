// SPDX-License-Identifier: GPL-3.0-or-later
// RAID in the production build, under the snippet's headers (UI-1, Trusted Types enforced), on the
// app's remembering RAID mock (phase 5 RAID design 1 to 7, 15.1): the list from the menu, creating a
// mirror that goes on into a mounted file system, Flow F on a mirror with a failed disk (take it out,
// add the new one, watch it rebuild), a typed delete, and the not-installed state with no menu item.
// Create and Add are one form each with the summary beside it; the primary opens the erase
// confirmation, where every device name is typed (redesign-raid.md 4, 5). Nothing changes an array
// before its confirmation and its re-reads. Any CSP or Trusted Types violation, console error, page
// error or request to another origin fails a test (support/fixtures.ts). Each page is also shown at
// 320 CSS px without sideways scroll.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard, openNavGroup } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/**
 * Signed in through the shared mock, then the storage calls are the scenario's from a fresh load of
 * the start page on: the shell's RAID probe then asks the scenario too.
 */
async function signInWith(
  page: Page,
  rpc: { calls: readonly string[] },
  scenario: Parameters<typeof answerWithScenario>[1],
) {
  await signIn(page);
  expect(rpc.calls).toContain("Session.login");
  const calls = await answerWithScenario(page, scenario, STORAGE_CALLS);
  await page.goto("/ui/");
  await expectDashboard(page);
  return calls;
}

/** A locale string with its {{tokens}} filled, as i18next would. */
function say(template: string, values: Record<string, string | number>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    String(values[key]),
  );
}

async function expectNoSidewaysScroll(page: Page) {
  // A page change runs in a view transition; resizing during one aborts it, and the router leaves
  // that rejection unhandled. Resize once the transition has ended.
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
  await page.setViewportSize({ width: 320, height: 800 });
  // The forms choose their layout from their own width (useFormLayoutWide), a frame after a resize:
  // the page is measured once it has had that frame.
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
  await page.setViewportSize({ width: 1280, height: 720 });
}

const CHANGES = [
  "MdMgmt.create",
  "MdMgmt.add",
  "MdMgmt.grow",
  "MdMgmt.remove",
  "MdMgmt.delete",
  "MdMgmt.setSyncAction",
];

test("the RAID list from the menu, then an array's page, changing nothing", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "raidFailed");
  // The dashboard never reads the arrays: reading them reads a member disk (journal, 2026-11-21).
  await page.waitForTimeout(500);
  expect(calls).not.toContain("MdMgmt.enumerateDevices");
  await openNavGroup(page, "storage");
  await page
    .getByRole("navigation", { name: copy.app.navigation })
    .getByRole("link", { name: copy.nav.items.storage.md })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.raid.title }),
  ).toBeVisible();
  const table = page.getByRole("table", { name: copy.raid.tableLabel });
  await expect(table).toContainText(
    say(copy.raid.disks.working, { working: 1, total: 2 }) +
      copy.raid.disks.separator +
      say(copy.raid.disks.failed_one, { count: 1 }),
  );
  // The summary under the title names the array that needs the reader.
  await expect(
    page.getByText(
      say(copy.raid.summary.problem.failedDisk_one, { device: "md0" }),
    ),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
  await table
    .getByRole("link", { name: say(copy.raid.open, { device: "/dev/md0" }) })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "RAID /dev/md0" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: copy.array.now.failedTitle }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
  for (const call of CHANGES) {
    expect(calls).not.toContain(call);
  }
});

test("creates a mirror that goes on into a mounted file system, only after the typed names", async ({
  page,
  rpc,
}) => {
  test.setTimeout(90_000);
  const calls = await signInWith(page, rpc, "admin");
  await page.goto("/ui/storage/md");
  await page.getByRole("link", { name: copy.raid.create }).first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.raidCreate.title }),
  ).toBeVisible();
  const mirror = page.getByRole("radio", {
    name: `${copy.raidCreate.levels.mirror.title} ${copy.raidCreate.levels.mirror.term}`,
  });
  const stripe = page.getByRole("radio", {
    name: `${copy.raidCreate.levels.stripe.title} ${copy.raidCreate.levels.stripe.term}`,
  });
  // Stripe is never preselected (P3, D24).
  await expect(stripe).not.toBeChecked();
  await expectNoSidewaysScroll(page);
  // A drive card's name is its size and kind, then its device: "8.0 GiB disk, /dev/sdb".
  await page.getByRole("checkbox", { name: /, \/dev\/sdb$/ }).click();
  await page.getByRole("checkbox", { name: /, \/dev\/sdc$/ }).click();
  // Two disks: the mirror is the recommended level, and the one shown.
  await expect(mirror).toBeChecked();
  await expect(stripe).not.toBeChecked();
  const primary = say(copy.raidCreate.primary.erase_other, {
    count: 2,
    noun: copy.raidCreate.levels.mirror.noun,
  });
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
  expect(calls).not.toContain("MdMgmt.create");
  const before = calls.length;
  await confirm.click();
  await expect(
    page.getByRole("heading", { name: copy.raidCreate.done.title }),
  ).toBeVisible({ timeout: 60_000 });
  const run = calls.slice(before);
  expect(run.indexOf("MdMgmt.getCandidates")).toBeLessThan(
    run.indexOf("MdMgmt.create"),
  );
  expect(run.indexOf("MdMgmt.create")).toBeLessThan(
    run.indexOf("FileSystemMgmt.create"),
  );
  expect(run.filter((c) => c === "Config.applyChangesBg")).toHaveLength(1);
  // The end leads to "Share a folder on it" (shares design 6.7).
  await expect(
    page.getByRole("link", { name: copy.addStorage.handover.button }),
  ).toHaveAttribute("href", "/ui/storage/shared-folders/add");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: copy.raidCreate.done.open }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "RAID /dev/md0" }),
  ).toBeVisible();
  await expect(page.getByRole("progressbar").first()).toBeVisible();
});

test("Flow F: takes the failed disk out, adds the new one, and the array rebuilds", async ({
  page,
  rpc,
}) => {
  test.setTimeout(90_000);
  const calls = await signInWith(page, rpc, "raidFailed");
  await page.goto("/ui/storage/md/md0");
  await page
    .getByRole("button", {
      name: say(copy.array.now.takeOut, { device: "sdb" }),
    })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(
    dialog.getByRole("heading", {
      name: "Take /dev/sdb out of RAID /dev/md0?",
    }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: copy.raidRemove.cancel }),
  ).toBeFocused();
  await dialog
    .getByRole("button", { name: copy.raidRemove.confirmPlain })
    .click();
  await expect(
    page.getByText("/dev/sdb was taken out of RAID /dev/md0."),
  ).toBeVisible();
  expect(calls.filter((c) => c === "MdMgmt.remove")).toHaveLength(1);
  await expect(
    page.getByRole("heading", { name: copy.array.now.missingTitle }),
  ).toBeVisible();
  await page.getByRole("link", { name: copy.array.now.addNew }).first().click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: say(copy.raidAdd.title, { name: "md0" }),
    }),
  ).toBeVisible();
  // Taking the disk out left the array's settings pending: the flow applies them first (R1).
  await expect(page.getByText(copy.addStorage.preflightTitle)).toBeVisible();
  await page.getByRole("button", { name: copy.addStorage.applyThem }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Apply 2 changes" })
    .click();
  // The disk just taken out keeps the array's marks: it is offered to be erased first.
  await page
    .getByRole("group", { name: copy.addStorage.drives.reuse })
    .getByRole("radio", { name: /, \/dev\/sdb$/ })
    .click();
  const primary = say(copy.raidAdd.primary.replace, { device: "sdb" });
  await page.getByRole("button", { name: primary }).first().click();
  const erase = page.getByRole("alertdialog", {
    name: say(copy.addStorage.erase.title, { device: "sdb" }),
  });
  const confirm = erase.getByRole("button", { name: primary });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await erase
    .getByRole("textbox", {
      name: say(copy.addStorage.typePrompt, { device: "/dev/sdb" }),
    })
    .fill("/dev/sdb");
  expect(calls).not.toContain("MdMgmt.add");
  await confirm.click();
  await expect(
    page.getByRole("heading", { name: copy.raidAdd.done.replaceTitle }),
  ).toBeVisible({ timeout: 60_000 });
  const run = calls.slice(calls.indexOf("MdMgmt.remove") + 1);
  expect(run.indexOf("DiskMgmt.wipe")).toBeLessThan(run.indexOf("MdMgmt.add"));
  await page.getByRole("link", { name: copy.raidCreate.done.open }).click();
  await expect(
    page.getByRole("heading", { name: copy.array.now.rebuildingTitle }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
});
test("deletes an empty array only after its name is typed", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "raidMirror");
  await page.goto("/ui/storage/md/md0");
  const open = page.getByRole("button", { name: copy.raidDelete.open });
  await expect(open).toHaveAttribute("aria-disabled", "false");
  await open.click();
  const dialog = page.getByRole("alertdialog");
  await expect(
    dialog.getByRole("heading", { name: "Delete RAID /dev/md0?" }),
  ).toBeVisible();
  const field = dialog.getByRole("textbox", {
    name: "Type /dev/md0 to confirm.",
  });
  await field.fill("/dev/md0");
  await field.press("Enter");
  expect(calls).not.toContain("MdMgmt.delete");
  await dialog.getByRole("button", { name: copy.raidDelete.confirm }).click();
  await expect(page.getByText("RAID /dev/md0 was deleted.")).toBeVisible();
  expect(calls.filter((c) => c === "MdMgmt.delete")).toHaveLength(1);
});

test("without the plugin there is no RAID item, and its address says what to install", async ({
  page,
  rpc,
  observed,
}) => {
  const calls = await signInWith(page, rpc, "raidNoPlugin");
  const nav = page.getByRole("navigation", { name: copy.app.navigation });
  await openNavGroup(page, "storage");
  await expect(
    nav.getByRole("link", { name: copy.nav.items.storage.filesystems }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: copy.nav.items.storage.md, exact: true }),
  ).toHaveCount(0);
  expect(calls).toContain("MdMgmt.getCandidates");
  expect(calls).not.toContain("MdMgmt.enumerateDevices");
  await page.goto("/ui/storage/md");
  await expect(page.getByText(copy.raid.notInstalled.title)).toBeVisible();
  await expectNoSidewaysScroll(page);
  // OMV's 404 for a service it does not know is the expected answer here, and the only failure.
  const notFound = /status of 404 \(Not Found\) \(http:\/\/[^)]+\/rpc\.php\)$/;
  observed.consoleErrors.splice(
    0,
    observed.consoleErrors.length,
    ...observed.consoleErrors.filter((m) => !notFound.test(m)),
  );
});

test("makes a RAID5 bigger with the free disk, only after its name is typed", async ({
  page,
  rpc,
}) => {
  test.setTimeout(90_000);
  const calls = await signInWith(page, rpc, "raidRaid5Free");
  await page.goto("/ui/storage/md/md0");
  await page.getByRole("link", { name: copy.raidAdd.open }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: say(copy.raidAdd.title, { name: "md0" }),
    }),
  ).toBeVisible();
  // What the disk is for has no default (D15).
  const spare = page.getByRole("radio", { name: copy.raidAdd.purposeSpare });
  const bigger = page.getByRole("radio", { name: copy.raidAdd.purposeBigger });
  await expect(spare).not.toBeChecked();
  await expect(bigger).not.toBeChecked();
  await bigger.click();
  await page.getByRole("checkbox", { name: /, \/dev\/sdd$/ }).click();
  // The summary says, before the button is pressed, that growing the array cannot be undone.
  await expect(
    page.getByRole("list", { name: copy.addStorage.summaryLabel }).first(),
  ).toContainText(/md0 grows from .* cannot be undone/);
  const primary = say(copy.raidAdd.primary.bigger, {
    device: "sdd",
    name: "md0",
  });
  await page.getByRole("button", { name: primary }).first().click();
  const dialog = page.getByRole("alertdialog", {
    name: say(copy.addStorage.erase.title, { device: "sdd" }),
  });
  const confirm = dialog.getByRole("button", { name: primary });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  const field = dialog.getByRole("textbox", {
    name: say(copy.addStorage.typePrompt, { device: "/dev/sdd" }),
  });
  await field.fill("/dev/sdd");
  await field.press("Enter");
  expect(calls).not.toContain("MdMgmt.grow");
  await confirm.click();
  await expect(
    page.getByRole("heading", { name: copy.raidAdd.done.biggerTitle }),
  ).toBeVisible({ timeout: 60_000 });
  expect(calls.filter((c) => c === "MdMgmt.grow")).toHaveLength(1);
  expect(calls).not.toContain("MdMgmt.add");
  await expectNoSidewaysScroll(page);
});

test("at a phone's width the list and the disks keep their key facts on screen", async ({
  page,
  rpc,
}) => {
  await signInWith(page, rpc, "raidFailed");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/ui/storage/md");
  const table = page.getByRole("table", { name: copy.raid.tableLabel });
  const onScreen = async (text: string | RegExp) => {
    const box = await table.getByText(text).first().boundingBox();
    expect(box, `${String(text)} is shown`).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
  };
  await onScreen(copy.raid.level.raid1);
  await onScreen(say(copy.raid.disks.working, { working: 1, total: 2 }));
  await page.goto("/ui/storage/md/md0");
  const disks = page.getByRole("table", { name: "Disks of RAID /dev/md0" });
  const role = await disks
    .getByText(copy.raidRole.failed)
    .first()
    .boundingBox();
  expect((role?.x ?? 0) + (role?.width ?? 0)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 720 });
});

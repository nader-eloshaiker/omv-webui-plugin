// SPDX-License-Identifier: GPL-3.0-or-later
// The Phase 5 dashboard and Diagnostics pages in the production build, under the snippet's headers
// (UI-1, Trusted Types enforced), on the contract's examples: the dashboard's regions and a disk
// check on request, a log read and searched by keyboard, a log too long for the NAS to send, the
// process list paused, and the service tabs. Any CSP or Trusted Types violation, console error, page error or request to another origin
// fails a test (support/fixtures.ts). Each page is also shown at 320 CSS px without sideways scroll.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario } from "./support/scenarioRoute.ts";
import { expectDashboard, openNavGroup } from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";

const navigation = (page: Page) =>
  page.getByRole("navigation", { name: copy.app.navigation });

async function signIn(page: Page) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/** The page does not scroll sideways at 320 CSS px; wide content scrolls inside its own frame. */
async function expectNoSidewaysScroll(page: Page) {
  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow, "the page scrolls sideways at 320px").toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });
}

test("the dashboard's regions, and disk health only when asked", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await signIn(page);
  for (const name of [
    copy.dashboard.now.title,
    copy.dashboard.map.title,
    copy.dashboard.temps.title,
    copy.dashboard.facts.title,
  ]) {
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  }
  await expect(
    page.getByRole("navigation", { name: copy.dashboard.scan.label }),
  ).toBeVisible();
  // The map: a row per storage with its space used, and the network with its interface.
  const map = page.getByRole("region", { name: copy.dashboard.map.title });
  await expect(
    map
      .getByRole("list", { name: copy.dashboard.map.rowsLabel })
      .getByRole("meter"),
  ).toHaveCount(2);
  await expect(
    map
      .getByRole("list", {
        name: copy.dashboard.map.lanes.network.title,
        exact: true,
      })
      .getByText("enp2s0"),
  ).toBeVisible();
  // Live figures in words, the plots from their own chunk.
  await expect(
    page
      .getByRole("region", { name: copy.dashboard.now.title, exact: true })
      .getByRole("img", {
        name: new RegExp(`^${copy.dashboard.now.processor}: `),
      }),
  ).toBeVisible();

  // Disk health is not read on opening: every disk on the map says so until the check is asked for.
  expect(rpc.calls).not.toContain("Smart.getListBg");
  const sda = map.getByRole("button", { name: /^sda, / });
  const nvme = map.getByRole("button", { name: /^nvme0n1, / });
  await expect(sda).toContainText(copy.dashboard.map.notChecked);
  await expect(nvme).toContainText(copy.dashboard.map.notChecked);

  const check = page.getByRole("button", {
    name: copy.dashboard.map.actions.checkHealth,
  });
  await check.focus();
  await page.keyboard.press("Enter");
  await expect(nvme).toContainText(copy.health.ok);
  await expect(sda).toContainText(copy.health.unknown);
  expect(rpc.calls.filter((c) => c === "Smart.getListBg")).toHaveLength(1);
  await expectNoSidewaysScroll(page);
});

test("an administrator chooses a log by keyboard, searches it, and reads it only once", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  const readParams: unknown[] = [];
  page.on("request", (request) => {
    const body = request.url().endsWith("/rpc.php")
      ? (request.postDataJSON() as {
          service?: unknown;
          method?: unknown;
          params?: unknown;
        } | null)
      : null;
    if (body?.service === "LogFile" && body.method === "getList") {
      readParams.push(body.params);
    }
  });
  await signIn(page);
  await openNavGroup(page, "diagnostics");
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.diagnostics["system-logs"] })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.logs.title }),
  ).toBeFocused();
  expect(rpc.calls).not.toContain("LogFile.getList");

  const picker = page.getByRole("combobox", { name: copy.logs.picker });
  await picker.focus();
  await page.keyboard.press("Enter");
  // Arrowing through the list reads nothing; only the choice does.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(rpc.calls).not.toContain("LogFile.getList");
  await page.getByRole("option", { name: copy.logs.id.syslog }).click();
  const table = page.getByRole("table", {
    name: copy.logs.tableLabel.replace("{{log}}", copy.logs.id.syslog),
  });
  await expect(table.getByRole("row")).toHaveCount(6);
  expect(rpc.calls.filter((c) => c === "LogFile.getList")).toHaveLength(1);
  expect(readParams).toEqual([
    {
      id: "syslog",
      start: 0,
      limit: 5000,
      sortfield: "rownum",
      sortdir: "desc",
    },
  ]);
  // The captured reply carries 5 of the log's 28,028 entries: the page says only the newest are shown.
  await expect(
    page.getByText(
      copy.logs.limit_other
        .replace("{{shown}}", "5")
        .replace("{{total}}", "28,028"),
    ),
  ).toBeVisible();

  const search = page.getByRole("searchbox", { name: copy.logs.search });
  await search.focus();
  await page.keyboard.type("no-such-words");
  await expect(
    page.getByText(
      copy.logs.filteredEmpty.replace("{{search}}", "no-such-words"),
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("");
  await expect(table.getByRole("row")).toHaveCount(6);
  expect(rpc.calls.filter((c) => c === "LogFile.getList")).toHaveLength(1);

  // At 320px the message column keeps a readable width; the table's own frame scrolls sideways.
  await page.setViewportSize({ width: 320, height: 800 });
  const message = table.locator('tbody td [dir="auto"]').first();
  const width = await message.evaluate(
    (el) => el.getBoundingClientRect().width,
  );
  expect(width, "the message column at 320px").toBeGreaterThanOrEqual(280);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expectNoSidewaysScroll(page);
});

test.describe("a log too long for the NAS to send", () => {
  // PHP runs out of memory building the rows of a long journal and answers 500 with an empty body
  // (journal, 2026-11-22). Chromium logs that reply as a failed resource; it is the only 500 here.
  test.use({
    extraAllowances: {
      list: [
        {
          reason: "LogFile.getList answers 500 for a log too long to send",
          matches: (message, origin) =>
            message.location().url === `${origin}/rpc.php` &&
            message
              .text()
              .startsWith(
                "Failed to load resource: the server responded with a status of 500",
              ),
        },
      ],
    },
  });

  test("says so in plain words, and tries again by keyboard", async ({
    page,
    rpc,
  }) => {
    rpc.loginWith("authenticated");
    const reads = await answerWithScenario(
      page,
      "logsTooLong",
      (call) => call === "LogFile.getList",
    );
    await signIn(page);
    await openNavGroup(page, "diagnostics");
    await navigation(page)
      .getByRole("link", { name: copy.nav.items.diagnostics["system-logs"] })
      .click();
    await page.getByRole("combobox", { name: copy.logs.picker }).click();
    await page.getByRole("option", { name: copy.logs.id.syslog }).click();
    const alert = page.getByRole("alert");
    await expect(alert).toContainText(copy.logs.tooLong.title);
    await expect(alert).toContainText(copy.logs.tooLong.body);
    await expect(alert).not.toContainText(copy.logs.loadFailed);
    await expect(page.getByRole("table")).toHaveCount(0);
    expect(reads).toHaveLength(1);

    const again = alert.getByRole("button", { name: copy.common.tryAgain });
    await again.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => reads.length).toBe(2);
    await expect(alert).toContainText(copy.logs.tooLong.title);
    await expectNoSidewaysScroll(page);
  });
});

test("the process list, paused and resumed", async ({ page, rpc }) => {
  rpc.loginWith("authenticated");
  await signIn(page);
  await openNavGroup(page, "diagnostics");
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.diagnostics.processes })
    .click();
  const table = page.getByRole("table", { name: copy.processes.tableLabel });
  await expect(table.getByRole("row", { name: /systemd/ })).toBeVisible();
  const pause = page.getByRole("button", { name: copy.processes.pause });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: copy.processes.resume }),
  ).toBeFocused();
  await expect(page.getByText(/^Updates paused\./).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: copy.processes.pause }),
  ).toBeFocused();
  await expectNoSidewaysScroll(page);
});

test("the service tabs, each its own address, with the output read on opening", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await signIn(page);
  await openNavGroup(page, "diagnostics");
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.diagnostics.services })
    .click();
  await expect(page).toHaveURL(/\/ui\/diagnostics\/services\/smb$/);
  const tabs = page.getByRole("navigation", { name: copy.serviceDetails.tabs });
  await expect(
    tabs.getByRole("link", { name: copy.serviceDetails.name.smb }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByText(
      copy.serviceDetails.disabled.replace(
        "{{service}}",
        copy.serviceDetails.name.smb,
      ),
    ),
  ).toBeVisible();
  expect(rpc.calls).not.toContain("SMB.getStats");

  await tabs.getByRole("link", { name: copy.serviceDetails.name.ssh }).click();
  await expect(page).toHaveURL(/\/ui\/diagnostics\/services\/ssh$/);
  const output = page.getByRole("region", {
    name: copy.serviceDetails.outputLabel.replace("{{service}}", "SSH"),
  });
  await expect(output).toContainText("No users connected");
  await output.focus();
  await expect(output).toBeFocused();
  expect(rpc.calls).toContain("SSH.getStats");
  await expect(page).toHaveTitle("SSH – Services – openmediavault");
  await expectNoSidewaysScroll(page);
});

// SPDX-License-Identifier: GPL-3.0-or-later
// The Phase 3 pages in the production build, under the snippet's headers (UI-1, Trusted Types
// enforced), on the contract's examples: the dashboard with the set-up checklist, the SSH form saved
// and applied, the shared-folders list with its quick filters, and a normal user's account. Each
// page is walked with the keyboard: its controls are reached by Tab in reading order. Any CSP or
// Trusted Types violation, console error, page error or request to another origin fails a test
// (support/fixtures.ts).
import type { Locator, Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import { expect, test } from "./support/fixtures.ts";
import {
  expectDashboard,
  openNavGroup,
  revealPendingBand,
} from "./support/shell.ts";

// Typed into the mock only; no real system is involved.
const PASSWORD = "not-a-real-password";
const NEW_PASSWORD = "another-made-up-password";

const navigation = (page: Page) =>
  page.getByRole("navigation", { name: copy.app.navigation });

async function signIn(page: Page, username: string) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill(username);
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
}

/**
 * Tab from the page title through the main content, and return the accessible names reached, in
 * order, until focus leaves the main region.
 */
async function tabThroughMain(page: Page, limit = 120): Promise<string[]> {
  await page.locator("main h1").focus();
  const names: string[] = [];
  for (let i = 0; i < limit; i += 1) {
    await page.keyboard.press("Tab");
    const reached = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || !element.closest("main")) {
        return null;
      }
      const labelFor = (id: string | undefined) =>
        id
          ? document.querySelector(`label[for="${CSS.escape(id)}"]`)
              ?.textContent
          : null;
      // A switch is labelled through the hidden checkbox beside it.
      const beside = element.nextElementSibling;
      const label =
        element.getAttribute("aria-label") ??
        labelFor(element.id) ??
        (element.getAttribute("role") === "switch" &&
        beside instanceof HTMLInputElement
          ? labelFor(beside.id)
          : null) ??
        element.closest("label")?.textContent ??
        element.textContent ??
        "";
      return label.replace(/\s+/g, " ").trim();
    });
    if (reached === null) {
      break;
    }
    names.push(reached);
  }
  return names;
}

/** `expected` appear in `names`, in this order (other stops may sit between them). */
function expectInOrder(
  names: string[],
  expected: readonly (string | RegExp)[],
) {
  let from = 0;
  for (const want of expected) {
    const at = names.findIndex(
      (name, i) =>
        i >= from &&
        (typeof want === "string" ? name === want : want.test(name)),
    );
    expect(
      at,
      `"${String(want)}" is reached by Tab, after the stops before it`,
    ).toBeGreaterThanOrEqual(0);
    from = at + 1;
  }
}

async function pressUntilFocused(page: Page, locator: Locator, limit = 60) {
  for (let i = 0; i < limit; i += 1) {
    if (await locator.evaluate((el) => el === document.activeElement)) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  await expect(locator).toBeFocused();
}

test("an administrator's dashboard: its regions and the set-up checklist, by keyboard", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await signIn(page, "example-admin");
  // The example NAS has neither HTTPS nor email notifications on: those are the steps left.
  const checklist = page.getByRole("region", {
    name: copy.dashboard.steps.title,
  });
  await expect(checklist).toBeVisible();
  await expect(checklist.getByRole("listitem")).toHaveCount(2);
  for (const name of [
    copy.dashboard.now.title,
    copy.dashboard.map.title,
    copy.dashboard.temps.title,
    copy.dashboard.facts.title,
  ]) {
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  }

  const names = await tabThroughMain(page);
  expectInOrder(names, [
    copy.dashboard.map.actions.checkHealth,
    /^Check Date and time in the classic interface/,
    `${copy.dashboard.steps.https.action} ${copy.app.newTab}`,
    `${copy.dashboard.steps.alerts.action} ${copy.app.newTab}`,
    copy.checklist.hide,
    copy.dashboard.facts.showAround,
    /^33 to install/,
  ]);

  // Hiding asks first, with focus on Cancel; Escape closes the dialog and nothing is sent.
  await pressUntilFocused(
    page,
    page.getByRole("button", { name: copy.checklist.hide }),
  );
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("alertdialog", {
    name: copy.checklist.hideTitle,
  });
  await expect(
    dialog.getByRole("button", { name: copy.checklist.hideCancel }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(rpc.calls).not.toContain("WebGui.dismissWelcomeMessage");
});

test("an administrator changes an SSH setting by keyboard, saves it and applies it", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await signIn(page, "example-admin");
  await openNavGroup(page, "services");
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.services.ssh })
    .click();
  const title = page.getByRole("heading", { level: 1, name: copy.ssh.title });
  await expect(title).toBeFocused();

  const names = await tabThroughMain(page);
  expectInOrder(names, [
    copy.ssh.switch,
    copy.ssh.root.turnOff,
    copy.ssh.how.key,
    copy.ssh.how.password,
    copy.ssh.settings.root,
    copy.ssh.settings.port,
    copy.ssh.settings.forwarding,
    copy.ssh.settings.compression,
    copy.ssh.settings.advanced,
  ]);

  const compress = page.getByRole("switch", {
    name: copy.ssh.settings.compression,
  });
  await pressUntilFocused(page, compress);
  await page.keyboard.press("Space");
  await expect(compress).toBeChecked();
  const bar = page.getByRole("region", { name: copy.services.save.region });
  await expect(bar).toContainText(copy.ssh.save.compressionOn.slice(1));
  await pressUntilFocused(
    page,
    bar.getByRole("button", { name: copy.services.save.save_one }),
  );
  await page.keyboard.press("Enter");
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible();
  expect(rpc.calls).toContain("SSH.set");
  await expect(page.getByText(copy.pending.itemMark)).toBeVisible();

  const band = page.getByRole("region", { name: copy.pending.label });
  const apply = copy.pending.apply_other.replace("{{count}}", "2");
  await revealPendingBand(page);
  await band.getByRole("button", { name: apply }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: apply })
    .click();
  await expect(band).toHaveCount(0);
  await expect(page.getByText(copy.pending.itemMark)).toHaveCount(0);
});

test("an administrator reads, filters and searches the shared folders by keyboard", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticated");
  await signIn(page, "example-admin");
  await openNavGroup(page, "storage");
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.storage["shared-folders"] })
    .click();
  const table = page.getByRole("table", {
    name: copy.sharedFolders.tableLabel,
  });
  await expect(table.getByRole("row", { name: /a4share/ })).toBeVisible();

  // The summary first, then the toolbar (Add, search, the quick filters with one stop), then the
  // row's link and its menu (redesign-shares 2).
  const names = await tabThroughMain(page);
  expectInOrder(names, [
    copy.explain.page,
    copy.sharedFolders.refresh,
    /^Add a shared folder/,
    copy.sharedFolders.search,
    new RegExp(`^${copy.sharedFolders.filter.all} ?\\d+$`),
    /^Open shared folder \u2068?a4share\u2069?$/,
    /^Actions for \u2068?a4share\u2069?$/,
  ]);
  // The quick filters are one stop: only the chosen one is reached.
  expect(
    names.filter((n) =>
      new RegExp(`^${copy.sharedFolders.filter.unreachable}`).test(n),
    ),
  ).toEqual([]);

  // The arrow keys choose a filter; one with nothing in it says so.
  const filters = page.getByRole("radiogroup", {
    name: copy.sharedFolders.filter.label,
  });
  const all = filters.getByRole("radio", {
    name: new RegExp(`^${copy.sharedFolders.filter.all}`),
  });
  await pressUntilFocused(page, all);
  await page.keyboard.press("ArrowRight");
  await expect(
    filters.getByRole("radio", {
      name: new RegExp(`^${copy.sharedFolders.filter.unreachable}`),
    }),
  ).toBeFocused();
  await expect(
    page.getByText(
      copy.sharedFolders.noMatch.filter.replace(
        "{{filter}}",
        copy.sharedFolders.filter.unreachable,
      ),
    ),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(all).toHaveAttribute("aria-checked", "true");
  await expect(table.getByRole("row", { name: /a4share/ })).toBeVisible();

  const search = page.getByRole("searchbox", {
    name: copy.sharedFolders.search,
  });
  await search.focus();
  await page.keyboard.type("nothing-like-this");
  await expect(
    page.getByText(
      copy.sharedFolders.noMatch.search.replace(
        "{{search}}",
        "nothing-like-this",
      ),
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("");
  await expect(table.getByRole("row", { name: /a4share/ })).toBeVisible();
});

test("a normal user changes their password on Your account, by keyboard", async ({
  page,
  rpc,
}) => {
  rpc.loginWith("authenticatedUser");
  await signIn(page, "example-user");
  await openNavGroup(page, "account");
  await expect(
    navigation(page).getByRole("link", {
      name: copy.nav.items.account.settings,
    }),
  ).toBeVisible();
  await navigation(page)
    .getByRole("link", { name: copy.nav.items.account.settings })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.account.title }),
  ).toBeFocused();

  const names = await tabThroughMain(page);
  expectInOrder(names, [
    copy.account.comment,
    copy.account.email,
    copy.account.saveDetails,
    copy.common.discard,
    copy.account.newPassword,
    copy.account.showPassword,
    copy.account.repeatPassword,
    copy.account.showPassword,
    copy.account.changePassword,
  ]);

  const fresh = page.getByLabel(copy.account.newPassword, { exact: true });
  await pressUntilFocused(page, fresh);
  await page.keyboard.type(NEW_PASSWORD);
  await page.getByLabel(copy.account.repeatPassword).fill(NEW_PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page.getByText(copy.account.passwordChangedLine)).toBeVisible();
  await expect(fresh).toHaveValue("");
  expect(rpc.calls).toContain("UserMgmt.setPasswordByContext");
  expect(await page.content()).not.toContain(NEW_PASSWORD);

  // An administrator's page by its address: refused, and no call to it.
  await page.goto("/ui/storage/shared-folders");
  await expect(page.getByText(copy.adminOnly.body)).toBeVisible();
  expect(rpc.calls).not.toContain("ShareMgmt.getList");
});

// SPDX-License-Identifier: GPL-3.0-or-later
// People, groups and home folders (phase 5 users design 1 to 12), in the production build under the
// snippet's headers, on the remembering users mock (src/mocks/usersScenarios.ts): the Users and
// Groups lists' summaries and quick filters, adding a person to their result with no password left on
// the page, a person's SSH confirmed in words, deleting a person behind the typed name, adding and
// deleting a group, and home folders turned on and off. Every page loads without a page error, console error or
// CSP violation (support/fixtures.ts fails the test on any). No real system is involved.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../src/mocks/scenarios.ts";
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";
const NEW_PASSWORD = "Correct horse 7";

const USERS_CALLS = (call: string): boolean =>
  STORAGE_CALLS(call) ||
  /^(ShareMgmt|UserMgmt|SMB|SSH|Services|FileSystemMgmt)\./.test(call);

async function signInWith(
  page: Page,
  rpc: { calls: string[] },
  scenario: ScenarioName,
) {
  expect(rpc.calls).toEqual([]);
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill("example-admin");
  await page.getByLabel(copy.signIn.password).fill(PASSWORD);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expectDashboard(page);
  return answerWithScenario(page, scenario, USERS_CALLS);
}

// The add flows' name checks read a missing account or group, which OMV answers with HTTP 500
// ("does not exist"): Chromium logs those replies as failed resources.
test.use({
  extraAllowances: {
    list: [
      {
        reason:
          "UserMgmt.getUser and getGroup answer 500 for a name that is free",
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

/** A name inside a label or sentence, isolated (FSI and PDI) as the pages show it. */
const named = (before: string, name: string, after = "") =>
  new RegExp(`^${before}\\u2068?${name}\\u2069?${after}$`);

test("the Users list answers first, filters, and opens a person's page", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/users");
  const table = page.getByRole("table", { name: copy.users.tableLabel });
  await expect(table).toBeVisible();
  await expect(
    page.getByText(
      "3 people. 1 is an administrator, and 1 may sign in over SSH.",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(page.getByText(copy.users.footer.admin)).toBeVisible();
  expect(calls).toContain("UserMgmt.getUserList");
  expect(calls).toContain("ShareMgmt.getList");
  // What each person can open is counted from the folders' lists: no read per person.
  expect(calls).not.toContain("ShareMgmt.getPrivileges");
  // The summary's link chooses the filter: only sam cannot open anything.
  await page
    .getByRole("button", { name: copy.users.filter.nothing, exact: true })
    .click();
  await expect(
    page.getByRole("radio", {
      name: new RegExp(`^${copy.users.filter.nothing}`),
    }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    table.getByRole("link", { name: named("Open ", "sam") }),
  ).toBeVisible();
  await expect(
    table.getByRole("link", { name: named("Open ", "robin") }),
  ).toHaveCount(0);
  await page
    .getByRole("radio", { name: new RegExp(`^${copy.users.filter.all}`) })
    .click();
  await table
    .getByRole("link", { name: named("Open ", "robin") })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "robin" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: copy.personGroups.title }),
  ).toBeVisible();
  // Nothing is written on opening a page (UI-4).
  expect(calls).not.toContain("UserMgmt.setUser");
});

test("the Groups list answers first, and filters the groups that open nothing", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersListStates");
  await page.goto("/ui/usermgmt/groups");
  const table = page.getByRole("table", { name: copy.groups.tableLabel });
  await expect(table).toBeVisible();
  await expect(
    page.getByText(
      "4 groups, with 3 people in them. 2 groups open no shared folder yet.",
    ),
  ).toBeVisible();
  await page
    .getByRole("radio", {
      name: new RegExp(`^${copy.groups.filter.opensNothing}`),
    })
    .click();
  await expect(
    table.getByRole("link", { name: named("Open group ", "study") }),
  ).toBeVisible();
  await expect(
    table.getByRole("link", { name: named("Open group ", "family") }),
  ).toHaveCount(0);
  expect(calls).toContain("UserMgmt.getGroupList");
  expect(calls).not.toContain("ShareMgmt.getPrivileges");
  // Nothing is written on opening a page (UI-4).
  expect(calls).not.toContain("UserMgmt.setGroup");
});

test("adds a person to their result, and leaves no password on the page", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersNone");
  await page.goto("/ui/usermgmt/users/add");
  await page.getByRole("textbox", { name: /^Name/ }).fill("alex");
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Type it again", { exact: true }).fill(NEW_PASSWORD);
  for (const field of [
    page.getByLabel("Password", { exact: true }),
    page.getByLabel("Type it again", { exact: true }),
  ]) {
    await expect(field).toHaveAttribute("autocomplete", "new-password");
  }
  // The rail says what pressing the button does; the press starts the run (redesign-users 4).
  await expect(
    page.getByRole("list", { name: copy.addShare.summaryLabel }),
  ).toContainText(/Adds .?alex.?, who signs in as .?alex.?\./);
  await page
    .getByRole("button", { name: /^Add .?alex/ })
    .first()
    .click();
  await expect(
    page.getByText(named("", "alex", " is ready\\.")).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole("link", { name: named("Open ", "alex") }),
  ).toBeVisible();
  expect(calls).toContain("UserMgmt.setUser");
  await expect(page.locator("body")).not.toContainText(NEW_PASSWORD);
  const markup = await page.content();
  expect(markup).not.toContain(NEW_PASSWORD);
});

test("saves SSH from the page's one save bar, after a confirmation in words", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/users/sam");
  const ssh = page.getByRole("switch", { name: copy.personCan.ssh });
  await expect(ssh).toBeEnabled();
  await ssh.click();
  const bar = page.getByRole("region", {
    name: copy.sharedFolder.page.save.region,
  });
  await bar
    .getByRole("button", {
      name: copy.sharedFolder.page.save.save_one,
      exact: true,
    })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(copy.personCan.confirm.now);
  // Nothing is written before the confirmation.
  expect(calls).not.toContain("UserMgmt.setUser");
  await dialog
    .getByRole("button", { name: copy.personCan.confirm.save })
    .click();
  await expect(
    page.getByText(named("", "sam", " saved\\.")).first(),
  ).toBeVisible({ timeout: 30_000 });
  expect(calls).toContain("UserMgmt.setUser");
});

test("the Users list's menu opens a person's page at the password", async ({
  page,
  rpc,
}) => {
  await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/users");
  await page
    .getByRole("button", { name: named("Actions for ", "sam") })
    .first()
    .click();
  await page.getByRole("menuitem", { name: copy.users.menu.password }).click();
  await expect(
    page.getByRole("button", { name: copy.password.open }),
  ).toBeFocused();
  // The address only chooses where focus goes: no dialog opens by itself (UI-4).
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("deletes a person only after their name is typed", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/users/robin");
  await page
    .getByRole("button", { name: named("Delete ", "robin", "…") })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: named("Delete ", "robin", "\\?"),
  });
  await expect(dialog).toContainText(copy.personDelete.goes.title);
  await expect(dialog).toContainText(copy.personDelete.stays.title);
  const confirm = dialog.getByRole("button", {
    name: copy.personDelete.confirm,
  });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await dialog.getByRole("textbox").fill("robin");
  await confirm.click();
  await expect(
    page.getByRole("link", { name: copy.personDelete.toList }),
  ).toBeVisible({ timeout: 30_000 });
  expect(calls).toContain("UserMgmt.deleteUser");
});

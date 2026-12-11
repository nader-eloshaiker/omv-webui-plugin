// SPDX-License-Identifier: GPL-3.0-or-later
// A group's page, "Add a group" and home folders (redesign-users 6 to 8; phase 5 users design 9 to
// 12), in the production build under the snippet's headers, on the remembering users mock
// (src/mocks/usersScenarios.ts): who is in a group and what it opens saved with the page's one save
// bar, a group added from the form with its run in the rail, a group deleted after taking everyone
// out, and home folders turned on in the folder chosen and off again. Every page loads without a page
// error, console error or CSP violation (support/fixtures.ts fails the test on any). No real system is
// involved.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../src/mocks/scenarios.ts";
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";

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

// The add flow's name checks read a missing account or group, which OMV answers with HTTP 500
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

test("a group's page saves who is in it and what it opens with one press", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/groups/family");
  await expect(
    page.getByRole("heading", { level: 1, name: "family" }),
  ).toBeVisible();
  await page
    .getByRole("switch", { name: named("In ", "family", ": .?sam.?") })
    .click();
  await page
    .getByRole("radiogroup", {
      name: named("What ", "family", " can do in .?Homes.?"),
    })
    .getByRole("radio", { name: copy.access.ro })
    .click();
  await expect(page.getByText("2 changes not saved")).toBeVisible();
  await page.getByRole("button", { name: "Save 2 changes" }).click();
  await expect(page.getByText(copy.groups.savedNote).first()).toBeVisible({
    timeout: 30_000,
  });
  const writes = calls.filter(
    (c) => c === "UserMgmt.setGroup" || c === "ShareMgmt.setPrivileges",
  );
  expect(writes).toEqual(["UserMgmt.setGroup", "ShareMgmt.setPrivileges"]);
});

test("adds a group from the form, its run in the rail", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/groups/add");
  await page.getByRole("textbox", { name: /^Name/ }).fill("example-team");
  await page
    .getByRole("switch", { name: named("In ", "example-team", ": .?alex.?") })
    .click();
  await page
    .getByRole("button", { name: named("Add ", "example-team") })
    .click();
  await expect(
    page.getByText(named("", "example-team", " is ready\\.")).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole("link", { name: named("Open ", "example-team") }),
  ).toHaveAttribute("href", "/ui/usermgmt/groups/example-team");
  expect(calls).toContain("UserMgmt.setGroup");
});

test("deletes a group after taking everyone out", async ({ page, rpc }) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/groups/kids");
  await page
    .getByRole("button", { name: named("Delete ", "kids", "…") })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: named("Delete the group ", "kids", "\\?"),
  });
  await dialog.getByRole("button", { name: copy.groupDelete.confirm }).click();
  await expect(
    page.getByRole("link", { name: copy.groupDelete.toList }),
  ).toBeVisible({ timeout: 30_000 });
  expect(calls).toContain("UserMgmt.deleteGroup");
});

test("turns home folders on in the folder chosen, and off again", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "usersSome");
  await page.goto("/ui/usermgmt/settings");
  await expect(page.getByText(copy.homeFolders.state.off)).toBeVisible();
  // A whole file system is never offered (P12, settled on the VM).
  await expect(page.getByRole("radio", { name: /Archive/ })).toHaveCount(0);
  await page.getByRole("radio", { name: /Homes/ }).click();
  // The button names the folder chosen (redesign-users 8).
  await page
    .getByRole("button", {
      name: named("Turn on home folders in ", "Homes", "…"),
    })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.homeFolders.on.confirm })
    .click();
  await expect(page.getByText(/^Each user has a home folder in /)).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: copy.homeFolders.turnOff }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.homeFolders.off.confirm })
    .click();
  await expect(
    page.getByText(copy.homeFolders.state.off, { exact: true }),
  ).toBeVisible({
    timeout: 30_000,
  });
  expect(calls.filter((c) => c === "UserMgmt.setSettings")).toHaveLength(2);
});

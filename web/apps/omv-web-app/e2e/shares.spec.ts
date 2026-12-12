// SPDX-License-Identifier: GPL-3.0-or-later
// Shared folders, in the production build under the snippet's headers, on the remembering shares mock
// (src/mocks/sharesScenarios.ts), as rebuilt by redesign-shares.md 2 to 4: the list's summary and
// quick filters; a folder's page where every change is counted by one save bar (3.7) and written with
// the stored record read again first; the bar refusing to share a folder nobody may open (7.3); a
// failed write said in the bar with "Try again" from there; Windows and Mac sharing stopped as a switch
// with no dialog (7.5); Add a shared folder's four questions run to its result (4); the SMB page turned
// off as a change its save bar names; and a delete with every file behind its typed name, focus on
// Cancel.
// Every page loads without a page error, console error or CSP violation (support/fixtures.ts fails the
// test on any). No real system is involved.
import type { Page } from "@playwright/test";
import copy from "../src/locales/en/common.json" with { type: "json" };
import type { ScenarioName } from "../src/mocks/scenarios.ts";
import { expect, test } from "./support/fixtures.ts";
import { answerWithScenario, STORAGE_CALLS } from "./support/scenarioRoute.ts";
import { expectDashboard } from "./support/shell.ts";

// Typed into the mock only.
const PASSWORD = "not-a-real-password";
const LONG = { timeout: 30_000 };

const SHARES_CALLS = (call: string): boolean =>
  STORAGE_CALLS(call) || /^(ShareMgmt|UserMgmt|SMB|NFS)\./.test(call);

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
  return answerWithScenario(page, scenario, SHARES_CALLS);
}

/**
 * A sentence of the locale with its {{tokens}} and <tags></tags> as any text, each name optionally
 * isolated (FSI and PDI) as the pages show names inside a sentence. Anchored at both ends.
 */
const sentence = (template: string, values: Record<string, string> = {}) =>
  new RegExp(
    `^${template
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\\\{\\\{(\w+)\\\}\\\}/g, (_, key: string) =>
        values[key] === undefined
          ? "\\u2068?.+?\\u2069?"
          : `\\u2068?${values[key].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\u2069?`,
      )
      .replace(/<(\w+)><\/\1>/g, "\\u2068?.+?\\u2069?")}$`,
  );

/** The same, unanchored: for a sentence that sits inside longer text. */
const within = (template: string, values: Record<string, string> = {}) =>
  new RegExp(sentence(template, values).source.slice(1, -1));

const openFolder = async (page: Page, name: string) => {
  await page.goto("/ui/storage/shared-folders");
  await page
    .getByRole("link", {
      name: sentence(copy.sharedFolders.open, { folder: name }),
    })
    .click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible(LONG);
};

/** A person's or group's access row on a folder's page or in the add form. */
const accessRow = (page: Page, name: string) =>
  page.getByRole("radiogroup", {
    name: sentence(copy.access.rowLabel, { name }),
  });

const smbSection = (page: Page) =>
  page.getByRole("region", { name: copy.sharedFolder.page.smb.title });
const saveBar = (page: Page) =>
  page.getByRole("region", { name: copy.sharedFolder.page.save.region });
const saveButton = (page: Page) =>
  saveBar(page).getByRole("button", {
    name: /^Save (the change|\d+ changes)$/,
  });
const savedToast = (folder: string) =>
  sentence(copy.sharedFolder.page.save.saved, { folder });

/** `first` was asked before `then`, both after `from` in the calls answered. */
function askedBefore(
  calls: readonly string[],
  from: number,
  first: string,
  then: string,
) {
  const after = calls.slice(from);
  const write = after.indexOf(then);
  expect(write, `${then} was called`).toBeGreaterThanOrEqual(0);
  expect(
    after.slice(0, write),
    `${first} was read again before ${then}`,
  ).toContain(first);
}

test("the list answers first which folder cannot be opened, and its quick filters narrow it", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesOneDown");
  await page.goto("/ui/storage/shared-folders");
  const summary = page
    .getByRole("status")
    .filter({ hasText: "shared folders cannot be opened." });
  await expect(summary).toContainText(
    "1 of 4 shared folders cannot be opened.",
    LONG,
  );
  await expect(summary).toContainText(
    within(copy.sharedFolders.summary.why.fsNotMounted, { folder: "Films" }),
  );
  await expect(page.getByText(/^Read at /)).toBeVisible();

  const table = page.getByRole("table", {
    name: copy.sharedFolders.tableLabel,
  });
  for (const column of [
    copy.sharedFolders.col.reachedBy,
    copy.sharedFolders.col.who,
    copy.sharedFolders.col.storage,
  ]) {
    await expect(
      table.getByRole("columnheader", { name: column }),
    ).toBeVisible();
  }
  // Problems first: the folder that cannot be reached is the first row with a link.
  await expect(table.getByRole("link").first()).toHaveText("Films");
  await expect(
    table.getByText(copy.sharedFolders.reach.guests).filter({ visible: true }),
  ).toHaveCount(1);
  expect(calls).toContain("SMB.getShareList");

  const filters = page.getByRole("radiogroup", {
    name: copy.sharedFolders.filter.label,
  });
  const all = filters.getByRole("radio", {
    name: new RegExp(`^${copy.sharedFolders.filter.all}\\s*4$`),
  });
  await expect(all).toHaveAttribute("aria-checked", "true");
  await filters
    .getByRole("radio", {
      name: new RegExp(`^${copy.sharedFolders.filter.unreachable}\\s*1$`),
    })
    .click();
  await expect(table.getByRole("link", { name: /Photos/ })).toHaveCount(0);
  await expect(table.getByRole("link", { name: /Films/ })).toBeVisible();
  // The arrow keys move the choice, as in any radio group: on to "Shared".
  await page.keyboard.press("ArrowRight");
  const shared = filters.getByRole("radio", {
    name: new RegExp(`^${copy.sharedFolders.filter.shared}\\s*\\d+$`),
  });
  await expect(shared).toHaveAttribute("aria-checked", "true");
  await expect(shared).toBeFocused();
  // Films is shared too, though it cannot be reached now; Backups is not.
  await expect(shared).toHaveAccessibleName(
    new RegExp(`^${copy.sharedFolders.filter.shared}\\s*3$`),
  );
  for (const folder of [/Films/, /Photos/, /Public/]) {
    await expect(table.getByRole("link", { name: folder })).toBeVisible();
  }
  await expect(table.getByRole("link", { name: /Backups/ })).toHaveCount(0);

  // A search with nothing to show offers every folder again.
  await page
    .getByRole("searchbox", { name: copy.sharedFolders.search })
    .fill("nothing-like-this");
  await expect(
    page.getByText(
      sentence(copy.sharedFolders.noMatch.both, {
        filter: copy.sharedFolders.filter.shared,
        search: "nothing-like-this",
      }),
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: copy.sharedFolders.noMatch.showAll })
    .click();
  await expect(all).toHaveAttribute("aria-checked", "true");
  await expect(table.getByRole("link", { name: /Backups/ })).toBeVisible();

  await table.getByRole("link", { name: /Photos/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Photos" }),
  ).toBeVisible(LONG);
  // Writes nothing on the way (UI-4).
  expect(calls.filter((c) => !/\.(get|is|enumerate|list)/.test(c))).toEqual([]);
});

test("a folder's access is counted by the save bar, written after a fresh read, and lands in the band", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesSome");
  await openFolder(page, "Photos");
  await expect(
    page.getByText(copy.sharedFolder.page.answer.shared),
  ).toBeVisible();
  const sam = accessRow(page, "sam");
  await expect(
    sam.getByRole("radio", { name: copy.shareWho.ro, exact: true }),
  ).toBeChecked(LONG);
  // Nothing changed: no bar.
  await expect(saveBar(page)).toHaveCount(0);

  await sam.getByRole("radio", { name: copy.shareWho.rw, exact: true }).click();
  await expect(
    page.getByText(copy.access.changed, { exact: true }).filter({
      visible: true,
    }),
  ).toHaveCount(1);
  await expect(saveBar(page)).toContainText("1 change not saved");
  await expect(saveBar(page)).toContainText(/access for ⁨?sam⁩?/i);
  expect(calls).not.toContain("ShareMgmt.setPrivileges");

  const from = calls.length;
  await saveButton(page).click();
  await expect(page.getByText(savedToast("Photos")).first()).toBeVisible(LONG);
  // Read-modify-write: the stored list is read again just before it is written whole (0.10).
  askedBefore(calls, from, "ShareMgmt.getList", "ShareMgmt.setPrivileges");
  await expect(saveBar(page)).toHaveCount(0, LONG);
  await expect(
    page.getByRole("region", { name: copy.pending.label }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("heading", {
        level: 2,
        name: copy.sharedFolder.page.who.title,
      })
      .locator(".."),
  ).toContainText(copy.sharedFolder.page.reach.notApplied, LONG);
  await expect(
    sam.getByRole("radio", { name: copy.shareWho.rw, exact: true }),
  ).toBeChecked();
});

test("sharing a folder nobody may open is refused in the bar, and nothing is granted for the person", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesSome");
  await openFolder(page, "Backups");
  const share = smbSection(page).getByRole("switch", {
    name: copy.sharedFolder.page.smb.share,
  });
  await expect(share).not.toBeChecked(LONG);
  await share.click();
  await expect(share).toBeChecked();
  await expect(saveBar(page)).toContainText("1 change not saved");

  await saveButton(page).click();
  await expect(
    saveBar(page).getByText(copy.sharedFolder.page.save.refused),
  ).toBeVisible(LONG);
  const refusal = saveBar(page).getByRole("button", {
    name: within(copy.sharedFolder.page.save.nobody, { folder: "Backups" }),
  });
  await expect(refusal).toBeVisible();
  expect(calls).not.toContain("SMB.setShare");
  expect(calls).not.toContain("ShareMgmt.setPrivileges");
  // Every access row is left as it was: No access.
  await expect(
    accessRow(page, "alex").getByRole("radio", {
      name: copy.shareWho.none,
      exact: true,
    }),
  ).toBeChecked();

  // Its link moves to "Who can open it", which is marked.
  await refusal.click();
  const who = page
    .getByRole("heading", { level: 2, name: copy.sharedFolder.page.who.title })
    .locator("xpath=ancestor::section[1]");
  await expect(
    who
      .getByText(/^Choose who can open/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  // Given to alex, it saves: access first, then the share.
  await accessRow(page, "alex")
    .getByRole("radio", { name: copy.shareWho.rw, exact: true })
    .click();
  await expect(saveBar(page)).toContainText("2 changes not saved");
  const from = calls.length;
  await saveButton(page).click();
  await expect(page.getByText(savedToast("Backups")).first()).toBeVisible(LONG);
  const after = calls.slice(from);
  expect(after.indexOf("ShareMgmt.setPrivileges")).toBeGreaterThanOrEqual(0);
  expect(after.indexOf("SMB.setShare")).toBeGreaterThan(
    after.indexOf("ShareMgmt.setPrivileges"),
  );
});

test("stops sharing as the switch going off, said in the bar, with no dialog", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesSome");
  await openFolder(page, "Photos");

  // Shared, so it cannot be removed or deleted; the blocker says what to do and offers it.
  const gone = page.getByRole("region", {
    name: copy.sharedFolder.page.gone.title,
  });
  const remove = gone.getByRole("button", {
    name: copy.sharedFolder.page.gone.keepButton,
  });
  const del = gone.getByRole("button", {
    name: copy.sharedFolder.page.gone.filesButton,
  });
  await expect(remove).toHaveAttribute("aria-disabled", "true", LONG);
  await expect(del).toHaveAttribute("aria-disabled", "true");
  await expect(gone.getByText(copy.shareDelete.blocked.smb)).toBeVisible();
  await remove.click({ force: true });
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await gone
    .getByRole("button", { name: copy.sharedFolder.page.gone.turnOff })
    .click();
  const share = smbSection(page).getByRole("switch", {
    name: copy.sharedFolder.page.smb.share,
  });
  await expect(share).not.toBeChecked();
  await expect(share).toBeFocused();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(
    saveBar(page).getByText(
      sentence(copy.sharedFolder.page.save.smbStop, { folder: "Photos" }),
    ),
  ).toBeVisible();
  // The delete section is not counted.
  await expect(saveBar(page)).toContainText("1 change not saved");
  expect(calls).not.toContain("SMB.deleteShare");

  const from = calls.length;
  await saveButton(page).click();
  await expect(page.getByText(savedToast("Photos")).first()).toBeVisible(LONG);
  // The share was read again before it went.
  askedBefore(calls, from, "SMB.getShareList", "SMB.deleteShare");
  expect(calls).not.toContain("SMB.setShare");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(share).not.toBeChecked();
  await expect(saveBar(page)).toHaveCount(0, LONG);
  await expect(
    page.getByRole("region", { name: copy.pending.label }),
  ).toBeVisible();
});

test.describe("a write that fails", () => {
  const FAILURE = "Failed to store the privileges of the shared folder.";
  // The test answers one write with OMV's 500, which Chromium logs as a failed resource.
  test.use({
    extraAllowances: {
      list: [
        {
          reason: "ShareMgmt.setPrivileges is answered 500 once, on purpose",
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

  test("stops the save there, says what was saved, and Try again goes on from it", async ({
    page,
    rpc,
  }) => {
    const calls = await signInWith(page, rpc, "sharesSome");
    // The first write of access fails as OMV fails it; everything else is the shares mock's.
    let failed = false;
    await page.route("**/rpc.php", async (route) => {
      const body = route.request().postDataJSON() as {
        service?: string;
        method?: string;
      } | null;
      if (
        !failed &&
        body?.service === "ShareMgmt" &&
        body.method === "setPrivileges"
      ) {
        failed = true;
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            response: null,
            error: {
              code: 0,
              message: FAILURE,
              trace: "#0 mock trace for the browser test",
            },
          }),
        });
        return;
      }
      await route.fallback();
    });
    await openFolder(page, "Photos");
    await accessRow(page, "sam")
      .getByRole("radio", { name: copy.shareWho.rw, exact: true })
      .click();
    await smbSection(page)
      .getByRole("switch", { name: copy.folderSmb.form.readonly })
      .click();
    await expect(saveBar(page)).toContainText("2 changes not saved");
    await saveButton(page).click();

    const alert = saveBar(page).getByRole("alert");
    await expect(alert).toContainText(
      within(copy.sharedFolder.page.save.failed, {
        step: copy.sharedFolder.page.save.step.access,
      }),
      LONG,
    );
    await expect(alert).toContainText(FAILURE);
    expect(failed).toBe(true);
    // The writes after the failed one were not tried, and the changes are kept.
    expect(calls).not.toContain("SMB.setShare");
    await expect(
      accessRow(page, "sam").getByRole("radio", {
        name: copy.shareWho.rw,
        exact: true,
      }),
    ).toBeChecked();

    const from = calls.length;
    await saveBar(page)
      .getByRole("button", { name: copy.sharedFolder.page.save.tryAgain })
      .click();
    await expect(page.getByText(savedToast("Photos")).first()).toBeVisible(
      LONG,
    );
    expect(calls.slice(from)).toContain("ShareMgmt.setPrivileges");
    // The share is changed from the stored one, read just before it is written (0.10).
    askedBefore(calls, from, "SMB.getShare", "SMB.setShare");
    await expect(saveBar(page)).toHaveCount(0, LONG);
  });
});

test("adds a shared folder from its four questions, to its result", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesNone");
  await page.goto("/ui/storage/shared-folders");
  await page
    .getByRole("link", { name: copy.sharedFolders.add })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.addShare.title }),
  ).toBeVisible();

  // 1. What is it called?
  const name = page.getByRole("textbox", {
    name: new RegExp(`^${copy.addShare.name.label}`),
  });
  await name.fill("Photos");

  // 2. Where are its files kept? The storage with the most free space is chosen.
  const where = page.getByRole("radiogroup", {
    name: copy.addShare.where.label,
  });
  await expect(where.getByRole("radio", { checked: true })).toHaveCount(1);

  // 3. Who can open it? Two people: everyone, at first; here only alex.
  const who = page.getByRole("radio", {
    name: new RegExp(`^${copy.shareWho.everyone}`),
  });
  await expect(who).toBeChecked();
  await page
    .getByRole("radio", { name: new RegExp(`^${copy.shareWho.chosen}`) })
    .click();
  await accessRow(page, "alex")
    .getByRole("radio", { name: copy.shareWho.rw, exact: true })
    .click();

  // 4. How do computers open it? Windows and Mac on, Linux off, guests kept out.
  const smb = page.getByRole("switch", {
    name: new RegExp(`^${copy.addShare.how.smb}`),
  });
  await expect(smb).toBeChecked();
  await expect(
    page.getByRole("switch", { name: new RegExp(`^${copy.addShare.how.nfs}`) }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: new RegExp(`^${copy.addShare.more.how}`) })
    .click();
  await expect(
    page.getByRole("checkbox", { name: copy.folderSmb.form.guest }),
  ).not.toBeChecked();

  const summary = page.getByRole("list", { name: copy.addShare.summaryLabel });
  await expect(summary).toContainText(
    within(copy.addShare.sum.rw, { who: "alex" }),
  );
  await expect(summary).toContainText(copy.addShare.sum.smbOn);
  await expect(summary).toContainText(
    within(copy.addShare.sum.when, { button: "Create Photos" }),
  );
  expect(calls).not.toContain("ShareMgmt.set");

  await page.getByRole("button", { name: /^Create Photos/ }).click();
  await expect(
    page.getByRole("heading", {
      name: sentence(copy.addShare.done.title, { name: "Photos" }),
    }),
  ).toBeVisible(LONG);
  for (const call of [
    "ShareMgmt.set",
    "ShareMgmt.setPrivileges",
    "SMB.setSettings",
    "SMB.setShare",
    "Config.applyChangesBg",
  ]) {
    expect(calls).toContain(call);
  }
  expect(calls).not.toContain("NFS.setShare");
  await expect(page.getByText("\\\\nas\\Photos").first()).toBeVisible();
  await page
    .getByRole("link", {
      name: sentence(copy.addShare.done.open, { name: "Photos" }),
    })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Photos" }),
  ).toBeVisible(LONG);
  await expect(
    accessRow(page, "alex").getByRole("radio", {
      name: copy.shareWho.rw,
      exact: true,
    }),
  ).toBeChecked(LONG);
});

test("turns SMB off as a change the save bar names, with no dialog", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesSome");
  await page.goto("/ui/services/smb");
  await expect(
    page.getByRole("heading", { level: 1, name: copy.smb.title }),
  ).toBeVisible();
  const sharing = page.getByRole("switch", { name: copy.smb.switch });
  await expect(sharing).toBeChecked(LONG);
  await sharing.click();
  const bar = page.getByRole("region", { name: copy.services.save.region });
  await expect(bar).toContainText(copy.smb.save.off);
  await expect(bar).toContainText(within(copy.smb.save.cuts));
  await expect(bar).toContainText("Photos");
  await expect(bar).toContainText("Public");
  expect(calls).not.toContain("SMB.setSettings");
  await bar
    .getByRole("button", { name: /^Save (the change|\d+ changes)$/ })
    .click();
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible();
  expect(calls).toContain("SMB.setSettings");
  await expect(sharing).not.toBeChecked();
  await expect(bar).toHaveCount(0);
});

test("deletes a folder with its files only after its name is typed, focus on Cancel", async ({
  page,
  rpc,
}) => {
  const calls = await signInWith(page, rpc, "sharesSome");
  await openFolder(page, "Backups");
  const files = page
    .getByRole("region", { name: copy.sharedFolder.page.gone.title })
    .getByRole("button", { name: copy.sharedFolder.page.gone.filesButton });
  await expect(files).toHaveAttribute("aria-disabled", "false", LONG);
  await files.click();
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", {
    name: copy.shareDelete.files.confirm,
  });
  await expect(confirm).toBeVisible(LONG);
  await expect(
    dialog.getByRole("button", { name: copy.shareDelete.cancel, exact: true }),
  ).toBeFocused();
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  const typed = dialog.getByRole("textbox", {
    name: sentence(copy.shareDelete.files.typePrompt, { folder: "Backups" }),
  });
  // A near miss, and Enter, do nothing.
  await typed.fill("backups");
  await typed.press("Enter");
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await typed.fill("Backups");
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
  await typed.press("Enter");
  expect(calls).not.toContain("ShareMgmt.delete");
  await confirm.click();
  await expect(
    page.getByText(sentence(copy.shareDelete.done.files)),
  ).toBeVisible({ timeout: 30_000 });
  expect(calls).toContain("ShareMgmt.delete");
});

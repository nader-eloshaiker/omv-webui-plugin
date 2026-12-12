// SPDX-License-Identifier: GPL-3.0-or-later
// Phase 3 acceptance on the test VM (docs/07): "sign in, change an SSH setting, apply, watch the task
// finish, see the new value" against the real backend, then the setting is put back and applied again,
// so the VM ends as it started; the shared-folders list reads every folder once and pages, filters and
// searches it in the browser; and a normal user's session has its own account page and nothing an
// administrator has. Any CSP or Trusted Types report, console error, page error or request to another
// origin fails a test (support/vmFixtures.ts).
//
// Account names, the host name, passwords and folder names come from the env file or the VM and are
// never printed. Apply is global (it applies every pending change), so the SSH journey runs only when
// nothing is pending before it starts: it never applies a change it did not make.
import type { Locator, Page } from "@playwright/test";
import copy from "../../src/locales/en/common.json" with { type: "json" };
import { openNavGroup } from "../support/shell.ts";
import { expect, target, test, type RpcLog } from "./support/vmFixtures.ts";
import type { Account } from "./support/vmTarget.ts";

test.skip(
  target === null,
  "No VM env file ($ATRIUM_UI_ENV); the VM suite is skipped.",
);

const navigation = (page: Page) =>
  page.getByRole("navigation", { name: copy.app.navigation });
const dashboard = (page: Page) =>
  page.getByRole("heading", { level: 1, name: copy.dashboard.title });
const band = (page: Page) =>
  page.getByRole("region", { name: copy.pending.label });

async function signIn(page: Page, account: Account) {
  await page.goto("/ui/");
  await page.getByLabel(copy.signIn.username).fill(account.username);
  await page.getByLabel(copy.signIn.password).fill(account.password);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await expect(dashboard(page)).toBeVisible();
}

async function signOut(page: Page, rpcLog: RpcLog) {
  await page
    .getByRole("button", {
      name: new RegExp(`^${copy.user.menu.split("{{name}}")[0] ?? ""}`),
    })
    .click();
  await page.getByRole("menuitem", { name: copy.user.signOut }).click();
  await expect(page.getByLabel(copy.signIn.username)).toBeVisible();
  expect(rpcLog.calls).toContain("Session.logout");
}

/** A field of an object reply, or undefined; never printed. */
function field(reply: unknown, key: string): unknown {
  return typeof reply === "object" && reply !== null
    ? Reflect.get(reply, key)
    : undefined;
}

/** Nothing is pending on the VM, by the last System.getInformation reply. */
async function nothingPending(rpcLog: RpcLog): Promise<boolean> {
  const info = await rpcLog.reply("System.getInformation");
  const modules = field(info, "dirtyModules");
  return (
    field(info, "configDirty") !== true &&
    (modules === undefined ||
      Array.isArray(modules) ||
      (typeof modules === "object" &&
        modules !== null &&
        Object.keys(modules).length === 0))
  );
}

/**
 * Turn Compression to `on`, Save, Apply in the band, and watch the task to its end: the band shows
 * the apply running, then goes, and the tasks menu keeps the result.
 */
async function setCompression(page: Page, on: boolean) {
  const compress = page.getByRole("switch", {
    name: copy.ssh.settings.compression,
  });
  await expect(compress).toBeChecked({ checked: !on });
  await compress.click();
  await expect(compress).toBeChecked({ checked: on });
  await page
    .getByRole("region", { name: copy.services.save.region })
    .getByRole("button", { name: copy.services.save.save_one })
    .click();
  await expect(page.getByText(copy.services.save.saved).first()).toBeVisible();
  await expect(page.getByText(copy.pending.itemMark)).toBeVisible();

  await expect(band(page)).toContainText(copy.modules.ssh);
  const apply = band(page).getByRole("button", { name: /^Apply \d+ change/ });
  const applyName = (await apply.textContent()) ?? "";
  await apply.click();
  const confirm = page.getByRole("alertdialog");
  await expect(
    confirm.getByRole("button", { name: copy.pending.cancel }),
  ).toBeFocused();
  await confirm.getByRole("button", { name: applyName.trim() }).click();

  // The task: the band reports it running (it may be quick), then goes when it has finished.
  await expect(band(page)).toHaveCount(0, { timeout: 180_000 });
  await expect(page.getByText(copy.pending.itemMark)).toHaveCount(0);
  await expect(page.getByText(copy.services.save.saved)).toHaveCount(0);
  const tasks = page.getByRole("button", {
    name: new RegExp(`^${copy.tasks.menu}`),
  });
  await tasks.click();
  const items = page.getByRole("menuitem", {
    name: new RegExp(copy.pending.applyTask),
  });
  await expect(items.last()).toContainText(copy.tasks.done);
  await page.keyboard.press("Escape");
}

/** Reload the SSH page and see the value the server now holds, on screen and in its reply. */
async function expectCompression(page: Page, rpcLog: RpcLog, on: boolean) {
  await page.reload();
  const compress = page.getByRole("switch", {
    name: copy.ssh.settings.compression,
  });
  await expect(compress).toBeChecked({ checked: on });
  await expect
    .poll(async () => field(await rpcLog.reply("SSH.get"), "compression"), {
      message: "SSH.get reports the value the page shows",
    })
    .toBe(on);
}

test.describe("an administrator", () => {
  test("changes an SSH setting, applies it, watches the task finish, sees the new value, and puts it back", async ({
    page,
    rpcLog,
    vm,
  }) => {
    test.setTimeout(8 * 60_000);
    await signIn(page, vm.admin);
    test.skip(
      !(await nothingPending(rpcLog)),
      "Changes are already pending on the VM; Apply would apply them too.",
    );

    await openNavGroup(page, "services");
    await navigation(page)
      .getByRole("link", { name: copy.nav.items.services.ssh })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: copy.ssh.title }),
    ).toBeFocused();
    const compress = page.getByRole("switch", {
      name: copy.ssh.settings.compression,
    });
    await expect(compress).toBeVisible();
    const original = await compress.isChecked();

    try {
      await setCompression(page, !original);
      await expectCompression(page, rpcLog, !original);
    } finally {
      // Put the VM back as it was, whatever happened above.
      await page.goto("/ui/services/ssh");
      const now = page.getByRole("switch", {
        name: copy.ssh.settings.compression,
      });
      await expect(now).toBeVisible();
      if ((await now.isChecked()) !== original) {
        await setCompression(page, original);
      } else if ((await band(page).count()) > 0) {
        // Saved but not applied: undo it rather than apply.
        const undo = band(page).getByRole("button", { name: /^Undo/ });
        const undoName = (await undo.textContent()) ?? "";
        await undo.click();
        await page
          .getByRole("alertdialog")
          .getByRole("button", { name: undoName.trim() })
          .click();
        await expect(band(page)).toHaveCount(0, { timeout: 180_000 });
      }
    }
    await expectCompression(page, rpcLog, original);
    await expect(band(page)).toHaveCount(0);
    expect(await nothingPending(rpcLog)).toBe(true);
    await signOut(page, rpcLog);
  });

  test("the shared-folders list reads every folder once, and pages, filters and searches it here", async ({
    page,
    rpcLog,
    vm,
  }) => {
    interface ListParams {
      start?: unknown;
      limit?: unknown;
      sortfield?: unknown;
      sortdir?: unknown;
      search?: unknown;
    }
    const reads: ListParams[] = [];
    let total: number | undefined;
    page.on("request", (request) => {
      if (!request.url().endsWith("/rpc.php")) {
        return;
      }
      const body: unknown = request.postDataJSON();
      if (
        field(body, "service") === "ShareMgmt" &&
        field(body, "method") === "getList"
      ) {
        reads.push((field(body, "params") ?? {}) as ListParams);
      }
    });
    page.on("response", async (response) => {
      if (!response.url().endsWith("/rpc.php") || response.status() !== 200) {
        return;
      }
      const body: unknown = response.request().postDataJSON();
      if (
        field(body, "service") !== "ShareMgmt" ||
        field(body, "method") !== "getList"
      ) {
        return;
      }
      try {
        const count = field(field(await response.json(), "response"), "total");
        if (typeof count === "number") {
          total = count;
        }
      } catch {
        // The page closed before the body arrived.
      }
    });
    // The whole list, with all five paging fields (shares design 11.2; redesign-shares 2).
    const WHOLE = {
      start: 0,
      limit: null,
      sortfield: null,
      sortdir: null,
      search: null,
    };

    await signIn(page, vm.admin);
    await openNavGroup(page, "storage");
    await navigation(page)
      .getByRole("link", { name: copy.nav.items.storage["shared-folders"] })
      .click();
    await expect.poll(() => total, { timeout: 30_000 }).toBeDefined();
    expect(reads.length).toBeGreaterThan(0);
    // Every read is of the whole list: paging, the filters and the search are done here.
    for (const read of reads) {
      expect(read).toEqual(WHOLE);
    }
    const count = total ?? 0;
    test.info().annotations.push({
      type: "shared folders on the VM",
      description: String(count),
    });
    if (count === 0) {
      await expect(
        page.getByText(copy.sharedFolders.empty.title),
      ).toBeVisible();
    } else {
      const table = page.getByRole("table", {
        name: copy.sharedFolders.tableLabel,
      });
      const folders = table.getByRole("link", {
        name: /^Open shared folder /,
      });
      await expect(folders.first()).toBeVisible({ timeout: 30_000 });
      // The summary answers first, from the same list.
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: /shared folders?\b/ })
          .first(),
      ).toBeVisible();
      // 25 a page; a folder whose address is not a UUID has no link, so at most that many.
      expect(await folders.count()).toBeLessThanOrEqual(Math.min(25, count));
      if (count > 10) {
        await expect(
          page.getByText(
            copy.table.range
              .replace("{{from}}", "1")
              .replace("{{to}}", String(Math.min(25, count)))
              .replace("{{total}}", String(count)),
            { exact: true },
          ),
        ).toBeVisible();
        // Ten rows a page, in the browser: no read asks for a page.
        const before = reads.length;
        await page.getByRole("combobox", { name: copy.table.pageSize }).click();
        await page.getByRole("option", { name: "10", exact: true }).click();
        await expect.poll(() => folders.count()).toBeLessThanOrEqual(10);
        await page.getByRole("button", { name: copy.table.next }).click();
        for (const read of reads.slice(before)) {
          expect(read).toEqual(WHOLE);
        }
      }

      // The quick filters count the whole list; "All" holds every folder.
      const filters = page.getByRole("radiogroup", {
        name: copy.sharedFolders.filter.label,
      });
      await expect(
        filters.getByRole("radio", {
          name: new RegExp(`^${copy.sharedFolders.filter.all}\\s*${count}$`),
        }),
      ).toHaveAttribute("aria-checked", "true");

      // A search nothing matches: said as such, and nothing is asked of the backend for it.
      const before = reads.length;
      const search = page.getByRole("searchbox", {
        name: copy.sharedFolders.search,
      });
      await search.fill("zz-no-folder-is-called-this");
      await expect(
        page.getByText(
          copy.sharedFolders.noMatch.search.replace(
            "{{search}}",
            "zz-no-folder-is-called-this",
          ),
        ),
      ).toBeVisible();
      for (const read of reads.slice(before)) {
        expect(read).toEqual(WHOLE);
      }
    }
    // Nothing but reads (UI-4).
    expect(
      rpcLog.calls.filter(
        (c) => !/\.(get|is|enumerate|list)|^Session\./.test(c),
      ),
    ).toEqual([]);
    await signOut(page, rpcLog);
  });
});

test.describe("a normal user", () => {
  test("has their own account page and none of an administrator's pages", async ({
    page,
    rpcLog,
    vm,
  }) => {
    await signIn(page, vm.user);
    await openNavGroup(page, "account");
    const accountLink: Locator = navigation(page).getByRole("link", {
      name: copy.nav.items.account.settings,
    });
    await expect(navigation(page).getByRole("link")).toHaveCount(2);
    await accountLink.click();
    await expect(
      page.getByRole("heading", { level: 1, name: copy.account.title }),
    ).toBeFocused();
    await expect(accountLink).toHaveAttribute("aria-current", "page");

    // The page names the signed-in account, as the server reports it (compared, never printed).
    const account = await rpcLog.reply("UserMgmt.getUserByContext");
    await expect
      .poll(
        async () =>
          (await page.locator("main").textContent())?.includes(
            vm.user.username,
          ) ?? false,
        { message: "the account page names the signed-in account" },
      )
      .toBe(true);
    if (field(account, "_readonly") === true) {
      await expect(
        page.getByText(copy.account.lockedNote).first(),
      ).toBeVisible();
    } else {
      await expect(
        page.getByLabel(copy.account.newPassword, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("textbox", { name: copy.account.email }),
      ).toBeEditable();
    }

    // The stock address of the password form lands on it.
    await page.goto("/ui/account/password");
    await expect(
      page.getByRole("heading", { level: 2, name: copy.account.password }),
    ).toBeFocused();

    // An administrator's pages, typed: refused, and nothing is asked of the backend for them.
    for (const path of ["/ui/services/ssh", "/ui/storage/shared-folders"]) {
      await page.goto(path);
      await expect(page.getByText(copy.adminOnly.body)).toBeVisible();
    }
    expect(rpcLog.calls).not.toContain("SSH.get");
    expect(rpcLog.calls).not.toContain("ShareMgmt.getList");
    // Nothing but reads (UI-4).
    expect(
      rpcLog.calls.filter(
        (c) => !/\.(get|is|enumerate|list)|^Session\./.test(c),
      ),
    ).toEqual([]);
    await signOut(page, rpcLog);
  });
});

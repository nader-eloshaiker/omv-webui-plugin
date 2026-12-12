// SPDX-License-Identifier: GPL-3.0-or-later
// A person's shared folders and Delete on the remembering users mock (redesign-users 3.3, 3.9; phase 5
// users design 7, 13.1): each folder linked to its page; the delete's check, its typed confirmation with what goes and what stays, taking them
// off the access lists by default, the steps, the result, a failed step, the pre-flight, and the
// shared folder's stale-entry line naming the account this session deleted.
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { USERS_FOLDERS } from "../../mocks/usersScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { calls, LONG, paramsOf } from "../../test/sharedFolderPage.ts";

async function personPage(scenario: ScenarioName, name: string) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: `/usermgmt/users/${name}`,
  });
  await screen.findByRole("heading", { level: 2, name: "Password" }, LONG);
  return app;
}

const accessSection = () =>
  screen
    .getByRole("heading", { level: 2, name: "Shared folders" })
    .closest("section") as HTMLElement;

describe("shared folders (redesign-users 3.3)", () => {
  it("links each folder to its page, and says the route a group gives", async () => {
    await personPage("usersSome", "sam");
    await within(accessSection()).findByRole(
      "radiogroup",
      { name: /Access to .?Backups.?/ },
      LONG,
    );
    expect(
      within(accessSection()).getByRole("link", { name: /Backups/ }),
    ).toHaveAttribute(
      "href",
      `/ui/storage/shared-folders/${USERS_FOLDERS.backups}#sf-who`,
    );
    expect(
      within(accessSection()).getByRole("button", { name: "Show as a table" }),
    ).toBeVisible();
  });
});

describe("deleting a person (7)", () => {
  it("checks, confirms by the typed name, deletes, takes them off the lists and applies", async () => {
    const { user } = await personPage("usersSome", "alex");
    await user.click(screen.getByRole("button", { name: /Delete .?alex.?…/ }));
    const dialog = await screen.findByRole(
      "alertdialog",
      { name: /Delete .?alex.?\?/ },
      LONG,
    );
    expect(dialog).toHaveTextContent("What goes");
    expect(dialog).toHaveTextContent("Their administrator rights.");
    expect(dialog).toHaveTextContent(/membership of .?family.?/);
    expect(dialog).toHaveTextContent(/alex@example.org/);
    expect(dialog).toHaveTextContent("What stays");
    expect(dialog).toHaveTextContent(
      /Jobs, the Rsync server and add-ons stop working/,
    );
    const off = within(dialog).getByRole("checkbox", {
      name: /off the access lists of 2 shared folders/,
    });
    expect(off).toBeChecked();
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
    const confirm = within(dialog).getByRole("button", {
      name: "Delete user",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.type(within(dialog).getByRole("textbox"), "alex");
    await user.click(confirm);
    expect(
      await screen.findByText(
        /is deleted\. Their files stay on the NAS\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(paramsOf("UserMgmt.deleteUser")).toEqual([{ name: "alex" }]);
    const writes = paramsOf("ShareMgmt.setPrivileges") as {
      uuid: string;
      privileges: { name: string }[];
    }[];
    expect(writes.map((w) => w.uuid).sort()).toEqual(
      [USERS_FOLDERS.backups, USERS_FOLDERS.documents].sort(),
    );
    for (const w of writes) {
      expect(w.privileges.some((e) => e.name === "alex")).toBe(false);
    }
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Go to Users" })).toBeVisible();
  });

  it("names the account deleted in this session on a folder that still lists it (13.1)", async () => {
    const { user } = await personPage("usersSome", "alex");
    await user.click(screen.getByRole("button", { name: /Delete .?alex.?…/ }));
    const dialog = await screen.findByRole(
      "alertdialog",
      { name: /Delete .?alex.?\?/ },
      LONG,
    );
    await user.click(
      within(dialog).getByRole("checkbox", { name: /off the access lists/ }),
    );
    await user.type(within(dialog).getByRole("textbox"), "alex");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete user" }),
    );
    await screen.findByText(
      /is deleted\. Their files stay on the NAS/,
      {},
      LONG,
    );
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
    await user.click(screen.getByRole("link", { name: "Go to Users" }));
    await screen.findByRole("heading", { level: 1, name: "Users" }, LONG);
    // The Users list says the folders still list them (1.5).
    expect(
      await screen.findByText(/Shared folders still list/, {}, LONG),
    ).toBeVisible();
    await user.click(
      screen.getByRole("link", { name: "Open shared folder Documents" }),
    );
    await screen.findByRole(
      "heading",
      { level: 2, name: "Who can open it" },
      LONG,
    );
    expect(
      await screen.findByText(/was deleted in this session\./, {}, LONG),
    ).toBeVisible();
  });

  it("stays with the server's words when the account was not deleted", async () => {
    const { user } = await personPage("usersDeleteFailsNotDeleted", "sam");
    await user.click(screen.getByRole("button", { name: /Delete .?sam.?…/ }));
    const dialog = await screen.findByRole(
      "alertdialog",
      { name: /Delete .?sam.?\?/ },
      LONG,
    );
    await user.type(within(dialog).getByRole("textbox"), "sam");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete user" }),
    );
    expect(
      await screen.findByText(/sam.? was not deleted\./, {}, LONG),
    ).toBeVisible();
    expect(calls("Config.applyChangesBg")).toHaveLength(0);
  });

  it("asks to apply or undo other pending changes first", async () => {
    const { user } = await personPage("usersPending", "sam");
    await user.click(screen.getByRole("button", { name: /Delete .?sam.?…/ }));
    expect(
      await screen.findByRole("button", { name: "Apply them" }, LONG),
    ).toBeVisible();
    expect(calls("UserMgmt.deleteUser")).toHaveLength(0);
  });
});

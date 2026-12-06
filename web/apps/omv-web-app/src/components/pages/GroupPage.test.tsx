// SPDX-License-Identifier: GPL-3.0-or-later
// A group's page on the remembering users mock (redesign-users 6; phase 5 users design 9, 11): not
// found (and no call for an address that fails the pattern), the answer, who is in it, what it opens
// and its details, one save bar for all of them (6.5: the group written once, members and description
// with the whole list, then each changed folder's whole list; no confirmation), the last-access
// refusal before any write, a group changed elsewhere stopping the save, a failed folder with Try again
// for the rest, a main group's member unavailable and the delete refused for it, and deleting a group:
// emptied, deleted, taken off the access lists and applied, the pre-flight, and "Put the members back".
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { USERS_FOLDERS } from "../../mocks/usersScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames } from "../../test/server.ts";
import { calls, LONG, paramsOf } from "../../test/sharedFolderPage.ts";

type Answers = NonNullable<Parameters<typeof renderApp>[0]>["answers"];

async function groupPage(
  scenario: ScenarioName,
  group = "family",
  answers: Answers = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: `/usermgmt/groups/${group}`,
    answers,
  });
  await screen.findByRole("heading", { level: 2, name: /^Who is in it/ }, LONG);
  await screen.findByRole("switch", { name: /: .?alex.?$/ }, LONG);
  return app;
}

const box = (name: string) =>
  screen.getByRole("switch", { name: new RegExp(`: .?${name}.?$`) });
const level = async (folder: string, access: string) =>
  within(
    await screen.findByRole(
      "radiogroup",
      { name: new RegExp(`may do in .?${folder}.?$`) },
      LONG,
    ),
  ).getByRole("radio", { name: access });
const saveButton = () =>
  screen.getByRole("button", { name: /^Save (the change|\d+ changes)$/ });

describe("a group's page (9)", () => {
  it("says a group is not there, and makes no call for an address that fails the pattern", async () => {
    await renderApp({
      signedIn: true,
      scenario: "usersSome",
      path: "/usermgmt/groups/nosuch",
    });
    expect(
      await screen.findByText(
        /There is no group called .?nosuch.? on this NAS/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to Groups" })).toBeVisible();
    expect(calls("UserMgmt.getGroup")).toHaveLength(0);
  });

  it("says there is no such group for an address that is no name", async () => {
    await renderApp({
      signedIn: true,
      scenario: "usersSome",
      path: "/usermgmt/groups/a%20b",
    });
    expect(
      await screen.findByText("There is no such group on this NAS.", {}, LONG),
    ).toBeVisible();
    expect(calls("UserMgmt.getGroupList")).toHaveLength(0);
    expect(calls("UserMgmt.getGroup")).toHaveLength(0);
  });

  it("answers what it opens and who is in it, with each section", async () => {
    await groupPage("usersSome");
    expect(
      screen.getByRole("heading", { level: 1, name: "family" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /can open .?Photos.? to read and change, and .?Documents.? to read only\. 2 people are in it/,
      ),
    ).toBeVisible();
    expect(box("alex")).toBeChecked();
    expect(box("sam")).not.toBeChecked();
    expect(screen.getByRole("link", { name: "sam" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/sam",
    );
    expect(await level("Photos", "Read and change")).toBeChecked();
    expect(await level("Documents", "Read only")).toBeChecked();
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(
      "Everyone at home",
    );
    expect(
      screen.getByRole("button", { name: /Delete .?family.?…/ }),
    ).toBeVisible();
    // Nothing is changed yet: no save bar.
    expect(
      screen.queryByRole("button", { name: /^Save / }),
    ).not.toBeInTheDocument();
    expect(document.title).toMatch(/family – Groups/);
  });

  it("saves the members, the description and a folder with one press, the group first", async () => {
    const { user } = await groupPage("usersSome");
    await user.click(box("sam"));
    expect(
      await screen.findByText("1 change not saved", {}, LONG),
    ).toBeVisible();
    const description = screen.getByRole("textbox", { name: "Description" });
    await user.clear(description);
    await user.type(description, "All of us");
    await user.click(await level("Homes", "Read only"));
    expect(screen.getByText("3 changes not saved")).toBeVisible();
    await user.click(saveButton());
    // No confirmation: nothing is lost by adding someone (6.5).
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(
      () => expect(calls("ShareMgmt.setPrivileges")).toHaveLength(1),
      LONG,
    );
    const writes = callNames().filter(
      (c) => c === "UserMgmt.setGroup" || c === "ShareMgmt.setPrivileges",
    );
    expect(writes).toEqual(["UserMgmt.setGroup", "ShareMgmt.setPrivileges"]);
    const sent = paramsOf("UserMgmt.setGroup")[0];
    expect(sent).toMatchObject({ name: "family", comment: "All of us" });
    expect([...(sent?.members as string[])].sort()).toEqual([
      "alex",
      "robin",
      "sam",
    ]);
    expect(sent).not.toHaveProperty("gid");
    const list = paramsOf("ShareMgmt.setPrivileges")[0];
    expect(list?.uuid).toBe(USERS_FOLDERS.homes);
    expect(list?.privileges).toEqual(
      expect.arrayContaining([{ type: "group", name: "family", perms: 5 }]),
    );
    expect(
      (
        await screen.findAllByText(
          /Saved\. The NAS also lists Windows and Mac sharing/,
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(box("sam")).toBeChecked();
    expect(screen.queryByText(/changes? not saved/)).not.toBeInTheDocument();
  });

  it("refuses a description with a colon before anything is written", async () => {
    const { user } = await groupPage("usersSome");
    const description = screen.getByRole("textbox", { name: "Description" });
    await user.clear(description);
    await user.type(description, "Home: all");
    await user.click(saveButton());
    expect(
      (
        await screen.findAllByText(
          "A description cannot contain a colon or a line break.",
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(calls("UserMgmt.setGroup")).toHaveLength(0);
  });

  it("refuses to leave a shared folder with nobody, before any write", async () => {
    const { user } = await groupPage("usersOnlyAccess", "kids");
    await user.click(box("sam"));
    await user.click(await level("Kids", "No access"));
    await user.click(saveButton());
    expect(
      (
        await screen.findAllByText(
          /would be left with nobody who can open it/,
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(calls("UserMgmt.setGroup")).toHaveLength(0);
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
  });

  it("stops when the group was changed elsewhere, keeping the changes", async () => {
    const { user } = await groupPage("usersSome", "family", {
      userMgmtGetGroup: {
        status: 200,
        value: {
          name: "family",
          gid: 1000,
          members: ["kim"],
          system: false,
          comment: "Everyone at home",
        },
      },
    });
    await user.click(box("sam"));
    await user.click(saveButton());
    expect(
      await screen.findByText(
        /was changed elsewhere since you opened this page/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(calls("UserMgmt.setGroup")).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: "Show the current details" }),
    ).toBeVisible();
    expect(box("sam")).toBeChecked();
  });

  it("says where saving stopped, keeps what was saved, and tries only the rest again", async () => {
    let n = 0;
    const { user } = await groupPage("usersSome", "family", {
      shareMgmtSetPrivileges: () => {
        n += 1;
        return n === 2
          ? { status: 500, message: "The folder could not be written." }
          : "saved";
      },
    });
    await user.click(await level("Backups", "Read only"));
    await user.click(await level("Homes", "Read only"));
    await user.click(saveButton());
    expect(
      await screen.findByText(/Saving stopped at/, {}, LONG),
    ).toHaveTextContent(/Save access to .?Homes/);
    expect(screen.getByText("The folder could not be written.")).toBeVisible();
    expect(paramsOf("ShareMgmt.setPrivileges").map((p) => p.uuid)).toEqual([
      USERS_FOLDERS.backups,
      USERS_FOLDERS.homes,
    ]);
    expect(screen.getByText("1 change not saved")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(
      () => expect(calls("ShareMgmt.setPrivileges")).toHaveLength(3),
      LONG,
    );
    expect(paramsOf("ShareMgmt.setPrivileges")[2]?.uuid).toBe(
      USERS_FOLDERS.homes,
    );
  });

  it("shows a main group's member ticked and unavailable, and refuses to delete it", async () => {
    await groupPage("usersMainGroup", "media");
    const drew = box("drew");
    expect(drew).toBeChecked();
    expect(drew).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getAllByText(/main group, set outside this interface/).length,
    ).toBeGreaterThan(0);
    const del = screen.getByRole("button", { name: /Delete .?media.?…/ });
    expect(del).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(/It cannot be deleted here\./)).toBeVisible();
    // No way round the refusal (P16).
    const section = del.closest("section");
    expect(section).not.toBeNull();
    expect(
      within(section as HTMLElement).queryByRole("link"),
    ).not.toBeInTheDocument();
  });
});

describe("deleting a group (11)", () => {
  it("takes everyone out, deletes it, takes it off the access lists and applies", async () => {
    const { user } = await groupPage("usersSome");
    await user.click(
      screen.getByRole("button", { name: /Delete .?family.?…/ }),
    );
    const dialog = await screen.findByRole("alertdialog", {}, LONG);
    await within(dialog).findByRole("button", { name: "Delete group" }, LONG);
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toHaveFocus();
    expect(dialog).toHaveTextContent(/are taken out of it/);
    expect(dialog).toHaveTextContent(/Photos.? \(Read and write\)/);
    const off = within(dialog).getByRole("checkbox", {
      name: /Also take .?family.? off the access lists of 2 shared folders/,
    });
    expect(off).toBeChecked();
    await user.click(
      within(dialog).getByRole("button", { name: "Delete group" }),
    );
    expect(
      await screen.findByText(
        /was deleted\. Its members are still on the NAS\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(paramsOf("UserMgmt.setGroup")[0]).toMatchObject({
      name: "family",
      members: [],
    });
    expect(paramsOf("UserMgmt.deleteGroup")).toEqual([{ name: "family" }]);
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(2);
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Go to Groups" })).toBeVisible();
  });

  it("asks to apply or undo other changes first", async () => {
    const { user } = await groupPage("usersPending");
    await user.click(
      screen.getByRole("button", { name: /Delete .?family.?…/ }),
    );
    const dialog = await screen.findByRole("alertdialog", {}, LONG);
    expect(
      await within(dialog).findByRole(
        "button",
        { name: "Apply them now" },
        LONG,
      ),
    ).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: "Delete group" }),
    ).toBeNull();
  });

  it("offers to put the members back when deleting fails after emptying it", async () => {
    const { user } = await groupPage("usersDeleteFailsNotDeleted");
    await user.click(
      screen.getByRole("button", { name: /Delete .?family.?…/ }),
    );
    const dialog = await screen.findByRole("alertdialog", {}, LONG);
    await user.click(
      await within(dialog).findByRole("button", { name: "Delete group" }, LONG),
    );
    const putBack = await within(dialog).findByRole(
      "button",
      { name: "Put the members back" },
      LONG,
    );
    expect(dialog).toHaveTextContent(
      /Everyone was taken out of .?family.?, but it was not deleted\./,
    );
    const emptied = paramsOf("UserMgmt.setGroup")[0];
    expect(emptied?.members).toEqual([]);
    await user.click(putBack);
    await waitFor(
      () => expect(calls("UserMgmt.setGroup")).toHaveLength(2),
      LONG,
    );
    expect(
      (paramsOf("UserMgmt.setGroup")[1]?.members as string[]).length,
    ).toBeGreaterThan(0);
    expect(
      (
        await screen.findAllByText(
          /were put back\. It was not deleted\./,
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});

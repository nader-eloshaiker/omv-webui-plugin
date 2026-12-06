// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a person" (Flow B) on the remembering users mock (redesign-users 4; phase 5 users design 6): one
// form with the run in its rail. The pre-flight, the error summary in the order of the form, the live
// summary without the password, the strength line and the suggested password, the run with every
// request in order, the end, "Change choices" asking for the password again, and the failures of 6.6
// with their decisions. UI-6: the password is in no DOM text, storage or address after the run.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { USERS_FOLDERS } from "../../mocks/usersScenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { markupOf, watchStorage } from "../../test/secrets.ts";
import { callNames } from "../../test/server.ts";
import { calls, LONG, paramsOf } from "../../test/sharedFolderPage.ts";

const SECRET = "Correct horse 7";

async function addPage(scenario: ScenarioName) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/usermgmt/users/add",
  });
  await screen.findByRole("textbox", { name: "Name" }, LONG);
  return app;
}

/** The primary: "Add person" before a name, "Add casey" after. */
const primary = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`^${name}`) });
const summary = () =>
  screen.getByRole("list", { name: "What pressing the button does" });

type User = Awaited<ReturnType<typeof addPage>>["user"];

async function fill(
  user: User,
  { name, password = SECRET }: { name: string; password?: string },
) {
  await user.type(screen.getByRole("textbox", { name: "Name" }), name);
  await user.type(screen.getByLabelText("Password"), password);
  await user.type(screen.getByLabelText("Type it again"), password);
}

let storage = watchStorage();
beforeEach(() => {
  storage = watchStorage();
});
afterEach(() => vi.restoreAllMocks());

const noSecretLeft = () => {
  expect(markupOf()).not.toContain(SECRET);
  expect(window.location.href).not.toContain("Correct");
  expect(storage.wrote(SECRET)).toBe(false);
};

describe("the pre-flight (6.1, R1)", () => {
  it("does not start while other changes are pending", async () => {
    await renderApp({
      signedIn: true,
      scenario: "usersPending",
      path: "/usermgmt/users/add",
    });
    expect(
      await screen.findByRole("button", { name: "Apply them now" }, LONG),
    ).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });

  it("fails closed when the people cannot be read", async () => {
    await renderApp({
      signedIn: true,
      scenario: "usersReadsFailUserList",
      path: "/usermgmt/users/add",
    });
    expect(
      await screen.findByText(
        "Could not read what this NAS needs to add a person.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });
});

describe("the form's checks (6.2, 0.6, 0.7)", () => {
  it("names every problem in the order of the form, with a link to each field", async () => {
    const { user } = await addPage("usersSome");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await user.click(primary("Add person"));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    expect(alert).toHaveTextContent("There are 2 things to fix.");
    const links = within(alert).getAllByRole("button");
    expect(links.map((l) => l.textContent)).toEqual([
      "Use 1 to 32 characters.",
      "Enter a password.",
    ]);
    await user.click(links[1] as HTMLElement);
    expect(screen.getByLabelText("Password")).toHaveFocus();
    // Opening the page and checking makes no write and asks for no name (R9).
    expect(callNames().filter((c) => c.startsWith("UserMgmt.set"))).toEqual([]);
    expect(calls("UserMgmt.getUser")).toHaveLength(0);
  });

  it.each([
    [
      "Alex",
      "Use small letters a to z, digits, and . _ or -, starting with a letter.",
    ],
    ["admin", /is a name the NAS or Windows keeps for itself/],
    ["robin", /There is already a person called/],
    ["family", /There is already a group called/],
  ])("refuses the name %s", async (name, words) => {
    const { user } = await addPage("usersSome");
    await fill(user, { name });
    await user.click(primary(`Add ${name}`));
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(callNames()).not.toContain("UserMgmt.setUser");
  });

  it("says when the two passwords differ, and keeps spaces as typed", async () => {
    const { user } = await addPage("usersSome");
    await user.type(screen.getByRole("textbox", { name: "Name" }), "casey");
    await user.type(screen.getByLabelText("Password"), "abc ");
    await user.type(screen.getByLabelText("Type it again"), "abc");
    await user.click(primary("Add casey"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The two passwords are not the same.",
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(screen.getByLabelText("Type it again")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });
});

describe("the password (redesign-users 4, 9; 0.7)", () => {
  it("says how hard it is to guess, as advice only", async () => {
    const { user } = await addPage("usersSome");
    expect(
      screen.getByText("Choose a long password they use nowhere else."),
    ).toBeVisible();
    await user.type(screen.getByLabelText("Password"), "sunshine");
    expect(screen.getByText(/^Weak: 8 characters$/)).toBeVisible();
  });

  it("suggests a strong password in both fields, read with the reveal toggle", async () => {
    const { user } = await addPage("usersSome");
    await user.click(
      screen.getByRole("button", { name: "Suggest a strong password" }),
    );
    const typed = screen.getByLabelText("Password");
    const made = (typed as HTMLInputElement).value;
    expect(made.length).toBeGreaterThan(15);
    expect(screen.getByLabelText("Type it again")).toHaveValue(made);
    expect(typed).toHaveAttribute("type", "password");
    expect(
      screen.queryByRole("button", { name: /Copy the password/ }),
    ).toBeNull();
    expect(summary()).not.toHaveTextContent(made);
  });
});

describe("what they can open (redesign-users 4, A5)", () => {
  it("starts every folder at No access, follows the groups switched on, and writes nothing", async () => {
    const { user } = await addPage("usersSome");
    const photos = screen.getByRole("radiogroup", {
      name: /Access to .?Photos.?/,
    });
    expect(
      within(photos).getByRole("radio", { name: "No access" }),
    ).toBeChecked();
    const row = () => photos.closest("li, [role=row]")?.textContent ?? "";
    expect(row()).not.toMatch(/through/);
    expect(screen.getByRole("switch", { name: /family/ })).not.toBeChecked();
    await user.click(screen.getByRole("switch", { name: /family/ }));
    await waitFor(() =>
      expect(document.body).toHaveTextContent(
        /Also gets .+ through .?family.?/,
      ),
    );
    expect(summary()).toHaveTextContent(/through .?family.?\./);
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
    expect(callNames().filter((c) => c.startsWith("UserMgmt.set"))).toEqual([]);
  });
});

describe("adding a person (6.3 to 6.5)", () => {
  it("says what it does as the answers change, then adds them with their groups, access and SSH, applies and checks", async () => {
    const { user } = await addPage("usersSome");
    expect(summary()).toHaveTextContent(
      "Adds a person who can sign in to this NAS.",
    );
    expect(summary()).toHaveTextContent(
      "Cannot open any shared folder yet. You can give access later.",
    );
    await fill(user, { name: "casey" });
    await user.click(
      screen.getByRole("button", { name: /More options: email address/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Email address" }),
      "casey@example.org",
    );
    await user.click(screen.getByRole("switch", { name: /family/ }));
    await user.click(
      within(
        screen.getByRole("radiogroup", { name: /Access to .?Backups.?/ }),
      ).getByRole("radio", { name: "Read only" }),
    );
    await user.click(
      screen.getByRole("button", { name: /More options: SSH sign-in/ }),
    );
    const ssh = screen.getByRole("switch", { name: "May sign in over SSH" });
    await waitFor(() => expect(ssh).toBeEnabled(), LONG);
    await user.click(ssh);

    expect(summary()).toHaveTextContent(
      /Adds .?casey.?, who signs in as .?casey.?\./,
    );
    expect(summary()).toHaveTextContent(
      /Can open .?Documents.? \(.+\) and .?Photos.? \(.+\), through .?family.?\./,
    );
    expect(summary()).toHaveTextContent(
      /Can also open .?Backups.? \(read only\), given to .?casey.? alone\./,
    );
    expect(summary()).toHaveTextContent(
      "May sign in over SSH and use the NAS's command line.",
    );
    expect(summary()).toHaveTextContent(
      /Takes effect when you press .?Add casey.?\./,
    );
    expect(summary()).not.toHaveTextContent(SECRET);
    expect(callNames().filter((c) => c.startsWith("UserMgmt.set"))).toEqual([]);

    await user.click(primary("Add casey"));
    expect(
      await screen.findByRole("heading", { name: /Adding .?casey.?/ }, LONG),
    ).toBeVisible();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(
      await screen.findByRole(
        "heading",
        { name: /casey.? is ready\./ },
        { timeout: 30000 },
      ),
    ).toHaveFocus();

    // Step 1 checked the name as an account and as a group, then step 2 made the person.
    expect(paramsOf("UserMgmt.getUser")[0]).toEqual({ name: "casey" });
    expect(paramsOf("UserMgmt.getGroup")).toContainEqual({ name: "casey" });
    const sent = paramsOf("UserMgmt.setUser");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      name: "casey",
      password: SECRET,
      email: "casey@example.org",
      groups: ["users", "_ssh", "family"],
      shell: "/usr/bin/sh",
      disallowusermod: false,
      sshpubkeys: [],
    });
    expect(paramsOf("ShareMgmt.setPrivileges")).toEqual([
      {
        uuid: USERS_FOLDERS.backups,
        privileges: [
          { type: "user", name: "alex", perms: 7 },
          { type: "user", name: "casey", perms: 5 },
        ],
      },
    ]);
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(document.body).toHaveTextContent(
      /They can open .?Backups.?, .?Documents.?,? and .?Photos.? from a Windows computer or a Mac/,
    );
    expect(screen.getByRole("link", { name: "Open casey" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/casey",
    );
    noSecretLeft();

    await user.click(
      screen.getByRole("button", { name: "Add another person" }),
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
  }, 60000);

  it("refuses the name add, which is this interface's own address (owner, P6)", async () => {
    const { user } = await addPage("usersSome");
    await fill(user, { name: "add" });
    await user.click(primary("Add add"));
    expect(
      await screen.findAllByText(
        /is the address of “Add a person” in this interface/,
      ),
    ).not.toHaveLength(0);
    expect(callNames()).not.toContain("UserMgmt.setUser");
  });
});

describe("failures (6.6)", () => {
  it("stops at step 1 when the name was taken meanwhile, having changed nothing, and goes back with the password asked again", async () => {
    const { user } = await addPage("usersAddFailsCheck");
    await fill(user, { name: "casey" });
    await user.click(primary("Add casey"));
    expect(
      await screen.findByText(/There is now an account called/, {}, LONG),
    ).toBeVisible();
    expect(calls("UserMgmt.setUser")).toHaveLength(0);
    noSecretLeft();
    await user.click(screen.getByRole("button", { name: "Change choices" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("casey");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Type it again")).toHaveValue("");
    noSecretLeft();
  });

  it("asks for the password again to try once more after the person was not added", async () => {
    const { user } = await addPage("usersAddFailsNotAdded");
    await fill(user, { name: "casey" });
    await user.click(primary("Add casey"));
    expect(
      await screen.findByText(/casey.? was not added\./, {}, LONG),
    ).toBeVisible();
    noSecretLeft();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Enter a password.")).toBeVisible();
    expect(calls("UserMgmt.setUser")).toHaveLength(1);
    const rail = screen.getByText(/Type the password again/)
      .parentElement as HTMLElement;
    await user.type(within(rail).getByLabelText("Password"), SECRET);
    await user.type(within(rail).getByLabelText("Type it again"), SECRET);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(/casey.? is ready\./, {}, { timeout: 30000 }),
    ).toBeVisible();
    expect(paramsOf("UserMgmt.setUser")[1]).toMatchObject({
      name: "casey",
      password: SECRET,
    });
    noSecretLeft();
  }, 60000);

  it("offers to delete again a person who was made but not set up", async () => {
    const { user } = await addPage("usersAddFailsPartly");
    await fill(user, { name: "casey" });
    await user.click(primary("Add casey"));
    expect(
      await screen.findByText(
        /casey.? was added, but not everything was set up\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: /Delete .?casey.? again/ }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Nothing of theirs is kept.");
    await user.click(
      within(dialog).getByRole("button", { name: /Delete .?casey.? again/ }),
    );
    expect(
      await screen.findByText(/casey.? was deleted again\./, {}, LONG),
    ).toBeVisible();
    expect(paramsOf("UserMgmt.deleteUser")).toEqual([{ name: "casey" }]);
  });
});

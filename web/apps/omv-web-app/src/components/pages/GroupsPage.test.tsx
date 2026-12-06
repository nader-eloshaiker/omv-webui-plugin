// SPDX-License-Identifier: GPL-3.0-or-later
// Users > Groups on the remembering users mock (redesign-users 5): the summary line, the table with who
// is in each group and what it opens, the quick filters and the search with their filtered-empty
// states, the row menu, no group yet, a failed read, the folders failing, a group called "add" without
// a link, and server text rendered as text (UI-2).
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { LONG } from "../../test/sharedFolderPage.ts";

async function groupsPage(
  scenario: ScenarioName,
  answers: NonNullable<Parameters<typeof renderApp>[0]>["answers"] = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/usermgmt/groups",
    answers,
  });
  await screen.findByRole("heading", { level: 1, name: "Groups" }, LONG);
  return app;
}

const rowOf = async (group: string) => {
  const link = await screen.findByRole(
    "link",
    { name: `Open group ${group}` },
    LONG,
  );
  const row = link.closest("tr");
  if (row === null) {
    throw new Error("no row");
  }
  return row;
};

const summary = (text: RegExp) =>
  screen.findByText(
    (_, el) =>
      el?.getAttribute("role") === "status" &&
      el.tagName === "P" &&
      text.test(el.textContent),
    {},
    LONG,
  );

const shownGroups = () =>
  within(screen.getByRole("table", { name: "Groups" }))
    .queryAllByRole("link")
    .map((l) => l.textContent);

describe("the Groups list (redesign-users 5)", () => {
  it("answers first, and says who is in each group and what it opens", async () => {
    await groupsPage("usersSome");
    expect(await summary(/^2 groups/)).toHaveTextContent(
      "2 groups, with 2 people in them.",
    );
    expect(screen.getByText(/^Read at /)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "What is a group?" }),
    ).toBeVisible();
    const family = await rowOf("family");
    expect(family).toHaveTextContent("Everyone at home");
    expect(family).toHaveTextContent(/.?alex.? and .?robin.?/);
    expect(family).toHaveTextContent(
      /.?Documents.? \(read only\), .?Photos.? \(read and change\)/,
    );
    const kids = await rowOf("kids");
    expect(kids).toHaveTextContent(/.?Photos.? \(read only\)/);
    expect(shownGroups()).toEqual(["family", "kids"]);
    expect(
      screen.getByRole("link", { name: "Open group family" }),
    ).toHaveAttribute("href", "/ui/usermgmt/groups/family");
    expect(screen.getByRole("link", { name: "Add a group" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/groups/add",
    );
    expect(
      screen.getByRole("link", { name: /Groups in the classic interface/ }),
    ).toHaveAttribute("href", "/#/usermgmt/groups");
  });

  it("says which groups open nothing and which have nobody in them, and filters them", async () => {
    const { user } = await groupsPage("usersListStates");
    expect(await summary(/open no shared folder/)).toHaveTextContent(
      "4 groups, with 3 people in them. 2 groups open no shared folder yet.",
    );
    const visitors = await rowOf("visitors");
    expect(visitors).toHaveTextContent("Nobody yet");
    expect(visitors).toHaveTextContent("Nothing yet");
    const filters = screen.getByRole("radiogroup", { name: "Show" });
    expect(
      within(filters)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["All4", "Opens nothing2", "Nobody in it1"]);
    await user.click(
      within(filters).getByRole("radio", { name: /^Opens nothing/ }),
    );
    expect(shownGroups()).toEqual(["study", "visitors"]);
    await user.click(
      within(filters).getByRole("radio", { name: /^Nobody in it/ }),
    );
    expect(shownGroups()).toEqual(["visitors"]);
  });

  it("searches names, descriptions and members, and shows all again", async () => {
    const { user } = await groupsPage("usersSome");
    await rowOf("family");
    const search = screen.getByRole("searchbox", { name: "Search groups" });
    await user.type(search, "children");
    expect(shownGroups()).toEqual(["kids"]);
    await user.clear(search);
    await user.type(search, "zz");
    expect(screen.getByText('No groups match "zz".')).toBeVisible();
    const table = screen.getByRole("table", { name: "Groups" });
    await user.click(
      within(table).getByRole("button", { name: "Show all groups" }),
    );
    expect(search).toHaveFocus();
    expect(shownGroups()).toEqual(["family", "kids"]);
  });

  it("opens the group's page from the row's menu", async () => {
    const { user } = await groupsPage("usersSome");
    await rowOf("kids");
    await user.click(
      screen.getByRole("button", { name: "Actions for group kids" }),
    );
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "Open",
      "Delete…",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /kids/ }, LONG),
    ).toBeVisible();
  });

  it("says there are no groups yet, with Add a group", async () => {
    await groupsPage("usersNone");
    expect(
      await screen.findByText("There are no groups yet.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add a group" })).toBeVisible();
    expect(
      screen.queryByRole("table", { name: "Groups" }),
    ).not.toBeInTheDocument();
  });

  it("says when the groups cannot be read, with the server's words", async () => {
    await groupsPage("usersSome", {
      userMgmtGetGroupList: { status: 500, message: "Groups are unreadable." },
    });
    expect(
      await screen.findByText("Could not read the groups.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("Groups are unreadable.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("says what each group opens is not known when the folders cannot be read", async () => {
    await groupsPage("usersSome", {
      shareMgmtGetList: { status: 500, message: "No folders." },
    });
    const family = await rowOf("family");
    expect(family).toHaveTextContent("Not known");
    expect(
      screen.getByText(
        "Could not read the shared folders, so what each group opens is not known.",
      ),
    ).toBeVisible();
    expect(screen.getByText("No folders.")).toBeVisible();
  });

  it("shows a group called add without a link, and its classic list", async () => {
    await groupsPage("usersSome", {
      userMgmtGetGroupList: {
        status: 200,
        value: {
          total: 2,
          data: [
            { name: "add", gid: 1010, members: [], system: false, comment: "" },
            {
              name: "markup",
              gid: 1011,
              members: [],
              system: false,
              comment: "<img src=x onerror=alert(1)>",
            },
          ],
        },
      },
    });
    await screen.findByRole("link", { name: "Open group markup" }, LONG);
    expect(screen.queryByRole("link", { name: "Open group add" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Actions for group add" }),
    ).toBeNull();
    expect(
      screen.getByText(/its name is also the address of “Add a group”/),
    ).toBeVisible();
    // Markup from the server stays text.
    expect(
      screen.getAllByText("<img src=x onerror=alert(1)>").length,
    ).toBeGreaterThan(0);
    expect(document.querySelector("img[src=x]")).toBeNull();
  });
});

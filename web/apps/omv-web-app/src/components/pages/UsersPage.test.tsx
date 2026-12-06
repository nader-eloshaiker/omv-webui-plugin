// SPDX-License-Identifier: GPL-3.0-or-later
// Users > Users on the remembering users mock (redesign-users 2): the summary line, the table grouped
// into Administrators and People with what each person can open, the quick filters and the search with
// their filtered-empty states, the row menu, paging at 50, nobody yet, a failed read, side reads
// failing, a person called "add" without a link, and server text rendered as text (UI-2).
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { LONG } from "../../test/sharedFolderPage.ts";

async function usersPage(
  scenario: ScenarioName,
  answers: NonNullable<Parameters<typeof renderApp>[0]>["answers"] = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/usermgmt/users",
    answers,
  });
  await screen.findByRole("heading", { level: 1, name: "Users" }, LONG);
  return app;
}

const table = () => screen.getByRole("table", { name: "People" });

const rowOf = async (name: string) => {
  const t = await screen.findByRole("table", { name: "People" }, LONG);
  const link = await within(t).findByRole(
    "link",
    { name: `Open ${name}` },
    LONG,
  );
  const row = link.closest("tr");
  if (row === null) {
    throw new Error("no row");
  }
  return row;
};

/** The summary line, once what each person can open is counted. */
const summary = async (text: RegExp) => {
  const line = await screen.findByText(
    (_, el) =>
      el?.getAttribute("role") === "status" &&
      el.tagName === "P" &&
      text.test(el.textContent),
    {},
    LONG,
  );
  return line;
};

const shownNames = () =>
  within(table())
    .queryAllByRole("link")
    .map((l) => l.textContent.replace(/[⁨⁩]/g, ""));

describe("the Users list (redesign-users 2)", () => {
  it("answers first: how many people, administrators and SSH, and who cannot open anything", async () => {
    await usersPage("usersSome");
    const line = await summary(/cannot open any shared folder/);
    expect(line).toHaveTextContent(
      "3 people. 1 is an administrator, and 1 may sign in over SSH. 1 person cannot open any shared folder yet: Cannot open anything.",
    );
    expect(screen.getByText(/^Read at /)).toBeVisible();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "What is a person?" }),
    ).toBeVisible();
    // The card and the intro paragraph are gone.
    expect(
      screen.queryByRole("heading", { name: "Who can control this NAS" }),
    ).not.toBeInTheDocument();
  });

  it("groups administrators first, and says for each person their groups, what they can open and SSH", async () => {
    await usersPage("usersSome");
    const alex = await rowOf("alex");
    expect(alex).toHaveTextContent("Alex at home");
    expect(alex).toHaveTextContent("family");
    // Backups, Documents (own entries) and Photos (through family), two then how many more.
    expect(alex).toHaveTextContent(/.?Backups.?, .?Documents.? and 1 more/);
    const robin = await rowOf("robin");
    expect(robin).toHaveTextContent(/.?family.? and .?kids.?/);
    expect(robin).toHaveTextContent(/.?Documents.? and .?Photos.?/);
    expect(within(robin).getByText("Yes")).toBeVisible();
    const sam = await rowOf("sam");
    expect(sam).toHaveTextContent("None");
    expect(sam).toHaveTextContent("Nothing yet");
    expect(within(sam).queryByText("Yes")).not.toBeInTheDocument();

    const headings = within(table())
      .getAllByRole("rowheader")
      .map((h) => h.textContent);
    expect(headings[0]).toMatch(/^Administrators1/);
    expect(headings[0]).toMatch(/So can the built-in admin account\./);
    expect(headings[1]).toMatch(/^People2/);
    expect(shownNames()).toEqual(["alex", "robin", "sam"]);

    expect(
      within(table()).getByRole("link", { name: "Open alex" }),
    ).toHaveAttribute("href", "/ui/usermgmt/users/alex");
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/add",
    );
    expect(
      screen.getByText(/The built-in admin account is not on this list/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Users in the classic interface/ }),
    ).toHaveAttribute("href", "/#/usermgmt/users");
  });

  it("shows the email address only among the technical columns", async () => {
    const { user } = await usersPage("usersSome");
    const alex = await rowOf("alex");
    expect(alex).not.toHaveTextContent("alex@example.org");
    await user.click(screen.getByRole("switch", { name: "Technical columns" }));
    expect(await rowOf("alex")).toHaveTextContent("alex@example.org");
    expect(
      within(table()).getByRole("columnheader", { name: "Email address" }),
    ).toBeInTheDocument();
  });

  it("filters with the quick filters, and from the summary's link", async () => {
    const { user } = await usersPage("usersSome");
    await rowOf("alex");
    const filters = screen.getByRole("radiogroup", { name: "Show" });
    expect(
      within(filters)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["All3", "Administrators1", "SSH1", "Cannot open anything1"]);
    await user.click(within(filters).getByRole("radio", { name: /^SSH/ }));
    expect(shownNames()).toEqual(["robin"]);
    await user.click(within(filters).getByRole("radio", { name: /^All/ }));
    await summary(/cannot open any shared folder/);
    await user.click(
      screen.getByRole("button", { name: "Cannot open anything" }),
    );
    expect(shownNames()).toEqual(["sam"]);
    expect(
      within(filters).getByRole("radio", { name: /^Cannot open anything/ }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("searches name, description and email, and says when nothing matches", async () => {
    const { user } = await usersPage("usersSome");
    await rowOf("alex");
    const search = screen.getByRole("searchbox", { name: "Search people" });
    await user.type(search, "home");
    expect(shownNames()).toEqual(["alex"]);
    await user.clear(search);
    await user.type(search, "zz");
    expect(screen.getByText('No people match "zz".')).toBeVisible();
    await user.click(
      within(table()).getByRole("button", { name: "Show everyone" }),
    );
    expect(search).toHaveFocus();
    expect(shownNames()).toEqual(["alex", "robin", "sam"]);
  });

  it("opens the person's page from the row's menu", async () => {
    const { user } = await usersPage("usersSome");
    await rowOf("robin");
    await user.click(screen.getByRole("button", { name: "Actions for robin" }));
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "Open",
      "Set a new password…",
      "Delete…",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Delete…" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: /robin/ }, LONG),
    ).toBeVisible();
  });

  it("names first, in the warning label, each person whose system groups give control of the NAS", async () => {
    await usersPage("usersListStates");
    const line = await summary(/has control over the NAS/);
    expect(line).toHaveTextContent(
      /^.?jo.? has control over the NAS through the system group .?sudo.?\. 4 people\./,
    );
    expect(within(line).getByRole("link", { name: "Open jo" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/jo",
    );
    expect(line).toHaveTextContent(
      "2 people cannot open any shared folder yet",
    );
    const jo = await rowOf("jo");
    expect(jo).toHaveTextContent(
      /System group .?sudo.?: can run anything as the NAS's superuser/,
    );
    const filters = screen.getByRole("radiogroup", { name: "Show" });
    expect(
      within(filters).getByRole("radio", { name: /^In system groups/ }),
    ).toHaveTextContent("In system groups1");
  });

  it("pages at 50 rows with many people", async () => {
    await usersPage("usersMany");
    await rowOf("example-user-0001");
    expect(within(table()).getAllByRole("link")).toHaveLength(50);
    expect(screen.getByText("1–50 of 1000")).toBeVisible();
  });

  it("says there is nobody yet, with Add a person", async () => {
    await usersPage("usersNone");
    expect(
      await screen.findByText(
        "Nobody uses this NAS yet apart from the built-in admin account.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/add",
    );
    expect(
      screen.queryByRole("table", { name: "People" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "What is a person?" }),
    ).not.toBeInTheDocument();
  });

  it("says when the list could not be read, with the server's words and a retry", async () => {
    await usersPage("usersReadsFailUserList");
    expect(
      await screen.findByText(
        "Could not read the people on this NAS.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText(/^Read at /)).not.toBeInTheDocument();
  });

  it("keeps the list when the groups could not be read, and says so", async () => {
    await usersPage("usersReadsFailGroupList");
    const alex = await rowOf("alex");
    expect(screen.getByText("Could not read the groups.")).toBeVisible();
    expect(within(alex).getAllByText("Not known").length).toBeGreaterThan(0);
  });

  it("keeps the list when the shared folders could not be read, and says what is not known", async () => {
    await usersPage("usersReadsFailFolders");
    const sam = await rowOf("sam");
    expect(
      screen.getByText(
        "Could not read the shared folders, so what each person can open is not known.",
      ),
    ).toBeVisible();
    expect(sam).toHaveTextContent("Not known");
    expect(sam).not.toHaveTextContent("Nothing yet");
    expect(
      screen.queryByText(/cannot open any shared folder/),
    ).not.toBeInTheDocument();
  });

  it("says You after the signed-in person", async () => {
    await usersPage("usersSelf");
    const me = await rowOf("example-admin");
    expect(within(me).getByText("You")).toBeVisible();
  });

  it("shows a person called add as text, with the classic list's link (14.2)", async () => {
    await usersPage("usersHostile");
    await rowOf("alex");
    expect(
      within(table()).queryByRole("link", { name: "Open add" }),
    ).not.toBeInTheDocument();
    expect(
      within(table()).getAllByText(/This person's page cannot open here/)
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Actions for add" }),
    ).not.toBeInTheDocument();
    // Markup in a description is text, never an element (UI-2).
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getAllByText(/<img/).length).toBeGreaterThan(0);
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// Services > SSH and who can sign in (phase 5 users design 13.2; redesign-services 6): the users in
// `_ssh` or `root` as rows opening their pages, five then how many more, the count in the answer, the
// Users list opened with its SSH filter handed over in memory (never in the address, UI-4), and the
// nobody state. Names are text (UI-2).
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";

const LONG = { timeout: 15_000 };
const person = (name: string, groups: string[], comment = "") => ({
  name,
  groups: ["users", ...groups],
  shell: "/usr/bin/sh",
  comment,
});
const list = (people: ReturnType<typeof person>[]) => ({
  userMgmtGetUserList: {
    status: 200,
    value: { total: people.length, data: people },
  },
});

async function sshPage(answers = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/services/ssh",
    answers,
  });
  await screen.findByRole("switch", { name: "Sign-in over SSH" }, LONG);
  return app;
}
const who = () => screen.getByRole("list", { name: "Who can sign in" });

describe("who can sign in over SSH (13.2)", () => {
  it("lists who can, in natural order, members of root too, with the count in the answer", async () => {
    await sshPage(
      list([
        person("sam", []),
        person("robin", ["_ssh"], "Backups"),
        person("alex", ["root"]),
      ]),
    );
    const rows = within(
      await screen.findByRole("list", { name: "Who can sign in" }, LONG),
    ).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining("alex"),
      expect.stringContaining("robin"),
    ]);
    expect(rows[1]).toHaveTextContent("Backups");
    expect(
      within(rows[0]!).getByRole("link", { name: /alex/u }),
    ).toHaveAttribute("href", "/ui/usermgmt/users/alex");
    await waitFor(() =>
      expect(screen.getByText("2 users can sign in on port 22")).toBeVisible(),
    );
  });

  it("shows five, then how many more, as text", async () => {
    await sshPage(
      list([
        ...["p1", "p2", "p3", "p4", "p5", "p6", "p7"].map((n) =>
          person(n, ["_ssh"]),
        ),
        person("<b>x</b>", ["_ssh"]),
      ]),
    );
    await screen.findByRole("list", { name: "Who can sign in" }, LONG);
    expect(within(who()).getAllByRole("listitem")).toHaveLength(6);
    expect(who()).toHaveTextContent("and 3 more");
    expect(who()).toHaveTextContent("<b>x</b>");
    expect(who().querySelector("b")).toBeNull();
  });

  it("opens the Users list with its SSH filter, and the address says nothing of it", async () => {
    const { user } = await sshPage(
      list([person("robin", ["_ssh"]), person("sam", [])]),
    );
    await user.click(
      await screen.findByRole("link", { name: "Users with SSH sign-in" }, LONG),
    );
    await screen.findByRole("heading", { level: 1, name: "Users" }, LONG);
    expect(window.location.pathname).toBe("/ui/usermgmt/users");
    expect(window.location.search).toBe("");
    await waitFor(() =>
      expect(screen.queryByText("sam")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText("robin").length).toBeGreaterThan(0);
  });

  it("says nobody can sign in yet, and offers to choose users", async () => {
    await sshPage(list([person("sam", [])]));
    expect(
      await screen.findByText("No user can sign in over SSH yet.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText("Allow SSH sign-in on a user's page."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Choose users" })).toBeVisible();
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it?" as both screens mount it (redesign-shares 3.3, 4): on a new folder the first card
// is recommended and draws no rows, "Everyone can read" starts every person at Read only, a row is
// "Changed" against what its card set, and keys 1 to 3 choose on a focused row; on stored entries the
// card they match is chosen, groups come first saying who is in them, Blocked is offered only where it
// is stored, and the guest line links to Windows and Mac. The folder page's own tests cover the save,
// the 7.3 refusal, stale entries and the table for many accounts.
import type {
  SharedFolderPrivileges,
  UserAccount,
} from "@omv-webui/react-api-omv/generated";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import "../../services/i18n/index.ts";
import { initialChoices } from "../../sharedFolders/accessChoice.ts";
import {
  accessModel,
  type Access,
  type AccessModel,
} from "../../sharedFolders/accessModel.ts";
import { ShareAccessChoice } from "./ShareAccessChoice.tsx";

const person = (name: string, groups = ["users"]): UserAccount => ({
  name,
  comment: "",
  groups,
});
const PEOPLE = [
  person("alex", ["users", "family"]),
  person("sam"),
  person("robin", ["users", "family"]),
];
const FAMILY = [{ name: "family", members: ["alex", "robin"] }];
const NONE = "" as unknown as SharedFolderPrivileges;

function Harness({
  model,
  start,
  newFolder,
  onGoToGuest,
}: {
  model: AccessModel;
  start: Record<string, Access>;
  newFolder?: boolean;
  onGoToGuest?: () => void;
}) {
  const [choices, setChoices] = useState(start);
  return (
    <ShareAccessChoice
      model={model}
      choices={choices}
      onChoicesChange={setChoices}
      newFolder={newFolder}
      guests={onGoToGuest !== undefined}
      onGoToGuest={onGoToGuest}
    />
  );
}

async function renderChoice(props: Parameters<typeof Harness>[0]) {
  const root = createRootRoute({ component: () => <Harness {...props} /> });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("radiogroup", { name: "Who can open it" });
  return userEvent.setup();
}

const card = (name: RegExp) => screen.getByRole("radio", { name });
const row = (name: string) =>
  screen.getByRole("radiogroup", {
    name: new RegExp(`^Access for .?${name}.?$`, "u"),
  });
const choice = (name: string, access: string) =>
  within(row(name)).getByRole("radio", { name: access });

describe("ShareAccessChoice on a new folder", () => {
  const model = accessModel(PEOPLE, FAMILY, NONE);

  it("recommends everyone and draws the rows only for the other two cards", async () => {
    const user = await renderChoice({
      model,
      start: initialChoices(model),
      newFolder: true,
    });
    expect(card(/^Everyone here can read and change files/u)).toBeChecked();
    expect(
      card(/^Everyone here can read and change files/u).closest("label"),
    ).toHaveTextContent("Recommended");
    expect(screen.queryByRole("radiogroup", { name: /^Access for/u })).toBe(
      null,
    );

    await user.click(
      card(/^Everyone can read files, and some can change them/u),
    );
    expect(screen.getByText("Who can change files?")).toBeVisible();
    expect(choice("sam", "Read only")).toBeChecked();
    expect(choice("family", "No access")).toBeChecked();
    // Nothing is changed against what the card set.
    expect(screen.queryByText("Changed")).toBeNull();

    await user.click(choice("sam", "Read and change"));
    expect(screen.getAllByText("Changed")).toHaveLength(1);
    expect(
      card(/^Everyone can read files, and some can change them/u),
    ).toBeChecked();
    expect(screen.getByText("3 of 3 people can open it")).toBeVisible();
  });

  it("chooses with keys 1 to 3 on a focused row, and leaves the second card when someone cannot read", async () => {
    const user = await renderChoice({
      model,
      start: initialChoices(model),
      newFolder: true,
    });
    await user.click(
      card(/^Everyone can read files, and some can change them/u),
    );
    choice("robin", "Read only").focus();
    await user.keyboard("3");
    expect(choice("robin", "No access")).toBeChecked();
    expect(card(/^Only the people I choose/u)).toBeChecked();
    await user.keyboard("1");
    expect(choice("robin", "Read and change")).toBeChecked();
  });

  it("starts the third card with nobody chosen", async () => {
    const user = await renderChoice({
      model,
      start: initialChoices(model),
      newFolder: true,
    });
    await user.click(card(/^Only the people I choose/u));
    expect(choice("alex", "No access")).toBeChecked();
    expect(screen.getByText("0 of 3 people can open it")).toBeVisible();
  });
});

describe("ShareAccessChoice on stored entries", () => {
  const model = accessModel(PEOPLE, FAMILY, {
    privilege: [
      { type: "group", name: "family", perms: 5 },
      { type: "user", name: "sam", perms: 0 },
    ],
  });

  it("chooses the card the entries match, lists groups first with their members, and offers Blocked only where stored", async () => {
    await renderChoice({ model, start: {} });
    expect(card(/^Only the people I choose/u)).toBeChecked();
    expect(
      card(/^Everyone here can read and change files/u).closest("label"),
    ).not.toHaveTextContent("Recommended");
    const names = screen
      .getAllByRole("radiogroup", { name: /^Access for/u })
      .map((g) => g.getAttribute("aria-label") ?? "");
    expect(names[0]).toMatch(/family/u);
    expect(
      screen.getByText(/^.?family.?: .?alex.?, .?robin.?$/u),
    ).toBeVisible();
    expect(choice("sam", "Blocked")).toBeChecked();
    expect(
      within(row("alex")).queryByRole("radio", { name: "Blocked" }),
    ).toBeNull();
    // alex and robin, through family.
    expect(
      screen.getAllByText(/^Also gets Read only through .?family.?$/u),
    ).toHaveLength(2);
  });

  it("marks a row Changed against what is stored, and a card changes the people only", async () => {
    const user = await renderChoice({ model, start: {} });
    await user.click(card(/^Everyone here can read and change files/u));
    expect(choice("alex", "Read and change")).toBeChecked();
    expect(choice("sam", "Read and change")).toBeChecked();
    expect(choice("family", "Read only")).toBeChecked();
    expect(screen.getAllByText("Changed")).toHaveLength(3);
  });

  it("says guest access lets anyone in, with the way to change it", async () => {
    const onGoToGuest = vi.fn();
    const user = await renderChoice({ model, start: {}, onGoToGuest });
    expect(
      screen.getByText(
        /^Guest access is turned on, so anyone on your network/u,
      ),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Change it under Windows and Mac" }),
    );
    expect(onGoToGuest).toHaveBeenCalledOnce();
  });
});

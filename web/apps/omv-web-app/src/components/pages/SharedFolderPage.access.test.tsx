// SPDX-License-Identifier: GPL-3.0-or-later
// "Who can open it" on a shared folder's page, on the remembering shares mock (redesign-shares 3.3,
// 3.7, 7.1, 7.3; phase 5 shares design 0.4, 0.9, 0.10): the three cards, the rows, the page's one save
// bar with the whole list written and the pending mark; Discard; taking the last access away refused
// while it is shared with guest access off; the list changed elsewhere stopping the save; the
// server's words on a failure, every change kept; entries for accounts no longer listed said and
// dropped; Blocked kept; the table for many people.
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  calls,
  folderPage,
  LONG,
  paramsOf,
  PHOTOS,
} from "../../test/sharedFolderPage.ts";

const row = (name: string) =>
  screen.getByRole("radiogroup", {
    name: new RegExp(`^Access for .?${name}.?$`),
  });
const choose = (name: string, access: string) =>
  within(row(name)).getByRole("radio", { name: access });
const saveButton = () =>
  screen.getByRole("button", { name: /^Save (the change|\d+ changes)$/ });
const whoHeading = () =>
  screen.getByRole("heading", { level: 2, name: /^Who can open it/ });

describe("saving access (3.3, 3.7)", () => {
  it("counts the change in the bar, saves the whole list and marks the section pending", async () => {
    const { user } = await folderPage("sharesSome");
    // Nothing changed: no bar.
    expect(
      screen.queryByRole("button", { name: /^Save/ }),
    ).not.toBeInTheDocument();

    await user.click(choose("robin", "Read only"));
    expect(screen.getByText("Changed")).toBeVisible();
    expect(screen.getByText("1 change not saved")).toBeVisible();
    expect(screen.getByText(/Access for .?robin.?\./)).toBeVisible();

    await user.click(saveButton());
    await waitFor(
      () => expect(calls("ShareMgmt.setPrivileges")).toHaveLength(1),
      LONG,
    );
    expect(paramsOf("ShareMgmt.setPrivileges")[0]).toEqual({
      uuid: PHOTOS,
      privileges: [
        { type: "user", name: "alex", perms: 7 },
        { type: "user", name: "robin", perms: 5 },
        { type: "user", name: "sam", perms: 5 },
      ],
    });
    // Read just before the write (0.10).
    expect(calls("ShareMgmt.getList").length).toBeGreaterThan(1);
    expect(
      (
        await screen.findAllByText(
          /Photos.? saved\. Apply the changes/,
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    await waitFor(
      () =>
        expect(
          screen.queryByRole("button", { name: /^Save/ }),
        ).not.toBeInTheDocument(),
      LONG,
    );
    await waitFor(
      () =>
        expect(whoHeading().parentElement).toHaveTextContent("Not applied yet"),
      LONG,
    );
    expect(choose("robin", "Read only")).toBeChecked();
  });

  it("chooses a card from the rows, and a card changes the rows", async () => {
    const { user } = await folderPage("sharesSome");
    const cards = screen.getByRole("radiogroup", { name: "Who can open it" });
    expect(
      within(cards).getByRole("radio", { name: /Only the people I choose/ }),
    ).toBeChecked();
    await user.click(
      within(cards).getByRole("radio", {
        name: /Everyone here can read and change files/,
      }),
    );
    expect(choose("robin", "Read and change")).toBeChecked();
    expect(choose("sam", "Read and change")).toBeChecked();
    // A group is never changed by a card.
    expect(choose("family", "No access")).toBeChecked();
    expect(screen.getByText("2 changes not saved")).toBeVisible();
  });

  it("discards every change", async () => {
    const { user } = await folderPage("sharesSome");
    await user.click(choose("alex", "No access"));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(choose("alex", "Read and change")).toBeChecked();
    expect(screen.queryByText("Changed")).not.toBeInTheDocument();
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
  });

  it("refuses to take the last access away while it is shared with guest access off (7.3)", async () => {
    const { user } = await folderPage("sharesSome");
    await user.click(choose("alex", "No access"));
    await user.click(choose("sam", "No access"));
    await user.click(saveButton());
    expect(
      await screen.findByText(
        /Choose who can open .?Photos.? first\. It is shared with Windows and Mac computers/,
        {},
        LONG,
      ),
    ).toBeVisible();
    // "Who can open it" is marked, and nothing is read or written.
    const who = whoHeading().closest("section");
    expect(who).not.toBeNull();
    expect(
      within(who as HTMLElement).getByText(/^Choose who can open/),
    ).toBeVisible();
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
    // Never granted for the person: the changes are kept as they are.
    expect(choose("alex", "No access")).toBeChecked();
    expect(choose("sam", "No access")).toBeChecked();
  });

  it("stops when the list was changed elsewhere, and carries the changes onto the current one", async () => {
    const { user, mock } = await folderPage("sharesSome");
    await user.click(choose("robin", "Read only"));
    // Another administrator gives sam Read and write meanwhile.
    const photos = mock.shares?.config.folders.find((f) => f.uuid === PHOTOS);
    expect(photos).toBeDefined();
    photos?.privileges.splice(1, 1, { type: "user", name: "sam", perms: 7 });

    await user.click(saveButton());
    expect(
      await screen.findByText(
        /was changed elsewhere since you opened this page/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
    expect(choose("sam", "Read only")).toBeChecked();

    await user.click(
      screen.getByRole("button", { name: "Show the current access" }),
    );
    await waitFor(() => expect(choose("sam", "Read and change")).toBeChecked());
    expect(choose("robin", "Read only")).toBeChecked();
    await user.click(saveButton());
    await waitFor(
      () => expect(calls("ShareMgmt.setPrivileges")).toHaveLength(1),
      LONG,
    );
    expect(paramsOf("ShareMgmt.setPrivileges")[0]?.privileges).toContainEqual({
      type: "user",
      name: "sam",
      perms: 7,
    });
  });

  it("shows the server's words when a write fails, says what was saved, and tries again from there", async () => {
    const { user } = await folderPage("sharesSome", PHOTOS, {
      answers: {
        shareMgmtSetPrivileges: {
          status: 500,
          message: "The user 'robin' does not exist.",
        },
      },
    });
    await user.click(choose("robin", "Read and change"));
    await user.click(
      within(screen.getByRole("region", { name: "Windows and Mac" })).getByRole(
        "switch",
        { name: "Read only for everyone" },
      ),
    );
    await user.click(saveButton());
    expect(
      await screen.findByText("The user 'robin' does not exist.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(/Saving stopped at .Save who can open it./),
    ).toBeVisible();
    // The steps after the failed one were not tried.
    expect(calls("SMB.setShare")).toHaveLength(0);
    expect(choose("robin", "Read and change")).toBeChecked();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

describe("what the rows show (3.3, 0.4)", () => {
  it("says which stale entries go on save, and keeps a Blocked entry", async () => {
    const { user } = await folderPage("sharesStale");
    expect(
      await screen.findByText(
        /2 entries for accounts that are not on this list will be removed when you save: .old-user., .old-team.\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(choose("alex", "Blocked")).toBeChecked();
    expect(
      screen.getByText(/Blocked: cannot open it, even through .family./),
    ).toBeVisible();
    // Blocked is offered only where it is stored.
    expect(
      within(row("sam")).queryByRole("radio", { name: "Blocked" }),
    ).not.toBeInTheDocument();

    await user.click(choose("sam", "Read and change"));
    await user.click(saveButton());
    await waitFor(
      () => expect(calls("ShareMgmt.setPrivileges")).toHaveLength(1),
      LONG,
    );
    expect(paramsOf("ShareMgmt.setPrivileges")[0]?.privileges).toEqual([
      { type: "group", name: "family", perms: 7 },
      { type: "user", name: "alex", perms: 0 },
      { type: "user", name: "sam", perms: 7 },
    ]);
  });

  it("says when there are no people and no groups", async () => {
    await folderPage("sharesNoUsers", PHOTOS);
    expect(
      await screen.findByText(
        /There is nobody on this NAS yet apart from the built-in admin account/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users/add",
    );
  });

  it("says the lists could not be read, and offers no choice", async () => {
    await folderPage("sharesSome", PHOTOS, {
      answers: {
        userMgmtGetUserList: { status: 500, message: "Directory unreachable." },
      },
    });
    expect(
      await screen.findByText(
        "Could not read the people and groups on this NAS.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByText("Directory unreachable.")).toBeVisible();
    expect(
      screen.queryByRole("radiogroup", { name: "Who can open it" }),
    ).not.toBeInTheDocument();
  });

  it("opens as the table with more than 12 people and groups, and switches back to rows", async () => {
    const sam = CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data[4];
    const people = Array.from({ length: 14 }, (_, i) => ({
      ...sam,
      name: `person-${String(i + 1).padStart(2, "0")}`,
      uid: 3000 + i,
    }));
    const { user } = await folderPage("sharesSome", PHOTOS, {
      answers: {
        userMgmtGetUserList: {
          status: 200,
          value: { total: people.length, data: people },
        },
      },
    });
    expect(
      await screen.findByRole("button", { name: "Show as rows" }, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("searchbox", { name: "Search people and groups" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show as rows" }));
    expect(
      screen.getByRole("button", { name: "Show as a table" }),
    ).toBeVisible();
  });
});

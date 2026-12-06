// SPDX-License-Identifier: GPL-3.0-or-later
// "Add a shared folder" through the whole app on the remembering mock (docs/design/redesign-shares.md
// 4; phase 5 shares design 6; owner, P4, P5, P8, P9, P14): one form with the run in its rail. The
// pre-flight, failing closed, no storage, one storage as a statement, the defaults (most free storage,
// everyone for ten people or fewer, Windows and Mac on, guest access off), 0.5's name rules as typed,
// the error summary in the order of the form, the live summary, Linux sharing with the NAS's own
// network first, the long NAS name, a full run to "Photos is ready", each failure of 6.6 in the rail,
// and the storage Flow A handed over, in memory.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15_000 };

// The reach picture's light runs once at the end; happy-dom reports its cancelled animation as an
// unhandled rejection, which a browser does not. The picture is tested still.
beforeEach(() => {
  document.body.dataset.motion = "reduced";
});
afterEach(() => {
  delete document.body.dataset.motion;
});

async function flow(scenario: ScenarioName = "sharesNone") {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/storage/shared-folders/add",
  });
  await screen.findByRole(
    "heading",
    { level: 1, name: "Add a shared folder" },
    LONG,
  );
  return app;
}

const nameField = () => screen.getByRole("textbox", { name: /^Name/ });
const ready = () => screen.findByRole("textbox", { name: /^Name/ }, LONG);
const params = (call: string) =>
  seenCalls
    .filter((c) => c.call === call)
    .map((c) => c.params as Record<string, unknown>);
const fsCard = (device: string) =>
  screen.getByRole("radio", { name: new RegExp(`on ${device}`) });
const whoCard = (title: RegExp) => screen.getByRole("radio", { name: title });
const way = (title: RegExp) => screen.getByRole("switch", { name: title });
const summary = () =>
  screen.getByRole("list", { name: "What pressing the button does" });
const primary = (name: string | RegExp) => screen.getByRole("button", { name });

type User = Awaited<ReturnType<typeof flow>>["user"];

async function fill(user: User, name: string, device = "/dev/sdd1") {
  await ready();
  await user.click(fsCard(device));
  await user.type(nameField(), name);
}

async function create(user: User, name: string) {
  await user.click(primary(new RegExp(`^Create ${name}`)));
}

describe("Add a shared folder", () => {
  it("makes it, gives everyone access, turns SMB on, shares and applies once, then says how to reach it", async () => {
    const { user } = await flow();
    await fill(user, "Photos");
    expect(summary()).toHaveTextContent(
      "Makes Photos on EXT4 on /dev/sdd1 (7.8 GiB free).",
    );
    expect(summary()).toHaveTextContent(
      "alex and sam can read and change files. Nobody else can open it.",
    );
    expect(summary()).toHaveTextContent(
      "Windows computers open it at \\\\nas\\Photos, Macs at smb://nas/Photos.",
    );
    expect(summary()).toHaveTextContent(
      "Turns on Windows and Mac sharing for the whole NAS.",
    );
    expect(summary()).toHaveTextContent(
      "Takes effect when you press Create Photos.",
    );
    expect(summary()).not.toHaveTextContent("without a password");
    expect(callNames()).not.toContain("ShareMgmt.set");
    await create(user, "Photos");

    expect(
      await screen.findByRole(
        "heading",
        { level: 2, name: "Photos is ready" },
        LONG,
      ),
    ).toHaveFocus();
    const set = params("ShareMgmt.set")[0];
    expect(set).toMatchObject({
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      name: "Photos",
      reldirpath: "Photos",
      comment: "",
      mode: "770",
    });
    expect(params("ShareMgmt.setPrivileges")[0]?.privileges).toEqual([
      { type: "user", name: "alex", perms: 7 },
      { type: "user", name: "sam", perms: 7 },
    ]);
    expect(params("SMB.setSettings")[0]?.enable).toBe(true);
    expect(params("SMB.setShare")[0]).toMatchObject({
      guest: "no",
      browseable: true,
      readonly: false,
    });
    expect(params("SMB.setShare")[0]).not.toHaveProperty("sharedfoldername");
    expect(callNames()).not.toContain("NFS.setShare");
    expect(params("Config.applyChangesBg")).toHaveLength(1);
    expect(screen.getByText("\\\\nas\\Photos")).toBeVisible();
    expect(screen.getByText("smb://nas/Photos")).toBeVisible();
    expect(screen.getByRole("link", { name: "Open Photos" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/ui\/storage\/shared-folders\/[0-9a-f-]{36}$/u),
    );
    // "Add another shared folder" opens a fresh form at its first question.
    await user.click(
      screen.getByRole("button", { name: "Add another shared folder" }),
    );
    await waitFor(() => expect(nameField()).toHaveValue(""));
  }, 40_000);

  it("does not start while other changes are pending, and reads nothing for the form (R1)", async () => {
    await flow("pendingChanges");
    expect(
      await screen.findByText("Some changes are not applied yet", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Apply them now" }),
    ).toBeVisible();
    expect(callNames()).not.toContain("ShareMgmt.getCandidates");
  });

  it("offers nothing when a read it needs fails, with the server's words", async () => {
    await renderApp({
      signedIn: true,
      scenario: "sharesNone",
      path: "/storage/shared-folders/add",
      answers: {
        userMgmtGetUserList: { status: 500, message: "User list unreadable." },
      },
    });
    expect(
      await screen.findByText(
        "Could not read the people and groups on this NAS.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByText("User list unreadable.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Create/ })).toBeNull();
  });

  it("sends the reader to Add storage when no storage can hold a shared folder", async () => {
    await renderApp({
      signedIn: true,
      scenario: "sharesNone",
      path: "/storage/shared-folders/add",
      answers: { shareMgmtGetCandidates: { status: 200, value: [] } },
    });
    expect(
      await screen.findByText(
        "No file system can hold a shared folder yet. Add storage first: a disk with a file system, mounted.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add storage" })).toHaveAttribute(
      "href",
      "/ui/storage/filesystems/add",
    );
    expect(
      screen.getAllByText(
        "The NAS does not offer this file system for shared folders.",
      ),
    ).toHaveLength(4);
  });

  it("states the only storage instead of offering a choice", async () => {
    await flow("sharesOneStorage");
    await ready();
    expect(screen.queryByRole("radio", { name: /on \/dev\//u })).toBeNull();
    expect(
      screen.getByText(/^Its files are kept on/u).closest("p, div"),
    ).toHaveTextContent(
      "Its files are kept on EXT4 on /dev/sdd1 EXT4, which has 7.8 GiB free of 7.8 GiB.",
    );
  });

  it("starts with everyone, Windows and Mac on, Linux off and guest access off, the name focused", async () => {
    const { user } = await flow();
    await waitFor(() => expect(nameField()).toHaveFocus());
    expect(whoCard(/^Everyone here can read and change files/u)).toBeChecked();
    // The rows a card sets are shown only for the two cards that need them.
    expect(
      screen.queryByRole("radiogroup", { name: /^Access for/u }),
    ).toBeNull();
    expect(way(/^Windows and Mac/u)).toBeChecked();
    expect(way(/^Linux and media players/u)).not.toBeChecked();
    expect(
      screen.getByText(
        "Windows and Mac sharing is off for the whole NAS. Creating the folder turns it on.",
      ),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", {
        name: /^More options: network list, read only, guests/u,
      }),
    );
    expect(
      await screen.findByRole("checkbox", {
        name: "Also let in anyone on the network, without a password",
      }),
    ).not.toBeChecked();
  });

  it("starts at nobody chosen when more than ten people use the NAS", async () => {
    await flow("sharesAddManyPeople");
    await ready();
    expect(whoCard(/^Only the people I choose/u)).toBeChecked();
    expect(summary()).toHaveTextContent("Nobody can open it yet.");
  });

  it("checks everything on the primary in the order of the form, with links to each field", async () => {
    const { user } = await flow();
    await ready();
    await user.click(whoCard(/^Only the people I choose/u));
    await user.click(primary(/^Create shared folder/u));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("There are 2 things to fix.");
    const links = within(alert).getAllByRole("button");
    expect(links.map((l) => l.textContent)).toEqual([
      "Give the folder a name.",
      "Choose at least one person or group who can open it.",
    ]);
    await user.click(links[0] as HTMLElement);
    expect(nameField()).toHaveFocus();
    // 0.5's rules as it is typed.
    for (const [typed, message] of [
      ["a/b", /^A name cannot contain any of these/u],
      [".hidden", /^A name cannot start with a full stop/u],
      ["Homes", /^Homes is a name Windows and Mac sharing keeps for itself/u],
      ["א".repeat(41), /^Use 1 to 80 characters/u],
    ] as const) {
      await user.clear(nameField());
      await user.type(nameField(), typed);
      // Under the field, and in the error summary while it is shown.
      expect((await screen.findAllByText(message))[0]).toBeVisible();
    }
    await user.clear(nameField());
    await user.type(nameField(), "Photos");
    // A row given access answers the other problem; the summary says who.
    const sam = screen.getByRole("radiogroup", {
      name: /^Access for .?sam.?$/u,
    });
    await user.click(within(sam).getByRole("radio", { name: "Read only" }));
    expect(summary()).toHaveTextContent(
      "sam can read files but not change them. Nobody else can open it.",
    );
    await create(user, "Photos");
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
    expect(params("ShareMgmt.setPrivileges")[0]?.privileges).toEqual([
      { type: "user", name: "sam", perms: 5 },
    ]);
  }, 40_000);

  it("refuses a name another folder has, ignoring case, as it is typed", async () => {
    const { user } = await flow("sharesSome");
    await fill(user, "photos");
    expect(
      await screen.findByText(
        "There is already a shared folder called Photos.",
      ),
    ).toBeVisible();
  });

  it("shares with Linux computers on the NAS's own network, read only, and turns Linux sharing on", async () => {
    const { user } = await flow();
    await fill(user, "Photos");
    await user.click(way(/^Linux and media players/u));
    expect(
      await screen.findByRole("radio", {
        name: /^Computers on my home network \(192\.0\.2\.0\/24\)/u,
      }),
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: "Read only" })).toBeChecked();
    expect(summary()).toHaveTextContent(
      "Computers on your home network (192.0.2.0/24) can open it over NFS, without a password.",
    );
    expect(summary()).toHaveTextContent("Over NFS it is read only.");
    expect(summary()).toHaveTextContent(
      "Turns on Linux sharing for the whole NAS.",
    );
    await create(user, "Photos");
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
    expect(params("NFS.setShare")[0]).toMatchObject({
      client: "192.0.2.0/24",
      options: "ro",
    });
    expect(params("NFS.setSettings")[0]?.enable).toBe(true);
    expect(screen.getByText("nas:/export/Photos")).toBeVisible();
  }, 40_000);

  it("refuses a name with a space for Linux sharing, and an address that is not one", async () => {
    const { user } = await flow();
    await fill(user, "Family Photos");
    await user.click(way(/^Linux and media players/u));
    await user.click(
      await screen.findByRole("radio", { name: /^One computer/u }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Its address or name" }),
      "not an address",
    );
    await create(user, "Family Photos");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Linux sharing cannot use a name or a folder with a space in it.",
    );
    expect(alert).toHaveTextContent(
      "Write one address, such as 192.0.2.10, or one computer name.",
    );
    expect(callNames()).not.toContain("ShareMgmt.set");
  });

  it("cannot share with Windows and Mac while the NAS's name is too long, and still makes the folder", async () => {
    const { user } = await flow("sharesLongHost");
    await ready();
    const smb = way(/^Windows and Mac/u);
    expect(smb).not.toBeChecked();
    expect(smb).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByText(/nas-living-room1/u)[0]).toBeVisible();
    await fill(user, "Music");
    expect(summary()).toHaveTextContent(
      "No computer can open it yet. You can share it later from its page.",
    );
    await create(user, "Music");
    expect(
      await screen.findByRole("heading", { name: "Music is ready" }, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("SMB.setSettings");
    expect(callNames()).not.toContain("SMB.setShare");
  }, 40_000);

  it("chooses the storage handed over by Flow A, in memory", async () => {
    const { user } = await renderApp({
      signedIn: true,
      scenario: "sharesNone",
      path: "/storage/filesystems/00000000-0000-4000-8000-000000000008",
    });
    const handover = await screen.findByRole(
      "region",
      { name: "Next: share a folder on it" },
      LONG,
    );
    const button = within(handover).getByRole("link", {
      name: "Share a folder on it",
    });
    expect(button).toHaveAttribute("href", "/ui/storage/shared-folders/add");
    await user.click(button);
    await ready();
    expect(fsCard("/dev/sdd1")).toBeChecked();
    expect(screen.getByText("The storage you just added")).toBeVisible();
    expect(fsCard("/dev/sda1")).not.toBeChecked();
  }, 30_000);

  it("keeps a normal user off the flow without a call", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/storage/shared-folders/add",
    });
    expect(
      await screen.findByText(/only administrators/iu, {}, LONG),
    ).toBeVisible();
    expect(callNames()).not.toContain("ShareMgmt.getCandidates");
  });
});

describe("when adding a shared folder fails (6.6)", () => {
  async function run(scenario: ScenarioName, name = "Photos") {
    const app = await flow(scenario);
    await fill(app.user, name);
    await create(app.user, name);
    return app;
  }

  it("stops at the check when the storage is no longer offered, then shows what can be done", async () => {
    // The candidates go once the reader has pressed: step 1 reads them again.
    let gone = false;
    const app = await renderApp({
      signedIn: true,
      scenario: "sharesNone",
      path: "/storage/shared-folders/add",
      answers: {
        shareMgmtGetCandidates: () =>
          gone ? { status: 200, value: [] } : "several",
      },
    });
    await fill(app.user, "Photos");
    gone = true;
    await create(app.user, "Photos");
    expect(
      await screen.findByText(
        /cannot hold a shared folder any more: The NAS does not offer this file system/u,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByText("Nothing was changed.")).toBeVisible();
    expect(callNames()).not.toContain("ShareMgmt.set");
    await app.user.click(
      screen.getByRole("button", { name: "Change choices" }),
    );
    // Back at the form, which now has nowhere to put it.
    expect(
      await screen.findByRole("link", { name: "Add storage" }),
    ).toBeVisible();
  }, 30_000);

  it("says the folder was not made, then the record without its folder, and removes it again", async () => {
    const { user } = await run("sharesAddFails");
    expect(
      await screen.findByText("The shared folder was not made.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Failed to store the configuration object 'conf.system.sharedfolder'.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(
        /^The shared folder was set up, but its folder could not be made on/u,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(params("ShareMgmt.set")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Remove it again" }));
    expect(
      await screen.findByText(
        "The shared folder's record is removed again. Nothing on the disk was changed.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(params("ShareMgmt.delete")[0]).toMatchObject({ recursive: false });
  }, 40_000);

  it("makes the folder on the disk with Try again after the record was made without it", async () => {
    const { user } = await run("sharesAddFailsNoDir");
    await screen.findByText(/its folder could not be made on/u, {}, LONG);
    const before = params("ShareMgmt.set");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
    const again = params("ShareMgmt.set")[before.length];
    expect(again?.uuid).not.toBe("fa4b1c66-ef79-11e5-87a0-0002b3a176b4");
  }, 40_000);

  it("offers this step again or Stop here when access could not be saved, with focus on the decision", async () => {
    const { user } = await run("sharesAddFailsAccess");
    const title = await screen.findByText(
      /was made, but who can use it could not be saved\./u,
      {},
      LONG,
    );
    expect(title.closest("[tabindex='-1']")).toHaveFocus();
    expect(
      screen.getByText(/If you undo them there, the folder's record goes/u),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Try this step again" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
  }, 40_000);

  it("stops where the reader says, with what is left pending", async () => {
    const { user } = await run("sharesAddFailsShare");
    await screen.findByText(
      /was made, but sharing it with Windows and Mac computers could not be saved/u,
      {},
      LONG,
    );
    await user.click(screen.getByRole("button", { name: "Stop here" }));
    expect(
      await screen.findByRole("heading", { name: "Photos was not finished" }),
    ).toBeVisible();
    expect(
      screen.getByText("Stopped here. The steps after this one did not run."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open Photos" })).toBeVisible();
    expect(callNames()).not.toContain("Config.applyChangesBg");
  }, 40_000);

  it("turns SMB on again with this step after it failed", async () => {
    const { user } = await run("sharesAddFailsSmbOn");
    await screen.findByText(
      /was made, but turning on Windows and Mac sharing could not be saved/u,
      {},
      LONG,
    );
    await user.click(
      screen.getByRole("button", { name: "Try this step again" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
  }, 40_000);

  it("offers to try applying again first after a failed apply (R7)", async () => {
    const { user } = await run("sharesAddFailsApply");
    expect(
      await screen.findByText("Applying the changes failed.", {}, LONG),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Try applying again" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
  }, 40_000);

  it("says what is not ready after the apply, and offers to check again", async () => {
    await run("sharesAddFailsVerify");
    expect(
      await screen.findByText(
        "The changes are applied, but Windows and Mac sharing is not running is not ready yet.",
        {},
        { timeout: 20_000 },
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Check again" })).toBeVisible();
  }, 40_000);

  it("checks again after a cut request and goes on from the first step not done", async () => {
    const { user } = await run("sharesAddFailsCut");
    expect(
      await screen.findByText(
        "Could not tell whether “Make Photos on EXT4 on /dev/sdd1” finished.",
        {},
        LONG,
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Check again" }));
    expect(
      await screen.findByRole("heading", { name: "Photos is ready" }, LONG),
    ).toBeVisible();
    expect(params("ShareMgmt.set")).toHaveLength(1);
  }, 40_000);
});

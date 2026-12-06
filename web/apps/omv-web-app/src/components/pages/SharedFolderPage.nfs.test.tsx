// SPDX-License-Identifier: GPL-3.0-or-later
// "Linux and media players" on a shared folder's page, on the remembering shares mock with remembering
// NFS answers (redesign-shares 3.5, 3.7, 7.4; phase 5 services design 0.4, 0.5, 2; P10 to P12): the
// switch, "Which computers?" starting on the NAS's own network, one computer, any computer with its
// warning; the address, duplicate, space and no-version refusals; turning NFS on in the same save and
// retrying from the failed write; the stored entries with their words, addresses and classic options;
// changing an entry's access from the stored object; removing an entry as a change of the page; and
// the reads failing.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { nfsEntry, nfsMock, type NfsMockState } from "../../test/nfsAnswers.ts";
import {
  BACKUPS,
  calls,
  folderPage,
  LONG,
  paramsOf,
  PHOTOS,
} from "../../test/sharedFolderPage.ts";

const NEW_OBJECT = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
const section = () =>
  screen.getByRole("region", { name: "Linux and media players" });
const SHARE = "Share with Linux computers and media players";
const shareSwitch = () =>
  within(section()).getByRole("switch", { name: SHARE });
const cards = () =>
  within(section()).getByRole("radiogroup", {
    name: "Which computers can open it",
  });
const saveButton = () =>
  screen.getByRole("button", { name: /^Save (the change|\d+ changes)$/u });

async function nfsPage(start: Partial<NfsMockState> = {}, uuid = PHOTOS) {
  const nfs = nfsMock({
    names: { [PHOTOS]: "Photos", [BACKUPS]: "Backups" },
    ...start,
  });
  const app = await folderPage("sharesSome", uuid, { answers: nfs.answers });
  nfs.attach(app.mock);
  await waitFor(() => expect(shareSwitch()).toBeInTheDocument(), LONG);
  return { ...app, nfs };
}

const shared = () => [
  nfsEntry(1, PHOTOS, "Photos", { client: "192.0.2.10", options: "rw" }),
  nfsEntry(2, PHOTOS, "Photos", { client: "192.0.2.0/24", options: "ro" }),
];

describe("a folder not shared over NFS (3.5, 7.4)", () => {
  it("starts on the NAS's own network, Read only, and lets that network in on save", async () => {
    const { user } = await nfsPage();
    expect(section()).toHaveTextContent("Not shared.");
    expect(shareSwitch()).not.toBeChecked();
    await user.click(shareSwitch());
    expect(
      within(cards()).getByRole("radio", {
        name: /^Computers on my home network \(192\.0\.2\.0\/24\)/u,
      }),
    ).toBeChecked();
    expect(section()).toHaveTextContent(
      "NFS asks for no password. A computer that is let in says which person is using it, by number, and the NAS believes it. Let in only computers you trust.",
    );
    expect(section()).toHaveTextContent(
      "Who can open it, above, does not apply to NFS.",
    );
    expect(screen.getByText("1 change not saved")).toBeVisible();

    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.setShare")[0]).toEqual({
      uuid: NEW_OBJECT,
      sharedfolderref: PHOTOS,
      mntentref: NEW_OBJECT,
      client: "192.0.2.0/24",
      options: "ro",
      extraoptions: "subtree_check,insecure",
      comment: "",
    });
    expect(calls("NFS.setSettings")).toHaveLength(0);
    await waitFor(
      () =>
        expect(
          within(section())
            .getAllByRole("listitem")
            .some((i) =>
              i.textContent?.startsWith("Computers on 192.0.2.0/24"),
            ),
        ).toBe(true),
      LONG,
    );
    const heading = screen.getByRole("heading", {
      level: 2,
      name: /^Linux and media players/u,
    });
    await waitFor(
      () => expect(heading.parentElement).toHaveTextContent("Not applied yet"),
      LONG,
    );
  }, 30_000);

  it("lets one computer in, refusing an address that is not one", async () => {
    const { user } = await nfsPage();
    await user.click(shareSwitch());
    await user.click(
      within(cards()).getByRole("radio", { name: /^One computer/u }),
    );
    const field = within(section()).getByRole("textbox", {
      name: "Its address or name",
    });
    await user.type(field, "192.0.2.300");
    await user.click(saveButton());
    expect(
      (
        await screen.findAllByText(
          "Write one address, such as 192.0.2.10, or one computer name.",
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(calls("NFS.setShare")).toHaveLength(0);
    await user.clear(field);
    await user.type(field, "192.0.2.10");
    const access = within(section()).getByRole("radiogroup", {
      name: "What they may do",
    });
    await user.click(
      within(access).getByRole("radio", { name: "Read and change" }),
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.setShare")[0]).toMatchObject({
      client: "192.0.2.10",
      options: "rw",
    });
  }, 30_000);

  it("warns, with the folder's name, when any computer is chosen", async () => {
    const { user } = await nfsPage();
    await user.click(shareSwitch());
    await user.click(
      within(cards()).getByRole("radio", { name: /^Any computer/u }),
    );
    expect(section()).toHaveTextContent(
      "Any computer that can reach this NAS may use Photos. NFS asks for no password, so this includes visitors' computers and anything that gets into your network.",
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.setShare")[0]).toMatchObject({ client: "*" });
  });

  it("turns NFS on in the same save, and Try again retries only that", async () => {
    const { user, nfs } = await nfsPage({
      enable: false,
      setSettingsFails: {
        status: 500,
        message: "Could not write the settings.",
      },
    });
    await user.click(shareSwitch());
    expect(
      within(section()).getByText(
        "Linux sharing is off for the whole NAS. Saving turns it on.",
      ),
    ).toBeVisible();
    await user.click(saveButton());
    expect(
      await screen.findByText("Could not write the settings.", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Saving stopped at .Turn on Linux sharing for the NAS./u,
      ),
    ).toBeVisible();
    expect(calls("NFS.setShare")).toHaveLength(1);
    // What was saved is said as saved; only turning it on is left.
    expect(
      screen.getByText(/Linux sharing turned on for the whole NAS/u),
    ).toBeVisible();
    nfs.state.setSettingsFails = undefined;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls("NFS.setSettings")).toHaveLength(2), LONG);
    expect(paramsOf("NFS.setSettings")[1]).toEqual({
      enable: true,
      versions: ["3", "4", "4.1", "4.2"],
    });
    expect(calls("NFS.setShare")).toHaveLength(1);
  }, 30_000);

  it("refuses to save while NFS is off with no version chosen", async () => {
    const { user } = await nfsPage({ enable: false, versions: [] });
    await user.click(shareSwitch());
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "No NFS version is chosen, so it cannot be turned on. Choose them in the classic interface.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(calls("NFS.setShare")).toHaveLength(0);
  });

  it("refuses a folder whose name has a space, without a rename", async () => {
    const { user, mock } = await nfsPage();
    const stored = mock.shares?.config.folders.find((f) => f.uuid === PHOTOS);
    if (stored === undefined) {
      throw new Error("No Photos in the story");
    }
    stored.name = "Holiday Photos";
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(
      () => expect(shareSwitch()).toHaveAttribute("aria-disabled", "true"),
      LONG,
    );
    expect(shareSwitch()).toHaveAccessibleDescription(
      "NFS cannot share a folder whose name or folder on the disk has a space in it. Make a shared folder without spaces for the same files to share them over NFS.",
    );
    await user.click(shareSwitch());
    expect(within(section()).queryByRole("radiogroup")).toBeNull();
  });
});

describe("a folder shared over NFS (3.5)", () => {
  it("says each entry with its access, and the addresses once for all", async () => {
    await nfsPage({ shares: shared() });
    expect(shareSwitch()).toBeChecked();
    const items = within(section()).getAllByRole("listitem");
    const first = items.find((i) =>
      i.textContent?.startsWith("The computer at 192.0.2.10"),
    );
    expect(
      within(first as HTMLElement).getByRole("radio", {
        name: "Read and change",
      }),
    ).toBeChecked();
    const second = items.find((i) =>
      i.textContent?.startsWith("Computers on 192.0.2.0/24"),
    );
    expect(
      within(second as HTMLElement).getByRole("radio", { name: "Read only" }),
    ).toBeChecked();
    expect(section()).toHaveTextContent("Address for every computer let in");
    expect(section()).toHaveTextContent("nas:/export/Photos");
    expect(section()).toHaveTextContent("NFSv4nas:/Photos");
    expect(
      within(section()).getByRole("button", { name: "Let in more computers…" }),
    ).toBeVisible();
  });

  it("shows options set in the classic interface, and warns about no_root_squash", async () => {
    await nfsPage({
      shares: [
        nfsEntry(1, PHOTOS, "Photos", {
          extraoptions: "subtree_check,insecure,no_root_squash",
        }),
      ],
    });
    const s = section();
    expect(s).toHaveTextContent(
      "subtree_check,insecure,no_root_squash(set in the classic interface)",
    );
    expect(within(s).getByRole("note")).toHaveTextContent(
      "The administrator of the computers let in by this entry acts as this NAS's administrator on the files of Photos: they can read, change and delete every file, whatever its permissions. This was set in the classic interface.",
    );
  });

  it("says when NFS is off for the NAS, and offers to turn it on", async () => {
    const { user } = await nfsPage({ enable: false, shares: shared() });
    expect(
      within(section()).getByText(
        "Linux sharing is off for the whole NAS, so no computer can open it this way.",
      ),
    ).toBeVisible();
    await user.click(
      within(section()).getByRole("button", {
        name: "Turn it on for the whole NAS",
      }),
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setSettings")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.setSettings")[0]).toMatchObject({ enable: true });
    expect(calls("NFS.setShare")).toHaveLength(0);
  });

  it("refuses letting in a computer that may already use the folder", async () => {
    const { user } = await nfsPage({ shares: shared() });
    await user.click(
      within(section()).getByRole("button", { name: "Let in more computers…" }),
    );
    // The home network is already let in.
    await user.click(saveButton());
    expect(
      (
        await screen.findAllByText(
          (_, el) =>
            el?.tagName === "SPAN" &&
            /^192\.0\.2\.0\/24 may already use .?Photos.?\. Change that entry instead\.$/u.test(
              el.textContent ?? "",
            ),
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(calls("NFS.setShare")).toHaveLength(0);
  }, 30_000);

  it("changes an entry's access from the stored object, with only access changed", async () => {
    const { user } = await nfsPage({ shares: shared() });
    const what = within(section()).getByRole("radiogroup", {
      name: /^What .?192\.0\.2\.10.? may do$/u,
    });
    await user.click(within(what).getByRole("radio", { name: "Read only" }));
    expect(screen.getByText("1 change not saved")).toBeVisible();
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setShare")).toHaveLength(1), LONG);
    expect(calls("NFS.getShare").length).toBeGreaterThan(0);
    const entry = shared()[0]!;
    expect(paramsOf("NFS.setShare")[0]).toEqual({
      uuid: entry.uuid,
      sharedfolderref: PHOTOS,
      mntentref: entry.mntentref,
      client: "192.0.2.10",
      options: "ro",
      extraoptions: "subtree_check,insecure",
      comment: "",
    });
  }, 30_000);

  it("keeps an access set in the classic interface until one of the two is chosen", async () => {
    const { user } = await nfsPage({
      shares: [
        nfsEntry(1, PHOTOS, "Photos", {
          client: "192.0.2.10",
          options: "rw,sync",
        }),
      ],
    });
    expect(section()).toHaveTextContent(
      "Its access is set in the classic interface. Choose one to replace it.",
    );
    const what = within(section()).getByRole("radiogroup", {
      name: /^What .?192\.0\.2\.10.? may do$/u,
    });
    expect(within(what).queryByRole("radio", { checked: true })).toBeNull();
    await user.click(
      within(what).getByRole("radio", { name: "Read and change" }),
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.setShare")[0]).toMatchObject({
      client: "192.0.2.10",
      options: "rw",
    });
  }, 30_000);

  it("removes an entry as a change of the page, said in the bar, and Keep takes it back", async () => {
    const { user } = await nfsPage({ shares: shared() });
    const removes = within(section()).getAllByRole("button", {
      name: "Remove",
    });
    await user.click(removes[0]!);
    expect(within(section()).getByText("Removed when you save.")).toBeVisible();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Linux computers: stop .?192\.0\.2\.10/u),
    ).toBeVisible();
    await user.click(within(section()).getByRole("button", { name: "Keep" }));
    expect(screen.queryByText(/not saved/u)).not.toBeInTheDocument();

    await user.click(
      within(section()).getAllByRole("button", { name: "Remove" })[0]!,
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.deleteShare")).toHaveLength(1), LONG);
    expect(paramsOf("NFS.deleteShare")[0]).toEqual({
      uuid: shared()[0]!.uuid,
    });
  }, 30_000);

  it("stops sharing with Linux computers when the switch goes off", async () => {
    const { user } = await nfsPage({ shares: shared() });
    await user.click(shareSwitch());
    expect(
      within(section()).getAllByText("Removed when you save."),
    ).toHaveLength(2);
    await user.click(saveButton());
    await waitFor(() => expect(calls("NFS.deleteShare")).toHaveLength(2), LONG);
  }, 30_000);
});

describe("when the NFS reads fail (2.6)", () => {
  it("says so with the server's words and offers no NFS switch", async () => {
    const nfs = nfsMock({
      listFails: { status: 500, message: "Share list unreadable." },
    });
    await folderPage("sharesSome", PHOTOS, { answers: nfs.answers });
    expect(
      await within(section()).findByText(
        "Could not read how this folder is shared with Linux and Unix computers.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(within(section()).getByText("Share list unreadable.")).toBeVisible();
    expect(within(section()).queryByRole("switch")).toBeNull();
    expect(
      within(section()).getByRole("button", { name: "Try again" }),
    ).toBeVisible();
  });
});

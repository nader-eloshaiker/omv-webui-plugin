// SPDX-License-Identifier: GPL-3.0-or-later
// "Windows and Mac" on a shared folder's page, on the remembering shares mock (redesign-shares 3.4,
// 3.7, 7.3, 7.5; phase 5 shares design 4; 0.3, 0.9, 0.10; P9 to P11; section 19): sharing a folder as
// a switch counted in the save bar (refused while nobody has access and guest access is off, the guest
// warnings, turning SMB on in the same save, the 15-character name rule), changing the options with
// the row read back whole, stopping as the switch going off with the bar's own sentence and no dialog,
// turning on a share turned off elsewhere, and the share list failing outright.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BACKUPS,
  calls,
  folderPage,
  LONG,
  paramsOf,
  PHOTOS,
} from "../../test/sharedFolderPage.ts";

const NEW_OBJECT = "fa4b1c66-ef79-11e5-87a0-0002b3a176b4";
const section = () => screen.getByRole("region", { name: "Windows and Mac" });
const toggle = (name: string) =>
  within(section()).getByRole("switch", { name });
const SHARE = "Share with Windows and Mac computers";
const GUEST = "Let in anyone on your network, without a password";
const saveButton = () =>
  screen.getByRole("button", { name: /^Save (the change|\d+ changes)$/ });

describe("sharing a folder (3.4, 7.3)", () => {
  it("refuses while nobody has access and guest access is off, and never grants access", async () => {
    const { user } = await folderPage("sharesSome", BACKUPS);
    expect(toggle(SHARE)).not.toBeChecked();
    await user.click(toggle(SHARE));
    expect(toggle(SHARE)).toBeChecked();
    // Its options open under it.
    expect(toggle("Show it in the network list")).toBeChecked();
    expect(toggle(GUEST)).not.toBeChecked();
    expect(screen.getByText("1 change not saved")).toBeVisible();

    await user.click(saveButton());
    expect(
      await screen.findByText(
        /Choose who can open .?Backups.? first\./,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(calls("SMB.setShare")).toHaveLength(0);
    expect(calls("ShareMgmt.setPrivileges")).toHaveLength(0);
  });

  it("shares it with guests once guest access is on, with its warnings", async () => {
    const { user } = await folderPage("sharesSome", BACKUPS);
    await user.click(toggle(SHARE));
    await user.click(toggle(GUEST));
    expect(toggle(GUEST)).toHaveAccessibleDescription(
      /Use this only for files you would show to any visitor\..*Anyone on your network can open .+ without a password\. The No access choices above.*Folders made in this interface/su,
    );
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("SMB.setShare")[0]).toMatchObject({
      uuid: NEW_OBJECT,
      sharedfolderref: BACKUPS,
      guest: "allow",
      browseable: true,
      readonly: false,
    });
    expect(paramsOf("SMB.setShare")[0]).not.toHaveProperty("sharedfoldername");
    expect(calls("SMB.setSettings")).toHaveLength(0);
    expect(
      (
        await screen.findAllByText(
          /Backups.? saved\. Apply the changes/,
          {},
          LONG,
        )
      ).length,
    ).toBeGreaterThan(0);
    const heading = screen.getByRole("heading", {
      level: 2,
      name: /^Windows and Mac/,
    });
    await waitFor(
      () => expect(heading.parentElement).toHaveTextContent("Not applied yet"),
      LONG,
    );
  });

  it("turns Windows and Mac sharing on in the same save, right after the share", async () => {
    const { user } = await folderPage("sharesSome", BACKUPS, {
      answers: { smbGetSettings: "off" },
    });
    await user.click(toggle(SHARE));
    expect(
      within(section()).getByText(
        "Windows and Mac sharing is off for the whole NAS. Saving turns it on.",
      ),
    ).toBeVisible();
    await user.click(toggle(GUEST));
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.setSettings")).toHaveLength(1), LONG);
    expect(paramsOf("SMB.setSettings")[0]).toMatchObject({ enable: true });
    expect(calls("SMB.setShare")).toHaveLength(1);
  });

  it("refuses to turn sharing on for a NAS name longer than 15 characters", async () => {
    await folderPage("sharesLongHost");
    expect(
      await within(section()).findByText(/\(16 characters\)/, {}, LONG),
    ).toBeVisible();
    expect(within(section()).getByText("nas-living-room1")).toBeVisible();
    expect(
      within(section()).getByRole("link", {
        name: /Network settings in the classic interface/,
      }),
    ).toBeVisible();
    expect(toggle(SHARE)).toHaveAttribute("aria-disabled", "true");
    expect(toggle(SHARE)).toHaveAccessibleDescription(/\(16 characters\)/);
    expect(calls("SMB.setShare")).toHaveLength(0);
    expect(calls("SMB.setSettings")).toHaveLength(0);
  });
});

describe("a folder that is shared (3.4, 7.5)", () => {
  it("changes its options with the row as read, without its computed name", async () => {
    const { user } = await folderPage("sharesSome");
    await user.click(toggle("Show it in the network list"));
    expect(
      screen.getByText(/Windows and Mac sharing not shown in the network list/),
    ).toBeVisible();
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.setShare")).toHaveLength(1), LONG);
    // The share was read just before the write (0.10).
    expect(calls("SMB.getShare").length).toBeGreaterThan(0);
    const sent = paramsOf("SMB.setShare")[0];
    expect(sent).toMatchObject({ sharedfolderref: PHOTOS, browseable: false });
    expect(sent?.uuid).not.toBe(NEW_OBJECT);
    expect(sent).not.toHaveProperty("sharedfoldername");
    await waitFor(
      () => expect(toggle("Show it in the network list")).not.toBeChecked(),
      LONG,
    );
  });

  it("stops sharing as the switch going off, said in the bar, with no dialog", async () => {
    const { user } = await folderPage("sharesSome");
    await user.click(toggle(SHARE));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(section()).toHaveTextContent(
      /Stops sharing .?Photos.? with Windows and Mac computers when you save and apply\. The files stay\./,
    );
    expect(
      screen.getByText(
        /^Stops sharing .?Photos.? with Windows and Mac computers\. The files stay\.$/,
      ),
    ).toBeVisible();
    // Its options are not changes of their own while it stops.
    expect(screen.getByText("1 change not saved")).toBeVisible();
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.deleteShare")).toHaveLength(1), LONG);
    expect(calls("SMB.setShare")).toHaveLength(0);
    await waitFor(() => expect(toggle(SHARE)).not.toBeChecked(), LONG);
    await waitFor(
      () =>
        expect(
          screen.queryByRole("button", { name: /^Save/ }),
        ).not.toBeInTheDocument(),
      LONG,
    );
  });

  it("shows options set in the classic interface and keeps Guests only", async () => {
    const { user } = await folderPage("sharesClassicOptions");
    expect(
      await within(section()).findByText(
        "Some options were set in the classic interface, such as Time Machine. They are kept.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(toggle(GUEST)).toBeChecked();
    expect(
      within(section()).getByText(
        "Guests only is set in the classic interface. Saving here changes it to also let in people who sign in.",
      ),
    ).toBeVisible();
    await user.click(toggle("Read only for everyone"));
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.setShare")).toHaveLength(1), LONG);
    // Left as it was, Guests only is kept.
    expect(paramsOf("SMB.setShare")[0]).toMatchObject({ guest: "only" });
  });

  it("turns on a share turned off for this folder, without a dialog", async () => {
    const { user, mock } = await folderPage("sharesSome");
    const stored = mock.shares?.config.shares.find(
      (s) => s.sharedfolderref === PHOTOS,
    );
    expect(stored).toBeDefined();
    if (stored !== undefined) {
      stored.enable = false;
    }
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(
      await within(section()).findByText(
        "Turned off for this folder in the classic interface.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(toggle(SHARE)).not.toBeChecked();
    await user.click(toggle(SHARE));
    await user.click(saveButton());
    await waitFor(() => expect(calls("SMB.setShare")).toHaveLength(1), LONG);
    expect(paramsOf("SMB.setShare")[0]).toMatchObject({ enable: true });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

describe("when the share list cannot be read (4.6, section 19 item 13)", () => {
  it("says so with the server's words, offers no sharing switch, and the delete waits", async () => {
    await folderPage("sharesSome", PHOTOS, {
      answers: {
        smbGetShareList: {
          status: 500,
          message: "Failed to execute XPath query.",
        },
      },
    });
    expect(
      await within(section()).findByText(
        "Could not read how this folder is shared.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      within(section()).getByText("Failed to execute XPath query."),
    ).toBeVisible();
    expect(within(section()).queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(
      screen.getAllByText(
        "Could not check what uses this shared folder, so it cannot be removed now.",
      ).length,
    ).toBeGreaterThan(0);
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// Adding a disk through the whole app on MSW (docs/design/redesign-raid.md 5; phase 5 RAID design 4;
// owner, P1, P2, P5, D14, D15): a replacement for a missing disk, a replacement that also takes the
// failed disk out, a spare, the choice between a spare and more space with no default, the refusals,
// and every disk confirmed by its typed name in a dialog that starts on Cancel.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };

type User = Awaited<ReturnType<typeof renderApp>>["user"];

async function add(scenario: ScenarioName, address = "md0") {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: `/storage/md/${address}/add`,
  });
  await screen.findByRole(
    "heading",
    { level: 1, name: `Add a disk to ${address}` },
    LONG,
  );
  return app;
}
const calls = (call: string) => seenCalls.filter((c) => c.call === call);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** A drive card: its name is its size and kind, then its device ("8.0 GiB disk, /dev/sdb"). */
const card = (device: string, role: "radio" | "checkbox" = "radio") =>
  screen.findByRole(
    role,
    { name: new RegExp(`\\s?, ${escape(device)}$`) },
    LONG,
  );
const summary = () =>
  screen.getByRole("list", { name: "What pressing the button does" });
const primary = (name: string) => screen.getByRole("button", { name });

/** Press the primary, type the device name and confirm. */
async function confirm(user: User, button: string, typed: string) {
  await user.click(primary(button));
  const dialog = await screen.findByRole("alertdialog");
  await user.type(
    within(dialog).getByRole("textbox", { name: `Type ${typed} to confirm.` }),
    typed,
  );
  await user.click(within(dialog).getByRole("button", { name: button }));
}

describe("adding a disk", () => {
  it("replaces the missing disk of a mirror: one disk, typed in a dialog that starts on Cancel, then the rebuild starts", async () => {
    const { user } = await add("raidMissing");
    expect(
      await screen.findByText(
        "replaces the missing disk",
        { selector: "strong" },
        LONG,
      ),
    ).toBeVisible();
    await user.click(await card("/dev/sdb"));
    expect(summary()).toHaveTextContent(/^Erases sdb/);
    expect(summary()).toHaveTextContent(/md0 rebuilds onto sdb\./);
    expect(summary()).toHaveTextContent("Then it can lose 1 disk again.");
    await user.click(primary("Erase sdb and replace the missing disk"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Erase sdb?");
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Cancel" }),
      ).toHaveFocus(),
    );
    const button = within(dialog).getByRole("button", {
      name: "Erase sdb and replace the missing disk",
    });
    expect(button).toHaveAttribute("aria-disabled", "true");
    const field = within(dialog).getByRole("textbox", {
      name: "Type /dev/sdb to confirm.",
    });
    // Enter never confirms.
    await user.type(field, "/dev/sdb{Enter}");
    expect(callNames()).not.toContain("MdMgmt.add");
    expect(button).toHaveAttribute("aria-disabled", "false");
    await user.click(button);
    expect(
      await screen.findByRole(
        "heading",
        { name: "Rebuilding has started." },
        LONG,
      ),
    ).toBeVisible();
    const sent = calls("MdMgmt.add")[0]?.params as {
      devicefile: string;
      devices: string[];
    };
    expect(sent.devicefile).toBe("/dev/md0");
    expect(sent.devices).toHaveLength(1);
    expect(sent.devices[0]).toMatch(/^\/dev\/disk\/by-id\//);
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Open the array" })).toBeVisible();
  }, 30000);

  it("takes the failed disk out after adding its replacement, and names it to disconnect", async () => {
    const { user } = await add("raidFailed");
    expect(
      await screen.findByText(
        "replaces the failed disk",
        { selector: "strong" },
        LONG,
      ),
    ).toBeVisible();
    await user.click(await card("/dev/sdd"));
    expect(summary()).toHaveTextContent(
      /Then takes the failed disk \/dev\/sdb/,
    );
    await confirm(user, "Erase sdd and replace the failed disk", "/dev/sdd");
    expect(
      await screen.findByRole(
        "heading",
        { name: "Rebuilding has started." },
        LONG,
      ),
    ).toBeVisible();
    expect(screen.getByText(/You can now disconnect \/dev\/sdb/)).toBeVisible();
    expect(calls("MdMgmt.remove")[0]?.params).toEqual({
      devicefile: "/dev/md0",
      devices: ["/dev/sdb"],
    });
    const order = callNames();
    expect(order.indexOf("MdMgmt.add")).toBeLessThan(
      order.indexOf("MdMgmt.remove"),
    );
  }, 30000);

  it("adds a spare to a healthy mirror, with the only disk offered chosen", async () => {
    const { user } = await add("raidMirror");
    expect(
      await screen.findByText(
        "is kept as a spare",
        { selector: "strong" },
        LONG,
      ),
    ).toBeVisible();
    expect(await card("/dev/sdd")).toBeChecked();
    expect(summary()).toHaveTextContent(/sdd waits as a spare\./);
    await confirm(user, "Erase sdd and keep it as a spare", "/dev/sdd");
    expect(
      await screen.findByText(
        "/dev/sdd is now a spare of RAID /dev/md0.",
        {},
        LONG,
      ),
    ).toBeVisible();
  }, 30000);

  it("asks a RAID5 what the disk is for, with no default, and refuses a press without an answer", async () => {
    const { user } = await add("raidRaid5Free");
    const spare = await screen.findByRole(
      "radio",
      { name: /Keep it as a spare/ },
      LONG,
    );
    const bigger = screen.getByRole("radio", {
      name: /Make the array bigger/,
    });
    expect(spare).not.toBeChecked();
    expect(bigger).not.toBeChecked();
    expect(bigger).toHaveAccessibleDescription(/cannot be undone/);
    await user.click(primary("Add the disk"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose what the disk is for.",
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    // To make it bigger, the disks are checkboxes.
    // The question is drawn again to show its problem, so it is found again.
    await user.click(
      screen.getByRole("radio", { name: /Make the array bigger/ }),
    );
    expect(await card("/dev/sdd", "checkbox")).toBeInTheDocument();
    expect(callNames()).not.toContain("MdMgmt.add");
    expect(callNames()).not.toContain("MdMgmt.grow");
  }, 30000);

  it("refuses a stripe, and a busy array, with the reason", async () => {
    await add("raidStripe");
    expect(
      await screen.findByText(
        "A Stripe (RAID0) array cannot take more disks here.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Erase/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add the disk" })).toBeNull();
  });

  it("refuses while the array synchronises", async () => {
    await add("raidSyncing");
    expect(
      await screen.findByText(
        "It is busy now (synchronising its disks). Wait until this ends.",
        {},
        LONG,
      ),
    ).toBeVisible();
  });

  it("makes no call for a bad address", async () => {
    await renderApp({
      signedIn: true,
      scenario: "raidMirror",
      path: "/storage/md/md0x/add",
    });
    expect(
      await screen.findByText(
        /There is no array with this name on this NAS/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(callNames()).not.toContain("MdMgmt.getDetail");
  });

  it("says when no disk can be added, and how a disk taken out can come back", async () => {
    await add("raidRaid5");
    // The RAID5's three disks are all in it: none to add.
    expect(
      await screen.findByText(
        /No disk can be added right now\. Connect a disk at least/,
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "A disk taken out of an array keeps the array's marks, so it is listed with the disks that hold something, and erased first.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Look for new disks" }),
    ).toBeVisible();
  });
});

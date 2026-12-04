// SPDX-License-Identifier: GPL-3.0-or-later
// Creating an array through the whole app on MSW (docs/design/redesign-raid.md 4; phase 5 RAID design
// 3; owner, P1 to P4, D24): the disks the stricter list allows as drive cards, the level following the
// disks and Stripe never chosen for the person, the level's minimum checked on the press, the summary
// with the loss first, the erase confirmation that types every device name and starts on Cancel, then
// the run in the rail on the remembering mock: create, find the array, the file-system stage on it, the
// one checkpoint and the end. Nothing is created before the typed names and step 1's re-check.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };

type User = Awaited<ReturnType<typeof renderApp>>["user"];

async function create(
  scenario: ScenarioName = "admin",
  options: Partial<Parameters<typeof renderApp>[0]> = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/storage/md/create",
    ...options,
  });
  await screen.findByRole(
    "heading",
    { level: 1, name: "Create a RAID array" },
    LONG,
  );
  return app;
}
const calls = (call: string) => seenCalls.filter((c) => c.call === call);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** A drive card: its name is its size and kind, then its device ("8.0 GiB disk, /dev/sdb"). */
const disk = (device: string) =>
  screen.findByRole(
    "checkbox",
    { name: new RegExp(`\\s?, ${escape(device)}$`) },
    LONG,
  );
const level = (name: string) => screen.getByRole("radio", { name });
const summary = () =>
  screen.getByRole("list", { name: "What pressing the button does" });
const primary = (name: string) => screen.getByRole("button", { name });

async function tick(user: User, ...devices: string[]) {
  for (const device of devices) {
    await user.click(await disk(device));
  }
}

/** "Leave it empty": the run then has no file-system stage. */
async function leaveEmpty(user: User) {
  await user.click(screen.getByRole("button", { name: "Change" }));
  await user.click(screen.getByRole("radio", { name: /^Leave it empty/ }));
}

/** Press the primary, type every device name and confirm. */
async function confirm(user: User, button: string, typed: string) {
  await user.click(primary(button));
  const dialog = await screen.findByRole("alertdialog");
  await user.type(
    within(dialog).getByRole("textbox", { name: `Type ${typed} to confirm.` }),
    typed,
  );
  await user.click(within(dialog).getByRole("button", { name: button }));
}

describe("creating an array", () => {
  it("offers the empty disks as cards, lets the level follow them, and never chooses Stripe", async () => {
    const { user } = await create();
    expect(await disk("/dev/sdb")).not.toBeChecked();
    expect(await disk("/dev/sdd")).toBeVisible();
    // The system disk and the data disk are never offered.
    expect(
      screen.queryByRole("checkbox", { name: /, \/dev\/nvme0n1$/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("checkbox", { name: /, \/dev\/sda$/ }),
    ).toBeNull();
    // With no disk chosen, no level is.
    for (const radio of screen.getAllByRole("radio", { name: /RAID/ })) {
      expect(radio).not.toBeChecked();
    }
    await tick(user, "/dev/sdb", "/dev/sdc");
    expect(level("Mirror RAID1")).toBeChecked();
    await tick(user, "/dev/sdd");
    expect(level("Parity RAID5")).toBeChecked();
    expect(level("Mirror RAID1")).not.toBeChecked();
    // Stripe stands apart, and is never chosen by anything but the person's own press.
    const stripe = level("Stripe, no protection RAID0");
    expect(stripe).not.toBeChecked();
    expect(stripe).toHaveAccessibleDescription(
      /One failing disk loses everything\./,
    );
    expect(screen.getByText("Not protected")).toBeVisible();
    // Combining without a stripe's risk is Add storage's way, one link away.
    expect(screen.getByRole("link", { name: "Add storage" })).toHaveAttribute(
      "href",
      "/ui/storage/filesystems/add-multi",
    );
    // A level the count does not allow says how many more it needs.
    expect(level("Double parity RAID6")).toHaveAccessibleDescription(
      /Choose 1 more disk\./,
    );
    expect(summary()).toHaveTextContent(
      /^Erases 3 disks: sdb, sdc,? and sdd \(3\s×\s8\.0\sGiB\)\./,
    );
    expect(summary()).toHaveTextContent(
      /Makes a parity array with about 16\.0\sGiB you can use\./,
    );
    expect(summary()).toHaveTextContent("Keeps working if 1 disk fails.");
    expect(
      primary("Erase 3 disks and create parity array"),
    ).toBeInTheDocument();
    // Reading only: getCandidates, never a change.
    expect(callNames()).toContain("MdMgmt.getCandidates");
    expect(callNames()).not.toContain("MdMgmt.create");
  });

  it("refuses a press with too few disks for the chosen level, and names what to fix", async () => {
    const { user } = await create();
    await disk("/dev/sdb");
    await user.click(primary("Create array"));
    const problems = await screen.findByRole("alert");
    expect(problems).toHaveTextContent("Choose at least 2 disks.");
    expect(problems).toHaveTextContent("Choose how to protect your files.");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    // Parity chosen with three, then one taken away: the press asks for the third.
    await tick(user, "/dev/sdb", "/dev/sdc", "/dev/sdd");
    await user.click(level("Mirror RAID1"));
    await user.click(level("Parity RAID5"));
    await tick(user, "/dev/sdd");
    expect(level("Parity RAID5")).toBeChecked();
    await user.click(primary("Create array"));
    expect(
      (
        await screen.findAllByText(
          "Choose at least 3 disks for Parity (RAID5).",
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(callNames()).not.toContain("MdMgmt.create");
  });

  it("creates a stripe only from the person's press, after every device name is typed in a dialog that starts on Cancel", async () => {
    const { user } = await create();
    await tick(user, "/dev/sdb", "/dev/sdc");
    await user.click(level("Stripe, no protection RAID0"));
    expect(summary()).toHaveTextContent(
      "If any disk fails, everything on all of them is lost.",
    );
    // A stripe has nothing to synchronise (the line leaves with its exit motion).
    await waitFor(() =>
      expect(summary()).not.toHaveTextContent(/synchronises/),
    );
    await leaveEmpty(user);
    expect(summary()).toHaveTextContent(/Leaves it empty/);
    await user.click(primary("Erase 2 disks and create stripe"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Erase 2 disks?");
    expect(dialog).toHaveTextContent(
      "Everything on these disks is erased. This cannot be undone.",
    );
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Cancel" }),
      ).toHaveFocus(),
    );
    const button = within(dialog).getByRole("button", {
      name: "Erase 2 disks and create stripe",
    });
    expect(button).toHaveAttribute("aria-disabled", "true");
    const field = within(dialog).getByRole("textbox", {
      name: "Type /dev/sdb /dev/sdc to confirm.",
    });
    // One name is not enough, and Enter never confirms.
    await user.type(field, "/dev/sdb{Enter}");
    expect(button).toHaveAttribute("aria-disabled", "true");
    await user.clear(field);
    await user.type(field, "/dev/sdb /dev/sdc{Enter}");
    expect(button).toHaveAttribute("aria-disabled", "false");
    expect(callNames()).not.toContain("MdMgmt.create");
    const before = seenCalls.length;
    await user.click(button);
    expect(
      await screen.findByRole(
        "heading",
        { name: "The array is ready" },
        { timeout: 30000 },
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        /It has no protection: if one disk fails, everything on it is lost\./,
      ),
    ).toBeVisible();
    const sent = calls("MdMgmt.create")[0]?.params as {
      devices: string[];
      level: string;
      name: string;
    };
    expect(sent.level).toBe("stripe");
    expect(sent.name).toBe("");
    // The disks' stable names, never the kernel names that a restart can change.
    expect(sent.devices.every((d) => d.startsWith("/dev/disk/by-id/"))).toBe(
      true,
    );
    // The re-check runs after the confirmation and before the create.
    const order = seenCalls.slice(before).map((c) => c.call);
    expect(order.indexOf("MdMgmt.getCandidates")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("MdMgmt.getCandidates")).toBeLessThan(
      order.indexOf("MdMgmt.create"),
    );
    expect(calls("FileSystemMgmt.create")).toHaveLength(0);
    // Without a file system the array's page is the one next step.
    expect(
      screen.getByRole("link", { name: "Open the array" }),
    ).toHaveAttribute("href", "/ui/storage/md/md0");
    expect(
      screen.queryByRole("link", { name: "Share a folder on it" }),
    ).toBeNull();
  }, 40000);

  it("creates a mirror and goes on into a file system on it, with one checkpoint", async () => {
    const { user } = await create();
    await tick(user, "/dev/sdb", "/dev/sdc");
    expect(summary()).toHaveTextContent(
      /^Erases 2 disks: sdb and sdc \(2\s×\s8\.0\sGiB\)\./,
    );
    expect(summary()).toHaveTextContent(
      /Makes a mirror with about 8\.0\sGiB you can use\./,
    );
    expect(summary()).toHaveTextContent(
      "Then synchronises its disks, which takes hours. Its files can be used meanwhile.",
    );
    expect(summary()).toHaveTextContent(
      "Formats it as Standard (EXT4) and mounts it, so shared folders can use it at once.",
    );
    await confirm(user, "Erase 2 disks and create mirror", "/dev/sdb /dev/sdc");
    // The run happens in place: the questions stay, read only.
    expect(
      await screen.findByRole("heading", {
        name: "Creating the array from 2 disks",
      }),
    ).toBeInTheDocument();
    expect(level("Mirror RAID1").closest("[inert]")).not.toBeNull();
    expect(
      await screen.findByRole(
        "heading",
        { name: "The array is ready" },
        { timeout: 30000 },
      ),
    ).toBeVisible();
    expect(calls("MdMgmt.create")[0]?.params).toMatchObject({
      level: "mirror",
    });
    expect(calls("FileSystemMgmt.create")[0]?.params).toEqual({
      devicefile: "/dev/md0",
      type: "ext4",
    });
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(
      screen.getByText(
        /md0 is a mirror with about .*, mounted for shared folders\./,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Share a folder on it" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open the array" })).toBeVisible();
    // Nothing was left on these disks, so the array was not cleared.
    expect(calls("DiskMgmt.wipe")).toHaveLength(0);
  }, 40000);

  it("does not start while other changes are pending", async () => {
    await renderApp({
      signedIn: true,
      scenario: "pendingChanges",
      path: "/storage/md/create",
    });
    expect(
      await screen.findByText("Some changes are not applied yet", {}, LONG),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Apply or undo them before you create an array, so that only these changes are applied at the end.",
      ),
    ).toBeVisible();
    // The form is not shown, so no disk can be chosen.
    expect(screen.queryByRole("checkbox", { name: /\/dev\/sdb$/ })).toBeNull();
    expect(callNames()).not.toContain("MdMgmt.create");
  });

  it("stops at a failed create, says the disks may carry parts, and does not retry by itself", async () => {
    const { user } = await create("raidCreateFails");
    await tick(user, "/dev/sdb", "/dev/sdc");
    await leaveEmpty(user);
    await confirm(user, "Erase 2 disks and create mirror", "/dev/sdb /dev/sdc");
    const failure = await screen.findByRole("alert", {}, LONG);
    await waitFor(
      () => expect(failure).toHaveTextContent("The array was not created."),
      LONG,
    );
    expect(failure).toHaveTextContent(
      "The disks may now carry parts of an unfinished array.",
    );
    expect(failure).toHaveTextContent("Device or resource busy");
    expect(calls("MdMgmt.create")).toHaveLength(1);
  });

  it("quick-wipes a new array that shows an earlier array's file system, then goes on", async () => {
    const { user } = await create("raidLeftoverFs");
    await tick(user, "/dev/sdb", "/dev/sdc");
    await confirm(user, "Erase 2 disks and create mirror", "/dev/sdb /dev/sdc");
    expect(
      await screen.findByRole(
        "heading",
        { name: "The array is ready" },
        { timeout: 40000 },
      ),
    ).toBeVisible();
    expect(calls("DiskMgmt.wipe")[0]?.params).toEqual({
      devicefile: "/dev/md0",
      secure: false,
    });
    expect(calls("FileSystemMgmt.create")).toHaveLength(1);
    // The clearing ran before the file system was made.
    const order = callNames();
    expect(order.indexOf("DiskMgmt.wipe")).toBeLessThan(
      order.indexOf("FileSystemMgmt.create"),
    );
  }, 60000);

  it("stops with the server's words when the new array cannot be cleared, erasing nothing else", async () => {
    const { user } = await create("raidLeftoverFs", {
      answers: {
        diskMgmtWipe: {
          status: 500,
          message:
            "Failed to execute command 'wipefs -a /dev/md0': exit code '1'.",
        },
      },
    });
    await tick(user, "/dev/sdb", "/dev/sdc");
    await confirm(user, "Erase 2 disks and create mirror", "/dev/sdb /dev/sdc");
    const failure = await screen.findByRole("alert", {}, { timeout: 40000 });
    await waitFor(() =>
      expect(failure).toHaveTextContent("The new array could not be cleared."),
    );
    expect(failure).toHaveTextContent("Nothing else was erased.");
    expect(failure).toHaveTextContent("wipefs -a /dev/md0");
    expect(
      within(failure)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Stop here"]);
    expect(calls("FileSystemMgmt.create")).toHaveLength(0);
    expect(calls("DiskMgmt.wipe")).toHaveLength(1);
  }, 60000);
});

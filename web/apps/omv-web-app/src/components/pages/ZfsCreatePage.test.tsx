// SPDX-License-Identifier: GPL-3.0-or-later
// Creating a pool, adding a file system and replacing a disk through the whole app on the remembering
// mock (docs/design/redesign-zfs.md 4, 6, 7; phase 5 ZFS design 3, 4.2, 7; owner, P3, P4, P6, P10): the
// disks the stricter list allows as drive cards, the layout following the disks and Stripe never
// chosen for the person, the first free pool name, the problems checked on the press, the erase
// confirmation that types every device name (with the no-protection notice for a stripe), then the
// run in the rail with the first file system "data" and the one checkpoint. A refused create says the
// disks may have changed and goes back to choose again. Nothing changes before the typed names and
// step 1's re-check.
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScenarioName } from "../../mocks/scenarios.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15000 };
const RUN = { timeout: 30000 };

type User = Awaited<ReturnType<typeof renderApp>>["user"];

async function create(scenario: ScenarioName = "zfsNone") {
  const app = await renderApp({
    signedIn: true,
    scenario,
    path: "/storage/zfs/create",
  });
  await screen.findByRole(
    "heading",
    { level: 1, name: "Create a ZFS pool" },
    LONG,
  );
  await screen.findByRole("group", { name: "Disks for the pool" }, LONG);
  return app;
}
const calls = (call: string) => seenCalls.filter((c) => c.call === call);
const params = (call: string) =>
  calls(call).map((c) => c.params as Record<string, unknown>);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** A drive card: its name is its size and kind, then its device ("8.0 GiB disk, /dev/sdb"). */
const disk = (device: string) =>
  screen.findByRole(
    "checkbox",
    { name: new RegExp(`\\s?, ${escape(device)}$`) },
    LONG,
  );
const layout = (name: string) => screen.getByRole("radio", { name });
const primary = (name: string | RegExp) => screen.getByRole("button", { name });

async function tick(user: User, ...devices: string[]) {
  for (const device of devices) {
    await user.click(await disk(device));
  }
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

describe("creating a pool", () => {
  it("lets the layout follow the disks, never chooses Stripe, and offers the first free name", async () => {
    const { user } = await create();
    expect(layout("Mirror")).not.toBeChecked();
    const stripe = layout("Stripe, no protection");
    await tick(user, "/dev/sdb");
    // One disk: nothing is chosen for the person, Stripe least of all.
    expect(stripe).not.toBeChecked();
    expect(layout("Mirror")).not.toBeChecked();
    await tick(user, "/dev/sdc");
    expect(layout("Mirror")).toBeChecked();
    expect(stripe).not.toBeChecked();
    expect(
      screen.queryByRole("checkbox", { name: /, \/dev\/sda$/ }),
    ).toBeNull();
    expect(screen.getByRole("textbox", { name: "Pool name" })).toHaveValue(
      "pool1",
    );
    expect(screen.getByText(/^A file system named/)).toHaveTextContent(
      "A file system named data, for shared folders.",
    );
    expect(callNames()).not.toContain("Zfs.addPool");
  });

  it("says what to fix only when the primary is pressed", async () => {
    const { user } = await create();
    expect(screen.queryByText("Choose at least one disk.")).toBeNull();
    await user.click(primary("Create pool"));
    expect(
      (await screen.findAllByText("Choose at least one disk.")).length,
    ).toBeGreaterThan(0);
    await tick(user, "/dev/sdb");
    await user.click(primary("Create pool"));
    expect(
      (await screen.findAllByText("Choose how to protect your files.")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(callNames()).not.toContain("Zfs.addPool");
  });

  it("names the chosen disks in device order, empty and reused alike", async () => {
    const { user } = await create("zfsLeftover");
    await tick(user, "/dev/sde", "/dev/sdb", "/dev/sdc", "/dev/sdd");
    expect(layout("Double parity RAID-Z2")).toBeChecked();
    await user.click(primary("Wipe 4 disks and create pool"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByRole("textbox", {
        name: "Type /dev/sdb /dev/sdc /dev/sdd /dev/sde to confirm.",
      }),
    ).toBeVisible();
  });

  it("refuses a reserved name and a system folder in words", async () => {
    const { user } = await create();
    await tick(user, "/dev/sdb", "/dev/sdc");
    const name = screen.getByRole("textbox", { name: "Pool name" });
    await user.clear(name);
    await user.type(name, "mirror1");
    await user.click(primary("Wipe 2 disks and create pool"));
    expect(
      (
        await screen.findAllByText(
          "ZFS keeps mirror1 for itself. Choose another name.",
        )
      ).length,
    ).toBeGreaterThan(0);
    await user.clear(name);
    await user.type(name, "srv");
    expect(
      (await screen.findAllByText(/The system uses the folder \/srv\./)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("creates a mirror named pool1 with the file system data at one checkpoint, after every device typed", async () => {
    const { user } = await create();
    await tick(user, "/dev/sdb", "/dev/sdc");
    await confirm(user, "Wipe 2 disks and create pool", "/dev/sdb /dev/sdc");
    expect(
      await screen.findByRole("heading", { name: "pool1 is ready" }, RUN),
    ).toBeVisible();
    const sent = params("Zfs.addPool")[0];
    expect(sent).toMatchObject({
      pooltype: "mirror",
      name: "pool1",
      force: false,
      devalias: "id",
      ashiftval: 12,
      compresstype: "lz4",
    });
    expect(
      (sent?.devices as string[]).every((d) =>
        d.startsWith("/dev/disk/by-id/"),
      ),
    ).toBe(true);
    expect(params("Zfs.addObject")[0]).toMatchObject({
      path: "pool1",
      name: "data",
    });
    expect(calls("Config.applyChangesBg")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Open the pool" })).toBeVisible();
  }, 60000);

  it("warns before the typed field when the pool has no protection", async () => {
    const { user } = await create();
    await tick(user, "/dev/sdb");
    await user.click(layout("Stripe, no protection"));
    await user.click(primary("Wipe 1 disk and create pool"));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText("This pool has no protection"),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(callNames()).not.toContain("Zfs.addPool");
  });

  it("says the disks may have changed after a refused create, and chooses again", async () => {
    const { user } = await create("zfsCreateFails");
    await tick(user, "/dev/sdb", "/dev/sdc");
    await confirm(user, "Wipe 2 disks and create pool", "/dev/sdb /dev/sdc");
    expect(
      await screen.findByText("The pool was not created.", {}, RUN),
    ).toBeVisible();
    expect(
      screen.getByText(/ZFS can change the disks even when it refuses/),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Change choices" }));
    // Read again: the disks the refused create touched are now offered only to erase.
    const reuse = await screen.findByRole(
      "group",
      { name: "Holds something: erased if you choose it" },
      LONG,
    );
    expect(within(reuse).getAllByRole("checkbox").length).toBeGreaterThan(0);
  }, 60000);
});

describe("adding a file system", () => {
  it("refuses a name that is taken, then adds one with a limit at its checkpoint", async () => {
    const { user } = await renderApp({
      signedIn: true,
      scenario: "zfsMirror",
      path: "/storage/zfs/pools/tank/add",
    });
    const name = await screen.findByRole(
      "textbox",
      { name: "File system name" },
      LONG,
    );
    await user.click(primary("Add file system"));
    expect(
      (await screen.findAllByText("Name the file system.")).length,
    ).toBeGreaterThan(0);
    await user.type(name, "media");
    expect(
      (
        await screen.findAllByText(
          "There is already a file system or volume called media on tank.",
        )
      ).length,
    ).toBeGreaterThan(0);
    await user.clear(name);
    await user.type(name, "photos");
    // The folder under the field, and in the summary.
    expect(screen.getAllByText("/tank/photos").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("radio", { name: "Up to" }));
    await user.type(screen.getByRole("textbox", { name: "Size limit" }), "2");
    await user.click(primary("Add file system"));
    expect(
      await screen.findByRole(
        "heading",
        { name: "tank/photos is ready." },
        RUN,
      ),
    ).toBeVisible();
    expect(params("Zfs.addObject")[0]).toMatchObject({
      path: "tank",
      name: "photos",
    });
    expect(params("Zfs.setProperties")[0]).toMatchObject({
      name: "tank/photos",
      properties: [{ property: "quota", value: "2G", modified: true }],
    });
  }, 60000);
});

describe("replacing a disk (Flow F)", () => {
  it("replaces an offline disk with an empty one after the new device is typed", async () => {
    const { user } = await renderApp({
      signedIn: true,
      scenario: "zfsDegraded",
      path: "/storage/zfs/pools/tank/replace",
    });
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Replace a disk in tank" },
        LONG,
      ),
    ).toBeVisible();
    // Nothing handed over from the pool's page: nothing is chosen (P10).
    const olds = await screen.findByRole(
      "radiogroup",
      { name: "The disk being replaced" },
      LONG,
    );
    const first = within(olds).getAllByRole("radio")[0] as HTMLElement;
    expect(first).not.toBeChecked();
    await user.click(first);
    const title = await screen.findByRole(
      "heading",
      { level: 1, name: /^Replace \S+ in tank$/ },
      LONG,
    );
    const old = /^Replace (\S+) in/.exec(title.textContent ?? "")?.[1] ?? "";
    const news = await screen.findByRole(
      "radiogroup",
      { name: "New disk" },
      LONG,
    );
    await user.click(within(news).getAllByRole("radio")[0] as HTMLElement);
    const button = screen.getByRole("button", {
      name: new RegExp(`^Wipe sd[a-z]+ and replace ${escape(old)}$`),
    });
    const device = /^Wipe (\S+) and/.exec(button.textContent ?? "")?.[1] ?? "";
    const label = `Wipe ${device} and replace ${old}`;
    await user.click(button);
    const dialog = await screen.findByRole("alertdialog");
    const prompt = within(dialog).getByRole("textbox", {
      name: `Type /dev/${device} to confirm.`,
    });
    await user.type(prompt, `/dev/${device}`);
    await user.click(within(dialog).getByRole("button", { name: label }));
    expect(
      await screen.findByRole(
        "heading",
        { name: /^Rebuilding onto .* has started\.$/ },
        RUN,
      ),
    ).toBeVisible();
    const sent = params("Zfs.deviceReplace")[0];
    expect(sent?.pool).toBe("tank");
    expect(String(sent?.olddevice)).toMatch(/^\/dev\/disk\/by-id\/.*-part1$/);
    expect(String(sent?.newdevice)).toMatch(/^\/dev\/disk\/by-id\//);
    await waitFor(() => expect(callNames()).toContain("Zfs.getPoolDevices"));
  }, 60000);
});

// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage through the whole app on MSW (docs/design/redesign-add-storage.md 1; phase 5
// file-systems design 6, 7; owner, P1 to P4): one form for one disk and several, the pre-flight, the
// devices offered by the stricter of the server's list and the disk-use model, failing closed, the
// outcome summary with the loss first, the error summary, the erase confirmation and its typed device
// names, every step in order with nothing erased before the re-check, each failure plan (R6, R7, R10)
// in the rail, the end with "Share a folder on it", the disk handed over from its page in memory only,
// and a run that outlives its page.
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const DISKS = CONTRACT_EXAMPLES.diskMgmtGetList.vmDisks.value.data;
const byName = (name: string) => {
  const disk = DISKS.find((d) => d.devicename === name);
  if (disk === undefined) {
    throw new Error(name);
  }
  return disk;
};
const SDB = byName("sdb");
const SDD = byName("sdd");
const LONG = { timeout: 15_000 };

type User = Awaited<ReturnType<typeof renderApp>>["user"];

async function flow(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/storage/filesystems/add",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "Add storage" });
  return app;
}

const calls = (call: string) => seenCalls.filter((c) => c.call === call);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** A drive card: its name is its size and kind, then its device ("8.0 GiB disk, /dev/sdd"). */
const card = (device: string, role: "radio" | "checkbox" = "radio") =>
  // happy-dom sets a space before the hidden ", /dev/sdd" that browsers do not.
  screen.findByRole(
    role,
    { name: new RegExp(`\\s?, ${escape(device)}$`) },
    LONG,
  );
const primary = (name: string) => screen.getByRole("button", { name });
const summary = () =>
  screen.getByRole("list", { name: "What pressing the button does" });
const steps = () => screen.getByRole("list", { name: "Steps" });
const stepState = (label: string) =>
  within(steps()).getByText(label).closest("li")?.getAttribute("data-state");

/** Choose a device and press the primary: the erase confirmation opens. */
async function toDialog(user: User, device: string, button: string) {
  await user.click(await card(device));
  await user.click(primary(button));
  return screen.findByRole("alertdialog");
}

/** Type the device names and confirm. */
async function confirm(user: User, typed: string, button: string) {
  const dialog = screen.getByRole("alertdialog");
  await user.type(
    within(dialog).getByRole("textbox", { name: `Type ${typed} to confirm.` }),
    typed,
  );
  await user.click(within(dialog).getByRole("button", { name: button }));
}

/** The usual one-disk run up to the confirmation's button. */
async function addOn(user: User, short: string) {
  await toDialog(user, `/dev/${short}`, `Erase ${short} and add storage`);
  await confirm(user, `/dev/${short}`, `Erase ${short} and add`);
}

describe("Add storage: one disk", () => {
  it("does not start while other changes are pending, and looks for no disk (R1)", async () => {
    await flow({ scenario: "pendingChanges" });
    expect(
      await screen.findByText("Some changes are not applied yet"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Apply or undo them before you add storage, so that only these changes are applied at the end.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Apply them now" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Undo them" })).toBeVisible();
    expect(callNames()).not.toContain("FileSystemMgmt.getCandidatesBg");
  });

  it("offers the empty disks as cards, lists every disk that cannot be used with why, and defaults to EXT4 at 85%", async () => {
    const { user } = await flow();
    expect(document.title).toMatch(/^Add storage – File systems/);
    expect(screen.getByRole("radio", { name: "One disk" })).toBeChecked();
    const sdb = await card("/dev/sdb");
    // Said only while it looks.
    expect(screen.queryByText(/^Looking for disks/)).toBeNull();
    expect(sdb).toHaveAccessibleName(/^8\.0\sGiB disk\s?, \/dev\/sdb$/);
    expect(sdb).toHaveAccessibleDescription(
      /VMware Virtual SATA Hard Drive.*\/dev\/sdb.*Serial number/,
    );
    expect(screen.getByText("Empty")).toBeVisible();
    expect(
      screen.queryByText("Holds something: erased if you choose it"),
    ).toBeNull();
    for (const device of ["/dev/sdb", "/dev/sdc", "/dev/sdd"]) {
      expect(await card(device)).not.toBeChecked();
    }
    await user.click(
      screen.getByRole("button", { name: "Disks that cannot be used (3)" }),
    );
    expect(
      screen.getByText(
        "This is the system disk: openmediavault runs from it, so it cannot be wiped.",
      ),
    ).toBeVisible();
    expect(screen.getByText(/which is in use\.$/)).toBeVisible();
    expect(
      screen.getByText("This disk is read-only, so it cannot be wiped."),
    ).toBeVisible();
    // EXT4 unless changed; the warning level behind More options.
    expect(
      screen.getByText(/Works well for almost everything\./),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "More options: tags, warning level" }),
    );
    expect(
      screen.getByRole("combobox", { name: "Warn when it is this full" }),
    ).toHaveTextContent("85%");
    // Before a disk is chosen, the summary says what is made, not what is lost.
    expect(summary()).toHaveTextContent(
      "Makes new storage for shared folders on the disk you choose.",
    );
    expect(summary()).toHaveTextContent("Warns you when it is 85% full.");
    expect(summary()).toHaveTextContent(
      "Takes effect when you press Add storage.",
    );
    expect(calls("FileSystemMgmt.getCandidatesBg")).toHaveLength(1);
    for (const call of ["FileSystemMgmt.create", "DiskMgmt.wipe"]) {
      expect(callNames()).not.toContain(call);
    }
  });

  it("shows the error summary instead of the dialog when pressed with nothing chosen, and its link goes to the disks", async () => {
    const { user } = await flow();
    await card("/dev/sdb");
    await user.click(primary("Add storage"));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("There is 1 thing to fix.");
    expect(alert).toHaveFocus();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getAllByText("Choose a disk.")).toHaveLength(2);
    await user.click(
      within(alert).getByRole("button", { name: "Choose a disk." }),
    );
    expect(await card("/dev/sdb")).toHaveFocus();
    // Choosing fixes it: the summary and the field's message go.
    await user.click(await card("/dev/sdb"));
    expect(screen.queryByText("Choose a disk.")).toBeNull();
    expect(callNames()).not.toContain("FileSystemMgmt.create");
  });

  it("refuses a tag list that is too long, opening More options to show it", async () => {
    const { user } = await flow();
    await user.click(await card("/dev/sdb"));
    await user.click(
      screen.getByRole("button", { name: "More options: tags, warning level" }),
    );
    const tags = screen.getByRole("textbox", { name: "Tags" });
    await user.click(tags);
    await user.paste("x".repeat(201));
    await user.click(
      screen.getByRole("button", {
        name: /^More options: tags, warning level\s?, 1 changed$/,
      }),
    );
    await user.click(primary("Erase sdb and add storage"));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Use at most 200 characters.");
    expect(screen.getByRole("textbox", { name: "Tags" })).toBeVisible();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("fails closed when it cannot check which disks can be used", async () => {
    await flow({ scenario: "fsCandidatesFail" });
    expect(
      await screen.findByText(
        "Could not check which disks can be used.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/wipefs -n \/dev\/sdb/)).toBeVisible();
    expect(screen.queryByRole("radio", { name: /\/dev\// })).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("says when nothing can be used, with every device and why, open", async () => {
    await flow({
      answers: {
        diskMgmtGetList: {
          status: 200,
          value: {
            total: 1,
            data: DISKS.filter((d) => d.devicename === "sda"),
          },
        },
      },
    });
    expect(
      await screen.findByText(
        "No disk can hold new storage right now. Connect a new disk, or free one that is in use.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Look for new disks" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: /^Disks that cannot be used/ }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("names the loss and the disk, and confirms by the typed device name in a dialog that starts on Cancel", async () => {
    const { user } = await flow();
    await user.click(await card("/dev/sdd"));
    expect(summary()).toHaveTextContent(
      /^Erases sdd, an empty 8\.0\sGiB disk\. Anything left on it is overwritten\./,
    );
    expect(summary()).toHaveTextContent(
      /Makes new storage from the whole 8\.0\sGiB, formatted as Standard \(EXT4\), for shared folders\./,
    );
    expect(summary()).toHaveTextContent(
      "Takes effect when you press Erase sdd and add storage.",
    );
    const dialog = await toDialog(
      user,
      "/dev/sdd",
      "Erase sdd and add storage",
    );
    expect(dialog).toHaveAccessibleName("Erase sdd?");
    expect(dialog).toHaveTextContent(
      "Anything left on it is overwritten. This cannot be undone.",
    );
    expect(dialog).toHaveTextContent(/\/dev\/sdd, 8\.0\sGiB disk/);
    expect(dialog).toHaveTextContent(
      /VMware Virtual SATA Hard Drive, serial number EXAMPLE-SERIAL-0005, 8\.6\sGB on the label/,
    );
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Cancel" }),
      ).toHaveFocus(),
    );
    const button = within(dialog).getByRole("button", {
      name: "Erase sdd and add",
    });
    expect(button).toHaveAttribute("aria-disabled", "true");
    const field = within(dialog).getByRole("textbox", {
      name: "Type /dev/sdd to confirm.",
    });
    // Case matters, and Enter never confirms.
    await user.type(field, "/DEV/SDD{Enter}");
    expect(button).toHaveAttribute("aria-disabled", "true");
    await user.clear(field);
    await user.type(field, "  /dev/sdd {Enter}");
    expect(button).toHaveAttribute("aria-disabled", "false");
    expect(callNames()).not.toContain("FileSystemMgmt.create");
    // Cancel closes it; nothing ran, and it opens empty again.
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await user.click(primary("Erase sdd and add storage"));
    expect(
      within(await screen.findByRole("alertdialog")).getByRole("textbox", {
        name: "Type /dev/sdd to confirm.",
      }),
    ).toHaveValue("");
    expect(callNames()).not.toContain("FileSystemMgmt.getMountCandidates");
  });

  it("creates, sets up and mounts a file system on an empty disk, in place, and ends with Share a folder on it", async () => {
    const { user } = await flow();
    await toDialog(user, "/dev/sdd", "Erase sdd and add storage");
    const before = seenCalls.length;
    await confirm(user, "/dev/sdd", "Erase sdd and add");
    // The run happens in place: the questions stay, read-only.
    expect(
      await screen.findByRole("heading", { name: "Adding storage on sdd" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "One disk" }).closest("[inert]"),
    ).not.toBeNull();
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toHaveFocus();
    const after = seenCalls.slice(before).map((c) => c.call);
    // Step 1's re-check comes first, then the create, the find, the set-up, the checkpoint, the check.
    const at = (call: string) => after.indexOf(call);
    expect(at("FileSystemMgmt.getCandidatesBg")).toBeGreaterThanOrEqual(0);
    expect(at("DiskMgmt.getList")).toBeLessThan(at("FileSystemMgmt.create"));
    expect(at("FileSystemMgmt.getCandidatesBg")).toBeLessThan(
      at("FileSystemMgmt.create"),
    );
    expect(at("FileSystemMgmt.create")).toBeLessThan(
      at("FileSystemMgmt.getMountCandidates"),
    );
    expect(at("FileSystemMgmt.setMountPoint")).toBeLessThan(
      at("Config.applyChangesBg"),
    );
    expect(after).not.toContain("DiskMgmt.wipe");
    // The stable path step 1 read, never the address.
    expect(calls("FileSystemMgmt.create")[0]?.params).toEqual({
      devicefile: SDD.devicefile,
      type: "ext4",
    });
    expect(calls("FileSystemMgmt.setMountPoint")[0]?.params).toEqual({
      id: "/dev/disk/by-uuid/00000000-0000-4000-8000-000000000761",
      usagewarnthreshold: 85,
      comment: "",
    });
    expect(
      screen.getByText(
        /^EXT4 on \/dev\/sdd1 is mounted and ready, with 7\.7\sGiB free\.$/,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the file system" }),
    ).toHaveAttribute(
      "href",
      "/ui/storage/filesystems/00000000-0000-4000-8000-000000000761",
    );
    expect(
      screen.getByRole("link", { name: "Share a folder on it" }),
    ).toHaveAttribute("href", "/ui/storage/shared-folders/add");
    // A new run can start in this session.
    await user.click(screen.getByRole("button", { name: "Add more storage" }));
    expect(
      await screen.findByRole("heading", { name: "What this does" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Steps" })).toBeNull();
  }, 30_000);

  it("names each step and its state while it runs", async () => {
    const { user } = await flow({ scenario: "fsAlsoPending" });
    await addOn(user, "sdb");
    await screen.findByText("Other changes are pending too", {}, LONG);
    expect(stepState("Check /dev/sdb again")).toBe("done");
    expect(stepState("Create the EXT4 file system")).toBe("done");
    expect(stepState("Find the new file system")).toBe("done");
    expect(stepState("Set up the mount")).toBe("done");
    expect(stepState("Check that it is mounted")).toBe("waiting");
  }, 30_000);

  it("reads the RAID plugin's 404 as no arrays, and adds the storage all the same", async () => {
    const { user } = await flow({
      answers: { mdMgmtEnumerateDevices: "notInstalled" },
    });
    await addOn(user, "sdb");
    expect(screen.queryByText(/^Could not check/)).toBeNull();
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toBeInTheDocument();
    // Read on opening and again by step 1, answered 404 each time.
    expect(calls("MdMgmt.enumerateDevices").length).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it("stops before anything is erased when the disk changed, and Choose again returns to the form (6.7)", async () => {
    let swapped = false;
    const { user } = await flow({
      answers: {
        diskMgmtGetList: () =>
          !swapped
            ? "vmDisks"
            : {
                status: 200,
                value: {
                  total: DISKS.length,
                  data: DISKS.map((d) =>
                    d.devicename === "sdd"
                      ? { ...d, serialnumber: "EXAMPLE-SERIAL-9999" }
                      : d,
                  ),
                },
              },
      },
    });
    await toDialog(user, "/dev/sdd", "Erase sdd and add storage");
    // Another disk now has the name /dev/sdd (a restart, say).
    swapped = true;
    await confirm(user, "/dev/sdd", "Erase sdd and add");
    expect(
      await screen.findByText(
        "The disk now called /dev/sdd is not the one you chose. Nothing was erased. Choose again.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("FileSystemMgmt.create");
    expect(callNames()).not.toContain("DiskMgmt.wipe");
    expect(stepState("Check /dev/sdd again")).toBe("failed");
    expect(stepState("Create the EXT4 file system")).toBe("waiting");
    await waitFor(() =>
      expect(document.activeElement?.textContent).toContain(
        "is not the one you chose",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Choose again" }));
    expect(
      await screen.findByRole("heading", { name: "What this does" }),
    ).toBeInTheDocument();
    expect(await card("/dev/sdd")).not.toBeChecked();
  }, 30_000);

  it("stops before anything is erased when a blocker appeared, naming it", async () => {
    const configured = CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value;
    const sdd1 =
      CONTRACT_EXAMPLES.fileSystemMgmtGetMountCandidates.created.value[0];
    let blocked = false;
    const { user } = await flow({
      answers: {
        fileSystemMgmtGetList: () =>
          blocked
            ? {
                status: 200,
                value: {
                  total: 2,
                  data: [
                    ...configured.data,
                    {
                      ...configured.data[0],
                      ...sdd1,
                      mounted: true,
                      mountpoint: "/srv/x",
                      status: 1,
                    },
                  ],
                },
              }
            : "configured",
      },
    });
    await toDialog(user, "/dev/sdd", "Erase sdd and add storage");
    blocked = true;
    await confirm(user, "/dev/sdd", "Erase sdd and add");
    expect(
      await screen.findByText("/dev/sdd cannot be used now.", {}, LONG),
    ).toBeInTheDocument();
    expect(screen.getByText(/which is in use\./)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Choose another disk" }),
    ).toBeVisible();
    expect(callNames()).not.toContain("FileSystemMgmt.create");
  }, 30_000);

  it("erases a disk that holds something first, saying what is lost (D8)", async () => {
    const { user } = await flow({ scenario: "fsReuse" });
    const sdd = await card("/dev/sdd");
    expect(
      screen.getByText("Holds something: erased if you choose it"),
    ).toBeVisible();
    expect(sdd).toHaveAccessibleDescription(
      /Holds the file system old-pc \(NTFS\), not used on this NAS\./,
    );
    await user.click(sdd);
    expect(summary()).toHaveTextContent(
      /^Erases sdd: the file system old-pc \(NTFS\) and everything in it\./,
    );
    const dialog = await toDialog(
      user,
      "/dev/sdd",
      "Erase sdd and add storage",
    );
    expect(dialog).toHaveTextContent(
      "Everything on it is erased: the file system old-pc (NTFS). This cannot be undone.",
    );
    await confirm(user, "/dev/sdd", "Erase sdd and add");
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toBeInTheDocument();
    expect(calls("DiskMgmt.wipe")[0]?.params).toEqual({
      devicefile: SDD.devicefile,
      secure: false,
    });
    const order = callNames();
    expect(order.indexOf("DiskMgmt.wipe")).toBeLessThan(
      order.indexOf("FileSystemMgmt.create"),
    );
  }, 30_000);

  it("offers to try mounting again first when the apply fails, and succeeds then (R7)", async () => {
    const { user } = await flow({ scenario: "fsApplyFails" });
    await addOn(user, "sdb");
    expect(
      await screen.findByText("Mounting the new file system failed.", {}, LONG),
    ).toBeInTheDocument();
    expect(stepState("Mount the new file system")).toBe("failed");
    const retry = screen.getByRole("button", { name: "Try mounting again" });
    const undo = screen.getByRole("button", { name: "Undo the mount" });
    // "Try mounting again" first.
    expect(
      retry.compareDocumentPosition(undo) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.textContent).toContain(
        "Mounting the new file system failed.",
      ),
    );
    await user.click(retry);
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toBeInTheDocument();
  }, 30_000);

  it("undoes the mount after a failed apply, then deploys the four modules again by force (R7)", async () => {
    const { user } = await flow({ scenario: "fsApplyFails" });
    await addOn(user, "sdb");
    await screen.findByText("Mounting the new file system failed.", {}, LONG);
    await user.click(screen.getByRole("button", { name: "Undo the mount" }));
    expect(
      await screen.findByText(
        "The mount was undone. The file system stays on the disk and is listed under Found on the disks, not mounted.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Adding storage stopped" }),
    ).toBeInTheDocument();
    expect(callNames()).toContain("Config.revertChangesBg");
    const applies = calls("Config.applyChangesBg");
    expect(applies.at(-1)?.params).toEqual({
      modules: ["collectd", "fstab", "monit", "quota"],
      force: true,
    });
  }, 30_000);

  it("pauses at the checkpoint when other changes appeared, and Stop here applies nothing (R10)", async () => {
    const { user } = await flow({ scenario: "fsAlsoPending" });
    await addOn(user, "sdb");
    expect(
      await screen.findByText("Other changes are pending too", {}, LONG),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Also pending from elsewhere/).closest("p"),
    ).toHaveTextContent(/NFS/);
    expect(callNames()).not.toContain("Config.applyChangesBg");
    await user.click(screen.getByRole("button", { name: "Stop here" }));
    expect(
      await screen.findByText(
        "Stopped here. The steps after this one did not run.",
      ),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("Config.applyChangesBg");
    // Start again: the changes this run saved are still pending, so the pre-flight comes first.
    await user.click(screen.getByRole("button", { name: "Start again" }));
    expect(
      await screen.findByText("Some changes are not applied yet"),
    ).toBeInTheDocument();
  }, 30_000);

  it("applies the other changes too when the reader says so (R10)", async () => {
    const { user } = await flow({ scenario: "fsAlsoPending" });
    await addOn(user, "sdb");
    await screen.findByText("Other changes are pending too", {}, LONG);
    await user.click(screen.getByRole("button", { name: "Apply them too" }));
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toBeInTheDocument();
  }, 30_000);

  it("never goes on to sharing when the file system is not mounted (B8)", async () => {
    const { user } = await flow({ scenario: "fsNotMounted" });
    await addOn(user, "sdb");
    expect(
      await screen.findByText(
        "The changes were applied, but the file system is not mounted.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(stepState("Check that it is mounted")).toBe("failed");
    expect(
      screen.queryByRole("link", { name: "Share a folder on it" }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Check again" })).toBeVisible();
  }, 30_000);

  it("offers to look again when the new file system has not appeared, then stops with where to find it", async () => {
    const { user } = await flow({ scenario: "fsNotFound" });
    await addOn(user, "sdb");
    expect(
      await screen.findByText(
        "The new file system was created but has not appeared yet.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Look again" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Look for new disks" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Stop here" }));
    expect(await screen.findByText(/^Stopped here\./)).toBeInTheDocument();
    expect(
      screen.getAllByText(
        "It is listed under Found on the disks, not mounted, where you can mount it.",
      ).length,
    ).toBeGreaterThan(0);
    expect(callNames()).not.toContain("FileSystemMgmt.setMountPoint");
  }, 30_000);

  it("says creating failed with the server's words and the output, and retries nothing by itself", async () => {
    const { user } = await flow({ scenario: "fsCreateFails" });
    await addOn(user, "sdb");
    expect(
      await screen.findByText(
        "/dev/sdb was erased, but creating the file system failed.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/is not available after a waiting period of 10 seconds/),
    ).toBeVisible();
    // The output read before the task failed is open: sgdisk made the partition, which then did not
    // appear. It never claims the task wrote nothing.
    const output = screen.getByRole("region", {
      name: "Output of Create the EXT4 file system",
    });
    expect(output).toHaveTextContent("Creating new GPT entries in memory.");
    expect(output).toHaveTextContent(
      "The operation has completed successfully.",
    );
    expect(output).not.toHaveTextContent("This task wrote no output.");
    expect(calls("FileSystemMgmt.create")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Try this step again" }),
    ).toBeVisible();
  }, 30_000);

  it("keeps the run when the reader leaves and comes back, without looking for disks again", async () => {
    const { user, app } = await flow({ scenario: "fsAlsoPending" });
    await addOn(user, "sdb");
    await screen.findByText("Other changes are pending too", {}, LONG);
    await app.router.navigate({ to: "/storage/filesystems" });
    await screen.findByRole("heading", { level: 1, name: "File systems" });
    const looked = calls("FileSystemMgmt.getCandidatesBg").length;
    await app.router.navigate({ to: "/storage/filesystems/add-multi" });
    expect(
      await screen.findByText("Other changes are pending too", {}, LONG),
    ).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Steps" })).toBeVisible();
    // The run's own kind, whichever address: one disk, sdb, still shown as chosen.
    expect(screen.getByRole("radio", { name: "One disk" })).toBeChecked();
    expect(await card("/dev/sdb")).toBeChecked();
    expect(calls("FileSystemMgmt.getCandidatesBg")).toHaveLength(looked);
  }, 30_000);

  it("chooses the disk handed over from its page, in memory, and nothing when opened by address", async () => {
    const { user } = await renderApp({
      signedIn: true,
      path: `/storage/disks/${SDD.devicename}`,
    });
    const link = await screen.findByRole(
      "link",
      { name: "Add storage on this disk" },
      LONG,
    );
    expect(link).toHaveAttribute("href", "/ui/storage/filesystems/add");
    await user.click(link);
    expect(await card("/dev/sdd")).toBeChecked();
    expect(await card("/dev/sdb")).not.toBeChecked();
  }, 30_000);

  it("keeps a normal user off the flow without a call", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/storage/filesystems/add",
    });
    await screen.findByText(/only administrators/i);
    expect(callNames().filter((c) => c.startsWith("FileSystemMgmt"))).toEqual(
      [],
    );
  });

  it("offers an empty RAID array, and refuses its member disks", async () => {
    const { user } = await flow({ scenario: "fsRaid" });
    const array = await card("/dev/md0");
    expect(array).toHaveAccessibleName(/RAID array\s?, \/dev\/md0$/);
    // The level in words, and never mdadm's "host:name" (RAID design 0.1, 9.3).
    expect(array).toHaveAccessibleDescription(/Mirror \(RAID1\), 2 disks/);
    expect(array).not.toHaveAccessibleDescription(/nas:0/);
    expect(screen.queryByRole("radio", { name: /, \/dev\/sdb$/ })).toBeNull();
    await user.click(
      screen.getByRole("button", { name: /^Disks that cannot be used/ }),
    );
    expect(
      screen.getAllByText(/Wiping it would damage the array\./),
    ).toHaveLength(2);
    const dialog = await toDialog(
      user,
      "/dev/md0",
      "Erase md0 and add storage",
    );
    expect(dialog).toHaveTextContent(
      "Anything left on the array is overwritten; its disks stay in the array.",
    );
    expect(
      within(dialog).getByRole("textbox", {
        name: "Type /dev/md0 to confirm.",
      }),
    ).toBeVisible();
  }, 30_000);
});

describe("Add storage: several disks, combined", () => {
  const box = (device: string) => card(device, "checkbox");

  it("opens on Several disks at its own address, and switching keeps the chosen disk", async () => {
    const { user } = await flow({ path: "/storage/filesystems/add-multi" });
    expect(
      screen.getByRole("radio", { name: "Several disks, combined" }),
    ).toBeChecked();
    await waitFor(() =>
      expect(document.title).toMatch(/^Combine disks – File systems/),
    );
    await user.click(await box("/dev/sdc"));
    await user.click(screen.getByRole("radio", { name: "One disk" }));
    expect(await card("/dev/sdc")).toBeChecked();
    expect(document.title).toMatch(/^Add storage – File systems/);
    await user.click(
      screen.getByRole("radio", { name: "Several disks, combined" }),
    );
    expect(await box("/dev/sdc")).toBeChecked();
    expect(
      screen.getByText("BTRFS", { selector: "strong" }).closest("p"),
    ).toHaveTextContent(/^Combined disks use BTRFS, the format/);
  });

  it("offers the four ways with the space each leaves, and asks for enough disks for the way", async () => {
    const { user } = await flow({ path: "/storage/filesystems/add-multi" });
    await box("/dev/sdb");
    const mirror = screen.getByRole("radio", { name: "Mirror RAID1" });
    expect(mirror).toBeChecked();
    // No size until enough disks are ticked for the way; a way that needs more says how many.
    expect(mirror).toHaveAccessibleDescription(/Choose 2 more disks\./);
    await user.click(await box("/dev/sdb"));
    expect(mirror).toHaveAccessibleDescription(/Choose 1 more disk\./);
    await user.click(primary("Combine disks"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose at least 2 disks.",
    );
    await user.click(await box("/dev/sdc"));
    expect(mirror).toHaveAccessibleDescription(
      /About 8\.0\sGiB to use of 16\.0\sGiB\./,
    );
    expect(mirror).toHaveAccessibleDescription(
      /Keeps working if a disk fails\./,
    );
    const stripe = screen.getByRole("radio", { name: "Stripe RAID0" });
    expect(stripe).toHaveAccessibleDescription(
      /About 16\.0\sGiB to use of 16\.0\sGiB\./,
    );
    expect(stripe).toHaveAccessibleDescription(
      /One failing disk loses everything\./,
    );
    // A mirror and stripe needs four, and the NAS offers three.
    expect(
      screen.getByRole("radio", { name: "Mirror and stripe RAID10" }),
    ).toHaveAccessibleDescription(/Needs 4 disks that can be used\./);
    expect(summary()).toHaveTextContent(
      /^Erases 2 disks: sdb and sdc \(2\s×\s8\.0\sGiB\)\./,
    );
    expect(summary()).toHaveTextContent(
      /Makes new storage as a mirror with about 8\.0\sGiB for shared folders\./,
    );
    expect(summary()).toHaveTextContent("Keeps working if 1 disk fails.");
    await user.click(stripe);
    expect(summary()).toHaveTextContent(
      "If any disk fails, everything on all of them is lost.",
    );
    expect(callNames()).not.toContain("FileSystemMgmt.createBtrfs");
  });

  it("confirms by every device name, then creates one BTRFS file system across them", async () => {
    const { user } = await flow({ path: "/storage/filesystems/add-multi" });
    await user.click(await box("/dev/sdb"));
    await user.click(await box("/dev/sdd"));
    await user.click(primary("Erase 2 disks and combine"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveAccessibleName("Erase 2 disks?");
    const button = within(dialog).getByRole("button", {
      name: "Erase 2 disks and combine",
    });
    const field = within(dialog).getByRole("textbox", {
      name: "Type /dev/sdb /dev/sdd to confirm.",
    });
    await user.type(field, "/dev/sdd /dev/sdb");
    expect(button).toHaveAttribute("aria-disabled", "true");
    await user.clear(field);
    await user.type(field, " /dev/sdb    /dev/sdd ");
    expect(button).toHaveAttribute("aria-disabled", "false");
    await user.click(button);
    expect(
      await screen.findByRole("heading", { name: "Combining 2 disks" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole(
        "heading",
        { name: "The new storage is ready" },
        LONG,
      ),
    ).toBeInTheDocument();
    expect(calls("FileSystemMgmt.createBtrfs")[0]?.params).toEqual({
      profile: "raid1",
      devicefiles: `${SDB.devicefile},${SDD.devicefile}`,
    });
    // The mirror of two 8 GiB disks holds about 8 GiB, as the summary said; the link opens it.
    expect(
      screen.getByText(/is mounted and ready, with 7\.8\sGiB free\.$/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the file system" }),
    ).toHaveAttribute(
      "href",
      "/ui/storage/filesystems/00000000-0000-4000-8000-000000000761",
    );
  }, 30_000);
});

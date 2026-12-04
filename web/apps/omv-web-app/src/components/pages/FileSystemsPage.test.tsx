// SPDX-License-Identifier: GPL-3.0-or-later
// Storage > File systems through the whole app on MSW (redesign-add-storage 2): the reads on opening,
// the shared folders among them, and none that wakes a disk or looks for candidates; the summary under
// the title; one table in two groups, sorted status first and then the fullest; each row's status,
// space, shared folders and disks in words; "Mount…" and the mount dialog; the unfinished-work
// notices; every state; backend text as text; and a normal user kept off the page without a call.
import { CONTRACT_EXAMPLES } from "@omv-webui/react-api-omv/examples";
import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { recordCreated, recordCreatedOn } from "../../filesystems/fsSession.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const SDA1 = CONTRACT_EXAMPLES.fileSystemMgmtGetList.configured.value.data[0];
const NOT_READ = {
  status: 500,
  message: "No file system backend exists for the type 'zfs_member'.",
} as const;

async function list(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/storage/filesystems",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "File systems" });
  return app;
}

const table = () => screen.getByRole("table", { name: "File systems" });
/** The summary under the title: the first live region of the page's header. */
const summary = () =>
  within(
    screen
      .getByRole("heading", { level: 1, name: "File systems" })
      .closest("header") as HTMLElement,
  ).getAllByRole("status")[0] as HTMLElement;
// The compact meter repeats the name for assistive technology, so the first match is the cell's.
const rowOf = async (name: RegExp | string) => {
  const cells = await within(table()).findAllByText(name);
  return cells[0]?.closest("tr") as HTMLElement;
};
/** The rows' accessible names, in the table's order (each name link, or its text). */
const openNames = () =>
  within(table())
    .getAllByRole("link", { name: /^Open file system / })
    .map((l) => l.textContent);
/** Text broken up by elements (a device in code type), matched on one element's whole text. */
const whole = (text: string | RegExp) => (_: string, node: Element | null) =>
  node !== null &&
  (typeof text === "string"
    ? node.textContent === text
    : text.test(node.textContent ?? "")) &&
  [...node.children].every((child) =>
    typeof text === "string"
      ? child.textContent !== text
      : !text.test(child.textContent ?? ""),
  );
const settled = (app: { queryClient: { isFetching(): number } }) =>
  waitFor(() => expect(app.queryClient.isFetching()).toBe(0));

describe("Storage > File systems", () => {
  it("reads the lists and the shared folders on opening, never the candidates task or a report", async () => {
    const { app } = await list();
    await rowOf("System drive");
    await settled(app);
    for (const call of [
      "FileSystemMgmt.getList",
      "FileSystemMgmt.getMountCandidates",
      "FileSystemMgmt.enumerateMountedFilesystems",
      "DiskMgmt.getList",
      "ShareMgmt.getList",
    ]) {
      expect(callNames()).toContain(call);
      expect(seenCalls.find((c) => c.call === call)?.background).toBe(false);
    }
    for (const call of [
      "FileSystemMgmt.getCandidatesBg",
      "FileSystemMgmt.getDetails",
      "FileSystemMgmt.create",
      "FileSystemMgmt.setMountPoint",
      // The disks' kinds come from the store and this session: no disk is read for one here.
      "Smart.getInformation",
    ]) {
      expect(callNames()).not.toContain(call);
    }
    await waitFor(() =>
      expect(document.title).toBe("File systems – openmediavault"),
    );
    expect(
      screen
        .getByRole("navigation", { name: "Main navigation" })
        .querySelector('[aria-current="page"]'),
    ).toHaveTextContent("File systems");
  });

  it("answers in a summary: how many, how full the fullest is, and how many more were found", async () => {
    await list();
    await rowOf("System drive");
    await waitFor(() =>
      expect(summary()).toHaveTextContent(
        "2 file systems. The fullest is 10% full. 1 more was found on a disk and is not mounted.",
      ),
    );
    expect(screen.getByText(/^Read at \d/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
  });

  it("lists one table in two groups, each file system with its facts in words", async () => {
    await list();
    const system = await rowOf("System drive");
    expect(within(table()).getByText("Mounted")).toBeInTheDocument();
    expect(
      within(table()).getByText("Found on the disks, not mounted"),
    ).toBeInTheDocument();
    expect(
      within(table()).getByText(
        "They are on the disks but not set up on this NAS. Mounting one changes nothing on its disk.",
      ),
    ).toBeInTheDocument();
    expect(system).toHaveTextContent("Where openmediavault is installed");
    expect(
      within(system).queryByRole("link", { name: /^Open file system/ }),
    ).toBeNull();
    expect(within(system).queryByRole("button")).toBeNull();

    const link = await within(table()).findByRole("link", {
      name: "Open file system EXT4 on /dev/sda1",
    });
    expect(link).toHaveAttribute(
      "href",
      `/ui/storage/filesystems/${SDA1.uuid}`,
    );
    const row = link.closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("OK");
    expect(within(row).getByRole("meter")).toHaveAttribute(
      "aria-valuetext",
      "1% full · 7.8\u00a0GiB free of 7.8\u00a0GiB",
    );
    expect(row).toHaveTextContent("EXT4");
    expect(
      within(row).getByRole("link", { name: "Open disk /dev/sda" }),
    ).toHaveAttribute("href", "/ui/storage/disks/sda");
    // The shared folders on it, counted, and linked to their list.
    await waitFor(() =>
      expect(
        within(row).getByRole("link", {
          name: "1 folder, on EXT4 on /dev/sda1",
        }),
      ).toHaveAttribute("href", "/ui/storage/shared-folders"),
    );

    const cd = await rowOf("cidata");
    expect(cd).toHaveTextContent("Not mounted");
    expect(cd).toHaveTextContent("Not read");
    expect(cd).toHaveTextContent("None");
    expect(
      within(cd).getByRole("button", { name: "Mount cidata" }),
    ).toHaveTextContent("Mount…");

    // The toolbar has the one action, and Combine disks is gone from here.
    const toolbar = screen.getByRole("toolbar", {
      name: "File system actions",
    });
    expect(
      within(toolbar).getByRole("link", { name: "Add storage" }),
    ).toHaveAttribute("href", "/ui/storage/filesystems/add");
    expect(screen.queryByRole("link", { name: /Combine disks/ })).toBeNull();
    expect(
      screen.getByRole("link", {
        name: "File systems in the classic interface (opens in a new tab)",
      }),
    ).toHaveAttribute("href", "/#/storage/filesystems");
  });

  it("opens a file system's menu, whose Open goes to its page", async () => {
    const { user } = await list();
    const row = (
      await within(table()).findByRole("link", {
        name: "Open file system EXT4 on /dev/sda1",
      })
    ).closest("tr") as HTMLElement;
    await waitFor(() =>
      expect(
        within(row).getByRole("link", { name: /^1 folder/ }),
      ).toBeVisible(),
    );
    await user.click(
      within(row).getByRole("button", {
        name: "Actions for EXT4 on /dev/sda1",
      }),
    );
    expect(
      await screen.findByRole("menuitem", { name: "Its shared folders" }),
    ).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "File system EXT4 on /dev/sda1",
      }),
    ).toBeInTheDocument();
  });

  it("keeps a normal user off the page without a file-system call", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/storage/filesystems",
    });
    await screen.findByText(/only administrators/i);
    expect(
      callNames().filter(
        (c) => c.startsWith("FileSystemMgmt") || c.startsWith("ShareMgmt"),
      ),
    ).toEqual([]);
  });

  it("says when the list cannot be read, with the server's words and Try again", async () => {
    await list({ answers: { fileSystemMgmtGetList: NOT_READ } });
    expect(
      await screen.findByText("Could not read the file systems."),
    ).toBeInTheDocument();
    expect(screen.getByText(NOT_READ.message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(document.body).not.toHaveTextContent("mock trace");
    // Said once, in the table: the summary does not repeat it.
    expect(summary()).toBeEmptyDOMElement();
    // What is found on the disks is still listed.
    expect(
      await within(table()).findByRole("button", { name: "Mount cidata" }),
    ).toBeVisible();
  });

  it("says there is no storage for shared folders yet, under the system drive", async () => {
    await list({
      answers: {
        fileSystemMgmtGetList: { status: 200, value: { total: 0, data: [] } },
      },
    });
    expect(
      await screen.findByText("There is no storage for shared folders yet"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "The system drive is kept for openmediavault. Add storage turns a disk into space for shared folders.",
      ),
    ).toBeInTheDocument();
    await rowOf("System drive");
    await waitFor(() =>
      expect(summary()).toHaveTextContent(
        "Only the system drive is mounted. 1 more was found on a disk and is not mounted.",
      ),
    );
  });

  it("shows every state in words, worst first, and backend text as text", async () => {
    await list({ scenario: "fsVariety" });
    await rowOf("backups");
    await waitFor(() =>
      expect(summary()).toHaveTextContent(
        [
          "13 file systems.",
          "2 file systems are missing: their disks may be disconnected or have failed.",
          "not-mounted is not mounted, so its files cannot be reached.",
          "backups is full: nothing more can be written to it.",
          "media is 91% full, past its warning level of 85%.",
          "How full usb-disk is could not be read.",
          "1 more was found on a disk and is not mounted.",
        ].join(" "),
      ),
    );
    const full = await rowOf("backups");
    expect(full).toHaveTextContent("Critical");
    expect(full).toHaveTextContent("Full. Nothing more can be written to it.");
    const nearly = await rowOf("media");
    expect(nearly).toHaveTextContent("Warning");
    expect(nearly).toHaveTextContent("Past its warning level of 85%.");
    expect(nearly).toHaveTextContent("Media, Photos");
    const unread = await rowOf("usb-disk");
    expect(unread).toHaveTextContent("Unknown");
    expect(unread).toHaveTextContent("How full it is could not be read.");
    const notMounted = await rowOf("not-mounted");
    expect(notMounted).toHaveTextContent("Not mounted");
    expect(notMounted).toHaveTextContent("Its files cannot be reached.");
    expect(notMounted).toHaveTextContent("Not read");
    const missing = await rowOf("old-backups");
    expect(missing).toHaveTextContent("Missing");
    expect(missing).toHaveTextContent(
      "Its disk may be disconnected or have failed.",
    );
    expect(missing).toHaveTextContent("Disk not connected");
    // A missing one recorded by disk ID has no UUID, and so no page.
    const byId = screen
      .getAllByText(
        "This file system has no ID this page can use. Manage it in the classic interface.",
      )
      .map((n) => n.closest("tr"));
    expect(byId).toHaveLength(1);
    const pool = await rowOf("pool");
    // BTRFS on two disks names both (the VM has no such disks, so they are text, not links).
    expect(pool).toHaveTextContent("/dev/sde/dev/sdf");
    const array = await rowOf("array");
    expect(array).toHaveTextContent("RAID /dev/md0");
    // Status first, then the fullest: the critical ones, the full one ahead of those with no
    // reading; then the one past its level; then the unread one; then the rest.
    const order = within(table())
      .getAllByRole("row")
      .map((r) => r.textContent ?? "");
    const at = (text: string) => order.findIndex((t) => t.includes(text));
    expect(at("backups")).toBeLessThan(at("not-mounted"));
    expect(at("backups")).toBeLessThan(at("old-backups"));
    expect(at("not-mounted")).toBeLessThan(at("media"));
    expect(at("old-backups")).toBeLessThan(at("media"));
    expect(at("media")).toBeLessThan(at("usb-disk"));
    expect(at("usb-disk")).toBeLessThan(at("System drive"));
    // Markup in a label or tags is shown as text; nothing is made of it.
    expect(
      (await within(table()).findAllByText('<img src=x onerror="alert(1)">'))
        .length,
    ).toBeGreaterThan(0);
    expect(table().querySelector("img")).toBeNull();
    expect(document.querySelector("main img")).toBeNull();
    expect(
      within(table()).getByText("<b>tag</b>, javascript:alert(2)"),
    ).toBeInTheDocument();
    expect(within(table()).getAllByText("תמונות-משפחה")[0]).toHaveAttribute(
      "dir",
      "auto",
    );
    // A file system that also lists "/" is the system drive's row, once.
    expect(
      within(table()).getAllByText("Where openmediavault is installed"),
    ).toHaveLength(1);
  });

  it("marks a mount that is set up and not applied with the pending words, not a problem", async () => {
    await list({ scenario: "fsMountPending" });
    const link = await within(table()).findByRole("link", {
      name: "Open file system EXT4 on /dev/sdd1",
    });
    const row = link.closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("Not applied yet");
    expect(row).toHaveTextContent(
      "Set up. It is mounted when the changes are applied.",
    );
    expect(row).not.toHaveTextContent("Critical");
    // A pending mount is not counted as a problem: the band says it.
    await waitFor(() =>
      expect(summary()).toHaveTextContent(/^3 file systems\. The fullest/),
    );
  });

  it("sorts status first, then the fullest", async () => {
    await list({ scenario: "fsMany" });
    await rowOf("disk1");
    // Past their level of 85%: disk19 (95%) and disk17 (85%); then the fullest of the rest.
    expect(openNames().slice(0, 4)).toEqual([
      "disk19",
      "disk17",
      "disk18",
      "disk16",
    ]);
    expect(openNames().at(-1)).toBe("EXT4 on /dev/sda1");
    await waitFor(() =>
      expect(summary()).toHaveTextContent(
        "2 file systems are past their warning level.",
      ),
    );
  });

  it("counts the shared folders on each, and says when OMV says something else uses one", async () => {
    await list({ scenario: "fsShared" });
    const scratch = await rowOf("scratch");
    await waitFor(() =>
      expect(
        within(scratch).getByRole("link", { name: "2 folders, on scratch" }),
      ).toBeVisible(),
    );
    // sda1 is used, and no shared folder of this story is on it.
    const sda1 = (
      await within(table()).findByRole("link", {
        name: "Open file system EXT4 on /dev/sda1",
      })
    ).closest("tr") as HTMLElement;
    expect(sda1).toHaveTextContent("In use by other settings");
  });

  it("keeps the table when the shared folders cannot be read, and says so in their column", async () => {
    await list({ answers: { shareMgmtGetList: NOT_READ } });
    const link = await within(table()).findByRole("link", {
      name: "Open file system EXT4 on /dev/sda1",
    });
    const row = link.closest("tr") as HTMLElement;
    await waitFor(() => expect(row).toHaveTextContent("Could not be read"));
    expect(within(row).getByRole("meter")).toBeInTheDocument();
    expect(row).toHaveTextContent("OK");
    expect(await rowOf("cidata")).toHaveTextContent("None");
  });

  it("reads everything again on Refresh, the shared folders too", async () => {
    const { app, user } = await list();
    await rowOf("System drive");
    await settled(app);
    const before = callNames().filter((c) => c === "ShareMgmt.getList").length;
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await settled(app);
    expect(
      callNames().filter((c) => c === "ShareMgmt.getList").length,
    ).toBeGreaterThan(before);
  });

  it("mounts one found on the disks through the dialog into the band", async () => {
    const { user } = await list();
    await user.click(
      await within(table()).findByRole("button", { name: "Mount cidata" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Mount cidata" });
    expect(dialog).toHaveTextContent(
      "Mounting makes its files reachable, so you can put shared folders on it. Nothing on the disk is changed. It is mounted when you apply the changes.",
    );
    expect(dialog).toHaveTextContent("CD or DVD");
    expect(dialog).toHaveTextContent("Labelcidata");
    // The classic mount form's default level.
    expect(
      within(dialog).getByRole("combobox", {
        name: "Warn when it is this full",
      }),
    ).toHaveTextContent("85%");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Tags" }),
      "Photos, Media, Photos",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      seenCalls.find((c) => c.call === "FileSystemMgmt.setMountPoint")?.params,
    ).toEqual({
      id: CONTRACT_EXAMPLES.fileSystemMgmtGetMountCandidates.created.value[1]
        .devicefile,
      usagewarnthreshold: 85,
      // Sorted, without repeats, joined as OMV stores them (observed).
      comment: "Media,Photos",
    });
    expect(
      await screen.findByText(
        "cidata is set up. Apply the changes to mount it.",
      ),
    ).toHaveAttribute("role", "status");
    // A CD's ID is a time stamp, not a UUID, so its row has no page and its name is text.
    const moved = await rowOf("cidata");
    await waitFor(() =>
      expect(moved.closest("tr")).toHaveTextContent("Not applied yet"),
    );
    expect(
      await screen.findByText(/4 changes waiting to be applied/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Mount cidata" })).toBeNull(),
    );
    expect(
      within(table()).queryByText("Found on the disks, not mounted"),
    ).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Refresh" })).toHaveFocus(),
    );
  });

  it("says when another tab mounted it first, and offers Refresh", async () => {
    const { user } = await list({
      answers: { fileSystemMgmtSetMountPoint: "alreadyExists" },
    });
    await user.click(
      await within(table()).findByRole("button", { name: "Mount cidata" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(
      await within(dialog).findByText("The file system was not set up."),
    ).toBeInTheDocument();
    expect(dialog).toHaveTextContent(
      CONTRACT_EXAMPLES.fileSystemMgmtSetMountPoint.alreadyExists.value.message,
    );
    expect(
      within(dialog).getByRole("button", { name: "Refresh" }),
    ).toBeVisible();
  });

  it("lists ZFS file systems, which have no UUID, as managed with their pool and with no page (ZFS 10.3)", async () => {
    // The captured mirror tank; mount candidates here also list its file systems, which OMV's never
    // do, so leaving them out is this page's own rule.
    const zfs = CONTRACT_EXAMPLES.fileSystemMgmtEnumerateFilesystems.zfs.value;
    await list({
      scenario: "fsZfs",
      answers: {
        fileSystemMgmtGetMountCandidates: {
          status: 200,
          value: zfs.filter((fs) => fs.type === "zfs"),
        },
      },
    });
    for (const name of ["tank", "tank/media"]) {
      const row = await rowOf(name);
      expect(row).toHaveTextContent("ZFS");
      expect(row).toHaveTextContent(
        "Part of the ZFS pool tank. It is managed with the pool in the classic interface, not here.",
      );
      expect(row).not.toHaveTextContent(/no ID this page can use/);
      expect(within(row).getByRole("meter")).toHaveAccessibleName(name);
      // No page, so no grow, unmount or remove; and nothing on the row itself.
      expect(
        within(row).queryByRole("link", { name: /^Open file system/ }),
      ).toBeNull();
      expect(within(row).queryByRole("button")).toBeNull();
    }
    // The file system beside them keeps its page.
    expect(
      within(table()).getByRole("link", {
        name: "Open file system EXT4 on /dev/sda1",
      }),
    ).toHaveAttribute("href", `/ui/storage/filesystems/${SDA1.uuid}`);
    // Never in the group found on the disks, and never offered for mounting.
    expect(
      within(table()).queryByText("Found on the disks, not mounted"),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /^Mount tank/ })).toBeNull();
  });

  it("says when it cannot look for unmounted file systems, and keeps the rest of the table", async () => {
    await list({ scenario: "fsFoundFail" });
    expect(
      await within(table()).findByText(
        "Could not look for file systems that are not mounted.",
      ),
    ).toBeInTheDocument();
    expect(
      within(table()).getByText(
        "Failed to execute command 'blkid': exit code '2'.",
      ),
    ).toBeInTheDocument();
    expect(
      within(table()).getByRole("button", { name: "Try again" }),
    ).toBeVisible();
    expect(
      await within(table()).findByRole("link", {
        name: "Open file system EXT4 on /dev/sda1",
      }),
    ).toBeVisible();
    // The summary says nothing of what could not be counted.
    expect(summary()).not.toHaveTextContent(/more w(as|ere) found/);
  });

  it("offers the next step for this session's unfinished work (R8)", async () => {
    act(() => recordCreatedOn(["/dev/sdd"]));
    await list({
      answers: { fileSystemMgmtGetMountCandidates: "created" },
    });
    expect(
      await screen.findByText(
        whole("A file system on /dev/sdd is not mounted yet."),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Mount EXT4 on /dev/sdd1" }),
    ).toHaveLength(2);
    // Nothing was created and mounted here, so nothing is offered about sharing.
    expect(screen.queryByText(/nothing is shared from it yet/)).toBeNull();
  });

  it("offers how to share a file system this session created and nothing is shared from", async () => {
    act(() => recordCreated(SDA1.uuid));
    await list({ answers: { shareMgmtGetList: "empty" } });
    expect(
      await screen.findByText(
        "EXT4 on /dev/sda1 is mounted, but nothing is shared from it yet.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "See how to share a folder on it" }),
    ).toHaveAttribute("href", `/ui/storage/filesystems/${SDA1.uuid}`);
  });
});

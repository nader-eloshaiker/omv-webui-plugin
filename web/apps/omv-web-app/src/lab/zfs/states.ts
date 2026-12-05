// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-zfs.md 8). Development only (UI-11). `?state=` only seeds what is shown (UI-4).

export const ZFS_SCREENS = [
  "zfs-pictures",
  "zfs-list",
  "zfs-pool",
  "zfs-create",
  "zfs-replace",
  "zfs-fs",
  "zfs-fs-add",
] as const;
export type ZfsScreen = (typeof ZFS_SCREENS)[number];

export const ZFS_SCREEN_WORD: Record<ZfsScreen, string> = {
  "zfs-pictures": "Pictures",
  "zfs-list": "List",
  "zfs-pool": "Pool",
  "zfs-create": "Create",
  "zfs-replace": "Replace",
  "zfs-fs": "File system",
  "zfs-fs-add": "Add file system",
};

export const ZFS_STATES: Record<
  ZfsScreen,
  readonly { id: string; name: string }[]
> = {
  "zfs-pictures": [{ id: "all", name: "Every role, layout, bar and line" }],
  "zfs-list": [
    { id: "ok", name: "Two pools, all working" },
    { id: "problem", name: "One missing a disk, one checked and 86% full" },
    { id: "none", name: "No pool yet" },
  ],
  "zfs-pool": [
    { id: "ok", name: "Two groups and a spare" },
    { id: "missing", name: "A disk missing" },
    { id: "rebuilding", name: "Rebuilding onto a new disk" },
    { id: "errors", name: "A disk with errors" },
    { id: "delete", name: "Delete dialog" },
  ],
  "zfs-create": [
    { id: "empty", name: "Nothing chosen yet" },
    { id: "two", name: "2 disks, Mirror recommended" },
    { id: "three", name: "3 disks, a layout unavailable" },
    { id: "one", name: "One disk, nothing chosen" },
    { id: "leave-empty", name: "Leave it empty" },
    { id: "errors", name: "Pressed with nothing chosen" },
    { id: "confirm", name: "Confirm: 2 disks" },
    { id: "confirm-stripe", name: "Confirm: one disk, Stripe" },
    { id: "run", name: "Running" },
    { id: "done", name: "Done" },
  ],
  "zfs-replace": [
    { id: "missing", name: "Replace a missing disk" },
    { id: "errors", name: "Replace a disk with errors" },
    { id: "confirm", name: "Confirm: sdd" },
  ],
  "zfs-fs": [
    { id: "snapshots", name: "Snapshots and two shared folders" },
    { id: "limit", name: "With a size limit" },
    { id: "none", name: "No snapshot yet" },
    { id: "rollback", name: "Roll back dialog" },
    { id: "delete-snapshot", name: "Delete snapshot dialog" },
  ],
  "zfs-fs-add": [
    { id: "empty", name: "Nothing typed" },
    { id: "limit", name: "A name and a limit" },
    { id: "done", name: "Done" },
  ],
};

// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-raid.md 6). Development only (UI-11). `?state=` only seeds what is shown (UI-4).

export const RAID_SCREENS = [
  "raid-pictures",
  "raid-list",
  "raid-array",
  "raid-create",
  "raid-add",
] as const;
export type RaidScreen = (typeof RAID_SCREENS)[number];

export const RAID_SCREEN_WORD: Record<RaidScreen, string> = {
  "raid-pictures": "Pictures",
  "raid-list": "List",
  "raid-array": "Array",
  "raid-create": "Create",
  "raid-add": "Add a disk",
};

export const RAID_STATES: Record<
  RaidScreen,
  readonly { id: string; name: string }[]
> = {
  "raid-pictures": [{ id: "all", name: "Every role and level" }],
  "raid-list": [
    { id: "ok", name: "All working" },
    { id: "problem", name: "One failed, one synchronising" },
    { id: "none", name: "No array yet" },
  ],
  "raid-array": [
    { id: "spare", name: "Working, with a spare" },
    { id: "failed", name: "A disk failed" },
    { id: "rebuilding", name: "Rebuilding" },
    { id: "missing", name: "A disk missing" },
  ],
  "raid-create": [
    { id: "empty", name: "Nothing chosen yet" },
    { id: "three", name: "3 disks, Parity recommended" },
    { id: "unavailable", name: "2 disks, levels unavailable" },
    { id: "leave-empty", name: "Leave it empty" },
    { id: "errors", name: "Pressed with nothing chosen" },
    { id: "confirm", name: "Confirm: 3 disks" },
    { id: "run", name: "Running" },
    { id: "done", name: "Done" },
  ],
  "raid-add": [
    { id: "replace", name: "Replace the missing disk" },
    { id: "purpose", name: "RAID5: spare or bigger" },
    { id: "confirm", name: "Confirm: sdd" },
  ],
};

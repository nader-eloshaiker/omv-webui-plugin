// SPDX-License-Identifier: GPL-3.0-or-later
// The shared folder prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-shares.md 5). Development only (UI-11). `?state=` only seeds what is shown (UI-4).

export const SHARES_SCREENS = ["shares-pictures", "shares-folder"] as const;
export type SharesScreen = (typeof SHARES_SCREENS)[number];

export const SHARES_SCREEN_WORD: Record<SharesScreen, string> = {
  "shares-pictures": "Pictures",
  "shares-folder": "A folder",
};

export const SHARES_STATES: Record<
  SharesScreen,
  readonly { id: string; name: string }[]
> = {
  "shares-pictures": [
    { id: "all", name: "Every way the path can run or break" },
  ],
  "shares-folder": [
    { id: "shared", name: "Shared and OK" },
    { id: "not-shared", name: "Not shared yet" },
    { id: "not-mounted", name: "Its drive is not mounted" },
    { id: "nas-off", name: "Windows and Mac sharing off for the NAS" },
    { id: "changes", name: "Changes not saved: the save bar" },
    { id: "refusal", name: "Shared with nobody chosen: refused" },
    { id: "guests", name: "Guest access on" },
    { id: "pending", name: "Saved, not applied yet" },
    { id: "remove", name: "Remove dialog" },
    { id: "delete", name: "Delete dialog" },
  ],
};

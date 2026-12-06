// SPDX-License-Identifier: GPL-3.0-or-later
// The service page prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-services.md 11, with the save bar and dialog states of 2.4, 4 and 5).
// Development only (UI-11). `?state=` only seeds what is shown (UI-4).

export const SERVICES_SCREENS = [
  "services-pictures",
  "services-smb",
  "services-nfs",
  "services-rsyncd",
  "services-ssh",
] as const;
export type ServicesScreen = (typeof SERVICES_SCREENS)[number];

export const SERVICES_SCREEN_WORD: Record<ServicesScreen, string> = {
  "services-pictures": "Pictures",
  "services-smb": "Windows and Mac",
  "services-nfs": "Linux",
  "services-rsyncd": "Rsync server",
  "services-ssh": "SSH",
};

export const SERVICES_STATES: Record<
  ServicesScreen,
  readonly { id: string; name: string }[]
> = {
  "services-pictures": [{ id: "all", name: "Every way the door can stand" }],
  "services-smb": [
    { id: "running", name: "Running, one folder with guests" },
    { id: "off", name: "Off, with folders set up" },
    { id: "not-running", name: "On and not running" },
    { id: "nothing", name: "Nothing shared yet" },
    { id: "changes", name: "Changes not saved: turned off, the workgroup" },
    { id: "pending", name: "Turned on, not applied yet" },
    { id: "share", name: "Share a folder dialog" },
    { id: "long-name", name: "The NAS's name is too long" },
    { id: "loading", name: "Loading" },
    { id: "unread", name: "Its settings cannot be read" },
    { id: "table-failed", name: "The folders cannot be read" },
  ],
  "services-nfs": [
    { id: "on", name: "On, one any computer, one classic value" },
    { id: "share", name: "Share a folder dialog" },
    { id: "removed", name: "An entry removed: the save bar" },
    { id: "off", name: "Off" },
    { id: "no-version", name: "No NFS version chosen" },
    { id: "nothing", name: "Nothing shared yet" },
  ],
  "services-rsyncd": [
    { id: "on", name: "On, one folder without a password" },
    { id: "off", name: "Off" },
    { id: "offer", name: "Offer a folder dialog" },
    { id: "stop", name: "Stop offering dialog" },
    { id: "nothing", name: "No folder offered yet" },
  ],
  "services-ssh": [
    { id: "on", name: "On, with people" },
    { id: "root", name: "root may sign in with a password" },
    { id: "nobody", name: "Nobody may sign in" },
    { id: "keys-only", name: "Keys only, not saved" },
    { id: "turning-off", name: "Turned off, not saved" },
    { id: "firewall", name: "Blocked by the firewall" },
    { id: "off", name: "Off" },
  ],
};

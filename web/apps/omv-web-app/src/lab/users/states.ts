// SPDX-License-Identifier: GPL-3.0-or-later
// The users and groups prototypes' screens and the states the lab's switcher can show
// (docs/design/redesign-users.md). Development only (UI-11). `?state=` only seeds what is shown (UI-4).
// Add a person stays a form prototype (screen=add-person, src/lab/forms/AddPerson.tsx).

export const USERS_SCREENS = [
  "users-pictures",
  "users-list",
  "users-person",
  "users-groups",
  "users-group",
  "add-group",
  "users-home",
] as const;
export type UsersScreen = (typeof USERS_SCREENS)[number];

export const USERS_SCREEN_WORD: Record<UsersScreen, string> = {
  "users-pictures": "Pictures",
  "users-list": "Users",
  "users-person": "A person",
  "users-groups": "Groups",
  "users-group": "A group",
  "add-group": "Add a group",
  "users-home": "Home folders",
};

export const USERS_STATES: Record<
  UsersScreen,
  readonly { id: string; name: string }[]
> = {
  "users-pictures": [{ id: "all", name: "Every picture in its cases" }],
  "users-list": [
    { id: "populated", name: "Seven people" },
    { id: "power", name: "Someone in a system group with control" },
    { id: "filtered", name: "Filter: cannot open anything" },
    { id: "empty", name: "Nobody yet" },
  ],
  "users-person": [
    { id: "opens", name: "Opens folders, uses shared folders" },
    { id: "admin", name: "Administrator, may sign in over SSH" },
    { id: "nothing", name: "Opens nothing yet: what to do now" },
    { id: "you", name: "The signed-in person" },
    { id: "changes", name: "Changes not saved: the save bar" },
    { id: "confirm", name: "Saving a change of powers: the confirmation" },
    { id: "refusal", name: "Last access to a shared folder: refused" },
    { id: "password", name: "Set a new password dialog" },
    { id: "delete", name: "Delete dialog" },
  ],
  "users-groups": [
    { id: "populated", name: "Three groups" },
    { id: "empty", name: "No group yet" },
  ],
  "users-group": [
    { id: "populated", name: "Members and folders" },
    { id: "nobody", name: "Nobody in it yet" },
    { id: "changes", name: "Changes not saved: the save bar" },
    { id: "delete", name: "Delete dialog" },
  ],
  "add-group": [
    { id: "empty", name: "Empty, as it opens" },
    { id: "filled", name: "Filled in" },
    { id: "errors", name: "Pressed Add with no name" },
    { id: "run", name: "Running" },
    { id: "done", name: "Done" },
  ],
  "users-home": [
    { id: "off", name: "Off: choose where" },
    { id: "on", name: "On, in Homes" },
    { id: "broken", name: "On, its drive not mounted" },
    { id: "none", name: "Off, no folder can hold them" },
    { id: "confirm-on", name: "Turn on dialog" },
  ],
};

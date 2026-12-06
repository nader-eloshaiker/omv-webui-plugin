// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Phone } from "../../fixtures/story-frames";
import { panelClass } from "../panel/panel-class";
import { Switch } from "../switch/switch";
import {
  AccessPicture,
  type AccessPictureRoute,
  type AccessPictureWords,
} from "./access-picture";

const WORDS: AccessPictureWords = {
  own: ["Their own", "access"],
  ownShort: ["Own"],
  levels: {
    rw: "read and change",
    ro: "read only",
    blocked: "blocked",
    none: "taken away",
  },
  guests: ["and anyone on", "your network"],
  nothingMore: "nothing more",
  opensNothing: "opens nothing yet",
  nothingYet: "Nothing yet",
  more: (count) => `and ${String(count)} more`,
  admin: "Administrator",
  ssh: "SSH",
};

/** alex: their own choices for Documents, Films and Music; Photos through family. */
const ALEX: readonly AccessPictureRoute[] = [
  {
    id: "own",
    kind: "own",
    name: "own",
    folders: [
      { id: "Documents", name: "Documents", level: "ro" },
      { id: "Films", name: "Films", level: "ro" },
      { id: "Music", name: "Music", level: "rw" },
    ],
  },
  {
    id: "group:family",
    kind: "group",
    name: "family",
    folders: [{ id: "Photos", name: "Photos", level: "rw" }],
  },
];

/** On the plate it stands on in a person's page, so a badge's cut is the plate's ground. */
function Plate({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={panelClass({
        ground: "plate",
        className: "w-full max-w-[31rem] px-4 pt-[18px] pb-3",
      })}
    >
      {children}
    </div>
  );
}

const meta = {
  title: "Drawings/Access picture",
  component: AccessPicture,
  args: {
    person: { name: "alex", initials: "al" },
    routes: ALEX,
    words: WORDS,
  },
  decorators: [
    (Story, { parameters }) =>
      parameters.phone ? (
        <Phone>
          <Plate>{Story()}</Plate>
        </Phone>
      ) : (
        <Plate>{Story()}</Plate>
      ),
  ],
} satisfies Meta<typeof AccessPicture>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Their own access and a group: alex's own choices decide Documents, Films and Music; Photos comes
 * through family. Each folder stands on the row of the route that decides it.
 */
export const OwnAccessAndAGroup: Story = {};

/** Administrator, and may sign in over SSH: two badges in the ink stroke, a choice and not a fault. */
export const AdministratorWithSsh: Story = {
  args: {
    person: { name: "lee", initials: "le", admin: true, ssh: true },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          { id: "Backups", name: "Backups", level: "rw" },
          { id: "Documents", name: "Documents", level: "rw" },
        ],
      },
    ],
  },
};

/**
 * Blocked: sam's own entry for Music is stored as no access, so it is struck through on the own row
 * though both groups give it. kids decides Games.
 */
export const Blocked: Story = {
  args: {
    person: { name: "sam", initials: "sa" },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [{ id: "Music", name: "Music", level: "blocked" }],
      },
      {
        id: "group:family",
        kind: "group",
        name: "family",
        folders: [{ id: "Photos", name: "Photos", level: "rw" }],
      },
      {
        id: "group:kids",
        kind: "group",
        name: "kids",
        folders: [{ id: "Games", name: "Games", level: "ro" }],
      },
    ],
  },
};

/** A group whose every folder another route decides says "nothing more"; one that gives none says so. */
export const AGroupThatDecidesNothingMore: Story = {
  args: {
    person: { name: "sam", initials: "sa" },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          { id: "Games", name: "Games", level: "ro" },
          { id: "Music", name: "Music", level: "blocked" },
        ],
      },
      {
        id: "group:family",
        kind: "group",
        name: "family",
        folders: [{ id: "Photos", name: "Photos", level: "rw" }],
      },
      { id: "group:kids", kind: "group", name: "kids", folders: [] },
      {
        id: "group:guests",
        kind: "group",
        name: "guests",
        folders: [],
        opensNothing: true,
      },
    ],
  },
};

/** Guest access on: "and anyone on your network" under the level, in the warning label. */
export const GuestAccess: Story = {
  args: {
    person: { name: "jo", initials: "jo" },
    routes: [
      {
        id: "group:kids",
        kind: "group",
        name: "kids",
        folders: [
          { id: "Games", name: "Games", level: "ro", guests: true },
          { id: "Music", name: "Music", level: "ro" },
        ],
      },
    ],
  },
};

/** No route opens anything: one empty dashed folder, "Nothing yet" in the warning label. */
export const NothingYet: Story = {
  args: {
    person: { name: "kim", initials: "ki" },
    routes: [],
  },
};

/**
 * Changes not saved: kids switched on (its route dashed in the pending stroke), Documents raised to
 * read and change (its chip dashed), and administrator turned on (its badge dashed).
 */
export const ChangesNotSaved: Story = {
  args: {
    person: { name: "alex", initials: "al", admin: true, adminPending: true },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          { id: "Documents", name: "Documents", level: "rw", pending: true },
          { id: "Films", name: "Films", level: "ro" },
          { id: "Music", name: "Music", level: "rw" },
        ],
      },
      {
        id: "group:family",
        kind: "group",
        name: "family",
        folders: [{ id: "Photos", name: "Photos", level: "rw" }],
      },
      {
        id: "group:kids",
        kind: "group",
        name: "kids",
        pending: true,
        folders: [
          {
            id: "Games",
            name: "Games",
            level: "ro",
            guests: true,
            pending: true,
          },
        ],
      },
    ],
  },
};

/** Access taken away and not saved: the chip stays on its row, struck and dashed, until Save. */
export const AccessTakenAway: Story = {
  args: {
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          { id: "Documents", name: "Documents", level: "none", pending: true },
          { id: "Music", name: "Music", level: "rw" },
        ],
      },
      ALEX[1] as AccessPictureRoute,
    ],
  },
};

/** More than four on one route: four chips, then the count of the rest. */
export const MoreThanFour: Story = {
  args: {
    person: { name: "example-admin", initials: "ex", admin: true },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          "Backups",
          "Documents",
          "Films",
          "Games",
          "Music",
          "Photos",
        ].map((name) => ({
          id: name,
          name,
          level: name === "Games" ? ("ro" as const) : ("rw" as const),
        })),
      },
    ],
  },
};

/** Compact, at 390px: chips only, no level words; the own route says Own. */
export const Compact: Story = {
  args: { size: "compact" },
  parameters: { phone: true },
};

/** The large size at a phone's width turns compact by itself, below 26rem of its own width. */
export const LargeAtPhoneWidth: Story = {
  args: AdministratorWithSsh.args,
  parameters: { phone: true },
};

/** In the add form before a name: the plate dashed, the name in the placeholder ink, nothing yet. */
export const NewPersonBeforeAName: Story = {
  args: {
    person: { name: "Their name", initials: "", state: "new" },
    routes: [],
  },
};

/** Long names are cut in the drawing; the page's words say them in full. Markup stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    person: { name: "<b>margaret-holiday</b>", initials: "<b" },
    routes: [
      {
        id: "own",
        kind: "own",
        name: "own",
        folders: [
          {
            id: "a",
            name: "<i>Holiday</i> photos",
            level: "rw",
          },
          { id: "b", name: "Holiday films 2019 to 2026", level: "ro" },
        ],
      },
      {
        id: "group:extended-family-and-friends",
        kind: "group",
        name: "extended-family-and-friends",
        folders: [{ id: "c", name: "Photos", level: "rw" }],
      },
    ],
  },
};

const KIDS: AccessPictureRoute = {
  id: "group:kids",
  kind: "group",
  name: "kids",
  folders: [
    { id: "Games", name: "Games", level: "ro", guests: true },
    { id: "Backups", name: "Backups", level: "ro" },
  ],
};

function Motion({ pending }: { pending: boolean }) {
  const [kids, setKids] = React.useState(false);
  const routes = kids ? [...ALEX, { ...KIDS, pending }] : ALEX;
  return (
    <div className="flex w-full flex-col gap-4">
      <AccessPicture
        person={{ name: "alex", initials: "al" }}
        routes={routes}
        words={WORDS}
        routesRead
      />
      <label className="flex items-center gap-2">
        <Switch checked={kids} onCheckedChange={setKids} />
        In kids
      </label>
    </div>
  );
}

/**
 * The motion: switching a group on fans its route out, the line drawn along its length and its
 * folders following along it, as the add form shows it (nothing saved to compare with). Under reduced
 * motion they crossfade.
 */
export const MotionAGroupSwitchedOn: Story = {
  render: () => <Motion pending={false} />,
};

/** The same on a person's page, where the new route is a change not saved: dashed, growing from its start. */
export const MotionAGroupSwitchedOnNotSaved: Story = {
  render: () => <Motion pending />,
};

// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Phone } from "../../fixtures/story-frames";
import { Button } from "../button/button";
import { panelClass } from "../panel/panel-class";
import {
  GroupPicture,
  type GroupPictureFolder,
  type GroupPictureMember,
} from "./group-picture";

const member = (name: string, pending = false): GroupPictureMember => ({
  id: name,
  initials: Array.from(name).slice(0, 2).join(""),
  pending,
});

const FAMILY = ["alex", "sam", "robin"].map((n) => member(n));
const FAMILY_FOLDERS: readonly GroupPictureFolder[] = [
  { id: "Music", name: "Music", level: "read only" },
  { id: "Photos", name: "Photos", level: "read and change" },
];

/** On the plate it stands on in a group's page. */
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
  title: "Drawings/Group picture",
  component: GroupPicture,
  args: {
    group: { name: "family", line: "Everyone at home" },
    members: FAMILY,
    membersLabel: "3 people",
    folders: FAMILY_FOLDERS,
    noFolders: "No shared folders yet",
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
} satisfies Meta<typeof GroupPicture>;

export default meta;
type Story = StoryObj<typeof meta>;

/** family on its page: three people, two folders, each with its level. */
export const MembersAndFolders: Story = {};

/** kids: two people, Games and Music read only. */
export const AnotherGroup: Story = {
  args: {
    group: { name: "kids", line: "The children's computers" },
    members: ["sam", "jo"].map((n) => member(n)),
    membersLabel: "2 people",
    folders: [
      { id: "Games", name: "Games", level: "read and change" },
      { id: "Music", name: "Music", level: "read only" },
    ],
  },
};

/** Nobody in it, nothing opened: one dashed ring and one dashed folder. Not a fault, so no warning colour. */
export const NobodyAndNothing: Story = {
  args: {
    group: { name: "guests", line: "People who visit" },
    members: [],
    membersLabel: "Nobody yet",
    folders: [],
  },
};

/** kim added and Documents given: dashed in the pending stroke until Save. */
export const ChangesNotSaved: Story = {
  args: {
    members: [...FAMILY, member("kim", true)],
    membersLabel: "4 people",
    membersLine: "kim not saved yet",
    membersLinePending: true,
    folders: [
      {
        id: "Documents",
        name: "Documents",
        level: "read only",
        pending: true,
      },
      ...FAMILY_FOLDERS,
    ],
  },
};

/** Everyone added and every folder given: five avatars then +2, four folders then the count. */
export const MoreThanFit: Story = {
  args: {
    members: ["alex", "example-admin", "jo", "kim", "lee", "robin", "sam"].map(
      (n) => member(n),
    ),
    membersLabel: "7 people",
    folders: [
      { id: "Documents", name: "Documents", level: "read and change" },
      { id: "Films", name: "Films", level: "read only" },
      { id: "Games", name: "Games", level: "read only" },
      { id: "Music", name: "Music", level: "read only" },
      { id: "Photos", name: "Photos", level: "read and change" },
    ],
    more: "and 1 more",
  },
};

/** Add a group, as it opens: the group dashed before a name, nobody, nothing. */
export const NewGroupBeforeAName: Story = {
  args: {
    group: { name: "", state: "new", placeholder: "Its name" },
    members: [],
    membersLabel: "Nobody yet",
    folders: [],
  },
};

/** The delete dialog: the group crossed out, its folders faded, the people kept. */
export const Struck: Story = {
  args: {
    group: { name: "family", line: "Everyone at home", state: "struck" },
    membersLine: "They stay on the NAS",
  },
};

/** On a phone: below 25rem the row turns into a column, and the words keep their size. */
export const AtPhoneWidth: Story = {
  parameters: { phone: true },
};

/** Always the column, whatever the width (a narrow rail). */
export const Column: Story = {
  args: { layout: "column" },
};

/** Long names are cut in the drawing; the page's words say them in full. Markup stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    group: {
      name: "<b>extended-family-and-friends</b>",
      line: "Everyone who comes for the holidays",
    },
    folders: [
      { id: "a", name: "<i>Holiday</i> photos", level: "read only" },
      { id: "b", name: "Holiday films 2019 to 2026", level: "read and change" },
    ],
  },
};

function Motion() {
  const [members, setMembers] = React.useState<GroupPictureMember[]>([]);
  const [folders, setFolders] = React.useState<GroupPictureFolder[]>([]);
  const next = ["alex", "sam", "robin"][members.length];
  return (
    <div className="flex w-full flex-col gap-4">
      <GroupPicture
        group={{ name: "family", line: "Everyone at home" }}
        members={members}
        membersLabel={
          members.length === 0
            ? "Nobody yet"
            : `${String(members.length)} ${members.length === 1 ? "person" : "people"}`
        }
        folders={folders}
        noFolders="No shared folders yet"
      />
      <div className="flex flex-wrap gap-3">
        <Button
          variant="neutral"
          size="sm"
          disabled={next === undefined}
          onClick={() => {
            if (next !== undefined) {
              setMembers((m) => [...m, member(next)]);
            }
          }}
        >
          Add {next ?? "a person"}
        </Button>
        <Button
          variant="neutral"
          size="sm"
          disabled={folders.length > 0}
          onClick={() => {
            setFolders([...FAMILY_FOLDERS]);
          }}
        >
          Give Music and Photos
        </Button>
      </div>
    </div>
  );
}

/** The motion: the first member added and the first folders given draw their connectors along their length. */
export const MotionOnAChange: Story = {
  render: () => <Motion />,
};

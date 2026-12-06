// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Phone } from "../../fixtures/story-frames";
import { Button } from "../button/button";
import { panelClass } from "../panel/panel-class";
import { Switch } from "../switch/switch";
import {
  ReachPicture,
  type ReachPictureProps,
  type ReachPictureWay,
} from "./reach-picture";

const DATA = { name: "Data drive", line: "1.4 TiB free" };
const FAMILY = [
  { id: "alex", initials: "al" },
  { id: "sam", initials: "sa" },
  { id: "robin", initials: "ro" },
];
const SMB_ON: ReachPictureWay = { label: "Windows and Mac", state: "used" };
const SMB_OFF: ReachPictureWay = {
  label: "Windows and Mac",
  state: "notUsed",
  line: "Not shared",
};
const NFS_HOME: ReachPictureWay = {
  label: "Linux, players",
  state: "used",
  line: "192.0.2.0/24",
};
const NFS_OFF: ReachPictureWay = {
  label: "Linux, players",
  state: "notUsed",
  line: "Not shared",
};
const THREE = {
  avatars: FAMILY,
  label: "3 people",
  line: "2 change, 1 reads",
};

/** On the plate it stands on in a folder's page, so a cut's gap is the plate's ground. */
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
  title: "Drawings/Reach picture",
  component: ReachPicture,
  args: {
    storage: DATA,
    folder: { name: "Photos" },
    smb: SMB_ON,
    nfs: NFS_HOME,
    people: THREE,
  },
  decorators: [
    // A phone's width holds the plate, as a page at 390px does. The add rail has no plate: the
    // drawing stands at the rail's own width with nothing round it.
    (Story, { parameters }) =>
      parameters.rail ? (
        <div className="w-[25rem]">{Story()}</div>
      ) : parameters.phone ? (
        <Phone>
          <Plate>{Story()}</Plate>
        </Phone>
      ) : (
        <Plate>{Story()}</Plate>
      ),
  ],
} satisfies Meta<typeof ReachPicture>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Windows and Mac, and Linux computers on the home network; three people. */
export const SharedBothWays: Story = {};

/** Both ways dashed, their lines tracks only. Nobody can open it, and that is not a fault. */
export const NotSharedYet: Story = {
  args: {
    folder: { name: "Backups", line: "No computer can open it" },
    smb: SMB_OFF,
    nfs: NFS_OFF,
    people: { avatars: [], label: "Nobody" },
  },
};

/** The drive is not mounted: the line cut at the drive in the critical stroke, all after it faded. */
export const NotMounted: Story = {
  args: {
    storage: { name: "Media drive", line: "Free space unknown" },
    folder: { name: "Films" },
    nfs: NFS_OFF,
    people: { avatars: FAMILY, label: "3 people", line: "3 change" },
    folderBreak: ["Not", "mounted"],
  },
};

/**
 * The longest words either side of a cut: a long storage name with "Free space unknown" under it,
 * beside a folder no computer can open. The two columns share their baselines and keep a gutter.
 */
export const NotMountedLongStorageName: Story = {
  args: {
    storage: { name: "BTRFS on /dev/sdb1", line: "Free space unknown" },
    folder: { name: "Holiday films 2026", line: "No computer can open it" },
    smb: SMB_OFF,
    nfs: NFS_OFF,
    people: { avatars: [], label: "Nobody" },
    folderBreak: ["Not", "mounted"],
  },
};

/** The same at a phone's width, where the words stand beside the nodes. */
export const NotMountedLongStorageNameAtPhoneWidth: Story = {
  args: NotMountedLongStorageName.args,
  parameters: { phone: true },
};

/** The drive is gone: its node dashed and faint as well. */
export const DriveGone: Story = {
  args: {
    storage: { name: "Media drive", line: "Free space unknown", state: "gone" },
    folder: { name: "Films" },
    nfs: NFS_OFF,
    people: { avatars: FAMILY, label: "3 people", line: "3 change" },
    folderBreak: ["Drive", "gone"],
  },
};

/** Set up for Windows and Mac, but that sharing is off for the whole NAS: the muted cut. */
export const OffForTheWholeNas: Story = {
  args: {
    smb: {
      label: "Windows and Mac",
      state: "offForNas",
      breakWords: ["Off for the", "whole NAS"],
    },
    nfs: NFS_OFF,
  },
};

/**
 * Linux sharing set up and off for the whole NAS. In the row its words stand under its label, on the
 * outer side of the fan, so they keep clear of the folder's name; in the column beside the cut.
 */
export const LinuxOffForTheWholeNas: Story = {
  args: {
    folder: { name: "Holiday films 2026" },
    nfs: {
      label: "Linux, players",
      state: "offForNas",
      breakWords: ["Off for the", "whole NAS"],
    },
  },
};

/** Windows and Mac sharing is on and its service is not running: the critical cut. */
export const NotRunning: Story = {
  args: {
    smb: {
      label: "Windows and Mac",
      state: "notRunning",
      breakWords: ["Not", "running"],
    },
    nfs: NFS_OFF,
  },
};

/** Shared, guest access off, and nobody given access: the empty ring and the words in warning. */
export const NobodyYet: Story = {
  args: {
    folder: { name: "Scans" },
    nfs: NFS_OFF,
    people: { avatars: [], label: "Nobody yet", nobody: true },
  },
};

/** Guest access on: a choice, not a fault. The dashed ring in the warning stroke, nothing cut. */
export const GuestAccess: Story = {
  args: {
    folder: { name: "Public" },
    nfs: NFS_OFF,
    people: {
      avatars: [],
      label: "Anyone",
      line: "on your network",
      guest: true,
    },
  },
};

/** Guests and named people together. */
export const GuestsAndPeople: Story = {
  args: {
    nfs: NFS_OFF,
    people: {
      avatars: FAMILY,
      label: "3 people",
      line: "and anyone on your network",
      guest: true,
    },
  },
};

/** The Linux way saved and not applied: its lines in the pending stroke, "Not applied yet" under it. */
export const Pending: Story = {
  args: {
    nfs: { label: "Linux, players", state: "pending", line: "Not applied yet" },
  },
};

/** Access saved and not applied: the lines to the people in the pending stroke. */
export const AccessPending: Story = {
  args: {
    nfs: NFS_OFF,
    people: {
      avatars: FAMILY,
      label: "3 people",
      line: "Not applied yet",
      pending: true,
    },
  },
};

/** Long names are cut in the drawing; the page's words say them in full. Markup stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    storage: { name: "Family archive 2019 to 2026", line: "12.7 TiB free" },
    folder: { name: "<b>Holiday</b> photos and videos" },
    people: {
      avatars: [
        { id: "a", initials: "<i" },
        { id: "b", initials: "ma" },
        { id: "c", initials: "ro" },
        { id: "d", initials: "ki" },
      ],
      label: "14 people",
      line: "9 change, 5 read",
    },
  },
};

/** At a phone's width the picture is a column, so the words keep their size. */
export const AtPhoneWidth: Story = {
  parameters: { phone: true },
};

/** The column with a cut, at a phone's width. */
export const NotMountedAtPhoneWidth: Story = {
  args: NotMounted.args,
  parameters: { phone: true },
};

/** The add form's rail: one compact row, as the approved Add a shared folder prototype draws it. */
export const SmallInTheAddRail: Story = {
  args: {
    size: "small",
    storage: { name: "Data drive", line: "7.8 TiB free" },
    nfs: { label: "Linux, players", state: "notUsed" },
    people: {
      avatars: FAMILY.slice(0, 2),
      label: "2 people",
    },
  },
  decorators: [
    (Story) => <div className="w-full max-w-[25rem]">{Story()}</div>,
  ],
};

/**
 * In the add rail at a 1280px page: 25rem wide, with no plate or padding round it. The storage's name
 * is cut short to the room it has before the drawing's left edge, never past it.
 */
export const SmallAtTheRailWidth: Story = {
  args: {
    size: "small",
    storage: { name: "EXT4 on /dev/sda1", line: "7.8 GiB free" },
    folder: { name: "Its name", state: "new" },
    smb: { label: "Windows, Mac", state: "used" },
    nfs: { label: "Linux, players", state: "notUsed" },
    people: {
      avatars: [
        { id: "alex", initials: "al" },
        { id: "robin", initials: "ro" },
        { id: "sam", initials: "sa" },
      ],
      label: "3 people",
    },
    peopleRead: true,
  },
  parameters: { rail: true },
};

/** Before the form has a drive or a name: both dashed, the words in the placeholder ink. */
export const SmallBeforeAnswers: Story = {
  args: {
    size: "small",
    storage: { name: "A drive", state: "new" },
    folder: { name: "Its name", state: "new" },
    nfs: { label: "Linux, players", state: "notUsed" },
    people: { avatars: [], label: "Nobody" },
  },
  decorators: [
    (Story) => <div className="w-full max-w-[25rem]">{Story()}</div>,
  ],
};

function Motion(props: Pick<ReachPictureProps, "size">) {
  const [smb, setSmb] = React.useState(false);
  const [nfs, setNfs] = React.useState(false);
  const [people, setPeople] = React.useState(1);
  const [live, setLive] = React.useState(false);
  const avatars = FAMILY.slice(0, people);
  return (
    <div className="flex w-full flex-col gap-4">
      <ReachPicture
        {...props}
        storage={DATA}
        folder={{ name: "Photos" }}
        smb={smb ? SMB_ON : SMB_OFF}
        nfs={nfs ? NFS_HOME : NFS_OFF}
        people={{
          avatars,
          label: `${String(people)} ${people === 1 ? "person" : "people"}`,
        }}
        live={live}
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2">
          <Switch
            checked={smb}
            onCheckedChange={(on) => {
              setSmb(on);
              setLive(false);
            }}
          />
          Windows and Mac
        </label>
        <label className="flex items-center gap-2">
          <Switch
            checked={nfs}
            onCheckedChange={(on) => {
              setNfs(on);
              setLive(false);
            }}
          />
          Linux
        </label>
        <Button
          variant="neutral"
          size="sm"
          disabled={people >= 3}
          onClick={() => {
            setPeople((n) => Math.min(3, n + 1));
          }}
        >
          Give one more person access
        </Button>
        <Button
          variant="neutral"
          size="sm"
          disabled={!smb && !nfs}
          onClick={() => {
            setLive(false);
            window.requestAnimationFrame(() => {
              setLive(true);
            });
          }}
        >
          Apply the changes
        </Button>
      </div>
    </div>
  );
}

/**
 * The motion: a switch draws its lines along their length (and retracts them), a person given access
 * pops in, and "Apply the changes" runs the one light from the storage to the people. Reduced motion:
 * the lines crossfade and the light does not run.
 */
export const MotionOnAChange: Story = {
  render: () => <Motion />,
};

/** The same in the add rail's size. */
export const MotionSmall: Story = {
  render: () => <Motion size="small" />,
  decorators: [
    (Story) => <div className="w-full max-w-[25rem]">{Story()}</div>,
  ],
};

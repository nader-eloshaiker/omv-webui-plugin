// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyGhostPicture, CopyPicture } from "./copy-picture";

const photos = { kind: "folder", name: "Photos" } as const;
const backupHost = { kind: "computer", name: "backup.example.org" } as const;
const backupFolder = { kind: "folder", name: "Backup" } as const;

const meta = {
  title: "Drawings/Copy picture",
  component: CopyPicture,
  parameters: { layout: "padded" },
  args: {
    size: "large",
    from: photos,
    to: backupHost,
    state: "on",
    when: "Every Sunday at 01:00",
    nasLabel: "This NAS",
    onlyThere: { files: "kept", label: "Files only there: kept" },
    label: "Photos is copied to backup.example.org every Sunday at 01:00.",
  },
  argTypes: {
    size: { control: "inline-radio", options: ["row", "large"] },
    state: {
      control: "inline-radio",
      options: ["on", "off", "pending", "running"],
    },
  },
  decorators: [
    (Story) => (
      <div data-area="services" className="max-w-xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CopyPicture>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A job to another computer that waits for its time: nothing moves at rest. */
export const ToAnotherComputer: Story = {};

/** A run in this session: files travel along the line until it ends. Reduced motion: still. */
export const Running: Story = {
  args: { state: "running", when: "Running" },
};

/** Within this NAS, and it deletes files only at the destination: struck through, in the warning ink. */
export const DeletesThere: Story = {
  args: {
    to: backupFolder,
    when: "Every day at 03:00",
    onlyThere: { files: "deleted", label: "Files only there: deleted" },
    label:
      "Photos is copied to Backup every day at 03:00, deleting files only there.",
  },
};

/** From another computer, turned off: the line dashed. */
export const Off: Story = {
  args: {
    from: { kind: "computer", name: "backup.example.org" },
    to: { kind: "folder", name: "Music" },
    state: "off",
    when: "Only when started here",
    onlyThere: undefined,
    label: "Music is copied from backup.example.org only when started here.",
  },
};

/** Saved and not applied yet: the line in the pending stroke, its schedule in the pending ink. */
export const Pending: Story = {
  args: { state: "pending" },
};

/** The source folder cannot be reached: the line is cut at that end, and the word says why. */
export const FolderGone: Story = {
  args: {
    from: { ...photos, broken: true },
    brokenLabel: "Folder gone",
    onlyThere: undefined,
  },
};

/** A long host and a folder name that looks like markup, both as text. */
export const LongNames: Story = {
  args: {
    from: { kind: "folder", name: "<b>Family photos and videos 2009–2024</b>" },
    to: { kind: "computer", name: "offsite-backup.storage.example.org" },
    label: "Family photos are copied to offsite-backup.storage.example.org.",
  },
};

/** Narrow (a phone, a rail): the source above, the line downward, the destination below. */
export const Stacked: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-72">
        <Story />
      </div>
    ),
  ],
};

/** The list's row: the two names and the arrow only. */
export const Row: Story = {
  args: { size: "row" },
};

/** The row in each state, as the list shows them. */
export const RowStates: Story = {
  render: () => (
    <ul className="flex flex-col gap-3">
      <li>
        <CopyPicture size="row" from={photos} to={backupHost} label="On" />
      </li>
      <li>
        <CopyPicture
          size="row"
          state="running"
          from={photos}
          to={backupHost}
          label="Running"
        />
      </li>
      <li>
        <CopyPicture
          size="row"
          state="off"
          from={backupHost}
          to={{ kind: "folder", name: "Music" }}
          label="Off"
        />
      </li>
      <li>
        <CopyPicture
          size="row"
          state="pending"
          from={photos}
          to={backupFolder}
          label="Not applied yet"
        />
      </li>
      <li>
        <CopyPicture
          size="row"
          from={{ ...photos, broken: true }}
          to={backupHost}
          label="Cannot run"
        />
      </li>
    </ul>
  ),
};

/** No job yet: two folders and a still, faint line, with no words. */
export const Ghost: Story = {
  render: () => <CopyGhostPicture />,
};

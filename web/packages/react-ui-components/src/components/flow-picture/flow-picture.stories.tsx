// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Laptop, Monitor, SquareTerminal } from "lucide-react";
import { Icon } from "../icon/icon";
import { FlowPicture } from "./flow-picture";

const nas = {
  id: "nas",
  icon: <Icon name="nas" size={24} />,
  name: "nas",
  current: true,
};

const meta = {
  title: "Drawings/Flow picture",
  component: FlowPicture,
  parameters: { layout: "padded" },
  args: {
    label: "Your computer sends commands to nas over SSH.",
    steps: [{ id: "you", icon: <Laptop />, name: "Your computer" }, nas],
    joins: ["Commands"],
    carries: "commands",
    live: true,
  },
  argTypes: {
    carries: {
      control: "inline-radio",
      options: ["files", "commands", "data"],
    },
    live: { control: "inline-radio", options: [true, false, undefined] },
  },
  decorators: [
    (Story) => (
      <div data-area="services" className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FlowPicture>;
export default meta;
type Story = StoryObj<typeof meta>;

/** SSH is on: prompts travel from the computer to the NAS, and both port lights flicker. */
export const Live: Story = {};

/** SMB is on: documents go to and from the NAS on two close lanes, one each way. */
export const LiveBothWays: Story = {
  args: {
    label: "Windows and Mac computers open files on nas.",
    steps: [{ id: "pc", icon: <Monitor />, name: "Windows and Mac" }, nas],
    joins: ["Files"],
    carries: "files",
    both: true,
  },
};

/** NFS is on: documents both ways between Linux computers and the NAS. */
export const LiveFiles: Story = {
  args: {
    label: "Linux computers open files on nas.",
    steps: [
      { id: "linux", icon: <SquareTerminal />, name: "Linux computers" },
      nas,
    ],
    joins: ["Files"],
    carries: "files",
    both: true,
  },
};

/** Nothing said of what passes: small squares travel along the cable. */
export const LiveData: Story = {
  args: {
    label: "Your computer sends data to nas.",
    joins: ["Data"],
    carries: "data",
  },
};

/** SSH is off: the cable lies still and faint, the lights are dark, and the word says so. */
export const Off: Story = {
  args: {
    joins: ["Off"],
    live: false,
  },
};

/** SMB is off, both ways: the same still cable, with no lanes. */
export const OffBothWays: Story = {
  args: {
    ...LiveBothWays.args,
    joins: ["Off"],
    live: false,
  },
};

/**
 * Rsync, whose copies run now and then, so its state is not known: one document travels to the NAS
 * and one back, once, as the picture arrives. The lights stay dark. Reload the story to see it again.
 */
export const Arrival: Story = {
  args: {
    label: "Copies run between another NAS and nas.",
    steps: [
      { id: "other", icon: <Icon name="nas" size={24} />, name: "Another NAS" },
      nas,
    ],
    joins: ["Files"],
    carries: "files",
    both: true,
    live: undefined,
  },
};

/** Arriving one way: one prompt travels once. */
export const ArrivalOneWay: Story = {
  args: { live: undefined },
};

/** In another area the picture takes that area's ink: here the network's. */
export const OtherArea: Story = {
  decorators: [
    (Story) => (
      <div data-area="network">
        <Story />
      </div>
    ),
  ],
};

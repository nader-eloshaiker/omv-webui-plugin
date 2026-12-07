// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Laptop, Monitor } from "lucide-react";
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

/** One way: a dash travels once from the computer to the NAS when the page opens. */
export const OneWay: Story = {};

/** Both ways: files go to and from the NAS. */
export const BothWays: Story = {
  args: {
    label: "Windows and Mac computers open files on nas.",
    steps: [{ id: "pc", icon: <Monitor />, name: "Windows and Mac" }, nas],
    joins: ["Files"],
    both: true,
  },
};

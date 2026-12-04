// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../button/button";
import { Icon } from "../icon/icon";
import { StatementRow } from "./statement-row";

const meta = {
  title: "Components/Form/Statement row",
  component: StatementRow,
} satisfies Meta<typeof StatementRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A choice of one with somewhere to go: "Change" opens the other formats. */
export const WithChange: Story = {
  args: {
    icon: <Icon name="file-system" size={20} motion="none" />,
    action: (
      <Button variant="plain" size="sm">
        Change
      </Button>
    ),
    children: (
      <>
        <strong className="font-semibold">Standard</strong>{" "}
        <span className="text-xs font-medium text-tertiary-foreground">
          EXT4
        </span>
        . Works well for almost everything.
      </>
    ),
  },
};

/** Nothing to change to: the answer is stated, with no control. */
export const Fixed: Story = {
  args: {
    icon: <Icon name="file-system" size={20} motion="none" />,
    children: (
      <>
        Combined disks use <strong className="font-semibold">BTRFS</strong>, the
        format that can spread files over several disks.
      </>
    ),
  },
};

export const LongWords: Story = {
  args: {
    icon: <Icon name="shared-folder" size={20} motion="none" />,
    action: (
      <Button variant="plain" size="sm">
        Change
      </Button>
    ),
    children: (
      <>
        Files are kept on{" "}
        <strong className="font-semibold">
          Family-archive-2026-external-enclosure
        </strong>
        , which has 7.8 GiB free of 931.5 GiB, in its folder &lt;Photos&gt;/.
      </>
    ),
  },
};

// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Phone } from "../../fixtures/story-frames";
import { ActionBar } from "./action-bar";

const meta = {
  title: "Components/Form/Action bar",
  component: ActionBar,
  args: {
    primaryLabel: "Erase sdd and add storage",
    onPrimary: () => undefined,
    cancelLabel: "Cancel",
    onCancel: () => undefined,
    shortcut: { apple: "⌘ Enter", other: "Ctrl Enter" },
  },
} satisfies Meta<typeof ActionBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The rail's last block: the primary in the accent with its shortcut, Cancel beside it. */
export const Rail: Story = {};

/** Before anything is named, the general act. */
export const NothingChosen: Story = {
  args: { primaryLabel: "Add storage" },
};

/** Several disks: the act names the loss and the outcome. */
export const SeveralDisks: Story = {
  args: { primaryLabel: "Erase 3 disks and combine" },
};

/** A second way to do the act, neutral, between the primary and Cancel. */
export const SecondWay: Story = {
  args: {
    primaryLabel: "Save and try it",
    secondaryLabel: "Save and turn on",
    onSecondary: () => undefined,
  },
};

/** Running: the spinner in the primary, both buttons unavailable, the shortcut ignored. */
export const Pending: Story = {
  args: { primaryLabel: "Saving…", pending: true },
};

/** Focused after Tab: the primary takes the shared focus ring. */
export const Focused: Story = {
  play: async ({ canvasElement }) => {
    const [primary] = within(canvasElement).getAllByRole("button", {
      name: "Erase sdd and add storage",
    });
    await userEvent.tab();
    await expect(primary).toHaveFocus();
  },
};

/** The narrow page's bar: the first sentence and Review, the buttons under them. */
export const NarrowBar: Story = {
  args: {
    placement: "bar",
    summary:
      "Erases sdd: the file system old-pc (NTFS, 8.0 GiB) and everything in it.",
    reviewLabel: "Review",
    onReview: () => undefined,
    role: "region",
    "aria-label": "Add storage",
  },
  render: (args) => (
    <Phone>
      <div className="-mx-4 border-t border-border bg-surface px-4 py-2.5 shadow-floating">
        <ActionBar {...args} />
      </div>
    </Phone>
  ),
};

/** A long act in a translation wraps rather than spilling out. */
export const LongLabel: Story = {
  args: {
    primaryLabel: "Erase nvme0n1 and add storage for Family photos and videos",
  },
  render: (args) => (
    <div className="max-w-100">
      <ActionBar {...args} />
    </div>
  ),
};

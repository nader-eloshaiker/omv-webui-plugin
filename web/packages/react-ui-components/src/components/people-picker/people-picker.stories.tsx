// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, userEvent, within } from "storybook/test";
import { Phone } from "../../fixtures/story-frames";
import type { SegmentedChoiceOption } from "../segmented-choice/segmented-choice";
import {
  PeoplePicker,
  type PeoplePickerProps,
  type PeoplePickerRow,
} from "./people-picker";

type Access = "rw" | "ro" | "none" | "blocked";

const OPTIONS: readonly SegmentedChoiceOption<Access>[] = [
  { value: "rw", label: "Read and change" },
  { value: "ro", label: "Read only" },
  { value: "none", label: "No access" },
  { value: "blocked", label: "Blocked" },
];
const NORMAL: readonly Access[] = ["rw", "ro", "none"];
const WITH_ACCESS: readonly Access[] = ["rw", "ro"];

const ROWS: readonly PeoplePickerRow<Access>[] = [
  {
    id: "group:family",
    name: "family",
    mark: { icon: "group" },
    line: "family: alex, sam, robin",
    value: "rw",
    initialValue: "rw",
  },
  {
    id: "group:guests",
    name: "guests",
    mark: { icon: "group" },
    line: "guests: kim",
    value: "none",
    initialValue: "none",
  },
  {
    id: "user:alex",
    name: "alex",
    mark: { initials: "al" },
    line: "Also gets Read and change through family",
    value: "ro",
    initialValue: "ro",
  },
  {
    id: "user:kim",
    name: "kim",
    mark: { initials: "ki" },
    line: "Visiting until March",
    value: "none",
    initialValue: "none",
  },
  {
    id: "user:robin",
    name: "robin",
    mark: { initials: "ro" },
    line: "Also gets Read and change through family",
    value: "none",
    initialValue: "none",
  },
  {
    id: "user:sam",
    name: "sam",
    mark: { initials: "sa" },
    line: "Also gets Read and change through family",
    value: "rw",
    initialValue: "rw",
  },
];

/** Holds the values, as a page would, and shows the changes against what was saved. */
function Picker({
  rows: initial = ROWS,
  ...rest
}: Partial<PeoplePickerProps<Access>>) {
  const [rows, setRows] = React.useState(initial);
  return (
    <PeoplePicker<Access>
      aria-label="People and groups"
      options={OPTIONS}
      normalValues={NORMAL}
      accessValues={WITH_ACCESS}
      rowLabel={(name) => `Access for ${name}`}
      changedLabel="Changed"
      onChange={(id, value) => {
        setRows((now) =>
          now.map((row) => (row.id === id ? { ...row, value } : row)),
        );
      }}
      {...rest}
      rows={rows}
    />
  );
}

const meta = {
  title: "Components/Form/People picker",
  component: Picker,
  decorators: [
    (Story) => <div className="w-full max-w-[44rem]">{Story()}</div>,
  ],
} satisfies Meta<typeof Picker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Groups first, each saying who is in it, then people; each row one choice of access. */
export const PeopleAndGroups: Story = {};

/** Two rows changed and not saved: the word "Changed" and the control edge. */
export const Changed: Story = {
  args: {
    rows: ROWS.map((row) =>
      row.id === "user:kim"
        ? { ...row, value: "ro" }
        : row.id === "group:guests"
          ? { ...row, value: "ro" }
          : row,
    ),
  },
};

/** A row stored as blocked offers Blocked; no other row does. */
export const BlockedRow: Story = {
  args: {
    rows: ROWS.map((row) =>
      row.id === "user:kim"
        ? {
            ...row,
            value: "blocked",
            initialValue: "blocked",
            allowedValues: ["rw", "ro", "none", "blocked"],
            line: "Blocked: kim cannot open it, even through a group",
          }
        : row,
    ),
  },
};

/** Shared, and nobody may open it: the save is refused and the list's rules are critical. */
export const Refused: Story = {
  args: {
    invalid: true,
    rows: ROWS.map((row) => ({
      ...row,
      value: "none",
      initialValue: "none",
      line: "icon" in row.mark ? row.line : "No group gives access",
    })),
  },
};

/** A save is running: every row says so and cannot be changed. */
export const Saving: Story = {
  args: {
    rows: ROWS.map((row) => ({ ...row, unavailableReason: "Saving…" })),
  },
};

/** The rows of a person's shared folders (Add a person): the shared folder icon leads each. */
export const SharedFolders: Story = {
  args: {
    "aria-label": "Shared folders",
    rows: [
      {
        id: "Photos",
        name: "Photos",
        mark: { icon: "shared-folder" },
        line: "Read and change through family",
        value: "rw",
        initialValue: "rw",
      },
      {
        id: "Music",
        name: "Music",
        mark: { icon: "shared-folder" },
        line: "The family group opens it",
        value: "ro",
        initialValue: "ro",
      },
      {
        id: "Backups",
        name: "Backups",
        mark: { icon: "shared-folder" },
        line: "No group opens it",
        value: "none",
        initialValue: "none",
      },
    ],
  },
};

/**
 * A person's access rows (redesign-users 3.3): each folder's name is a link to its page, given as an
 * address (`href`) or as the router's link element (`render`).
 */
export const NamesAsLinks: Story = {
  args: {
    "aria-label": "What alex can open",
    rowLabel: (name: string) => `What alex may do in ${name}`,
    rows: [
      {
        id: "Documents",
        name: "Documents",
        href: "#/storage/shared-folders/Documents",
        mark: { icon: "shared-folder" },
        line: "Letters and papers",
        value: "ro",
        initialValue: "ro",
      },
      {
        id: "Music",
        name: "Music",
        render: <a href="#/storage/shared-folders/Music" />,
        mark: { icon: "shared-folder" },
        line: "Read and change through family, and their own choice wins",
        value: "rw",
        initialValue: "rw",
      },
      {
        id: "Photos",
        name: "Photos",
        href: "#/storage/shared-folders/Photos",
        mark: { icon: "shared-folder" },
        line: "Also gets Read and change through family",
        value: "none",
        initialValue: "none",
      },
    ],
  },
};

/** Long names wrap and never cut short; markup in a name stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    rows: [
      {
        id: "group:long",
        name: "photographers-and-video-editors-of-the-family-archive",
        mark: { icon: "group" },
        line: "photographers-and-video-editors-of-the-family-archive: alex, sam, robin, kim, jo, maria-kristina",
        value: "rw",
        initialValue: "rw",
      },
      {
        id: "user:markup",
        name: "<img src=x onerror=alert(1)>",
        mark: { initials: "<i" },
        line: "<b>Not bold</b>",
        value: "ro",
        initialValue: "ro",
      },
    ],
  },
};

/** At a phone's width each choice moves under its name. */
export const AtPhoneWidth: Story = {
  decorators: [(Story) => <Phone>{Story()}</Phone>],
};

/** Keys 1, 2 and 3 on a focused row choose Read and change, Read only and No access. */
export const KeysOnAFocusedRow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [kim] = canvas.getAllByRole("radiogroup", { name: "Access for kim" });
    const current = within(kim as HTMLElement).getByRole("radio", {
      name: "No access",
    });
    await userEvent.click(current);
    await userEvent.keyboard("1");
    await expect(
      within(kim as HTMLElement).getByRole("radio", {
        name: "Read and change",
      }),
    ).toBeChecked();
    await userEvent.keyboard("3");
    await expect(
      within(kim as HTMLElement).getByRole("radio", { name: "No access" }),
    ).toBeChecked();
  },
};

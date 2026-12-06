// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, userEvent, within } from "storybook/test";
import { Phone } from "../../fixtures/story-frames";
import {
  SwitchPicker,
  type SwitchPickerProps,
  type SwitchPickerRow,
} from "./switch-picker";

/** The groups on alex's page: each says what it opens, and its name links to the group's page. */
const GROUPS: readonly SwitchPickerRow[] = [
  {
    id: "family",
    name: "family",
    href: "#/users/groups/family",
    mark: { icon: "group" },
    line: "Opens Photos and Music",
    checked: true,
    initialChecked: true,
  },
  {
    id: "guests",
    name: "guests",
    href: "#/users/groups/guests",
    mark: { icon: "group" },
    line: "Opens no shared folder yet",
    checked: false,
    initialChecked: false,
  },
  {
    id: "kids",
    name: "kids",
    href: "#/users/groups/kids",
    mark: { icon: "group" },
    line: "Opens Games and Music",
    checked: false,
    initialChecked: false,
  },
];

/** The people on family's page. */
const PEOPLE: readonly SwitchPickerRow[] = [
  {
    id: "alex",
    name: "alex",
    mark: { initials: "al" },
    line: "Alex at home",
    checked: true,
    initialChecked: true,
  },
  {
    id: "example-admin",
    name: "example-admin",
    nameNote: "You",
    mark: { initials: "ex" },
    checked: false,
    initialChecked: false,
  },
  {
    id: "jo",
    name: "jo",
    mark: { initials: "jo" },
    line: "Jo, visiting",
    checked: false,
    initialChecked: false,
  },
  {
    id: "robin",
    name: "robin",
    mark: { initials: "ro" },
    checked: true,
    initialChecked: true,
    unavailableReason:
      "This is robin's main group, set outside this interface.",
  },
  {
    id: "sam",
    name: "sam",
    mark: { initials: "sa" },
    line: "Sam's laptop and phone",
    checked: true,
    initialChecked: true,
  },
];

/** Holds the switches, as a page would, and shows the changes against what was saved. */
function Picker({
  rows: initial = GROUPS,
  ...rest
}: Partial<SwitchPickerProps>) {
  const [rows, setRows] = React.useState(initial);
  return (
    <SwitchPicker
      aria-label="Groups alex is in"
      switchLabel={(name) => `In ${name}`}
      changedLabel="Changed"
      onChange={(id, checked) => {
        setRows((now) =>
          now.map((row) => (row.id === id ? { ...row, checked } : row)),
        );
      }}
      {...rest}
      rows={rows}
    />
  );
}

const meta = {
  title: "Components/Form/Switch picker",
  component: Picker,
  decorators: [
    (Story) => <div className="w-full max-w-[44rem]">{Story()}</div>,
  ],
} satisfies Meta<typeof Picker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The groups on a person's page: what each opens, a link to its page, and one switch "In family". */
export const GroupsOnAPersonsPage: Story = {};

/**
 * The people on a group's page: every switch says "In family", so each is named for its person too
 * ("In family: alex"). robin's main group cannot be changed here, and says why.
 */
export const PeopleOnAGroupsPage: Story = {
  args: {
    "aria-label": "Who is in family",
    rows: PEOPLE,
    switchLabel: () => "In family",
    rowLabel: (name: string) => `In family: ${name}`,
  },
};

/** kids switched on and family off, not saved: the word "Changed" and the control edge. */
export const Changed: Story = {
  args: {
    rows: GROUPS.map((row) =>
      row.id === "kids" || row.id === "family"
        ? { ...row, checked: !row.checked }
        : row,
    ),
  },
};

/** The add form has no saved state: nothing is marked as changed, and names are text. */
export const InTheAddForm: Story = {
  args: {
    "aria-label": "Groups",
    rows: GROUPS.map(({ href: _href, initialChecked: _saved, ...row }) => ({
      ...row,
      checked: row.id === "family",
    })),
  },
};

/** A save is running: every row says so, and its switch changes nothing. */
export const Saving: Story = {
  args: {
    rows: GROUPS.map((row) => ({ ...row, unavailableReason: "Saving…" })),
  },
};

/** The choice is refused: the list's rules in the critical stroke. */
export const Refused: Story = {
  args: { invalid: true },
};

/** Long names wrap and never cut short; markup in a name stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    rows: [
      {
        id: "long",
        name: "photographers-and-video-editors-of-the-family-archive",
        href: "#/users/groups/photographers",
        mark: { icon: "group" },
        line: "Opens Photos, Films, Holiday films 2019 to 2026 and Backups",
        checked: true,
        initialChecked: true,
      },
      {
        id: "markup",
        name: "<b>not-bold</b>",
        mark: { icon: "group" },
        line: "<i>Not italic</i>",
        checked: false,
        initialChecked: false,
      },
    ],
  },
};

/** At a phone's width each switch moves under its name. */
export const AtPhoneWidth: Story = {
  args: PeopleOnAGroupsPage.args,
  decorators: [(Story) => <Phone>{Story()}</Phone>],
};

/** Pressing the words beside a switch presses it. */
export const PressTheWords: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [kids] = canvas.getAllByRole("switch", { name: "In kids" });
    await userEvent.click(canvas.getAllByText("In kids")[0] as HTMLElement);
    await expect(kids).toBeChecked();
    await expect(canvas.getAllByText("Changed")[0]).toBeVisible();
  },
};

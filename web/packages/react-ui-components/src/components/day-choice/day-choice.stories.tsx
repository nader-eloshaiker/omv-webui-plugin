// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import {
  DayChoice,
  type DayChoiceOption,
  type DayChoiceProps,
} from "./day-choice";

const WEEKDAYS: readonly DayChoiceOption[] = [
  ["Mon", "Monday"],
  ["Tue", "Tuesday"],
  ["Wed", "Wednesday"],
  ["Thu", "Thursday"],
  ["Fri", "Friday"],
  ["Sat", "Saturday"],
  ["Sun", "Sunday"],
].map(([label, name], index) => ({
  value: String(index + 1),
  label: label ?? "",
  name,
}));

const DAYS: readonly DayChoiceOption[] = Array.from(
  { length: 31 },
  (_, index) => ({ value: String(index + 1), label: String(index + 1) }),
);

const meta = {
  title: "Components/DayChoice",
  component: DayChoice,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: {
    label: "On",
    options: WEEKDAYS,
    value: "7",
    onValueChange: () => undefined,
  },
} satisfies Meta<typeof DayChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Holds its own value, so the story can be used with the mouse and the keyboard. */
function Live({
  initial,
  ...props
}: Omit<DayChoiceProps, "value" | "onValueChange"> & { initial: string }) {
  const [value, setValue] = React.useState(initial);
  return <DayChoice {...props} value={value} onValueChange={setValue} />;
}

/** The weekdays in one row, short, each named in full. */
export const Weekday: Story = {
  render: (args) => <Live {...args} initial="7" />,
};

/** The days of a month, seven to a row like a month's page, with no month named. */
export const DayOfMonth: Story = {
  args: { label: "On day", options: DAYS, value: "1" },
  render: (args) => <Live {...args} initial="1" />,
};

/** A day above 28, with the note that months without it are skipped. */
export const WithNote: Story = {
  args: {
    label: "On day",
    options: DAYS,
    value: "31",
    note: "Months without this day are skipped.",
  },
};

export const WithError: Story = {
  args: { error: "Choose a day of the week." },
};

/** Unavailable: still focusable, nothing changes. */
export const Disabled: Story = {
  args: { disabled: true },
};

// SPDX-License-Identifier: GPL-3.0-or-later
// What the picker adds on top of the switch: the words beside it name it and press it, a row label
// that tells the rows apart, the changed word as a description, an unavailable row that stays
// focusable and changes nothing, names as links, and names as text.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
  SwitchPicker,
  type SwitchPickerProps,
  type SwitchPickerRow,
} from "./switch-picker";

const ROWS: readonly SwitchPickerRow[] = [
  {
    id: "family",
    name: "family",
    href: "/users/groups/family",
    mark: { icon: "group" },
    line: "Opens Photos and Music",
    checked: true,
    initialChecked: true,
  },
  {
    id: "kids",
    name: "kids",
    mark: { icon: "group" },
    line: "Opens Games",
    checked: false,
    initialChecked: false,
  },
];

function Picker({
  onChange = () => undefined,
  rows: initial = ROWS,
  ...rest
}: Partial<SwitchPickerProps>) {
  const [rows, setRows] = React.useState(initial);
  return (
    <SwitchPicker
      aria-label="Groups alex is in"
      switchLabel={(name) => `In ${name}`}
      changedLabel="Changed"
      {...rest}
      rows={rows}
      onChange={(id, checked) => {
        onChange(id, checked);
        setRows((now) =>
          now.map((row) => (row.id === id ? { ...row, checked } : row)),
        );
      }}
    />
  );
}

describe("SwitchPicker", () => {
  it("names each switch by the words beside it, and describes it by its line", () => {
    render(<Picker />);
    expect(
      screen.getByRole("list", { name: "Groups alex is in" }),
    ).toBeInTheDocument();
    const kids = screen.getByRole("switch", { name: "In kids" });
    expect(kids).not.toBeChecked();
    expect(kids).toHaveAccessibleDescription("Opens Games");
    expect(screen.getByRole("switch", { name: "In family" })).toBeChecked();
  });

  it("presses the switch from its words, and marks the row changed", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await userEvent.click(screen.getByText("In kids"));
    expect(onChange).toHaveBeenCalledWith("kids", true);
    const kids = screen.getByRole("switch", { name: "In kids" });
    expect(kids).toBeChecked();
    expect(kids).toHaveAccessibleDescription("Opens Games Changed");
    expect(kids.closest("[data-slot=switch-picker-row]")).toHaveAttribute(
      "data-changed",
      "true",
    );
  });

  it("names the switches with the row label when it is given", () => {
    render(
      <Picker
        switchLabel={() => "In family"}
        rowLabel={(name) => `In family: ${name}`}
      />,
    );
    expect(
      screen.getByRole("switch", { name: "In family: kids" }),
    ).toBeInTheDocument();
  });

  it("keeps an unavailable switch focusable, says why, and changes nothing", async () => {
    const onChange = vi.fn();
    render(
      <Picker
        onChange={onChange}
        rows={[
          {
            ...ROWS[1],
            unavailableReason: "This is alex's main group.",
          } as SwitchPickerRow,
        ]}
      />,
    );
    const kids = screen.getByRole("switch", { name: "In kids" });
    expect(kids).toHaveAttribute("aria-disabled", "true");
    expect(kids).toHaveAccessibleDescription(
      "Opens Games This is alex's main group.",
    );
    await userEvent.click(kids);
    expect(onChange).not.toHaveBeenCalled();
    expect(kids).not.toBeChecked();
    expect(kids).toHaveAttribute("tabindex", "0");
  });

  it("makes a name a link with `href` or the router's element, and leaves it text without", () => {
    render(
      <Picker
        rows={[
          ROWS[0] as SwitchPickerRow,
          {
            ...(ROWS[1] as SwitchPickerRow),
            render: <a href="/users/groups/kids" data-router="yes" />,
          },
          {
            id: "guests",
            name: "guests",
            mark: { icon: "group" },
            checked: false,
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "family" })).toHaveAttribute(
      "href",
      "/users/groups/family",
    );
    expect(screen.getByRole("link", { name: "kids" })).toHaveAttribute(
      "data-router",
      "yes",
    );
    expect(screen.queryByRole("link", { name: "guests" })).toBeNull();
  });

  it("renders names and lines as text, never as markup", () => {
    const { container } = render(
      <Picker
        rows={[
          {
            id: "x",
            name: "<b>x</b>",
            line: "<i>y</i>",
            mark: { initials: "<i" },
            checked: false,
          },
        ]}
      />,
    );
    expect(container.querySelector("b, i")).toBeNull();
    expect(screen.getByText("<b>x</b>")).toBeInTheDocument();
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// What the picker adds on top of the segmented choice: the keys 1, 2 and 3 on a focused row, Blocked
// offered only where it is stored, the changed word as a description, unavailable rows, and names as
// text.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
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

const ROWS: readonly PeoplePickerRow<Access>[] = [
  {
    id: "group:family",
    name: "family",
    mark: { icon: "group" },
    line: "family: alex, sam",
    value: "rw",
    initialValue: "rw",
  },
  {
    id: "user:alex",
    name: "alex",
    mark: { initials: "al" },
    value: "none",
    initialValue: "none",
  },
  {
    id: "user:kim",
    name: "kim",
    mark: { initials: "ki" },
    value: "blocked",
    initialValue: "blocked",
    allowedValues: ["rw", "ro", "none", "blocked"],
  },
];

function Picker({
  onChange = () => undefined,
  rows: initial = ROWS,
  ...rest
}: Partial<PeoplePickerProps<Access>>) {
  const [rows, setRows] = React.useState(initial);
  return (
    <PeoplePicker<Access>
      aria-label="People and groups"
      options={OPTIONS}
      normalValues={["rw", "ro", "none"]}
      rowLabel={(name) => `Access for ${name}`}
      changedLabel="Changed"
      {...rest}
      rows={rows}
      onChange={(id, value) => {
        setRows((now) =>
          now.map((row) => (row.id === id ? { ...row, value } : row)),
        );
        onChange(id, value);
      }}
    />
  );
}

const group = (name: string) =>
  screen.getByRole("radiogroup", { name: `Access for ${name}` });

describe("PeoplePicker", () => {
  it("is a named list with one named choice per row, its line as the description", () => {
    render(<Picker />);
    const list = screen.getByRole("list", { name: "People and groups" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(group("family")).toHaveAccessibleDescription("family: alex, sam");
    expect(group("alex")).toHaveAttribute("aria-keyshortcuts", "1 2 3");
  });

  it("offers Blocked only on the row that holds it", () => {
    render(<Picker />);
    expect(
      within(group("alex")).queryByRole("radio", { name: "Blocked" }),
    ).toBeNull();
    expect(
      within(group("kim")).getByRole("radio", { name: "Blocked" }),
    ).toBeChecked();
  });

  it("sets a row with 1, 2 and 3 while its choice has focus", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    await user.click(
      within(group("alex")).getByRole("radio", { name: "No access" }),
    );
    await user.keyboard("1");
    expect(onChange).toHaveBeenLastCalledWith("user:alex", "rw");
    await user.keyboard("2");
    expect(onChange).toHaveBeenLastCalledWith("user:alex", "ro");
    expect(
      within(group("alex")).getByRole("radio", { name: "Read only" }),
    ).toBeChecked();
    await user.keyboard("3");
    expect(onChange).toHaveBeenLastCalledWith("user:alex", "none");
    onChange.mockClear();
    await user.keyboard("{Control>}1{/Control}4");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("marks a changed row with the word, as the choice's description", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(
      within(group("alex")).getByRole("radio", { name: "Read only" }),
    );
    const row = group("alex").closest("li");
    expect(row).toHaveAttribute("data-changed");
    expect(group("alex")).toHaveAccessibleDescription("Changed");
    expect(group("family").closest("li")).not.toHaveAttribute("data-changed");
  });

  it("keeps an unavailable row from changing, by click or key, and says why", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Picker
        onChange={onChange}
        rows={ROWS.map((row) => ({ ...row, unavailableReason: "Saving…" }))}
      />,
    );
    expect(screen.getAllByText("Saving…")).toHaveLength(3);
    for (const radio of within(group("alex")).getAllByRole("radio")) {
      expect(radio).toHaveAttribute("data-disabled");
    }
    await user.click(
      within(group("alex")).getByRole("radio", { name: "Read only" }),
    );
    await user.keyboard("1");
    expect(onChange).not.toHaveBeenCalled();
    expect(group("alex")).not.toHaveAttribute("aria-keyshortcuts");
  });

  it("shows names and lines as text", () => {
    const { container } = render(
      <Picker
        rows={[
          {
            id: "x",
            name: "<img src=x onerror=alert(1)>",
            mark: { initials: "<i" },
            line: "<b>Not bold</b>",
            value: "ro",
          },
        ]}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
  });

  it("makes a name a link with `href` or the router's element, and leaves it text without", () => {
    render(
      <Picker
        rows={[
          {
            ...(ROWS[0] as PeoplePickerRow<Access>),
            href: "/users/groups/family",
          },
          {
            ...(ROWS[1] as PeoplePickerRow<Access>),
            render: <a href="/users/alex" data-router="yes" />,
          },
          ROWS[2] as PeoplePickerRow<Access>,
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "family" })).toHaveAttribute(
      "href",
      "/users/groups/family",
    );
    const alex = screen.getByRole("link", { name: "alex" });
    expect(alex).toHaveAttribute("href", "/users/alex");
    expect(alex).toHaveAttribute("data-router", "yes");
    // The name is the row's link: the whole row opens it (RowLink).
    expect(alex).toHaveAttribute("data-slot", "row-link");
    expect(alex).toHaveAttribute("data-name-slot", "people-picker-name");
    expect(alex.closest("li")).toHaveAttribute("data-row");
    expect(screen.queryByRole("link", { name: "kim" })).toBeNull();
    expect(screen.getByText("kim")).toHaveAttribute(
      "data-slot",
      "people-picker-name",
    );
  });

  it("marks the list when the save is refused", () => {
    render(<Picker invalid />);
    expect(
      screen.getByRole("list", { name: "People and groups" }),
    ).toHaveAttribute("data-invalid");
  });
});

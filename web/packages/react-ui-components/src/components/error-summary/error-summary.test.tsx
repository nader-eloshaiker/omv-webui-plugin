// SPDX-License-Identifier: GPL-3.0-or-later
// The error summary as a person meets it (rethink 3.8): it takes focus once per press of the
// primary, and each problem is a link that moves focus to its field.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ErrorSummary } from "./error-summary";

function Page({
  attempt,
  onGo,
}: {
  attempt: number;
  onGo?: (id: string) => void;
}) {
  return (
    <>
      <ErrorSummary
        title="There are 2 things to fix."
        attempt={attempt}
        onGo={onGo}
        problems={[
          { id: "name", message: "Give it a name.", fieldId: "name-field" },
          { id: "disk", message: "Choose a disk.", fieldId: "disk-field" },
        ]}
      />
      <label>
        Name
        <input id="name-field" />
      </label>
      <label>
        Disk
        <input id="disk-field" type="checkbox" />
      </label>
    </>
  );
}

describe("the error summary", () => {
  it("shows nothing before the first press", () => {
    render(<Page attempt={0} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("takes focus and is announced when a press finds problems", () => {
    render(<Page attempt={1} />);
    const summary = screen.getByRole("alert");
    expect(summary).toHaveFocus();
    expect(summary).toHaveTextContent("There are 2 things to fix.");
  });

  it("takes focus again on the next press", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Page attempt={1} />);
    await user.click(screen.getByRole("textbox", { name: "Name" }));
    rerender(<Page attempt={2} />);
    expect(screen.getByRole("alert")).toHaveFocus();
  });

  it("moves focus to the field a link names", async () => {
    const user = userEvent.setup();
    render(<Page attempt={1} />);
    await user.click(screen.getByRole("button", { name: "Choose a disk." }));
    expect(screen.getByRole("checkbox", { name: "Disk" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Give it a name." }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  });

  it("hands the problem to onGo when the page moves focus itself", async () => {
    const user = userEvent.setup();
    const onGo = vi.fn();
    render(<Page attempt={1} onGo={onGo} />);
    await user.click(screen.getByRole("button", { name: "Choose a disk." }));
    expect(onGo).toHaveBeenCalledWith("disk");
  });
});

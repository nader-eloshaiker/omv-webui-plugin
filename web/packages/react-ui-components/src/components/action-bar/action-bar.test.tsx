// SPDX-License-Identifier: GPL-3.0-or-later
// The action bar as a person meets it inside a form (rethink 3.7, 3.10): Ctrl Enter or Cmd Enter
// from anywhere in the form presses the primary, as a click does, and not while the act is running.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FormLayout } from "../form-layout/form-layout";
import { ActionBar } from "./action-bar";

const shortcut = { apple: "⌘ Enter", other: "Ctrl Enter" };

function Form({
  onPrimary,
  pending = false,
  wide = true,
}: {
  onPrimary: () => void;
  pending?: boolean;
  wide?: boolean;
}) {
  const bar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel="Erase sdd and add storage"
      onPrimary={onPrimary}
      cancelLabel="Cancel"
      onCancel={vi.fn()}
      shortcut={shortcut}
      pending={pending}
      summary="Erases sdd: the file system old-pc (NTFS, 8.0 GiB)."
      reviewLabel="Review"
      onReview={vi.fn()}
    />
  );
  return (
    <FormLayout
      wide={wide}
      railLabel="What this does"
      questions={
        <label>
          Tags
          <input />
        </label>
      }
      rail={wide ? bar("rail") : <p>The summary.</p>}
      bar={wide ? undefined : bar("bar")}
    />
  );
}

describe("the action bar in a form", () => {
  it("names the primary by its words and shows the shortcut beside them", () => {
    render(<Form onPrimary={vi.fn()} />);
    const primary = screen.getByRole("button", {
      name: "Erase sdd and add storage",
    });
    expect(primary).toHaveTextContent("Ctrl Enter");
    expect(primary).toHaveAttribute(
      "aria-keyshortcuts",
      "Control+Enter Meta+Enter",
    );
  });

  it("presses the primary on Ctrl Enter from a field in the questions", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    render(<Form onPrimary={onPrimary} />);
    await user.click(screen.getByRole("textbox", { name: "Tags" }));
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(onPrimary).toHaveBeenCalledTimes(1);
  });

  it("presses it on Cmd Enter too, and from the narrow bar", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    render(<Form onPrimary={onPrimary} wide={false} />);
    await user.click(screen.getByRole("textbox", { name: "Tags" }));
    await user.keyboard("{Meta>}{Enter}{/Meta}");
    expect(onPrimary).toHaveBeenCalledTimes(1);
  });

  it("leaves Enter alone", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    render(<Form onPrimary={onPrimary} />);
    await user.click(screen.getByRole("textbox", { name: "Tags" }));
    await user.keyboard("{Enter}");
    expect(onPrimary).not.toHaveBeenCalled();
  });

  it("ignores the shortcut and both buttons while the act is running", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    render(<Form onPrimary={onPrimary} pending />);
    await user.click(screen.getByRole("textbox", { name: "Tags" }));
    await user.keyboard("{Control>}{Enter}{/Control}");
    const primary = screen.getByRole("button", {
      name: "Erase sdd and add storage",
    });
    expect(primary).toHaveAttribute("aria-busy", "true");
    await user.click(primary);
    expect(onPrimary).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("shows the first sentence and Review in the narrow bar", () => {
    render(<Form onPrimary={vi.fn()} wide={false} />);
    expect(
      screen.getByText("Erases sdd: the file system old-pc (NTFS, 8.0 GiB)."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Review" })).toBeVisible();
  });

  it("offers a second way beside the primary, which the shortcut does not press", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    const onSecondary = vi.fn();
    render(
      <FormLayout
        wide
        railLabel="What this does"
        questions={
          <label>
            Tags
            <input />
          </label>
        }
        rail={
          <ActionBar
            primaryLabel="Save and try it"
            onPrimary={onPrimary}
            secondaryLabel="Save and turn on"
            onSecondary={onSecondary}
            cancelLabel="Cancel"
            onCancel={vi.fn()}
          />
        }
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save and turn on" }));
    expect(onSecondary).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("textbox", { name: "Tags" }));
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(onPrimary).toHaveBeenCalledOnce();
    expect(onSecondary).toHaveBeenCalledOnce();
  });
});

// SPDX-License-Identifier: GPL-3.0-or-later
// More options as a person meets it (rethink 3.5): named for what is inside, saying when it hides a
// change, and the count moving only when it changes.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { MoreOptions } from "./more-options";

function Options({ initial = 0 }: { initial?: number }) {
  const [tags, setTags] = React.useState(initial > 0 ? "Media" : "");
  const changed = tags ? 1 : 0;
  return (
    <MoreOptions
      label="More options: tags, warning level"
      changed={changed}
      changedLabel={`, ${String(changed)} changed`}
    >
      <label>
        Tags
        <input
          value={tags}
          onChange={(event) => {
            setTags(event.target.value);
          }}
        />
      </label>
    </MoreOptions>
  );
}

describe("more options", () => {
  it("is named for what is inside and says nothing changed when nothing has", () => {
    render(<Options />);
    expect(
      screen.getByRole("button", { name: "More options: tags, warning level" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("says 1 changed when it hides a change", () => {
    render(<Options initial={1} />);
    const trigger = screen.getByRole("button", {
      name: "More options: tags, warning level, 1 changed",
    });
    // The count the page opened with is simply there: it does not glide in.
    const count = trigger.querySelector("[data-slot=more-options-count]");
    expect(count).toHaveTextContent("1");
    expect(count).not.toHaveAttribute("data-arrived");
  });

  it("opens, and counts the change as it is made", async () => {
    const user = userEvent.setup();
    render(<Options />);
    await user.click(
      screen.getByRole("button", { name: "More options: tags, warning level" }),
    );
    await user.type(screen.getByRole("textbox", { name: "Tags" }), "Media");
    const trigger = screen.getByRole("button", {
      name: "More options: tags, warning level, 1 changed",
    });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      trigger.querySelector("[data-slot=more-options-count]"),
    ).toHaveAttribute("data-arrived");
  });
});

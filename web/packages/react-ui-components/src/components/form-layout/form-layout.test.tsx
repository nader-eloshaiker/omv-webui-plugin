// SPDX-License-Identifier: GPL-3.0-or-later
// The form's page (rethink 3.1, 3.7, 3.9): the rail is a named region; the narrow bar exists only
// under the rail's width; while the run goes on, the questions are read-only.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormLayout } from "./form-layout";

function Layout({ wide, busy = false }: { wide: boolean; busy?: boolean }) {
  return (
    <FormLayout
      wide={wide}
      busy={busy}
      railLabel="What this does"
      questions={
        <label>
          Tags
          <input />
        </label>
      }
      rail={<p>Makes new storage with about 7.8 GiB for shared folders.</p>}
      bar={<p>The bar.</p>}
    />
  );
}

describe("the form layout", () => {
  it("names the rail and keeps the bar for a narrow page", () => {
    const { rerender } = render(<Layout wide />);
    expect(
      screen.getByRole("complementary", { name: "What this does" }),
    ).toHaveTextContent("Makes new storage");
    expect(screen.queryByText("The bar.")).toBeNull();
    rerender(<Layout wide={false} />);
    expect(screen.getByText("The bar.")).toBeInTheDocument();
  });

  it("makes the questions read-only while running", () => {
    const { container } = render(<Layout wide busy />);
    const questions = container.querySelector(
      "[data-slot=form-layout-questions]",
    );
    expect(questions).toHaveAttribute("inert");
  });
});

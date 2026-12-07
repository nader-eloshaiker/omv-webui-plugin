// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlowPicture } from "./flow-picture";

const steps = [
  { id: "pc", icon: <svg />, name: "Your computer" },
  { id: "nas", icon: <svg />, name: "nas", current: true },
];

function travel(container: HTMLElement) {
  return [...container.querySelectorAll('[data-part="travel"]')];
}

describe("FlowPicture", () => {
  it("is one image named by its sentence", () => {
    render(
      <FlowPicture
        steps={steps}
        joins={["Files"]}
        label="Your computer sends files to nas."
      />,
    );
    expect(
      screen.getByRole("img", { name: "Your computer sends files to nas." }),
    ).toBeInTheDocument();
  });

  it("with no state, sends one dash along each join as it arrives", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both />,
    );
    const lines = travel(container);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toHaveClass("travel-dash");
    }
  });

  it("live, flows along the line without end, both ways when the work goes both ways", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both live />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-live",
      "true",
    );
    const lines = travel(container);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toHaveClass("flow-dash");
    }
  });

  it("off, draws the line still, with no dash on it", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both live={false} />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-live",
      "false",
    );
    expect(travel(container)).toHaveLength(0);
  });
});

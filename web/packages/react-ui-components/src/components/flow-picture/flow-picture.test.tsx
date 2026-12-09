// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlowPicture } from "./flow-picture";

const steps = [
  { id: "pc", icon: <svg />, name: "Your computer" },
  { id: "nas", icon: <svg />, name: "nas", current: true },
];

function parts(container: HTMLElement, part: string) {
  return [...container.querySelectorAll(`[data-part="${part}"]`)];
}

function packets(container: HTMLElement, way: "there" | "back") {
  return [
    ...container.querySelectorAll(
      `[data-part="lane"][data-way="${way}"] [data-part="packet"]`,
    ),
  ];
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

  it("joins the things with a cable that goes into a plug at each end, each with its port light", () => {
    const { container } = render(
      <FlowPicture steps={steps} joins={["Files"]} label="Files" />,
    );
    expect(parts(container, "cable")).toHaveLength(1);
    expect(
      parts(container, "plug").map((p) => p.getAttribute("data-end")),
    ).toEqual(["start", "end"]);
    expect(
      parts(container, "light").map((l) => l.getAttribute("data-end")),
    ).toEqual(["start", "end"]);
    expect(screen.getByText("Files")).toHaveAttribute("data-part", "what");
  });

  it("stands the things on the page with no tile, the current one in the area's ink", () => {
    const { container } = render(<FlowPicture steps={steps} label="Files" />);
    const [pc, nas] = parts(container, "device");
    expect(nas).toHaveClass("text-area");
    expect(nas).toHaveAttribute("data-current", "true");
    expect(pc).toHaveClass("text-muted-foreground");
    for (const device of [pc, nas]) {
      expect(device?.className).not.toMatch(/\bbg-|\bborder\b|rounded/);
    }
    expect(parts(container, "tile")).toHaveLength(0);
  });

  it("with no state, sends one packet each way once as it arrives, with the lights dark", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both />,
    );
    expect(container.querySelector("figure")).not.toHaveAttribute("data-live");
    expect(packets(container, "there")).toHaveLength(1);
    expect(packets(container, "back")).toHaveLength(1);
    for (const light of parts(container, "light")) {
      expect(light).toHaveClass("bg-art-faint");
    }
  });

  it("live one way, sends a few packets along the cable, with the lights in the area's ink", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Commands" live />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-live",
      "true",
    );
    expect(packets(container, "there")).toHaveLength(3);
    expect(packets(container, "back")).toHaveLength(0);
    for (const light of parts(container, "light")) {
      expect(light).toHaveClass("bg-area");
    }
    expect(parts(container, "link")[0]).toHaveClass("text-art-line");
  });

  it("live both ways, sends packets each way on its own lane", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both live />,
    );
    expect(packets(container, "there")).toHaveLength(2);
    expect(packets(container, "back")).toHaveLength(2);
  });

  it("off, lays the cable still and faint, with the lights dark and nothing on it", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Files" both live={false} />,
    );
    expect(container.querySelector("figure")).toHaveAttribute(
      "data-live",
      "false",
    );
    expect(parts(container, "packet")).toHaveLength(0);
    expect(parts(container, "link")[0]).toHaveClass("text-art-faint");
    for (const light of parts(container, "light")) {
      expect(light).toHaveClass("bg-art-faint");
    }
  });

  it("draws what passes: a document for files, a prompt for commands, a square by default", () => {
    const shape = (carries?: "files" | "commands" | "data") => {
      const { container, unmount } = render(
        <FlowPicture steps={steps} label="Work" live carries={carries} />,
      );
      const figure = container.querySelector("figure");
      const glyph = container.querySelector('[data-part="packet"] svg');
      const result = {
        carries: figure?.getAttribute("data-carries"),
        rect: glyph?.querySelectorAll("rect").length,
        paths: glyph?.querySelectorAll("path").length,
        filled: glyph?.querySelector("path")?.getAttribute("fill"),
      };
      unmount();
      return result;
    };
    expect(shape()).toEqual({
      carries: "data",
      rect: 1,
      paths: 0,
      filled: undefined,
    });
    expect(shape("files")).toEqual({
      carries: "files",
      rect: 0,
      paths: 2,
      filled: "currentColor",
    });
    expect(shape("commands")).toEqual({
      carries: "commands",
      rect: 0,
      paths: 1,
      filled: "none",
    });
  });

  it("points the prompt the way it goes: back along the lower lane", () => {
    const { container } = render(
      <FlowPicture steps={steps} label="Work" live both carries="commands" />,
    );
    const there = container.querySelector(
      '[data-way="there"] [data-part="packet"] path',
    );
    const back = container.querySelector(
      '[data-way="back"] [data-part="packet"] path',
    );
    expect(there).not.toHaveAttribute("transform");
    expect(back).toHaveAttribute("transform", "matrix(-1 0 0 1 10 0)");
  });
});

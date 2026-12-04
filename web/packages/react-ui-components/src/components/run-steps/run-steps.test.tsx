// SPDX-License-Identifier: GPL-3.0-or-later
// The run's steps (rethink 3.9): each state has its word, the step in progress is the current one,
// and where the run is is announced politely. No step numbers.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RunSteps, type RunStep } from "./run-steps";

const WORDS = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
} as const;

const STEPS: readonly RunStep[] = [
  { id: "erase", label: "Erasing sdd", state: "done" },
  { id: "format", label: "Making the file system", state: "running" },
  { id: "mount", label: "Mounting it", state: "waiting" },
];

describe("the run's steps", () => {
  it("says each state in words, marks the step in progress and announces it", () => {
    render(<RunSteps aria-label="Steps" steps={STEPS} stateWords={WORDS} />);
    const list = screen.getByRole("list", { name: "Steps" });
    const [erase, format, mount] = within(list).getAllByRole("listitem");
    expect(erase).toHaveTextContent("Erasing sddDone");
    expect(format).toHaveTextContent("Making the file systemRunning");
    expect(format).toHaveAttribute("aria-current", "step");
    expect(mount).toHaveTextContent("Mounting itWaiting");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Making the file system: Running",
    );
    expect(list).not.toHaveTextContent(/\b[123]\./u);
  });

  it("marks the step in progress with the accent ring by default", () => {
    const { container } = render(
      <RunSteps aria-label="Steps" steps={STEPS} stateWords={WORDS} />,
    );
    const ring = container.querySelector(
      "[data-state=running] [data-part=ring]",
    );
    expect(ring?.getAttribute("class")).toMatch(/\bstroke-action-stroke\b/u);
  });

  it("says where a failed run stopped", () => {
    render(
      <RunSteps
        aria-label="Steps"
        stateWords={WORDS}
        steps={[
          { id: "erase", label: "Erasing sdd", state: "done" },
          { id: "mount", label: "Mounting it", state: "failed" },
        ]}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Mounting it: Failed");
  });
});

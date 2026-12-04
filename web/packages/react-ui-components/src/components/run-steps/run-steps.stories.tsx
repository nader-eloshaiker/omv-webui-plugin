// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button } from "../button/button";
import { RunSteps, type RunStep, type RunStepState } from "./run-steps";

const WORDS = {
  waiting: "Waiting",
  running: "Running",
  done: "Done",
  failed: "Failed",
} as const;

const LABELS = [
  { id: "erase", label: "Erasing sdd" },
  { id: "format", label: "Making the file system" },
  { id: "save", label: "Saving the settings" },
  { id: "mount", label: "Mounting it" },
  { id: "apply", label: "Applying the changes" },
] as const;

function at(done: number, current: RunStepState): RunStep[] {
  return LABELS.map((step, i) => ({
    ...step,
    state: i < done ? "done" : i === done ? current : "waiting",
  }));
}

const meta = {
  title: "Components/Form/Run steps",
  component: RunSteps,
  args: {
    "aria-label": "Steps",
    stateWords: WORDS,
    steps: at(2, "running"),
  },
} satisfies Meta<typeof RunSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Running: the step in progress with the accent ring and its word in the accent label. */
export const Running: Story = {
  render: (args) => (
    <div className="max-w-100">
      <RunSteps {...args} />
    </div>
  ),
};

/** Before the first step starts. */
export const Waiting: Story = {
  args: { steps: at(0, "waiting") },
};

/** Every step done: OK's check on each. */
export const Done: Story = {
  args: { steps: at(LABELS.length, "done") },
};

/** Failed at the mount: the critical cross and its word; the earlier steps stay done. */
export const Failed: Story = {
  args: { steps: at(3, "failed") },
};

/** Sky's selected mark instead of the accent, where the run is not the page's one action. */
export const SelectedRing: Story = {
  args: { ring: "selected" },
};

/** The run as it goes: each step fills its ring over its expected time, then its check lands. */
export const Live: Story = {
  render: function Live(args) {
    const [done, setDone] = React.useState(0);
    React.useEffect(() => {
      if (done >= LABELS.length) {
        return;
      }
      const timer = window.setTimeout(() => {
        setDone(done + 1);
      }, 900);
      return () => {
        window.clearTimeout(timer);
      };
    }, [done]);
    return (
      <div className="flex max-w-100 flex-col gap-3">
        <RunSteps
          {...args}
          stepMs={900}
          steps={at(done, done < LABELS.length ? "running" : "done")}
        />
        <div>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              setDone(0);
            }}
          >
            Run again
          </Button>
        </div>
      </div>
    );
  },
};

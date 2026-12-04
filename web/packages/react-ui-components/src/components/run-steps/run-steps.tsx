// SPDX-License-Identifier: GPL-3.0-or-later
import { cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../../utils";

type RunStepState = "waiting" | "running" | "done" | "failed";

interface RunStep {
  /** Stable for the step: "erase", "format", "mount". */
  id: string;
  /** What the step does, as the person reads it: "Erasing sdd". */
  label: React.ReactNode;
  /** The same in plain text, for the announcement of where the run is. Defaults to `label`. */
  text?: string;
  state: RunStepState;
}

const ringClass = cva(
  "fill-none stroke-2 [stroke-dasharray:1] [stroke-dashoffset:1]",
  {
    variants: {
      // The step in progress: the accent ring for a create flow's run (redesign-add-storage 1.6, A3);
      // `selected` (Sky) where the run is not the page's one action.
      ring: {
        accent: "stroke-action-stroke",
        selected: "stroke-selected-mark",
      },
    },
    defaultVariants: { ring: "accent" },
  },
);

interface RunStepsProps extends Omit<React.ComponentProps<"ol">, "children"> {
  steps: readonly RunStep[];
  /** Each state's word, said beside its step: Waiting, Running, Done, Failed. */
  stateWords: Readonly<Record<RunStepState, string>>;
  /** Names the list: "Steps". */
  "aria-label": string;
  /** About how long a step takes, in milliseconds: the running ring fills over it. */
  stepMs?: number;
  /** The step in progress in the accent (the default) or in Sky's selected mark. */
  ring?: "accent" | "selected";
}

/**
 * The run, in place of the summary (rethink 3.9): a checklist, never a numbered stepper (style
 * guide 10, rule 9). A step still to come is an empty circle; the one in progress has a ring that
 * fills over its expected time, in the accent, and its word set in the accent label; a finished one
 * is OK's check, drawn as it lands; a failed one is the critical cross. Every state also has its word,
 * so none rests on colour or shape alone, and where the run is is announced politely.
 */
function RunSteps({
  steps,
  stateWords,
  stepMs = 900,
  ring = "accent",
  className,
  style,
  ...props
}: RunStepsProps) {
  const latest = steps.filter((step) => step.state !== "waiting").at(-1);
  const latestText = latest
    ? `${latest.text ?? (typeof latest.label === "string" ? latest.label : "")}: ${stateWords[latest.state]}`
    : "";
  return (
    <>
      <ol
        data-slot="run-steps"
        data-ring={ring}
        className={cn("m-0 list-none p-0", className)}
        // The step's time reaches the stylesheet as a custom property, through the CSSOM (UI-1).
        style={
          {
            ...style,
            "--step-ms": `${String(stepMs)}ms`,
          } as React.CSSProperties
        }
        {...props}
      >
        {steps.map((step) => {
          const running = step.state === "running";
          const failed = step.state === "failed";
          return (
            <li
              key={step.id}
              data-slot="run-step"
              data-state={step.state}
              aria-current={running ? "step" : undefined}
              className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 border-t border-border py-2 first:border-t-0 compact:py-1.5"
            >
              <span
                aria-hidden="true"
                className="relative grid size-8 place-items-center"
              >
                <svg
                  viewBox="0 0 32 32"
                  className="absolute inset-0 size-8 overflow-visible"
                >
                  <circle
                    cx="16"
                    cy="16"
                    r="11.5"
                    className={cn(
                      "stroke-[1.5] transition-[fill,stroke] duration-base ease-standard",
                      step.state === "done"
                        ? "fill-ok stroke-ok-stroke"
                        : failed
                          ? "fill-critical-wash stroke-critical-stroke"
                          : "fill-none stroke-border-control",
                    )}
                  />
                  <circle
                    data-part="ring"
                    cx="16"
                    cy="16"
                    r="15"
                    pathLength={1}
                    strokeLinecap="round"
                    className={ringClass({ ring })}
                  />
                  {step.state === "done" ? (
                    <path
                      data-part="check"
                      d="m11 16.5 3.5 3.5 6.5-7.5"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="fill-none stroke-ok-foreground stroke-[2.5]"
                    />
                  ) : null}
                  {failed ? (
                    <path
                      d="m12 12 8 8M20 12l-8 8"
                      strokeLinecap="round"
                      className="fill-none stroke-critical-stroke stroke-[2.5]"
                    />
                  ) : null}
                </svg>
              </span>
              <span
                className={cn(
                  "[overflow-wrap:anywhere]",
                  step.state === "waiting" && "text-muted-foreground",
                  failed && "font-medium text-critical-label",
                )}
              >
                {step.label}
              </span>
              <span
                className={cn(
                  "text-sm text-muted-foreground",
                  running &&
                    (ring === "accent"
                      ? "font-medium text-action-label"
                      : "font-medium text-foreground"),
                  failed && "font-medium text-critical-label",
                )}
              >
                {stateWords[step.state]}
              </span>
            </li>
          );
        })}
      </ol>
      {/* Where the run is, announced politely; beside the list, since a list holds only its items. */}
      <p className="sr-only" role="status">
        {latestText}
      </p>
    </>
  );
}

export { RunSteps };
export type { RunStep, RunStepsProps, RunStepState };

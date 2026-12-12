// SPDX-License-Identifier: GPL-3.0-or-later
// The one save of a service page (docs/design/redesign-services.md 2.4), as a folder's page saves
// (useFolderSaveFlow), for the SMB, NFS, rsync server and SSH pages: the page's own checks first, then
// its writes in a fixed order, each a line in the save bar while it runs. Each write is the page's
// read-change-write (services 0.11). A failure stops there: the lines before it say Saved, the server's
// message shows, and "Try again" plans again from what is still to save, so it starts at the write
// that failed (the page takes a written part out of its draft when that write succeeds). A write may
// refuse before it sends anything (the NAS's name read again is too long): that shows as a problem.
// No confirmation; nothing retries by itself (UI-14); every write is x-omv-dirty, so the band follows
// centrally.
import type { RunStepState } from "@atrium-ui/react-ui-components";
import { useState, type ReactNode } from "react";

/** A write of the page, with its line in the bar ("Save the SMB settings"). */
export interface ServiceSaveStep {
  id: string;
  label: string;
}

/** A problem that stops the save, with where it is on the page (the summary's link). */
export interface ServiceSaveProblem {
  id: string;
  message: ReactNode;
  fieldId?: string;
}

export type ServiceSaveFlow =
  | { kind: "idle" }
  /** Found by the page's checks or by a write before it sent anything; `attempt` counts presses. */
  | { kind: "problems"; problems: ServiceSaveProblem[]; attempt: number }
  | { kind: "running"; steps: ServiceSaveStep[]; status: RunStepState[] }
  | {
      kind: "failed";
      steps: ServiceSaveStep[];
      status: RunStepState[];
      failedAt: number;
      error: unknown;
    };

/** Thrown by a write that found, before it sent anything, a reason not to. */
export class ServiceSaveRefused extends Error {
  readonly problem: ServiceSaveProblem;
  constructor(problem: ServiceSaveProblem) {
    super("refused");
    this.problem = problem;
  }
}

export interface ServiceSavePlan<S extends ServiceSaveStep> {
  /** The page's checks on the changes: any stops the save before a write. */
  problems: readonly ServiceSaveProblem[];
  /** The writes, in their fixed order. */
  steps: readonly S[];
  /** One write: read, change, write. Throws to stop the save there. */
  write: (step: S) => Promise<void>;
  /** Every write succeeded. */
  onSaved: () => void;
}

export function useServiceSaveFlow() {
  const [flow, setFlow] = useState<ServiceSaveFlow>({ kind: "idle" });
  const attempt = flow.kind === "problems" ? flow.attempt : 0;
  const running = flow.kind === "running";

  const save = async <S extends ServiceSaveStep>(plan: ServiceSavePlan<S>) => {
    if (running) {
      return;
    }
    if (plan.problems.length > 0) {
      setFlow({
        kind: "problems",
        problems: [...plan.problems],
        attempt: attempt + 1,
      });
      return;
    }
    const steps = [...plan.steps];
    const status: RunStepState[] = steps.map(() => "waiting");
    for (const [i, step] of steps.entries()) {
      status[i] = "running";
      setFlow({ kind: "running", steps, status: [...status] });
      try {
        await plan.write(step);
      } catch (error) {
        if (error instanceof ServiceSaveRefused) {
          setFlow({
            kind: "problems",
            problems: [error.problem],
            attempt: attempt + 1,
          });
          return;
        }
        status[i] = "failed";
        setFlow({
          kind: "failed",
          steps,
          status: [...status],
          failedAt: i,
          error,
        });
        return;
      }
      status[i] = "done";
    }
    setFlow({ kind: "idle" });
    plan.onSaved();
  };

  /** Back to rest: the reader changed something or discarded. A failure stays until saved again. */
  const reset = () => {
    setFlow((now) => (now.kind === "idle" ? now : { kind: "idle" }));
  };

  return { flow, save, reset, running };
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' scripted runs: the add form's steps and trial (services 5.6), a page's
// "Save and try it" (redesign-services 8.5) and Run now's task (services 7.3), all in local state on
// timers. Nothing is read or written (UI-4); no handle exists (UI-5). Development only (UI-11).
import { useEffect, useState } from "react";
import type { RunStep } from "../forms/parts.tsx";
import type { CopyPictureProps } from "./CopyPicture.tsx";
import {
  directionSentence,
  folderNamed,
  howWords,
  type LabJob,
  whenWords,
} from "./data.ts";

export const STEP_MS = 900;
const LINE_MS = 70;

export interface Script {
  steps: readonly { id: string; label: string }[];
  /** The step that prints the trial's output, line by line. */
  trialAt?: number;
  lines?: readonly string[];
  /** The step that fails, after printing its lines. */
  failAt?: number;
}

export type RunPhase = "idle" | "running" | "done" | "failed";

interface RunState {
  phase: RunPhase;
  /** Steps finished. */
  done: number;
  lines: readonly string[];
}

/** Where a script stands when a lab state opens on it part-way. */
export function seededRun(script: Script, phase: RunPhase, at = 0): RunState {
  if (phase === "done") {
    return {
      phase,
      done: script.steps.length,
      lines: script.lines ?? [],
    };
  }
  if (phase === "failed") {
    return {
      phase,
      done: script.failAt ?? 0,
      lines: script.lines ?? [],
    };
  }
  return { phase, done: at, lines: [] };
}

/**
 * Runs a script: each step for STEP_MS, the trial's step for as long as its lines take to print.
 * `start` begins again from the first step; `seed` opens on a state part-way, still or running.
 */
export function useRun(seed: { script: Script; state: RunState }) {
  const [run, setRun] = useState<{
    id: number;
    script: Script;
    from: number;
  } | null>(
    seed.state.phase === "running"
      ? { id: 1, script: seed.script, from: seed.state.done }
      : null,
  );
  const [state, setState] = useState<RunState>(seed.state);
  const [script, setScript] = useState<Script>(seed.script);

  useEffect(() => {
    if (run === null) {
      return;
    }
    // The script as timed events, played by one interval: the cleanup stops it.
    const events: { ms: number; fn: () => void }[] = [];
    const at = (ms: number, fn: () => void) => {
      events.push({ ms, fn });
    };
    const { steps, trialAt, lines = [], failAt } = run.script;
    let t = 0;
    for (let i = run.from; i < steps.length; i += 1) {
      const step = i;
      at(t, () => {
        setState((s) => ({ ...s, phase: "running", done: step }));
      });
      if (step === trialAt || step === failAt) {
        lines.forEach((_, j) => {
          at(t + 160 + j * LINE_MS, () => {
            setState((s) => ({ ...s, lines: lines.slice(0, j + 1) }));
          });
        });
        t += 160 + lines.length * LINE_MS + 400;
      } else {
        t += STEP_MS;
      }
      if (step === failAt) {
        at(t, () => {
          setState((s) => ({ ...s, phase: "failed", done: step }));
        });
        break;
      }
    }
    if (failAt === undefined) {
      at(t, () => {
        setState((s) => ({ ...s, phase: "done", done: steps.length }));
      });
    }
    events.sort((a, b) => a.ms - b.ms);
    const began = Date.now();
    let next = 0;
    const timer = window.setInterval(() => {
      const now = Date.now() - began;
      while (next < events.length && (events[next]?.ms ?? 0) <= now) {
        events[next]?.fn();
        next += 1;
      }
      if (next >= events.length) {
        window.clearInterval(timer);
      }
    }, 40);
    return () => {
      window.clearInterval(timer);
    };
  }, [run]);

  const steps: RunStep[] = script.steps.map((s, i) => ({
    ...s,
    state:
      i < state.done
        ? "done"
        : i === state.done
          ? state.phase === "failed"
            ? "failed"
            : state.phase === "running"
              ? "running"
              : "waiting"
          : "waiting",
  }));

  return {
    phase: state.phase,
    lines: state.lines,
    steps,
    start: (next: Script) => {
      setScript(next);
      setState({ phase: "running", done: 0, lines: [] });
      setRun((r) => ({ id: (r?.id ?? 0) + 1, script: next, from: 0 }));
    },
    reset: () => {
      setRun(null);
      setState({ phase: "idle", done: 0, lines: [] });
    },
  };
}

/**
 * Seconds since `on` turned true, counted while it is; `from` seeds a run already under way. A new
 * `runKey` starts the count again from `from`.
 */
export function useElapsed(on: boolean, from = 0, runKey = 0): number {
  const [value, setValue] = useState(from);
  const [seen, setSeen] = useState(runKey);
  if (seen !== runKey) {
    setSeen(runKey);
    setValue(from);
  }
  useEffect(() => {
    if (!on) {
      return;
    }
    const timer = window.setInterval(() => {
      setValue((v) => v + 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [on]);
  return value;
}

/** A run's output, printed a line at a time while `on`, then held. A new `runKey` prints it again. */
export function useOutput(
  lines: readonly string[],
  on: boolean,
  everyMs = 700,
  startAt = 0,
  runKey = 0,
) {
  const [count, setCount] = useState(on ? startAt : lines.length);
  const [seen, setSeen] = useState(runKey);
  if (seen !== runKey) {
    setSeen(runKey);
    setCount(startAt);
  }
  useEffect(() => {
    if (!on) {
      return;
    }
    const timer = window.setInterval(() => {
      setCount((c) => Math.min(c + 1, lines.length));
    }, everyMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [on, lines.length, everyMs]);
  return { shown: lines.slice(0, count), ended: count >= lines.length };
}

// ---- The steps of services 5.6 ------------------------------------------------------------------

export const TRY_STEPS = [
  { id: "check", label: "Check" },
  { id: "saveTrial", label: "Save the job for trial runs" },
  { id: "apply", label: "Apply" },
  { id: "trial", label: "Trial run" },
  { id: "read", label: "Read the trial" },
] as const;

export const ON_STEPS = [
  { id: "check", label: "Check" },
  { id: "save", label: "Save the job" },
  { id: "apply", label: "Apply" },
] as const;

export const TURN_ON_STEPS = [
  { id: "save", label: "Save the job" },
  { id: "apply", label: "Apply" },
] as const;

// ---- A job drawn as its picture -----------------------------------------------------------------

/** CopyPicture's props for a stored job, in a state; `deleteCount` after a trial. */
export function pictureOf(
  job: LabJob,
  over: Partial<CopyPictureProps> = {},
): CopyPictureProps {
  const side = (s: LabJob["from"]) =>
    s.kind === "folder"
      ? {
          kind: "folder" as const,
          name: s.folder,
          line: `on ${folderNamed(s.folder).drive}`,
          broken: s.broken,
        }
      : { kind: "computer" as const, name: s.host, line: s.path };
  return {
    size: "large",
    from: side(job.from),
    to: side(job.to),
    when: whenWords(job.when),
    how: howWords(job),
    state:
      job.session?.state === "running"
        ? "running"
        : job.pending
          ? "pending"
          : job.trialOnly
            ? "trial"
            : job.when.kind === "manual"
              ? "manual"
              : "on",
    deletes: job.deletes,
    removesSource: job.removesSource,
    sentence: directionSentence(job),
    ...over,
  };
}

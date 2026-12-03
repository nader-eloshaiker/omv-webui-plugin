// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add storage, redesigned (docs/design/redesign-add-storage.md 1). Development only
// (UI-11). One form for one disk or several combined: which disk (drive cards, the disk drawn as its
// kind), how several are combined (the ways with their glyphs and space), how it keeps files (a
// statement with Change), and More options for tags and the warning level. The rail draws the
// outcome and says, loss first, what pressing the button does; the button opens the erase
// confirmation, and the run follows in place. Pressing runs a simulated job: the lab never writes
// (UI-4). The safety rules of phase-5 6 and 7 are kept: the stricter list of what is offered, the
// pre-flight, the steps and their failures, and the typed device names.
import {
  Button,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  DrivePicture,
  EmptyState,
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  FormColumn,
  Icon,
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@omv-webui/react-ui-components";
import type { KeyboardEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { EraseDialog } from "./EraseDialog.tsx";
import type { FormIconName } from "./FormIcon.tsx";
import { FormIcon } from "./FormIcon.tsx";
import { listWords } from "./model.ts";
import type { DriveGroup, DriveOption, RunStep, StepState } from "./parts.tsx";
import {
  ActionBar,
  ChoiceCards,
  ConsequenceList,
  DriveCards,
  ErrorSummary,
  FormHeader,
  FormLayout,
  FormSection,
  MoreOptions,
  ReviewSheet,
  RunSteps,
  StatementRow,
  Tip,
} from "./parts.tsx";
import type { StorageState } from "./states.ts";
import { useFocusOnPhase, useWide } from "./states.ts";
import type {
  BlockedDevice,
  Format,
  Mode,
  StorageDevice,
  StorageForm,
  Way,
} from "./storageModel.ts";
import {
  BLOCKED,
  BLOCKED_ALONE,
  changedOptions,
  chosenDevices,
  combinable,
  FORMAT,
  initialStorage,
  kindWords,
  LEVELS,
  newSizeGiB,
  OFFERED,
  primaryLabel,
  size,
  storageProblems,
  storageSentences,
  storageSteps,
  usableGiB,
  WAY,
  WAYS,
  wayUnavailable,
} from "./storageModel.ts";
import { CountGlyph, StoragePicture, WayGlyph } from "./StoragePicture.tsx";

type Phase =
  "preflight" | "looking" | "nothing" | "edit" | "run" | "done" | "failed";

const STEP_MS = 900;
const FORMATS: readonly Format[] = ["ext4", "xfs", "btrfs", "f2fs"];

/** The rail's icons where they differ from the shared ones. */
const ICON_FOR = {
  made: "add-storage",
} as const satisfies Record<string, FormIconName>;

function seed(state: StorageState): {
  form: StorageForm;
  phase: Phase;
  confirm: boolean;
  formats: boolean;
  options: boolean;
  attempt: number;
} {
  const form = initialStorage(OFFERED);
  const base = {
    form,
    phase: "edit" as Phase,
    confirm: false,
    formats: false,
    options: false,
    attempt: 0,
  };
  switch (state) {
    case "one-empty":
      return { ...base, form: { ...form, one: "sdb" } };
    case "one-holds":
      return { ...base, form: { ...form, one: "sdd" } };
    case "several":
      return {
        ...base,
        form: { ...form, mode: "several", several: ["sdb", "sdc"] },
      };
    case "formats":
      return { ...base, form: { ...form, one: "sdb" }, formats: true };
    case "options":
      return {
        ...base,
        form: { ...form, one: "sdb", level: 90 },
        options: true,
      };
    case "errors":
      return { ...base, attempt: 1 };
    case "confirm-one":
      return { ...base, form: { ...form, one: "sdd" }, confirm: true };
    case "confirm-three":
      return {
        ...base,
        form: { ...form, mode: "several", several: ["sdb", "sdc", "sdd"] },
        confirm: true,
      };
    case "run":
    case "failed":
    case "done":
      return { ...base, form: { ...form, one: "sdd" }, phase: state };
    case "nothing":
    case "looking":
    case "preflight":
      return { ...base, phase: state };
    default:
      return base;
  }
}

function progress(
  steps: { id: string; label: string }[],
  done: number,
  current: StepState,
): RunStep[] {
  return steps.map((s, i) => ({
    ...s,
    state: i < done ? "done" : i === done ? current : "waiting",
  }));
}

function driveOption(device: StorageDevice): DriveOption {
  return {
    value: device.id,
    picture:
      device.kind === "raid" ? (
        <Icon name="raid-array" size={24} motion="none" />
      ) : (
        <DrivePicture kind={device.kind} size="tile" />
      ),
    size: size(device.sizeGiB),
    kind: kindWords(device.kind),
    model: device.raid
      ? `A ${device.raid.level.toLowerCase()} of ${listWords(device.raid.members)}`
      : device.model,
    device: `/dev/${device.id}`,
    serial: device.serial,
    holds: device.holds
      ? `Holds the file system ${device.holds.name} (${device.holds.type}, ${size(device.holds.sizeGiB)}), not used on this NAS.`
      : undefined,
  };
}

/** The offered devices in phase-5 6.3's groups; several disks never offer an array. */
function driveGroups(
  offered: readonly StorageDevice[],
  mode: Mode,
): DriveGroup[] {
  const pool = mode === "several" ? combinable(offered) : [...offered];
  const groups: DriveGroup[] = [
    {
      id: "empty",
      heading: "Empty",
      options: pool.filter((d) => d.group === "empty").map(driveOption),
    },
    {
      id: "raid",
      heading: "RAID arrays",
      options: pool.filter((d) => d.group === "raid").map(driveOption),
    },
    {
      id: "reuse",
      heading: "Holds something: erased if you choose it",
      options: pool.filter((d) => d.group === "reuse").map(driveOption),
    },
  ];
  return groups.filter((g) => g.options.length > 0);
}

const BLOCKED_ICON: Record<BlockedDevice["kind"], FormIconName> = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
  disk: "disk",
};

/** The disks that are not offered, each with why (phase-5 6.3), so the reader learns where one went. */
function BlockedList({
  devices,
  open,
  onOpenChange,
}: {
  devices: readonly BlockedDevice[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Disclosure open={open} onOpenChange={onOpenChange} className="lf-more">
      <DisclosureTrigger>
        Disks that cannot be used ({devices.length})
      </DisclosureTrigger>
      <DisclosurePanel>
        <ul className="lf-blocked">
          {devices.map((d) => (
            <li key={d.id} className="lf-blocked-row">
              <span className="lf-blocked-icon" aria-hidden="true">
                <FormIcon name={BLOCKED_ICON[d.kind]} size={20} />
              </span>
              <span className="lf-blocked-words">
                <span className="lf-blocked-name">
                  <code className="lf-mono">{d.id}</code>, {size(d.sizeGiB)}{" "}
                  {kindWords(d.kind)}
                </span>
                <span className="lf-blocked-reason">{d.reason}</span>
              </span>
            </li>
          ))}
        </ul>
      </DisclosurePanel>
    </Disclosure>
  );
}

export function AddStorage({
  state,
  tips,
  onNote,
  onPendingDone,
}: {
  state: StorageState;
  tips: boolean;
  onNote: (text: string) => void;
  /** The pre-flight's changes were applied or undone: the lab closes the pending band. */
  onPendingDone: () => void;
}) {
  const [initial] = useState(() => seed(state));
  const [form, setForm] = useState<StorageForm>(initial.form);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [confirm, setConfirm] = useState(initial.confirm);
  const [formatsOpen, setFormatsOpen] = useState(initial.formats);
  const [optionsOpen, setOptionsOpen] = useState(initial.options);
  const [blockedOpen, setBlockedOpen] = useState(state === "nothing");
  const [attempt, setAttempt] = useState(initial.attempt);
  const [review, setReview] = useState(false);
  const [tipShown, setTipShown] = useState(true);
  const [live, setLive] = useState(false);
  const offered = state === "nothing" ? [] : OFFERED;
  const blocked = state === "nothing" ? BLOCKED_ALONE : BLOCKED;
  const [steps, setSteps] = useState<RunStep[]>(() => {
    const all = storageSteps(initial.form, offered);
    if (state === "run") {
      return progress(all, 2, "running");
    }
    if (state === "failed") {
      return progress(
        all,
        all.findIndex((s) => s.id === "mount"),
        "failed",
      );
    }
    return progress(all, state === "done" ? all.length : 0, "waiting");
  });
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);
  const railHeadingId = useId();
  const diskErrorId = useId();
  useFocusOnPhase(
    phase === "run" || phase === "done" || phase === "failed" ? phase : "edit",
    railHeadingId,
  );

  useEffect(
    () => () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
    },
    [],
  );
  const later = (ms: number, run: () => void) => {
    timersRef.current.push(window.setTimeout(run, ms));
  };

  // The light travels once the done panel is there (7.4 "It is live").
  useEffect(() => {
    if (phase !== "done") {
      return;
    }
    const timer = window.setTimeout(() => {
      setLive(true);
    }, 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [phase]);

  const set = (patch: Partial<StorageForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const several = form.mode === "several";
  const chosen = chosenDevices(form, offered);
  const pool = combinable(offered);
  const made = newSizeGiB(form, offered);
  const problems = attempt > 0 ? storageProblems(form, offered) : [];
  const diskError = problems.find((p) => p.field === "disk")?.text;
  const sentences = storageSentences(form, offered);
  const primary = primaryLabel(form, offered);
  const busy = phase === "run" || phase === "done" || phase === "failed";

  const run = (from = 0) => {
    const all = storageSteps(form, offered);
    setPhase("run");
    setSteps(progress(all, from, "running"));
    let done = from;
    const tick = () => {
      done += 1;
      if (done >= all.length) {
        setSteps(progress(all, all.length, "done"));
        setPhase("done");
        return;
      }
      setSteps(progress(all, done, "running"));
      later(STEP_MS, tick);
    };
    later(STEP_MS, tick);
  };

  const submit = () => {
    if (busy) {
      return;
    }
    if (storageProblems(form, offered).length > 0) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const go = () => {
    disksRef.current
      ?.querySelector<HTMLInputElement>("input:not(:disabled)")
      ?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  const look = () => {
    setPhase("looking");
    later(1600, () => {
      setPhase("edit");
    });
  };

  const header = (
    <FormHeader
      parent="File systems"
      title="Add storage"
      line="Turn a disk into space for shared folders."
      icon="add-storage"
    />
  );

  // ─── Before the form: the pre-flight, and nothing to offer ────────────────────────────────
  if (phase === "preflight") {
    return (
      <>
        {header}
        <FormColumn className="lf-solo">
          <section className="lf-preflight" aria-labelledby={railHeadingId}>
            <h2 id={railHeadingId} className="lf-rail-title">
              <Icon name="apply" size={20} motion="none" />
              Some changes are not applied yet
            </h2>
            <p className="lf-line-body">
              Apply or undo them before you add storage, so that only these
              changes are applied at the end. Waiting now: Windows and Mac
              sharing, and the network settings.
            </p>
            <div className="lf-actions">
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  onPendingDone();
                  look();
                }}
              >
                Apply them now
              </Button>
              <Button
                variant="neutral"
                size="lg"
                onClick={() => {
                  onNote(
                    "Undo them would ask you to confirm what is undone, as the yellow bar does.",
                  );
                }}
              >
                Undo them
              </Button>
            </div>
          </section>
        </FormColumn>
      </>
    );
  }

  if (phase === "nothing") {
    return (
      <>
        {header}
        <FormColumn className="lf-solo">
          <EmptyState
            variant="empty"
            icon={<Icon name="disk" size={24} motion="none" />}
            title="No disk can hold new storage right now"
            action={
              <Button
                variant="primary"
                onClick={() => {
                  onNote("Look for new disks would read the disks again.");
                }}
              >
                Look for new disks
              </Button>
            }
          >
            Connect a new disk, or free one that is in use.
          </EmptyState>
          <BlockedList
            devices={blocked}
            open={blockedOpen}
            onOpenChange={setBlockedOpen}
          />
        </FormColumn>
      </>
    );
  }

  // ─── The questions ────────────────────────────────────────────────────────────────────────
  const errorSummary = (
    <ErrorSummary problems={problems} attempt={attempt} onGo={go} />
  );

  const total = chosen.reduce((sum, d) => sum + d.sizeGiB, 0);
  const wayOptions = WAYS.map((way: Way) => {
    const unavailable = wayUnavailable(way, chosen.length, pool.length);
    const usable = usableGiB(
      chosen.map((d) => d.sizeGiB),
      way,
    );
    return {
      value: way,
      title: WAY[way].title,
      term: WAY[way].term,
      line: `About ${size(usable)} to use of ${size(total)}.`,
      fact: WAY[way].loses ? undefined : WAY[way].fails,
      warn: WAY[way].loses ? WAY[way].fails : undefined,
      unavailable: unavailable ?? undefined,
      recommended: way === "raid1",
      glyph: <WayGlyph way={way} disks={chosen.length} />,
    };
  });

  const questions = (
    <div className="lf-form" inert={busy || undefined} onKeyDown={onKeyDown}>
      <a className="lf-skip" href={`#${railHeadingId}`}>
        Skip to summary
      </a>
      {wide ? null : errorSummary}
      <FormSection
        question={several ? "Which disks?" : "Which disk?"}
        flagged={Boolean(diskError)}
      >
        <ChoiceCards<Mode>
          label="How many disks"
          name="mode"
          value={form.mode}
          onChange={(mode) => {
            set({ mode });
          }}
          options={[
            {
              value: "one",
              title: "One disk",
              line: "The disk becomes one new storage.",
              glyph: <CountGlyph several={false} />,
            },
            {
              value: "several",
              title: "Several disks, combined",
              line: "They become one storage, and can keep working when one fails.",
              unavailable:
                pool.length < 2 && phase !== "looking"
                  ? "Needs 2 disks that can be used."
                  : undefined,
              glyph: <CountGlyph several />,
            },
          ]}
        />
        {phase === "looking" ? (
          <div className="lf-looking" role="status">
            <p className="lf-looking-line">
              <span className="lf-spinner" aria-hidden="true" />
              Looking for disks that can hold new storage. This reads the disks,
              which wakes any that have gone to sleep.
            </p>
            <div className="lf-drive-skeleton" aria-hidden="true">
              {["a", "b", "c"].map((row) => (
                <span key={row} className="lf-skel-row">
                  <span className="lf-skel-dot" />
                  <span className="lf-skel-pic" />
                  <span className="lf-skel-lines">
                    <span />
                    <span />
                  </span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div ref={disksRef} data-flagged={diskError ? attempt : undefined}>
            <DriveCards
              label={several ? "Disks to combine" : "Disk"}
              name={several ? "disks" : "disk"}
              multiple={several}
              groups={driveGroups(offered, form.mode)}
              value={several ? form.several : form.one ? [form.one] : []}
              flagged={Boolean(diskError)}
              errorId={diskError ? diskErrorId : undefined}
              onChange={(value) => {
                if (several) {
                  set({ several: value });
                } else {
                  set({ one: value[0] ?? null });
                }
              }}
            />
            {diskError ? (
              <p id={diskErrorId} className="lf-inline-error" key={attempt}>
                {diskError}
              </p>
            ) : null}
          </div>
        )}
        {phase === "looking" ? null : (
          <BlockedList
            devices={blocked}
            open={blockedOpen}
            onOpenChange={setBlockedOpen}
          />
        )}
      </FormSection>

      {several ? (
        <FormSection question="How should they be combined?">
          <ChoiceCards<Way>
            label="How they are combined"
            name="way"
            value={form.way}
            onChange={(way) => {
              set({ way });
            }}
            options={wayOptions}
          />
        </FormSection>
      ) : null}

      <FormSection question="How should it keep files?">
        {several ? (
          <StatementRow icon="file-system">
            Combined disks use <strong className="lf-strong">BTRFS</strong>, the
            format that can spread files over several disks.
          </StatementRow>
        ) : formatsOpen ? (
          <ChoiceCards<Format>
            label="Format"
            name="format"
            value={form.format}
            onChange={(format) => {
              set({ format });
            }}
            options={FORMATS.map((f) => ({
              value: f,
              title: FORMAT[f].title,
              term: FORMAT[f].term,
              line: FORMAT[f].line,
              recommended: f === "ext4",
            }))}
          />
        ) : (
          <StatementRow
            icon="file-system"
            fact={
              <Button
                variant="plain"
                size="sm"
                onClick={() => {
                  setFormatsOpen(true);
                }}
              >
                Change
              </Button>
            }
          >
            <strong className="lf-strong">Standard</strong>
            <span className="lf-term"> EXT4</span>. Works well for almost
            everything.
          </StatementRow>
        )}
        <MoreOptions
          what="tags, warning level"
          changed={changedOptions(form)}
          open={optionsOpen}
          onOpenChange={setOptionsOpen}
        >
          <Field>
            <FieldLabel>Tags</FieldLabel>
            <FieldControl
              width="name"
              autoComplete="off"
              dir="auto"
              placeholder="For example: Media"
              value={form.tags}
              onChange={(event) => {
                set({ tags: event.target.value });
              }}
            />
            <FieldHint>
              Words that help you recognise it, such as Media or Backups.
            </FieldHint>
          </Field>
          <LevelField
            value={form.level}
            onChange={(level) => {
              set({ level });
            }}
          />
        </MoreOptions>
      </FormSection>
    </div>
  );

  // ─── The rail ─────────────────────────────────────────────────────────────────────────────
  const picture = (
    <StoragePicture
      mode={form.mode}
      chosen={chosen}
      way={form.way}
      format={form.format}
      sizeGiB={made}
      live={live}
    />
  );
  const where = several
    ? `${String(chosen.length)} disks`
    : (chosen[0]?.id ?? "the disk");
  const rail = (
    <>
      {picture}
      {phase === "edit" || phase === "looking" ? (
        <>
          {wide ? errorSummary : null}
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            What this does
          </h2>
          <ConsequenceList sentences={sentences} iconFor={ICON_FOR} />
          {tips && tipShown ? (
            <Tip
              onDismiss={() => {
                setTipShown(false);
              }}
            >
              Press Ctrl Enter from anywhere in the form to go on.
            </Tip>
          ) : null}
          {wide ? (
            <ActionBar
              primary={primary}
              onPrimary={submit}
              onCancel={() => {
                onNote("Cancel would return to File systems.");
              }}
            />
          ) : null}
        </>
      ) : null}
      {phase === "run" ? (
        <div className="lf-runbox lf-fade">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            {several ? `Combining ${where}` : `Adding storage on ${where}`}
          </h2>
          <RunSteps steps={steps} stepMs={STEP_MS} accent />
          <p className="lf-secondary">
            You can leave this page; the work carries on.
          </p>
        </div>
      ) : null}
      {phase === "failed" ? (
        <div className="lf-failed lf-fade">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            Mounting the new file system failed
          </h2>
          <RunSteps steps={steps} stepMs={STEP_MS} accent />
          <p className="lf-server">
            Job for srv-dev-disk-by-uuid-0000000000000091.mount failed because
            the control process exited with error code.
          </p>
          <p className="lf-line-body">
            {where} is erased and holds the new file system; only the mount is
            missing. The changes are still saved and waiting.
          </p>
          <div className="lf-actions">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                run(steps.findIndex((s) => s.id === "mount"));
              }}
            >
              Try mounting again
            </Button>
            <Button
              variant="neutral"
              size="lg"
              onClick={() => {
                onNote(
                  "Undo the mount would undo the waiting changes. The file system stays on the disk and is listed under Found on the disks, not mounted.",
                );
              }}
            >
              Undo the mount
            </Button>
          </div>
        </div>
      ) : null}
      {phase === "done" ? (
        <div className="lf-done">
          <h2 id={railHeadingId} tabIndex={-1} className="lf-rail-title">
            <span className="lf-done-check" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} />
              </svg>
            </span>
            The new storage is ready
          </h2>
          <p className="lf-line-body">
            It is mounted on {where}, with about {size(made ?? 0)} free for
            shared folders.
          </p>
          <div className="lf-actions">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                onNote("Share a folder on it would open Add a shared folder.");
              }}
            >
              Share a folder on it
            </Button>
            <Button
              variant="neutral"
              size="lg"
              onClick={() => {
                onNote("Open the file system would go to its page.");
              }}
            >
              Open the file system
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );

  const first = sentences[0];
  const bar =
    phase === "edit" || phase === "looking" ? (
      <ActionBar
        primary={primary}
        onPrimary={submit}
        onCancel={() => {
          onNote("Cancel would return to File systems.");
        }}
        narrow={{
          first: first ? first.parts.join("") : "",
          onReview: () => {
            setReview(true);
          },
        }}
      />
    ) : null;

  return (
    <>
      {header}
      <FormLayout
        layoutRef={layoutRef}
        wide={wide}
        busy={busy}
        questions={questions}
        rail={rail}
        bar={bar}
      />
      <ReviewSheet
        open={review}
        onOpenChange={setReview}
        picture={picture}
        sentences={sentences}
        iconFor={ICON_FOR}
        primary={primary}
        onPrimary={submit}
      />
      <EraseDialog
        open={confirm}
        onOpenChange={setConfirm}
        chosen={chosen}
        onConfirm={() => {
          setConfirm(false);
          run();
        }}
      />
    </>
  );
}

/** "Warn when it is this full", sized to its longest choice (owner decision 5). */
function LevelField({
  value,
  onChange,
}: {
  value: number;
  onChange: (level: number) => void;
}) {
  const hintId = useId();
  const items = LEVELS.map((level) => ({
    value: String(level),
    label: level === 0 ? "Off" : `${String(level)}%`,
  }));
  return (
    <div className="lf-level">
      <Select
        items={items}
        value={String(value)}
        onValueChange={(next) => {
          onChange(Number(next));
        }}
      >
        <SelectLabel>Warn when it is this full</SelectLabel>
        <SelectTrigger width="number" aria-describedby={hintId} />
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p id={hintId} className="lf-secondary">
        Past it, the NAS emails you and the dashboard marks it Warning.
      </p>
    </div>
  );
}

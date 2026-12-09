// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Create a RAID array, redesigned (docs/design/redesign-raid.md 4; the words and rules of
// phase-5-raid.md 0.4, 0.7 and 3.2 to 3.7 where 4 does not change them). Development only (UI-11).
// Add storage's form with one more question: which disks (drive cards in 0.7's groups), how they
// protect the files (the levels with their glyphs and space, Stripe apart and never chosen for the
// person), and what the array holds (a statement with Change, or left empty). The rail draws the
// outcome with the level's blocks in its band and says, loss first, what pressing the button does;
// the button opens Add storage's erase confirmation, and the run follows in place. The lab never
// writes (UI-4): pressing runs a simulated job.
import type { Consequence, RunStep } from "@atrium-ui/react-ui-components";
import {
  ActionBar,
  Button,
  buttonClass,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  ConsequenceList,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  MoreOptions,
  Page,
  ProgressBar,
  RunSteps,
  StatementRow,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { Gauge, Info, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  LevelBlocks,
  LevelGlyph,
} from "../../components/atoms/LevelBlocks.tsx";
import { DriveCards } from "../../components/molecules/DriveCards.tsx";
import {
  LevelField,
  TagsField,
} from "../../components/molecules/FsSettingFields.tsx";
import { StoragePicture } from "../../components/molecules/StoragePicture.tsx";
import { glyphDiskCount, levelWidth } from "../../raid/arrayPicture.ts";
import {
  CREATE_LEVELS,
  MIN_DISKS,
  usableSize,
  type CreateLevel,
} from "../../raid/raidModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import "./raid-forms.css";
import {
  disksWord,
  driveGroups,
  LEVEL,
  listWords,
  SDB,
  SDC,
  SDD_HOLDS,
  SDE,
  size,
  STATE_WORDS,
  SYSTEM_DISK,
  USB_DISK,
  type LabDisk,
} from "./raidFormModel.tsx";
import {
  CannotUse,
  RaidEraseDialog,
  RaidFormHeader,
} from "./RaidFormParts.tsx";

type Hold = "ext4" | "xfs" | "btrfs" | "empty";
type Phase = "edit" | "run" | "done";

interface CreateForm {
  disks: string[];
  /** The person's own level; until they choose, the level follows the disks (rethink 3.4). */
  level: CreateLevel | null;
  hold: Hold;
  tags: string;
  warn: number;
}

const OFFERED: readonly LabDisk[] = [SDB, SDC, SDE, SDD_HOLDS];
const BLOCKED = [SYSTEM_DISK, USB_DISK];
const STEP_MS = 900;
const ICON = "size-4";

const HOLD: Record<Hold, { title: string; term?: string; line: string }> = {
  ext4: {
    title: "Standard",
    term: "EXT4",
    line: "Works well for almost everything. This is what most NAS owners use.",
  },
  xfs: {
    title: "XFS",
    line: "Good for very large files, such as video. It can be made bigger later, but not smaller.",
  },
  btrfs: {
    title: "BTRFS",
    line: "Can keep snapshots of earlier versions of your files. Snapshots are managed in the classic interface.",
  },
  empty: {
    title: "Leave it empty",
    line: "For something set up in the classic interface. You can add storage on it later.",
  },
};

/** The level the disks call for (rethink 3.4): never Stripe (P3). */
function recommended(count: number): CreateLevel | null {
  if (count >= 4) {
    return "raid6";
  }
  if (count === 3) {
    return "raid5";
  }
  return count === 2 ? "mirror" : null;
}

const levelOf = (form: CreateForm): CreateLevel | null =>
  form.level ?? recommended(form.disks.length);

/** 0.4 in a card's words: what failing disks do. */
function fails(level: CreateLevel, count: number): string {
  const n = Math.max(count, MIN_DISKS[level]);
  switch (level) {
    case "mirror":
      return n - 1 === 1
        ? "Keeps working if 1 disk fails."
        : `Keeps working if ${String(n - 1)} disks fail.`;
    case "raid6":
      return "Keeps working if 2 disks fail.";
    case "raid10":
      return "Keeps working if 1 disk fails, and sometimes more.";
    case "stripe":
      return "One failing disk loses everything.";
    default:
      return "Keeps working if 1 disk fails.";
  }
}

function seed(state: string): {
  form: CreateForm;
  phase: Phase;
  formats: boolean;
  confirm: boolean;
  attempt: number;
} {
  const form: CreateForm = {
    disks: [],
    level: null,
    hold: "ext4",
    tags: "",
    warn: 85,
  };
  const three = { ...form, disks: ["sdb", "sdc", "sdd"] };
  const base = {
    form,
    phase: "edit" as Phase,
    formats: false,
    confirm: false,
    attempt: 0,
  };
  switch (state) {
    case "three":
      return { ...base, form: three };
    case "unavailable":
      return { ...base, form: { ...form, disks: ["sdb", "sdc"] } };
    case "leave-empty":
      return { ...base, form: { ...three, hold: "empty" }, formats: true };
    case "errors":
      return { ...base, attempt: 1 };
    case "confirm":
      return { ...base, form: three, confirm: true };
    case "run":
      return { ...base, form: three, phase: "run" };
    case "done":
      return { ...base, form: three, phase: "done" };
    default:
      return base;
  }
}

function steps(form: CreateForm, chosen: readonly LabDisk[]) {
  const fsWord = form.hold === "empty" ? null : form.hold.toUpperCase();
  return [
    { id: "check", label: "Check the disks again" },
    ...chosen
      .filter((d) => d.holds)
      .map((d) => ({ id: `erase-${d.id}`, label: `Erase ${d.id}` })),
    { id: "create", label: "Create the array" },
    { id: "find", label: "Find the new array" },
    ...(fsWord === null
      ? []
      : [
          { id: "candidate", label: "Check the array can hold a file system" },
          { id: "fs", label: `Create the ${fsWord} file system` },
          { id: "findFs", label: "Find the new file system" },
          { id: "mount", label: "Set up the mount" },
        ]),
    {
      id: "save",
      label:
        fsWord === null
          ? "Save the array's settings"
          : "Save the array and mount the new file system",
    },
    { id: "verify", label: "Check the result" },
  ];
}

function progress(
  all: { id: string; label: string }[],
  done: number,
): RunStep[] {
  return all.map((s, i) => ({
    ...s,
    state: i < done ? "done" : i === done ? "running" : "waiting",
  }));
}

export function RaidCreateLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const [initial] = useState(() => seed(state));
  const [form, setForm] = useState<CreateForm>(initial.form);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [formatsOpen, setFormatsOpen] = useState(initial.formats);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [confirm, setConfirm] = useState(initial.confirm);
  const [attempt, setAttempt] = useState(initial.attempt);
  const [review, setReview] = useState(false);
  const [live, setLive] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const levelsRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);
  const railHeadingId = useId();
  const diskErrorId = useId();
  const levelErrorId = useId();

  const chosen = OFFERED.filter((d) => form.disks.includes(d.id));
  const all = steps(form, chosen);
  const [run, setRun] = useState<RunStep[]>(() =>
    progress(all, initial.phase === "done" ? all.length : 5),
  );

  useEffect(
    () => () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
    },
    [],
  );
  // The light runs once the end is there.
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

  const set = (patch: Partial<CreateForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const count = chosen.length;
  const sizes = chosen.map((d) => d.sizeGiB);
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const level = levelOf(form);
  const rec = recommended(count);
  const enough = level !== null && count >= MIN_DISKS[level];
  const usable = level === null ? 0 : usableSize(LEVEL[level].known, sizes);
  const empty = form.hold === "empty";
  const busy = phase !== "edit";

  // ─── Problems, checked when the primary is pressed ─────────────────────────────────────────
  const problems: { id: string; message: string }[] = [];
  if (attempt > 0) {
    if (count < 2) {
      problems.push({ id: "disks", message: "Choose at least 2 disks." });
    } else if (level !== null && count < MIN_DISKS[level]) {
      problems.push({
        id: "disks",
        message: `Choose at least ${String(MIN_DISKS[level])} disks for ${LEVEL[level].title.toLowerCase()}.`,
      });
    }
    if (level === null) {
      problems.push({
        id: "level",
        message: "Choose how to protect your files.",
      });
    }
  }
  const diskProblem = problems.find((p) => p.id === "disks");
  const levelProblem = problems.find((p) => p.id === "level");

  const primary =
    enough && level !== null
      ? `Erase ${String(count)} disks and create ${LEVEL[level].noun}`
      : "Create array";

  const press = () => {
    if (busy) {
      return;
    }
    if (!enough) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const start = () => {
    setConfirm(false);
    setReview(false);
    setPhase("run");
    setRun(progress(all, 0));
    let done = 0;
    const tick = () => {
      done += 1;
      if (done >= all.length) {
        setRun(progress(all, all.length));
        setPhase("done");
        return;
      }
      setRun(progress(all, done));
      timersRef.current.push(window.setTimeout(tick, STEP_MS));
    };
    timersRef.current.push(window.setTimeout(tick, STEP_MS));
  };

  const goTo = (id: string) => {
    const root = id === "level" ? levelsRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  // ─── The summary, loss first (4.1) ─────────────────────────────────────────────────────────
  const items: Consequence[] = [];
  const holding = chosen.filter((d) => d.holds);
  if (count > 0) {
    const same = sizes.every((s) => s === sizes[0]);
    const sizeWords = same
      ? `${String(count)}\u00a0×\u00a0${size(sizes[0] ?? 0)}`
      : listWords(sizes.map(size));
    const what =
      holding.length > 0
        ? `, with ${listWords(holding.map((d) => `the file system ${d.holds?.name ?? ""} (${d.holds?.type ?? ""}, ${size(d.holds?.sizeGiB ?? 0)}) on ${d.id}`))}`
        : "";
    const erases =
      count === 1 ? "Erases 1 disk" : `Erases ${String(count)} disks`;
    const rest = `: ${listWords(chosen.map((d) => d.id))} (${sizeWords})${what}.`;
    items.push({
      id: "loss",
      tone: "warning",
      words: `${erases}${rest}`,
      content: (
        <>
          <strong>{erases}</strong>
          {rest}
        </>
      ),
    });
  }
  const arrayIcon = <Icon name="raid-array" size={16} motion="none" />;
  if (enough && level !== null) {
    const noun = LEVEL[level].noun;
    items.push({
      id: "made",
      icon: arrayIcon,
      words: `Makes a ${noun} with about ${size(usable)} you can use.`,
      content: (
        <>
          Makes a <strong>{noun}</strong> with about{" "}
          <strong>{size(usable)}</strong> you can use.
        </>
      ),
    });
    if (level === "stripe") {
      items.push({
        id: "fails",
        tone: "warning",
        words: "If any disk fails, everything on all of them is lost.",
      });
    } else {
      const lose =
        level === "mirror"
          ? disksWord(count - 1)
          : level === "raid6"
            ? "2 disks"
            : "1 disk";
      const verb = lose === "1 disk" ? "fails" : "fail";
      const more = level === "raid10" ? ", and sometimes more" : "";
      items.push({
        id: "fails",
        icon: <ShieldCheck aria-hidden="true" className={ICON} />,
        words: `Keeps working if ${lose} ${verb}${more}.`,
        content: (
          <>
            Keeps working if <strong>{lose}</strong> {verb}
            {more}.
          </>
        ),
      });
      items.push({
        id: "sync",
        icon: <RefreshCw aria-hidden="true" className={ICON} />,
        words:
          "Then synchronises its disks, which takes hours. Its files can be used meanwhile.",
      });
    }
  } else {
    items.push({
      id: "made",
      icon: arrayIcon,
      words: "Makes an array from the disks you choose.",
    });
  }
  if (empty) {
    items.push({
      id: "hold",
      icon: <Icon name="file-system" size={16} motion="none" />,
      words:
        "Leaves it empty, for something set up in the classic interface. You can add storage on it later.",
    });
  } else {
    const format =
      form.hold === "ext4" ? "Standard (EXT4)" : HOLD[form.hold].title;
    items.push({
      id: "hold",
      icon: <Icon name="file-system" mark="create" size={16} motion="none" />,
      words: `Formats it as ${format} and mounts it, so shared folders can use it at once.`,
      content: (
        <>
          Formats it as <strong>{format}</strong> and mounts it, so shared
          folders can use it at once.
        </>
      ),
    });
    items.push({
      id: "warn",
      icon: <Gauge aria-hidden="true" className={ICON} />,
      ...(form.warn === 0
        ? { words: "Never warns you when it fills up." }
        : {
            words: `Warns you when it is ${String(form.warn)}% full.`,
            content: (
              <>
                Warns you when it is <strong>{form.warn}%</strong> full.
              </>
            ),
          }),
    });
  }
  items.push({
    id: "effect",
    icon: <Info aria-hidden="true" className={ICON} />,
    words: `Takes effect when you press ${primary}.`,
    content: (
      <>
        Takes effect when you press <strong>{primary}</strong>.
      </>
    ),
  });

  // ─── The questions ─────────────────────────────────────────────────────────────────────────
  const errorSummary = (
    <ErrorSummary
      title={
        problems.length === 1
          ? "There is 1 thing to fix."
          : `There are ${String(problems.length)} things to fix.`
      }
      problems={problems}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  const levelCard = (l: CreateLevel) => {
    const min = MIN_DISKS[l];
    const short = count > 0 && count < min ? min - count : 0;
    const stripe = l === "stripe";
    return (
      <ChoiceCard
        key={l}
        value={l}
        title={LEVEL[l].title}
        term={LEVEL[l].term}
        line={
          count === 0
            ? `Needs at least ${String(min)} disks.`
            : `About ${size(usableSize(LEVEL[l].known, sizes))} to use of ${size(total)}.`
        }
        fact={stripe ? undefined : fails(l, count)}
        warning={stripe ? fails(l, count) : undefined}
        recommended={l === rec ? "Recommended" : undefined}
        unavailable={
          short > 0
            ? `Choose ${short === 1 ? "1 more disk" : `${String(short)} more disks`}.`
            : undefined
        }
        glyph={
          <LevelGlyph
            level={LEVEL[l].known}
            disks={glyphDiskCount(LEVEL[l].known, count)}
          />
        }
      />
    );
  };

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        Skip to the summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="Which disks?">
        <div
          ref={disksRef}
          key={diskProblem ? attempt : undefined}
          className="flex flex-col gap-3"
        >
          <DriveCards
            label="Disks to combine"
            multiple
            groups={driveGroups(OFFERED)}
            value={form.disks}
            invalid={diskProblem !== undefined}
            errorId={diskProblem ? diskErrorId : undefined}
            onChange={(disks) => {
              set({ disks });
            }}
          />
          {diskProblem ? (
            <p
              id={diskErrorId}
              className="flex items-center gap-2 text-sm font-medium text-critical-label"
            >
              {diskProblem.message}
            </p>
          ) : null}
        </div>
        <CannotUse devices={BLOCKED} />
      </FormSection>

      <FormSection question="How should they protect your files?">
        <div
          ref={levelsRef}
          key={levelProblem ? attempt : undefined}
          className="flex flex-col gap-3"
        >
          <ChoiceCards<CreateLevel>
            aria-label="How the disks protect your files"
            aria-describedby={levelProblem ? levelErrorId : undefined}
            invalid={levelProblem !== undefined}
            value={level}
            onValueChange={(next) => {
              set({ level: next });
            }}
          >
            <ChoiceCardGroup heading="Protected">
              {CREATE_LEVELS.filter((l) => l !== "stripe").map(levelCard)}
            </ChoiceCardGroup>
            <ChoiceCardGroup heading="Not protected">
              {levelCard("stripe")}
            </ChoiceCardGroup>
          </ChoiceCards>
          {levelProblem ? (
            <p
              id={levelErrorId}
              className="flex items-center gap-2 text-sm font-medium text-critical-label"
            >
              {levelProblem.message}
            </p>
          ) : null}
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          To combine disks so a failed one loses only its own files, use{" "}
          <a
            href="#"
            className={routerLinkClass}
            onClick={(event) => {
              event.preventDefault();
              onNote("Add storage would open with Several disks chosen.");
            }}
          >
            Add storage
          </a>
          .
        </p>
      </FormSection>

      <FormSection question="What should it hold?">
        {formatsOpen ? (
          <ChoiceCards<Hold>
            aria-label="What it holds"
            value={form.hold}
            onValueChange={(hold) => {
              set({ hold });
            }}
          >
            {(["ext4", "xfs", "btrfs", "empty"] as const).map((h) => (
              <ChoiceCard
                key={h}
                value={h}
                title={HOLD[h].title}
                term={HOLD[h].term}
                line={HOLD[h].line}
                recommended={h === "ext4" ? "Recommended" : undefined}
              />
            ))}
          </ChoiceCards>
        ) : (
          <StatementRow
            icon={<Icon name="file-system" size={20} motion="none" />}
            action={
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
            Storage for shared folders, formatted as{" "}
            <strong className="font-semibold text-foreground">Standard</strong>{" "}
            (EXT4).
          </StatementRow>
        )}
        {empty ? null : (
          <MoreOptions
            label="More options: tags, warning level"
            changed={
              (form.tags.trim() === "" ? 0 : 1) + (form.warn === 85 ? 0 : 1)
            }
            changedLabel={`${String((form.tags.trim() === "" ? 0 : 1) + (form.warn === 85 ? 0 : 1))} changed`}
            open={optionsOpen}
            onOpenChange={setOptionsOpen}
          >
            <TagsField
              value={form.tags}
              onChange={(tags) => {
                set({ tags });
              }}
              tooLong={false}
              placeholder="For example: Media"
            />
            <LevelField
              value={form.warn}
              onChange={(warn) => {
                set({ warn });
              }}
            />
          </MoreOptions>
        )}
      </FormSection>
    </div>
  );

  // ─── The rail ──────────────────────────────────────────────────────────────────────────────
  const shown = level ?? "mirror";
  const glyphDisks = glyphDiskCount(LEVEL[shown].known, count);
  const picture = (
    <StoragePicture
      several
      devices={chosen.map((d) => ({ id: d.id, shape: "hdd" }))}
      blocks={{
        width: levelWidth(glyphDisks),
        node: <LevelBlocks level={LEVEL[shown].known} disks={glyphDisks} />,
      }}
      ready={enough}
      live={live}
      end={empty ? "array" : "folders"}
      words={{
        disk:
          count === 0 ? "2 or more disks" : chosen.map((d) => d.id).join(", "),
        diskFact:
          count === 0
            ? ""
            : `${String(count)}\u00a0×\u00a0${size(sizes[0] ?? 0)}`,
        band: (
          <>
            <tspan className="fill-warning-label font-semibold">Erased</tspan>,
            then combined
          </>
        ),
        bandWay: level === null ? "" : LEVEL[level].band,
        storage: empty ? "RAID array" : "New storage",
        storageFact: enough ? `about ${size(usable)}` : "",
        ready: ["Ready for", "shared folders"],
      }}
    />
  );

  const summary = (
    <ConsequenceList aria-label="What pressing the button does" items={items} />
  );
  const cancel = () => {
    onNote("Cancel would return to RAID.");
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel="Cancel"
      onCancel={cancel}
      shortcut={{ apple: "⌘ Enter", other: "Ctrl Enter" }}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? "Review" : undefined}
      onReview={
        placement === "bar"
          ? () => {
              setReview(true);
            }
          : undefined
      }
    />
  );

  const heading = "text-section text-foreground outline-hidden";
  let railBody;
  if (phase === "edit") {
    railBody = (
      <>
        {wide ? errorSummary : null}
        <h2 id={railHeadingId} tabIndex={-1} className={heading}>
          What this does
        </h2>
        {summary}
        {wide ? actionBar("rail") : null}
      </>
    );
  } else if (phase === "run") {
    railBody = (
      <div className="flex flex-col gap-4">
        <h2 id={railHeadingId} tabIndex={-1} className={heading}>
          Creating the array from {disksWord(count)}
        </h2>
        <RunSteps
          aria-label="Steps"
          stateWords={STATE_WORDS}
          steps={run}
          ring="accent"
        />
        <p className="text-sm text-muted-foreground">
          You can leave this page; the work carries on.
        </p>
      </div>
    );
  } else {
    railBody = (
      <div className="flex flex-col gap-4 animate-fade-in">
        <h2
          id={railHeadingId}
          tabIndex={-1}
          className={`${heading} flex items-center gap-2.5`}
        >
          <span aria-hidden="true" className="flex shrink-0 text-ok-label">
            <Icon name="raid-array" size={24} mark="create" state="done" />
          </span>
          The array is ready
        </h2>
        <p className="max-w-prose">
          md0 is a {level === null ? "" : LEVEL[level].noun} with about{" "}
          {size(usable)}
          {empty
            ? ". It is empty: you can add storage on it later."
            : ", mounted for shared folders."}
        </p>
        <ProgressBar
          label="It is synchronising its disks now"
          value={3}
          valueText="3% done, about 2 hours left. Its files can be used meanwhile."
        />
        <div className="flex flex-wrap gap-2.5">
          {empty ? null : (
            <a
              href="#"
              className={buttonClass({ variant: "primary", size: "lg" })}
              onClick={(event) => {
                event.preventDefault();
                onNote("Share a folder on it would open Add a shared folder.");
              }}
            >
              Share a folder on it
            </a>
          )}
          <a
            href="#"
            className={buttonClass({
              variant: empty ? "primary" : "neutral",
              size: "lg",
            })}
            onClick={(event) => {
              event.preventDefault();
              onNote("Open the array would go to md0's page.");
            }}
          >
            Open the array
          </a>
        </div>
      </div>
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <RaidFormHeader
          crumbs={["RAID"]}
          title="Create a RAID array"
          line="Combine disks so the NAS keeps working when one fails."
          icon={
            <Icon name="raid-array" mark="create" size={24} motion="none" />
          }
          onNote={onNote}
        />
        <FormLayout
          ref={layoutRef}
          wide={wide}
          busy={busy}
          railLabel="What this does"
          questions={questions}
          rail={
            <>
              {picture}
              {railBody}
            </>
          }
          bar={busy ? undefined : actionBar("bar")}
        />
      </div>
      <FormReviewSheet
        open={review && !busy}
        onOpenChange={setReview}
        title="What this does"
      >
        {picture}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => {
            setReview(false);
            press();
          }}
          cancelLabel="Cancel"
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
      <RaidEraseDialog
        open={confirm && !busy}
        onOpenChange={setConfirm}
        chosen={chosen}
        confirmLabel={primary}
        onConfirm={start}
      />
    </Page>
  );
}

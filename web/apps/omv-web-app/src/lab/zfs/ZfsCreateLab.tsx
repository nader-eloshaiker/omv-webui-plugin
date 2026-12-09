// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Create a ZFS pool, redesigned (docs/design/redesign-zfs.md 4; the words and rules of
// phase-5-zfs.md 0.5, 0.7, 0.8 and 3.2 to 3.6 where 4 does not change them). Development only (UI-11).
// The RAID form with the pool's own questions: which disks (drive cards in 0.8's groups), how they
// protect the files (the layouts with their glyphs and space, Stripe apart and never chosen for the
// person, not even for one disk), what the pool is called (a default, the folder under it), and what
// it holds (a statement with Change, or left empty). The rail draws the outcome with the layout's
// blocks in its band, the pool and the file system it makes, and says, loss first, what pressing the
// button does; the button opens Add storage's erase confirmation, and the run follows in place. The
// lab never writes (UI-4): pressing runs a simulated job.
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
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  Input,
  MoreOptions,
  Page,
  RunSteps,
  StatementRow,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { FileCheck, Info, ShieldCheck } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { LayoutGlyph } from "../../components/atoms/LayoutGlyph.tsx";
import { LevelBlocks } from "../../components/atoms/LevelBlocks.tsx";
import { DriveCards } from "../../components/molecules/DriveCards.tsx";
import { StoragePicture } from "../../components/molecules/StoragePicture.tsx";
import { levelWidth } from "../../raid/arrayPicture.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { layoutBlocks, layoutGlyphDisks } from "../../zfs/poolPicture.ts";
import {
  CREATE_LAYOUTS,
  createProtection,
  fsNameProblem,
  layoutOfCreate,
  MIN_DISKS,
  poolNameProblem,
  usableSize,
  type CreateLayout,
} from "../../zfs/zfsModel.ts";
import { RaidFormHeader } from "../raid/RaidFormParts.tsx";
import {
  CREATE_WORDS,
  disksWord,
  driveGroups,
  EXISTING_POOLS,
  firstFreePoolName,
  listWords,
  SDB,
  SDC,
  SDD,
  SDE_HOLDS,
  STATE_WORDS,
  SYSTEM_DISK,
  USB_DISK,
  type ZfsLabDisk,
} from "./formData.tsx";
import { bytes } from "./words.tsx";
import "./zfs-forms.css";
import { ZfsCannotUse, ZfsEraseDialog } from "./ZfsFormParts.tsx";

type Hold = "fs" | "empty";
type Phase = "edit" | "run" | "done";

interface CreateForm {
  disks: string[];
  /** The person's own layout; until they choose, the layout follows the disks (rethink 3.4). */
  layout: CreateLayout | null;
  name: string;
  hold: Hold;
  fsName: string;
}

const OFFERED: readonly ZfsLabDisk[] = [SDB, SDC, SDD, SDE_HOLDS];
const BLOCKED = [SYSTEM_DISK, USB_DISK];
const STEP_MS = 900;
const ICON = "size-4";

/** The layout the disks call for (rethink 3.4): never Stripe (P3), never Triple parity. */
function recommended(count: number): CreateLayout | null {
  if (count >= 4) {
    return "raidz2";
  }
  if (count === 3) {
    return "raidz1";
  }
  return count === 2 ? "mirror" : null;
}

const layoutOf = (form: CreateForm): CreateLayout | null =>
  form.layout ?? recommended(form.disks.length);

/** 0.5 in a card's words: what failing disks do. */
function fails(layout: CreateLayout, count: number): string {
  const p = createProtection(layout, Math.max(count, MIN_DISKS[layout]));
  if (!("count" in p)) {
    return "One failing disk loses everything.";
  }
  return p.count === 1
    ? "Keeps working if 1 disk fails."
    : `Keeps working if ${String(p.count)} disks fail.`;
}

const POOL_NAME_WORDS = {
  pattern:
    "Use 1 to 32 letters, digits, hyphens or underscores, starting with a letter.",
  reserved: (name: string) =>
    `${name} is a word ZFS keeps for itself. Choose another name.`,
  systemFolder: (name: string) =>
    `${name} is a folder the system uses. The pool's folder would be /${name}, so choose another name.`,
  taken: (name: string) => `There is already a pool called ${name}.`,
};

function seed(state: string): {
  form: CreateForm;
  phase: Phase;
  holdOpen: boolean;
  confirm: boolean;
  attempt: number;
} {
  const form: CreateForm = {
    disks: [],
    layout: null,
    name: firstFreePoolName(EXISTING_POOLS),
    hold: "fs",
    fsName: "data",
  };
  const two = { ...form, disks: ["sdb", "sdc"] };
  const base = {
    form,
    phase: "edit" as Phase,
    holdOpen: false,
    confirm: false,
    attempt: 0,
  };
  switch (state) {
    case "two":
      return { ...base, form: two };
    case "three":
      return { ...base, form: { ...form, disks: ["sdb", "sdc", "sdd"] } };
    case "one":
      return { ...base, form: { ...form, disks: ["sdb"] } };
    case "leave-empty":
      return { ...base, form: { ...two, hold: "empty" }, holdOpen: true };
    case "errors":
      return { ...base, attempt: 1 };
    case "confirm":
      return { ...base, form: two, confirm: true };
    case "confirm-stripe":
      return {
        ...base,
        form: { ...form, disks: ["sdb"], layout: "basic" },
        confirm: true,
      };
    case "run":
      return { ...base, form: two, phase: "run" };
    case "done":
      return { ...base, form: two, phase: "done" };
    default:
      return base;
  }
}

/** Old 3.4's steps, in the order they run. */
function steps(form: CreateForm, chosen: readonly ZfsLabDisk[]) {
  return [
    { id: "check", label: "Check the disks again" },
    ...chosen
      .filter((d) => d.holds)
      .map((d) => ({ id: `erase-${d.id}`, label: `Erase ${d.id}` })),
    { id: "create", label: "Create the pool" },
    { id: "find", label: "Find the new pool" },
    ...(form.hold === "fs"
      ? [{ id: "fs", label: `Make the file system ${form.fsName}` }]
      : []),
    { id: "save", label: "Save the pool's settings" },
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

/** "Makes the pool pool1, a mirror with about 3.3 TiB you can use." with its names in semibold. */
function madeWords(
  layout: CreateLayout,
  count: number,
  name: string,
  usable: string,
): { words: string; content: ReactNode } {
  if (layout === "mirror" || (layout === "basic" && count > 1)) {
    const what = layout === "mirror" ? "mirror" : "stripe";
    return {
      words: `Makes the pool ${name}, a ${what} with about ${usable} you can use.`,
      content: (
        <>
          Makes the pool <strong>{name}</strong>, a <strong>{what}</strong> with
          about <strong>{usable}</strong> you can use.
        </>
      ),
    };
  }
  if (layout === "basic") {
    return {
      words: `Makes the pool ${name} on one disk, with about ${usable} you can use.`,
      content: (
        <>
          Makes the pool <strong>{name}</strong> on one disk, with about{" "}
          <strong>{usable}</strong> you can use.
        </>
      ),
    };
  }
  const noun = CREATE_WORDS[layout].noun;
  return {
    words: `Makes the pool ${name} with ${noun} and about ${usable} you can use.`,
    content: (
      <>
        Makes the pool <strong>{name}</strong> with <strong>{noun}</strong> and
        about <strong>{usable}</strong> you can use.
      </>
    ),
  };
}

export function ZfsCreateLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const [initial] = useState(() => seed(state));
  const [form, setForm] = useState<CreateForm>(initial.form);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [holdOpen, setHoldOpen] = useState(initial.holdOpen);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [confirm, setConfirm] = useState(initial.confirm);
  const [attempt, setAttempt] = useState(initial.attempt);
  const [review, setReview] = useState(false);
  const [live, setLive] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const layoutsRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const fsNameRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);
  const railHeadingId = useId();
  const diskErrorId = useId();
  const layoutErrorId = useId();
  const fsLabelId = useId();
  const fsHintId = useId();

  const chosen = OFFERED.filter((d) => form.disks.includes(d.id));
  const all = steps(form, chosen);
  const [run, setRun] = useState<RunStep[]>(() =>
    progress(all, initial.phase === "done" ? all.length : 2),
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
  const sizes = chosen.map((d) => d.size);
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const smallest = sizes.length > 0 ? Math.min(...sizes) : 0;
  const differ = sizes.some((s) => s !== smallest);
  const layout = layoutOf(form);
  const rec = recommended(count);
  const enough = layout !== null && count >= MIN_DISKS[layout];
  const usable = layout === null ? 0 : usableSize(layout, sizes);
  const stripe = layout === "basic";
  const empty = form.hold === "empty";
  const busy = phase !== "edit";
  const name = form.name.trim();
  const fsName = form.fsName.trim();

  // ─── Problems, checked when the primary is pressed ─────────────────────────────────────────
  const problems: { id: string; message: string }[] = [];
  let nameError: string | null = null;
  let fsNameError: string | null = null;
  if (attempt > 0) {
    if (count === 0) {
      problems.push({ id: "disks", message: "Choose at least 1 disk." });
    } else if (layout !== null && count < MIN_DISKS[layout]) {
      problems.push({
        id: "disks",
        message: `Choose at least ${String(MIN_DISKS[layout])} disks for ${CREATE_WORDS[layout].title.toLowerCase()}.`,
      });
    }
    if (layout === null) {
      problems.push({
        id: "layout",
        message: "Choose how to protect your files.",
      });
    }
    const p = poolNameProblem(name, EXISTING_POOLS);
    if (p !== null) {
      nameError =
        p === "pattern" ? POOL_NAME_WORDS.pattern : POOL_NAME_WORDS[p](name);
      problems.push({ id: "name", message: nameError });
    }
    if (!empty && fsNameProblem(fsName, [], name) !== null) {
      fsNameError =
        "Use 1 to 64 letters, digits, hyphens, underscores or full stops, starting with a letter or digit.";
      problems.push({ id: "fsName", message: fsNameError });
    }
  }
  const diskProblem = problems.find((p) => p.id === "disks");
  const layoutProblem = problems.find((p) => p.id === "layout");
  const ready = enough && problems.length === 0;

  const erase =
    count === 1
      ? `Erase ${chosen[0]?.id ?? ""}`
      : `Erase ${String(count)} disks`;
  const primary = enough ? `${erase} and create pool` : "Create pool";

  const press = () => {
    if (busy) {
      return;
    }
    const nameOk = poolNameProblem(name, EXISTING_POOLS) === null;
    const fsOk = empty || fsNameProblem(fsName, [], name) === null;
    if (!enough || !nameOk || !fsOk) {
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
    if (id === "name" || id === "fsName") {
      const input = id === "name" ? nameRef.current : fsNameRef.current;
      input?.focus();
      input?.scrollIntoView?.({ block: "nearest" });
      return;
    }
    const root = id === "layout" ? layoutsRef.current : disksRef.current;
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
    const same = !differ;
    const sizeWords = same
      ? count === 1
        ? bytes(smallest)
        : `${String(count)}\u00a0×\u00a0${bytes(smallest)}`
      : listWords(sizes.map(bytes));
    const what =
      holding.length > 0
        ? `, with ${listWords(holding.map((d) => `the file system ${d.holds?.name ?? ""} (${d.holds?.type ?? ""}, ${bytes(d.holds?.size ?? 0)}) on ${d.id}`))}`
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
  const poolIcon = <Icon name="zfs-pool" size={16} motion="none" />;
  const shownName = name === "" ? "pool1" : name;
  if (enough && layout !== null) {
    const made = madeWords(layout, count, shownName, bytes(usable));
    items.push({ id: "made", icon: poolIcon, ...made });
    if (stripe) {
      items.push({
        id: "fails",
        tone: "warning",
        words:
          count === 1
            ? "If the disk fails, everything on the pool is lost."
            : "If any disk fails, everything on the pool is lost.",
      });
    } else {
      const p = createProtection(layout, count);
      const lose = "count" in p ? disksWord(p.count) : "";
      const verb = lose === "1 disk" ? "fails" : "fail";
      items.push({
        id: "fails",
        icon: <ShieldCheck aria-hidden="true" className={ICON} />,
        words: `Keeps working if ${lose} ${verb}.`,
        content: (
          <>
            Keeps working if <strong>{lose}</strong> {verb}.
          </>
        ),
      });
    }
  } else {
    items.push({
      id: "made",
      icon: poolIcon,
      words:
        count > 0 && layout === null
          ? "Makes a pool once you choose how it protects your files."
          : "Makes a pool from the disks you choose.",
    });
  }
  if (empty) {
    items.push({
      id: "hold",
      icon: <Icon name="file-system" size={16} motion="none" />,
      words:
        "Leaves it empty, for something set up in the classic interface. You can add a file system later.",
    });
  } else {
    const path = `${shownName}/${fsName === "" ? "data" : fsName}`;
    items.push({
      id: "hold",
      icon: <Icon name="file-system" mark="create" size={16} motion="none" />,
      words: `Makes the file system ${path}, ready for shared folders.`,
      content: (
        <>
          Makes the file system <strong>{path}</strong>, ready for shared
          folders.
        </>
      ),
    });
  }
  items.push({
    id: "checks",
    icon: <FileCheck aria-hidden="true" className={ICON} />,
    words: "Compression is on. ZFS checks every file it reads.",
  });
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

  const layoutCard = (l: CreateLayout) => {
    const min = MIN_DISKS[l];
    const short = count > 0 && count < min ? min - count : 0;
    const isStripe = l === "basic";
    const words = CREATE_WORDS[l];
    const key = layoutOfCreate(l, Math.max(count, min));
    return (
      <ChoiceCard
        key={l}
        value={l}
        title={words.title}
        term={words.term}
        line={
          count === 0
            ? min === 1
              ? "Needs at least 1 disk."
              : `Needs at least ${String(min)} disks.`
            : `About ${bytes(usableSize(l, sizes))} to use of ${bytes(total)}.`
        }
        fact={isStripe ? undefined : fails(l, count)}
        warning={isStripe ? fails(l, count) : undefined}
        recommended={l === rec ? "Recommended" : undefined}
        unavailable={
          short > 0
            ? `Choose ${short === 1 ? "1 more disk" : `${String(short)} more disks`}.`
            : undefined
        }
        glyph={<LayoutGlyph layout={key} disks={Math.max(count, min)} />}
      />
    );
  };

  const folder = name === "" ? "/" : `/${name}`;
  const questions = (
    <div className="lz-questions">
      <a href={`#${railHeadingId}`} className="lz-skip">
        Skip to the summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="Which disks?">
        <div
          ref={disksRef}
          key={diskProblem ? attempt : undefined}
          className="lz-stack"
        >
          <DriveCards
            label="Disks for the pool"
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
            <p id={diskErrorId} className="lz-error">
              {diskProblem.message}
            </p>
          ) : null}
          {differ && !stripe ? (
            <p className="lz-help">
              These disks differ in size. Each counts as the smallest,{" "}
              {bytes(smallest)}.
            </p>
          ) : null}
        </div>
        <ZfsCannotUse devices={BLOCKED} />
      </FormSection>

      <FormSection question="How should they protect your files?">
        <div
          ref={layoutsRef}
          key={layoutProblem ? attempt : undefined}
          className="lz-stack"
        >
          {count === 1 && layout === null ? (
            <p className="lz-lead">
              One disk cannot be protected. Choose <strong>Stripe</strong> to
              use it alone, or add a disk.
            </p>
          ) : null}
          <ChoiceCards<CreateLayout>
            aria-label="How the disks protect your files"
            aria-describedby={layoutProblem ? layoutErrorId : undefined}
            invalid={layoutProblem !== undefined}
            value={layout}
            onValueChange={(next) => {
              set({ layout: next });
            }}
          >
            <ChoiceCardGroup heading="Protected">
              {CREATE_LAYOUTS.filter((l) => l !== "basic").map(layoutCard)}
            </ChoiceCardGroup>
            <ChoiceCardGroup heading="Not protected">
              {layoutCard("basic")}
            </ChoiceCardGroup>
          </ChoiceCards>
          {layoutProblem ? (
            <p id={layoutErrorId} className="lz-error">
              {layoutProblem.message}
            </p>
          ) : null}
        </div>
        {count === 1 ? (
          <p className="lz-help">
            For one disk,{" "}
            <a
              href="#"
              className={routerLinkClass}
              onClick={(event) => {
                event.preventDefault();
                onNote("Add storage would open with sdb chosen.");
              }}
            >
              Add storage
            </a>{" "}
            makes a simpler file system that needs no plugin.
          </p>
        ) : null}
        <p className="lz-help">
          ZFS checks every file it reads. With a protected layout it also
          repairs a damaged file from a good copy.
        </p>
      </FormSection>

      <FormSection question="What is it called?">
        <Field
          invalid={nameError !== null}
          className="lf-field"
          data-flagged={nameError ? attempt : undefined}
        >
          <FieldLabel>Pool name</FieldLabel>
          <FieldControl
            ref={nameRef}
            width="name"
            className="lz-mono"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={form.name}
            onChange={(event) => {
              set({ name: event.target.value });
            }}
          />
          {nameError ? (
            <FieldError key={attempt}>{nameError}</FieldError>
          ) : (
            <FieldHint>
              Its folder on the NAS is <span className="lz-mono">{folder}</span>
              .
            </FieldHint>
          )}
        </Field>
      </FormSection>

      <FormSection question="What should it hold?">
        {holdOpen ? (
          <ChoiceCards<Hold>
            aria-label="What the pool holds"
            value={form.hold}
            onValueChange={(hold) => {
              set({ hold });
            }}
          >
            <ChoiceCard
              value="fs"
              title="A file system for shared folders"
              line="Shared folders keep their files in it. It can have its own size limit and snapshots."
              recommended="Recommended"
            />
            {form.hold === "fs" ? (
              <div className="lz-in-card" data-chosen>
                <span id={fsLabelId} className="lz-cannot-name">
                  File system name
                </span>
                <Input
                  ref={fsNameRef}
                  width="name"
                  className="lz-mono"
                  aria-labelledby={fsLabelId}
                  aria-describedby={fsHintId}
                  aria-invalid={fsNameError !== null || undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.fsName}
                  onChange={(event) => {
                    set({ fsName: event.target.value });
                  }}
                />
                <p
                  id={fsHintId}
                  className={fsNameError ? "lz-error" : "lz-help"}
                >
                  {fsNameError ??
                    `Its folder on the NAS is /${name === "" ? "pool1" : name}/${fsName}.`}
                </p>
              </div>
            ) : null}
            <ChoiceCard
              value="empty"
              title="Leave it empty"
              line="For something set up in the classic interface. You can add a file system later."
            />
          </ChoiceCards>
        ) : (
          <StatementRow
            icon={<Icon name="file-system" size={20} motion="none" />}
            action={
              <Button
                variant="plain"
                size="sm"
                onClick={() => {
                  setHoldOpen(true);
                }}
              >
                Change
              </Button>
            }
          >
            <span className="lz-statement">
              A file system named <strong className="lz-mono">{fsName}</strong>,
              for shared folders.
            </span>
          </StatementRow>
        )}
        <MoreOptions
          label="Settings this page chooses for you"
          open={optionsOpen}
          onOpenChange={setOptionsOpen}
        >
          <ul className="lz-chosen-list">
            <li>
              Compression is on (LZ4). It saves space and is usually faster.
            </li>
            <li>
              Disks are named by their stable ID, so the pool finds them after a
              restart even if their names change.
            </li>
            <li>ZFS writes in 4 KiB blocks, which suits current disks.</li>
            <li>
              File names are case-sensitive, as everywhere else on the NAS.
            </li>
            <li>
              These cannot be changed here later. The classic interface offers
              the other choices.
            </li>
          </ul>
        </MoreOptions>
      </FormSection>
    </div>
  );

  // ─── The rail ──────────────────────────────────────────────────────────────────────────────
  const shown: CreateLayout = layout ?? "mirror";
  const shownKey = layoutOfCreate(shown, Math.max(1, count));
  const glyphDisks = layoutGlyphDisks(shownKey, count);
  // One disk chosen alone (Stripe) is drawn as Add storage draws one disk: erased, then made a pool.
  // Before a layout is chosen, a second ghost slot stands beside it: "or add a disk".
  const alone = count === 1 && stripe;
  const picture = (
    <StoragePicture
      several={!alone}
      devices={chosen.map((d) => ({ id: d.id, shape: "hdd" }))}
      blocks={{
        width: levelWidth(glyphDisks),
        node: (
          <LevelBlocks
            rows={layoutBlocks(shownKey, glyphDisks)}
            disks={glyphDisks}
          />
        ),
      }}
      ready={enough}
      live={live}
      end={empty ? "array" : "folders"}
      nodes={{ storage: "zfs-pool", end: "file-system", endMade: true }}
      words={{
        disk:
          count === 0 ? "1 or more disks" : chosen.map((d) => d.id).join(", "),
        diskFact:
          count === 0
            ? ""
            : differ
              ? listWords(sizes.map(bytes))
              : count === 1
                ? bytes(smallest)
                : `${String(count)}\u00a0×\u00a0${bytes(smallest)}`,
        band: (
          <>
            <tspan className="fill-warning-label font-semibold">Erased</tspan>,
            {alone ? " then made" : " then joined"}
          </>
        ),
        bandWay: alone
          ? "into a pool"
          : layout === null
            ? ""
            : CREATE_WORDS[layout].band,
        storage: `ZFS pool ${shownName}`,
        storageFact: enough ? `about ${bytes(usable)}` : "",
        ready: [
          `${fsName === "" ? "data" : fsName}, ready for`,
          "shared folders",
        ],
      }}
    />
  );

  const summary = (
    <ConsequenceList aria-label="What pressing the button does" items={items} />
  );
  const cancel = () => {
    onNote("Cancel would return to ZFS.");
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

  const doneWords =
    layout === null
      ? ""
      : stripe
        ? `${shownName} is ${count === 1 ? "on one disk" : "a stripe"}, with about ${bytes(usable)} for files. It has no protection: if a disk fails, everything on it is lost.`
        : `${shownName} ${layout === "mirror" ? "is a mirror" : `has ${CREATE_WORDS[layout].noun}`}, with about ${bytes(usable)} for files. It ${fails(layout, count).replace("Keeps", "keeps")}`;

  let railBody;
  if (phase === "edit") {
    railBody = (
      <>
        {wide ? errorSummary : null}
        <h2 id={railHeadingId} tabIndex={-1} className="lz-rail-heading">
          What this does
        </h2>
        {summary}
        {wide ? actionBar("rail") : null}
      </>
    );
  } else if (phase === "run") {
    railBody = (
      <div className="lz-rail-block">
        <h2 id={railHeadingId} tabIndex={-1} className="lz-rail-heading">
          Creating {shownName} from {disksWord(count)}
        </h2>
        <RunSteps
          aria-label="Steps"
          stateWords={STATE_WORDS}
          steps={run}
          ring="accent"
        />
        <p className="lz-help">You can leave this page; the work carries on.</p>
      </div>
    );
  } else {
    railBody = (
      <div className="lz-rail-block lf-fade">
        <h2
          id={railHeadingId}
          tabIndex={-1}
          className="lz-rail-heading lz-done-heading"
        >
          <span aria-hidden="true" className="lz-done-mark">
            <Icon name="zfs-pool" size={24} mark="create" state="done" />
          </span>
          {shownName} is ready
        </h2>
        <p className="lz-rail-text">{doneWords}</p>
        <p className="lz-rail-text">
          {empty ? (
            "It holds nothing yet. Add a file system on it to keep shared folders there."
          ) : (
            <>
              <strong className="lz-mono">
                {shownName}/{fsName}
              </strong>{" "}
              is mounted and ready for shared folders, with {bytes(usable)}{" "}
              free.
            </>
          )}
        </p>
        <div className="lz-actions">
          <a
            href="#"
            className={buttonClass({ variant: "primary", size: "lg" })}
            onClick={(event) => {
              event.preventDefault();
              onNote(
                empty
                  ? `Add a file system would open for ${shownName}.`
                  : "Share a folder on it would open Add a shared folder.",
              );
            }}
          >
            {empty ? "Add a file system" : "Share a folder on it"}
          </a>
          <a
            href="#"
            className={buttonClass({ variant: "neutral", size: "lg" })}
            onClick={(event) => {
              event.preventDefault();
              onNote(`Open the pool would go to ${shownName}'s page.`);
            }}
          >
            Open the pool
          </a>
        </div>
      </div>
    );
  }

  return (
    <Page>
      <div className="lz-page">
        <RaidFormHeader
          crumbs={["ZFS"]}
          title="Create a ZFS pool"
          line="Join disks into one store of space that checks every file."
          icon={<Icon name="zfs-pool" mark="create" size={24} motion="none" />}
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
      <ZfsEraseDialog
        open={confirm && !busy && ready}
        onOpenChange={setConfirm}
        chosen={chosen}
        confirmLabel={primary}
        onConfirm={start}
        unprotected={stripe}
      />
    </Page>
  );
}

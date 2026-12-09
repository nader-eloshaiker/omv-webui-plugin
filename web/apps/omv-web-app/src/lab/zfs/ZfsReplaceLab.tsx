// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Replace a disk, redesigned (docs/design/redesign-zfs.md 7; the words and rules of
// phase-5-zfs.md 0.8 and 7.1 to 7.2 where 7 does not change them). Development only (UI-11). RAID's
// Add a disk with ZFS's questions: which disk is being replaced (stated, with Change when the pool has
// more than one that may be replaced), then which disk takes its place, as drive cards in 0.8's
// groups, the only offered disk chosen for the person. The rail draws the pool as it will be, the new
// disk in the old one's slot, and says, loss first, what pressing the button does; the button opens
// Add storage's erase confirmation for one disk, and the run follows in place. The lab never writes
// (UI-4): pressing runs a simulated job.
import type { Consequence, RunStep } from "@atrium-ui/react-ui-components";
import {
  ActionBar,
  Button,
  buttonClass,
  ChoiceCard,
  ChoiceCards,
  ConsequenceList,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  Page,
  RunSteps,
  StatementRow,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { Info, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { DriveCards } from "../../components/molecules/DriveCards.tsx";
import {
  PoolPicture,
  type PoolMember,
} from "../../components/molecules/PoolPicture.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { LayoutKey, Role } from "../../zfs/zfsModel.ts";
import { RaidFormHeader } from "../raid/RaidFormParts.tsx";
import {
  driveGroups,
  SDB,
  SDC,
  SDD,
  SDE_HOLDS,
  SMALL_DISK,
  STATE_WORDS,
  SYSTEM_DISK,
  USB_DISK,
  type ZfsLabDisk,
} from "./formData.tsx";
import { bytes, POOL_WORDS } from "./words.tsx";
import "./zfs-forms.css";
import { ZfsCannotUse, ZfsEraseDialog } from "./ZfsFormParts.tsx";

type Phase = "edit" | "run" | "done";

/** A disk of the pool that 7.1 allows to be replaced: its role now, and how it is named. */
interface OldDisk {
  disk: ZfsLabDisk;
  role: Extract<Role, "missing" | "workingErrors" | "working" | "failed">;
}

interface Scenario {
  pool: string;
  layout: LayoutKey;
  /** The pool's disks now, in their places; `old` is one of them. */
  members: { id: string; role: Role }[];
  /** The disks 7.1 allows to be replaced, the handed-over one first. */
  replaceable: OldDisk[];
  offered: ZfsLabDisk[];
  /** The disk chosen on arrival: the only one offered (old 7.2), or the person's in a seeded state. */
  chosen: string | null;
}

const MISSING: Scenario = {
  pool: "tank",
  layout: "mirror",
  members: [
    { id: "sdb", role: "missing" },
    { id: "sdc", role: "working" },
  ],
  replaceable: [{ disk: SDB, role: "missing" }],
  offered: [SDD],
  chosen: "sdd",
};

const ERRORS: Scenario = {
  pool: "tank",
  layout: "mirror",
  members: [
    { id: "sdb", role: "workingErrors" },
    { id: "sdc", role: "working" },
  ],
  replaceable: [
    { disk: SDB, role: "workingErrors" },
    { disk: SDC, role: "working" },
  ],
  offered: [SDD, SDE_HOLDS],
  chosen: "sdd",
};

const BLOCKED = [SYSTEM_DISK, USB_DISK, SMALL_DISK];
const STEP_MS = 900;
const ICON = "size-4";

const ROLE_WORD: Record<OldDisk["role"], { word: string; tone?: string }> = {
  missing: { word: "Missing", tone: "critical" },
  failed: { word: "Failed", tone: "critical" },
  workingErrors: { word: "Working, with errors", tone: "warning" },
  working: { word: "Working" },
};

const broken = (role: OldDisk["role"]) =>
  role === "missing" || role === "failed";

function progress(
  all: { id: string; label: string }[],
  done: number,
): RunStep[] {
  return all.map((s, i) => ({
    ...s,
    state: i < done ? "done" : i === done ? "running" : "waiting",
  }));
}

export function ZfsReplaceLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const scenario = state === "errors" ? ERRORS : MISSING;
  const [oldId, setOldId] = useState(scenario.replaceable[0]?.disk.id ?? "sdb");
  const [changing, setChanging] = useState(false);
  const [disks, setDisks] = useState<string[]>(
    scenario.chosen === null ? [] : [scenario.chosen],
  );
  const [confirm, setConfirm] = useState(state === "confirm");
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const [phase, setPhase] = useState<Phase>("edit");
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);
  const railHeadingId = useId();
  const diskErrorId = useId();

  useEffect(
    () => () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
    },
    [],
  );

  const old =
    scenario.replaceable.find((r) => r.disk.id === oldId) ??
    scenario.replaceable[0];
  const oldDisk = old?.disk ?? SDB;
  const oldRole = old?.role ?? "missing";
  const chosen = scenario.offered.filter((d) => disks.includes(d.id));
  const [first] = chosen;
  const pool = scenario.pool;
  const busy = phase !== "edit";
  const others = scenario.members.filter((m) => m.id !== oldDisk.id);
  const otherWord = others.length === 1 ? "the other disk" : "the other disks";

  const all = [
    { id: "check", label: "Check the pool and the disks again" },
    ...(first?.holds ? [{ id: "erase", label: `Erase ${first.id}` }] : []),
    {
      id: "replace",
      label: `Start rebuilding onto ${first?.id ?? "the new disk"}`,
    },
    { id: "verify", label: "Check the result" },
  ];
  const [run, setRun] = useState<RunStep[]>(() => progress(all, 0));

  const problems: { id: string; message: string }[] = [];
  if (attempt > 0 && first === undefined) {
    problems.push({ id: "disks", message: "Choose a disk." });
  }
  const diskProblem = problems.find((p) => p.id === "disks");

  const primary = first
    ? `Erase ${first.id} and replace ${oldDisk.id}`
    : `Replace ${oldDisk.id}`;

  const press = () => {
    if (busy) {
      return;
    }
    if (first === undefined) {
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

  const goTo = () => {
    const control = disksRef.current?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  // ─── The summary: the loss, what happens, protection after, when (7) ───────────────────────
  const items: Consequence[] = [];
  if (first) {
    const erases = `Erases ${first.id}`;
    const rest = first.holds
      ? `, a ${bytes(first.size)} hard disk, with the file system ${first.holds.name} (${first.holds.type}) on it.`
      : `, an empty ${bytes(first.size)} hard disk.`;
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
  const newWord = first?.id ?? "The new disk";
  items.push({
    id: "what",
    icon: poolIcon,
    words: `${newWord} takes ${oldDisk.id}'s place in ${pool}. ZFS rebuilds onto it from ${otherWord}; it takes hours on a large disk.`,
    content: (
      <>
        <strong>{newWord}</strong> takes {oldDisk.id}'s place in{" "}
        <strong>{pool}</strong>. ZFS rebuilds onto it from {otherWord}; it takes
        hours on a large disk.
      </>
    ),
  });
  if (broken(oldRole)) {
    items.push({
      id: "after",
      icon: <ShieldCheck aria-hidden="true" className={ICON} />,
      words: `Then ${pool} can lose 1 disk again.`,
      content: (
        <>
          Then {pool} can lose <strong>1 disk</strong> again.
        </>
      ),
    });
  } else {
    items.push({
      id: "keeps",
      icon: <RefreshCw aria-hidden="true" className={ICON} />,
      words: `ZFS keeps using ${oldDisk.id} until the rebuild ends. Then take it out.`,
      content: (
        <>
          ZFS keeps using <strong>{oldDisk.id}</strong> until the rebuild ends.
          Then take it out.
        </>
      ),
    });
    items.push({
      id: "after",
      icon: <ShieldCheck aria-hidden="true" className={ICON} />,
      words: `${pool} can lose 1 disk meanwhile, and after.`,
      content: (
        <>
          {pool} can lose <strong>1 disk</strong> meanwhile, and after.
        </>
      ),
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

  // ─── The pool, now and as it will be ───────────────────────────────────────────────────────
  const membersNow = (): PoolMember[] =>
    scenario.members.map((m) => ({
      id: m.role === "missing" ? "" : m.id,
      role: m.role,
      shape: "hdd",
    }));
  const membersAfter = (): PoolMember[] =>
    scenario.members.map((m) => {
      if (m.id !== oldDisk.id || first === undefined) {
        return {
          id: m.role === "missing" ? "" : m.id,
          role: m.role,
          shape: "hdd",
        };
      }
      return phase === "done"
        ? {
            id: first.id,
            role: "rebuilding",
            shape: "hdd",
            progress: 1,
            note: `In place of ${oldDisk.id}`,
          }
        : {
            id: first.id,
            role: "joining",
            shape: "hdd",
            note: `In place of ${oldDisk.id}`,
          };
    });

  // ─── The questions ─────────────────────────────────────────────────────────────────────────
  const role = ROLE_WORD[oldRole];
  const statement = (
    <StatementRow
      icon={
        <span className="lz-old-disk">
          <PoolPicture
            size="small"
            groups={[{ layout: scenario.layout, members: membersNow() }]}
          />
        </span>
      }
      action={
        scenario.replaceable.length > 1 ? (
          <Button
            variant="plain"
            size="sm"
            onClick={() => {
              setChanging(true);
            }}
          >
            Change
          </Button>
        ) : undefined
      }
    >
      <span className="lz-statement">
        <strong className="lz-mono">{oldDisk.id}</strong>, a{" "}
        {bytes(oldDisk.size)} hard disk: {oldDisk.model}, serial number{" "}
        <span className="lz-nowrap">{oldDisk.serial}</span>.{" "}
        <span className="lz-statement-role" data-tone={role.tone}>
          {role.word}.
        </span>
      </span>
    </StatementRow>
  );

  const questions = (
    <div className="lz-questions">
      <a href={`#${railHeadingId}`} className="lz-skip">
        Skip to the summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="Which disk is being replaced?">
        {changing ? (
          <ChoiceCards<string>
            aria-label="The disk being replaced"
            value={oldId}
            onValueChange={(next) => {
              setOldId(next);
            }}
          >
            {scenario.replaceable.map((r) => (
              <ChoiceCard
                key={r.disk.id}
                value={r.disk.id}
                title={r.disk.id}
                term={`${bytes(r.disk.size)} hard disk`}
                line={ROLE_WORD[r.role].word}
              >
                <span className="lz-help">
                  {r.disk.model}, serial number {r.disk.serial}
                </span>
              </ChoiceCard>
            ))}
          </ChoiceCards>
        ) : (
          statement
        )}
      </FormSection>

      <FormSection question="Which disk takes its place?">
        <div
          ref={disksRef}
          key={diskProblem ? attempt : undefined}
          className="lz-stack"
        >
          <DriveCards
            label="New disk"
            multiple={false}
            groups={driveGroups(scenario.offered)}
            value={disks}
            invalid={diskProblem !== undefined}
            errorId={diskProblem ? diskErrorId : undefined}
            onChange={setDisks}
          />
          {diskProblem ? (
            <p id={diskErrorId} className="lz-error">
              {diskProblem.message}
            </p>
          ) : null}
        </div>
        <p className="lz-help">
          {broken(oldRole)
            ? `ZFS rebuilds what ${oldDisk.id} held from ${otherWord} onto the new one. Until it ends, ${pool} cannot lose another disk.`
            : `ZFS keeps using ${oldDisk.id} while it copies everything onto the new disk. When it ends, you can take ${oldDisk.id} out.`}
        </p>
        <ZfsCannotUse devices={BLOCKED} />
      </FormSection>
    </div>
  );

  // ─── The rail ──────────────────────────────────────────────────────────────────────────────
  const picture = (
    <div className="lz-pool">
      <PoolPicture
        groups={[{ layout: scenario.layout, members: membersAfter() }]}
        words={POOL_WORDS}
        scale={1.25}
      />
    </div>
  );
  const summary = (
    <ConsequenceList aria-label="What pressing the button does" items={items} />
  );
  const cancel = () => {
    onNote(`Cancel would return to ${pool}'s page.`);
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
          Replacing {oldDisk.id} with {first?.id ?? ""}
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
            <Icon name="zfs-pool" size={24} state="done" />
          </span>
          Rebuilding onto {first?.id ?? ""} has started.
        </h2>
        <p className="lz-rail-text">
          It takes hours on a large disk. You can leave this page or sign out;
          rebuilding goes on on the NAS. The pool's page shows its progress.
        </p>
        {broken(oldRole) ? null : (
          <p className="lz-rail-text">
            When rebuilding ends, <strong>{oldDisk.id}</strong> ({oldDisk.model}
            , serial number <span className="lz-nowrap">{oldDisk.serial}</span>)
            is no longer part of the pool, and you can take it out. Wipe it
            before you give it away:{" "}
            <a
              href="#"
              className={routerLinkClass}
              onClick={(event) => {
                event.preventDefault();
                onNote(`Open disk ${oldDisk.id} would go to its page.`);
              }}
            >
              Open disk {oldDisk.id}
            </a>
            .
          </p>
        )}
        <div className="lz-actions">
          <a
            href="#"
            className={buttonClass({ variant: "primary", size: "lg" })}
            onClick={(event) => {
              event.preventDefault();
              onNote(`Open pool ${pool} would go to its page.`);
            }}
          >
            Open pool {pool}
          </a>
        </div>
      </div>
    );
  }

  return (
    <Page>
      <div className="lz-page">
        <RaidFormHeader
          crumbs={[pool]}
          title={`Replace ${oldDisk.id} in ${pool}`}
          line={
            broken(oldRole)
              ? `Put a new disk in ${oldDisk.id}'s place, so ${pool} is protected again.`
              : `Put a new disk in ${oldDisk.id}'s place before it fails.`
          }
          icon={<Icon name="disk" mark="create" size={24} motion="none" />}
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
        open={confirm && !busy}
        onOpenChange={setConfirm}
        chosen={chosen}
        confirmLabel={primary}
        onConfirm={start}
      />
    </Page>
  );
}

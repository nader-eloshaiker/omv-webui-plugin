// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Add a disk, redesigned (docs/design/redesign-raid.md 5; the words and rules of
// phase-5-raid.md 4.1 to 4.8 where 5 does not change them). Development only (UI-11). What the disk
// is for (asked only of an OK, idle RAID5 or RAID6, with no default, D15; otherwise stated), then which
// disk, as drive cards. The rail draws the array as it will be, the new disk joining it or standing
// apart as a spare, and says, loss first, what pressing the button does; the button opens Add
// storage's erase confirmation. The lab never writes (UI-4).
import type { Consequence } from "@atrium-ui/react-ui-components";
import {
  ActionBar,
  ChoiceCard,
  ChoiceCards,
  ConsequenceList,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  Page,
  StatementRow,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { Info, ShieldCheck } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ArrayPicture } from "../../components/molecules/ArrayPicture.tsx";
import { DriveCards } from "../../components/molecules/DriveCards.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";
import "./raid-forms.css";
import {
  driveGroups,
  SDD_EMPTY,
  SDE,
  size,
  SMALL_DISK,
  SYSTEM_DISK,
  type LabDisk,
} from "./raidFormModel.tsx";
import {
  CannotUse,
  RaidEraseDialog,
  RaidFormHeader,
} from "./RaidFormParts.tsx";
import { LEVEL_WORD, ROLE_WORDS } from "./words.ts";

type Purpose = "replace" | "spare" | "bigger";

interface Scenario {
  level: KnownLevel;
  /** The array as it is now. */
  members: PictureMember[];
  /** The array's usable size now, for "now 16.0 GiB". */
  sizeGiB: number;
  offered: LabDisk[];
  /** Fixed by the array's state, or asked (null). */
  purpose: Purpose | null;
  line: string;
}

const m = (id: string, role: PictureMember["role"]): PictureMember => ({
  id,
  role,
  shape: "hdd",
});

const REPLACE: Scenario = {
  level: "raid1",
  members: [m("", "missing"), m("sdc", "working")],
  sizeGiB: 8,
  offered: [SDD_EMPTY, SDE],
  purpose: "replace",
  line: "Replace the missing disk, so md0 is protected again.",
};

const PURPOSE: Scenario = {
  level: "raid5",
  members: [m("sdb", "working"), m("sdc", "working"), m("sdd", "working")],
  sizeGiB: 16,
  offered: [SDE],
  purpose: null,
  line: "Give md0 a disk that waits for a failure, or more space.",
};

const BLOCKED = [SYSTEM_DISK, SMALL_DISK];
const ICON = "size-4";

/** The array as it will be: the new disk in the missing slot, apart as a spare, or joining. */
function membersAfter(
  scenario: Scenario,
  purpose: Purpose | null,
  chosen: readonly LabDisk[],
): PictureMember[] {
  const [first] = chosen;
  if (purpose === "replace" && first) {
    let placed = false;
    return scenario.members.map((member) => {
      if (!placed && member.role === "missing") {
        placed = true;
        return m(first.id, "joining");
      }
      return member;
    });
  }
  if (purpose === "spare" && first) {
    return [...scenario.members, { ...m(first.id, "spare"), adding: true }];
  }
  if (purpose === "bigger") {
    return [...scenario.members, ...chosen.map((d) => m(d.id, "joining"))];
  }
  return scenario.members;
}

export function RaidAddLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const scenario = state === "purpose" ? PURPOSE : REPLACE;
  const [purpose, setPurpose] = useState<Purpose | null>(scenario.purpose);
  // When exactly one disk is offered, it is chosen (4.3 A2); the replace state shows sdd chosen.
  const [disks, setDisks] = useState<string[]>(() =>
    scenario.offered.length === 1 ? [scenario.offered[0]?.id ?? ""] : ["sdd"],
  );
  const [confirm, setConfirm] = useState(state === "confirm");
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const purposeRef = useRef<HTMLDivElement>(null);
  const disksRef = useRef<HTMLDivElement>(null);
  const railHeadingId = useId();
  const purposeErrorId = useId();
  const diskErrorId = useId();

  const chosen = scenario.offered.filter((d) => disks.includes(d.id));
  const [first] = chosen;
  const bigger = purpose === "bigger";
  const ready = purpose !== null && first !== undefined;

  const problems: { id: string; message: string }[] = [];
  if (attempt > 0) {
    if (purpose === null) {
      problems.push({ id: "purpose", message: "Choose what the disk is for." });
    }
    if (first === undefined) {
      problems.push({
        id: "disks",
        message: bigger ? "Choose at least 1 disk." : "Choose a disk.",
      });
    }
  }
  const purposeProblem = problems.find((p) => p.id === "purpose");
  const diskProblem = problems.find((p) => p.id === "disks");

  let primary = "Add the disk";
  if (ready) {
    const erase =
      chosen.length > 1
        ? `Erase ${String(chosen.length)} disks`
        : `Erase ${first.id}`;
    primary =
      purpose === "replace"
        ? `${erase} and replace the missing disk`
        : purpose === "spare"
          ? `${erase} and keep it as a spare`
          : `${erase} and make md0 bigger`;
  }

  const press = () => {
    if (!ready) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const goTo = (id: string) => {
    const root = id === "purpose" ? purposeRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  // ─── The summary: the loss, what happens, protection after, when (5) ───────────────────────
  const items: Consequence[] = [];
  if (first) {
    const erases =
      chosen.length > 1
        ? `Erases ${String(chosen.length)} disks`
        : `Erases ${first.id}`;
    const rest =
      chosen.length > 1
        ? `: ${chosen.map((d) => d.id).join(" and ")} (${String(chosen.length)}\u00a0×\u00a0${size(first.sizeGiB)}).`
        : `, an empty ${size(first.sizeGiB)} hard disk. Anything left on it is overwritten.`;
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
  if (purpose === null) {
    items.push({
      id: "what",
      icon: arrayIcon,
      words: "Choose what the disk is for, and this says what happens to md0.",
    });
  } else if (purpose === "replace") {
    items.push({
      id: "what",
      icon: arrayIcon,
      words: first
        ? `md0 rebuilds onto ${first.id}. It takes about as long as reading the whole disk, and its files can be used meanwhile.`
        : "md0 rebuilds onto the disk you choose.",
      content: first ? (
        <>
          md0 rebuilds onto <strong>{first.id}</strong>. It takes about as long
          as reading the whole disk, and its files can be used meanwhile.
        </>
      ) : undefined,
    });
    items.push({
      id: "after",
      icon: <ShieldCheck aria-hidden="true" className={ICON} />,
      words: "Then it can lose 1 disk again.",
      content: (
        <>
          Then it can lose <strong>1 disk</strong> again.
        </>
      ),
    });
  } else if (purpose === "spare") {
    items.push({
      id: "what",
      icon: arrayIcon,
      words: `${first?.id ?? "The disk"} waits as a spare. When a disk fails, md0 rebuilds onto it by itself.`,
    });
    items.push({
      id: "after",
      icon: <ShieldCheck aria-hidden="true" className={ICON} />,
      words: "It adds no space. You can take it out again later.",
    });
  } else {
    const grown = scenario.sizeGiB + chosen.length * (first?.sizeGiB ?? 0);
    items.push({
      id: "what",
      icon: arrayIcon,
      words: `md0 grows to about ${size(grown)}, now ${size(scenario.sizeGiB)}. Reshaping takes many hours, often a day or more, and cannot be undone.`,
      content: (
        <>
          md0 grows to about <strong>{size(grown)}</strong>, now{" "}
          {size(scenario.sizeGiB)}. Reshaping takes many hours, often a day or
          more, and cannot be undone.
        </>
      ),
    });
    items.push({
      id: "after",
      icon: <Icon name="file-system" size={16} motion="none" />,
      words:
        "Then grow the file system on it, on the file system's page, so it uses the new space.",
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

  // ─── The questions ─────────────────────────────────────────────────────────────────────────
  const glyph = (role: "spare" | "joining") => (
    <ArrayPicture
      level="raid5"
      size="small"
      members={[
        m("a", "working"),
        m("b", "working"),
        m("c", "working"),
        m("d", role),
      ]}
    />
  );
  const each = size(SDE.sizeGiB);

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        Skip to the summary
      </a>
      {wide ? null : errorSummary}
      <FormSection question="What is the disk for?">
        {scenario.purpose === "replace" ? (
          <StatementRow
            icon={<Icon name="raid-array" size={20} motion="none" />}
          >
            It{" "}
            <strong className="font-semibold text-foreground">
              replaces the missing disk
            </strong>
            . md0 then rebuilds onto it.
          </StatementRow>
        ) : (
          <div
            ref={purposeRef}
            key={purposeProblem ? attempt : undefined}
            className="flex flex-col gap-3"
          >
            <ChoiceCards<Purpose>
              aria-label="What the disk is for"
              aria-describedby={purposeProblem ? purposeErrorId : undefined}
              invalid={purposeProblem !== undefined}
              value={purpose}
              onValueChange={(next) => {
                setPurpose(next);
                if (next !== "bigger") {
                  setDisks((d) => d.slice(0, 1));
                }
              }}
            >
              <ChoiceCard
                value="spare"
                title="Keep it as a spare"
                line="It waits, and the NAS rebuilds onto it by itself when a disk fails. It adds no space."
                fact="You can take it out again later."
                glyph={glyph("spare")}
              />
              <ChoiceCard
                value="bigger"
                title="Make the array bigger"
                line={`Adds about ${each} for each disk.`}
                fact="Takes many hours, often a day or more, and cannot be undone."
                glyph={glyph("joining")}
              />
            </ChoiceCards>
            {purposeProblem ? (
              <p
                id={purposeErrorId}
                className="flex items-center gap-2 text-sm font-medium text-critical-label"
              >
                {purposeProblem.message}
              </p>
            ) : null}
          </div>
        )}
      </FormSection>

      <FormSection question={bigger ? "Which disks?" : "Which disk?"}>
        <div
          ref={disksRef}
          key={diskProblem ? attempt : undefined}
          className="flex flex-col gap-3"
        >
          <DriveCards
            label={bigger ? "Disks to add" : "Disk"}
            multiple={bigger}
            groups={driveGroups(scenario.offered)}
            value={disks}
            invalid={diskProblem !== undefined}
            errorId={diskProblem ? diskErrorId : undefined}
            onChange={setDisks}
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
    </div>
  );

  // ─── The rail ──────────────────────────────────────────────────────────────────────────────
  const picture = (
    <div className="lrf-array">
      <ArrayPicture
        level={scenario.level}
        members={membersAfter(scenario, purpose, chosen)}
        words={{ level: LEVEL_WORD[scenario.level], roles: ROLE_WORDS }}
        scale={1.25}
      />
    </div>
  );
  const summary = (
    <ConsequenceList aria-label="What pressing the button does" items={items} />
  );
  const cancel = () => {
    onNote("Cancel would return to md0's page.");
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

  return (
    <Page>
      <div className="flex flex-col gap-8">
        <RaidFormHeader
          crumbs={["md0"]}
          title="Add a disk to md0"
          line={scenario.line}
          icon={<Icon name="disk" mark="create" size={24} motion="none" />}
          onNote={onNote}
        />
        <FormLayout
          ref={layoutRef}
          wide={wide}
          railLabel="What this does"
          questions={questions}
          rail={
            <>
              {picture}
              {wide ? errorSummary : null}
              <h2
                id={railHeadingId}
                tabIndex={-1}
                className="text-section text-foreground outline-hidden"
              >
                What this does
              </h2>
              {summary}
              {wide ? actionBar("rail") : null}
            </>
          }
          bar={actionBar("bar")}
        />
      </div>
      <FormReviewSheet
        open={review}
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
        open={confirm}
        onOpenChange={setConfirm}
        chosen={chosen}
        confirmLabel={primary}
        onConfirm={() => {
          setConfirm(false);
          onNote(
            "The run would follow in the rail, as Create's does: check, add, check it was added, save.",
          );
        }}
      />
    </Page>
  );
}

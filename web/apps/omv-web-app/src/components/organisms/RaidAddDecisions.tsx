// SPDX-License-Identifier: GPL-3.0-or-later
// Add a disk as one form (docs/design/redesign-raid.md 5; phase 5 RAID design 4, where 5 keeps it):
// what the disk is for (asked only of an OK, idle RAID5 or RAID6, with no default, D15; otherwise
// stated), then which disk as drive cards, one unless the array is made bigger (D14). The rail draws
// the array as it will be, the new disk joining it or standing apart as a spare in the action stroke,
// and says, loss first, what pressing the button does. The primary opens Add storage's erase
// confirmation, every device name typed (UI-8); the run follows in the rail (RaidRunView).
//
// What is offered is the stricter of the plugin's list and the disk-use model, with disks smaller than
// the array's listed as too small (0.7); nothing when a read fails. Nothing is chosen from the address.
import {
  ActionBar,
  Button,
  ChoiceCard,
  ChoiceCards,
  ConsequenceList,
  EmptyState,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  FormSection,
  Icon,
  Skeleton,
  StatementRow,
  useFormLayoutWide,
} from "@atrium-ui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useKeptDriveKinds } from "../../hooks/useKeptDriveKinds.ts";
import { useRaidApi } from "../../hooks/useRaidApi.ts";
import { useRaidDiskChoices } from "../../hooks/useRaidDiskChoices.ts";
import { useRaidDriveKinds } from "../../hooks/useRaidDriveKinds.ts";
import { useRaidFormWords } from "../../hooks/useRaidFormWords.tsx";
import type { ArrayView } from "../../hooks/useRaidView.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import {
  addChoicesOf,
  addProblems,
  choicesOfTargets,
  initialPurpose,
  keyOf,
  membersAfter,
  modeOfRun,
  offeredOf,
  pickedOf,
  runFor,
  shortName,
} from "../../raid/raidForm.ts";
import {
  levelKey,
  type AddMode,
  type KnownLevel,
} from "../../raid/raidModel.ts";
import { isKnownLevel, pictureMembers } from "../../raid/raidPages.ts";
import {
  clearRaidFlow,
  raidFlowStore,
  saveAddDraft,
  startRaidFlow,
  type AddPurpose,
} from "../../raid/raidRun.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { ArrayPicture } from "../molecules/ArrayPicture.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { DriveCards } from "../molecules/DriveCards.tsx";
import { EraseDisksDialog } from "../molecules/EraseDisksDialog.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { RaidRunView } from "./RaidRunView.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;
const STRONG = "font-semibold text-foreground";
const ERROR = "flex items-center gap-2 text-sm font-medium text-critical-label";

/** The purpose card's glyph: the array small, with one disk added as this purpose adds it. */
function PurposeGlyph({
  level,
  count,
  role,
}: {
  level: KnownLevel;
  count: number;
  role: "spare" | "joining";
}) {
  const members: PictureMember[] = [
    ...Array.from({ length: count }, (_, i): PictureMember => ({
      id: String(i),
      role: "working",
      shape: "disk",
    })),
    { id: "new", role, shape: "disk", adding: true },
  ];
  return <ArrayPicture level={level} size="small" members={members} />;
}

export function RaidAddDecisions({
  view,
  mode: modeNow,
  minSize,
  name,
}: {
  view: ArrayView;
  /** What the disk can be for now (4.1); a run shows the question it was started from. */
  mode: AddMode;
  /** The smallest member's size: a smaller disk is too small. */
  minSize: number | null;
  /** "md0". */
  name: string;
}) {
  const { t } = useTranslation();
  const words = useRaidFormWords();
  const raidWords = useRaidWords();
  const fsApi = useFsApi();
  const raidApi = useRaidApi();
  const navigate = useNavigate();
  const { row, report } = view;
  const store = useMemoryStore(raidFlowStore);
  const run = runFor(store.run, row);
  const [look, setLook] = useState(
    () => runFor(raidFlowStore.getState().run, row) === null,
  );
  const { choices, retry, rescan, rescanning } = useRaidDiskChoices(minSize, {
    look,
  });
  const disks = useDiskList();
  const kinds = useKeptDriveKinds(disks.data?.data);
  const shapeOf = useRaidDriveKinds(disks.data?.data);

  const [chosen, setChosen] = useState<readonly string[]>(() => {
    const saved = raidFlowStore.getState().add;
    return saved?.uuid === row.uuid ? saved.chosen : [];
  });
  const [purpose, setPurpose] = useState<AddPurpose | null>(() => {
    const saved = raidFlowStore.getState().add;
    return initialPurpose(
      modeNow,
      saved?.uuid === row.uuid ? saved.purpose : null,
    );
  });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const purposeRef = useRef<HTMLDivElement>(null);
  const disksRef = useRef<HTMLDivElement>(null);
  const railHeadingId = useId();
  const purposeErrorId = useId();
  const diskErrorId = useId();

  // While a run lasts, the questions show what it was started with, whatever the disks are now.
  const fixed = run?.choices.kind === "add" ? run.choices : null;
  const mode =
    fixed === null ? modeNow : modeOfRun(fixed.purpose, fixed.array.level);
  const shownPurpose = fixed === null ? purpose : fixed.purpose;
  const shownKeys =
    fixed === null ? chosen : fixed.targets.map((x) => x.disk.devicefile);
  const offered = fixed === null ? choices : choicesOfTargets(fixed.targets);
  const known = offered.state === "known" ? offered : null;
  const offeredList = known === null ? [] : offeredOf(known);
  const bigger = shownPurpose === "bigger";
  const picked = pickedOf(shownKeys, offeredList, bigger);
  const next =
    fixed ??
    addChoicesOf(row, report, purpose, picked, minSize, disks.data?.data);
  const listed = report !== null && report.known ? report : null;
  const short =
    fixed !== null
      ? fixed.roles.missing + fixed.roles.failed
      : (listed?.missing ?? 0) + (listed?.failed ?? 0);
  const failed =
    fixed !== null
      ? fixed.takeOut !== null
      : (listed?.members.some((m) => m.role === "failed") ?? false);
  const problems = attempt > 0 ? addProblems(purpose, picked.length) : [];
  const primary = words.addPrimary(shownPurpose, picked, name, failed);
  const hasFs = view.used.kind === "known" && view.used.configured.length > 0;
  const items = words.addConsequences({
    row,
    name,
    purpose: shownPurpose,
    picked,
    kinds,
    short,
    takeOut: next?.takeOut ?? null,
    hasFs,
    estimate: next?.estimate ?? null,
    primary,
  });

  const press = () => {
    if (run !== null) {
      return;
    }
    if (addProblems(purpose, picked.length).length > 0) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const start = () => {
    if (run !== null || next === null || purpose === null) {
      return;
    }
    saveAddDraft({ uuid: row.uuid, chosen: picked.map(keyOf), purpose });
    setConfirm(false);
    setReview(false);
    // The run shows the disks it was started with; the list is read again when it ends.
    setLook(false);
    startRaidFlow(
      fsApi,
      raidApi,
      {
        erase: (device) => t("addStorage.task.erase", { device }),
        fsCandidates: t("addStorage.task.candidates"),
        fsCreate: (device) => t("raidCreate.task.createFs", { device }),
        clear: (device) => t("raidCreate.task.clear", { device }),
        apply: t("pending.applyTask"),
      },
      next,
    );
  };

  /** "Change choices", "Start again": the run is forgotten and the disks read again. */
  const back = () => {
    setAttempt(0);
    clearRaidFlow();
    setLook(true);
    retry();
  };

  const goTo = (id: string) => {
    const root = id === "purpose" ? purposeRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  if (run === null && known !== null && offeredList.length === 0) {
    return (
      <div className="flex max-w-160 flex-col gap-5">
        <EmptyState
          action={
            <Button
              variant="neutral"
              loading={rescanning}
              onClick={rescanning ? undefined : () => void rescan()}
            >
              {rescanning ? t("addStorage.rescanning") : t("addStorage.rescan")}
            </Button>
          }
        >
          {t("raidAdd.none", { size: formatBytes(minSize ?? 0) })}
        </EmptyState>
        <p className="max-w-prose text-sm">{t("raidAdd.removedNote")}</p>
        <CannotUseList unusable={known.unusable} kinds={kinds} defaultOpen />
      </div>
    );
  }

  const purposeProblem = problems.find((p) => p.field === "purpose");
  const diskProblem = problems.find((p) => p.field === "disks");
  const key = levelKey(row.level);
  const level = isKnownLevel(key) ? key : null;

  const errorSummary = (
    <ErrorSummary
      title={t("addStorage.problems", { count: problems.length })}
      problems={problems.map((p) => ({
        id: p.field,
        message: words.problemText(p),
      }))}
      attempt={problems.length > 0 ? attempt : 0}
      onGo={goTo}
    />
  );

  let disksField;
  if (offered.state === "loading") {
    disksField = (
      <div role="status" aria-busy="true" className="flex flex-col gap-3">
        <p className="max-w-prose text-muted-foreground">
          {t("raidAdd.looking")}
        </p>
        <div aria-hidden="true" className="flex flex-col gap-2">
          {["a", "b"].map((r) => (
            <Skeleton key={r} shape="block" className="h-20" />
          ))}
        </div>
      </div>
    );
  } else if (offered.state === "failed") {
    disksField = (
      <ReadFailed error={offered.error} onRetry={retry}>
        {t("raidCreate.checkFailed")}
      </ReadFailed>
    );
  } else {
    disksField = (
      <div
        ref={disksRef}
        key={diskProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        <DriveCards
          label={bigger ? t("raidAdd.disks") : t("raidAdd.disk")}
          multiple={bigger}
          groups={words.driveGroups(offered, kinds)}
          value={picked.map(keyOf)}
          invalid={diskProblem !== undefined}
          errorId={diskProblem ? diskErrorId : undefined}
          onChange={setChosen}
        />
        {diskProblem ? (
          <p id={diskErrorId} className={ERROR}>
            {words.problemText(diskProblem)}
          </p>
        ) : null}
      </div>
    );
  }

  const purposeField =
    mode === "either" && level !== null ? (
      <div
        ref={purposeRef}
        key={purposeProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        <ChoiceCards<AddPurpose>
          aria-label={t("raidAdd.purpose")}
          aria-describedby={purposeProblem ? purposeErrorId : undefined}
          invalid={purposeProblem !== undefined}
          value={shownPurpose}
          onValueChange={(value) => {
            setPurpose(value);
            if (value !== "bigger") {
              setChosen((c) => c.slice(0, 1));
            }
          }}
        >
          <ChoiceCard
            value="spare"
            title={t("raidAdd.purposeSpare")}
            line={t("raidAdd.purposeSpareLine")}
            fact={t("raidAdd.purposeSpareFact")}
            glyph={
              <PurposeGlyph level={level} count={row.numdevices} role="spare" />
            }
          />
          <ChoiceCard
            value="bigger"
            title={t("raidAdd.purposeBigger")}
            line={t("raidAdd.purposeBiggerLine", {
              added: formatBytes(minSize ?? 0),
            })}
            fact={t("raidAdd.purposeBiggerFact")}
            glyph={
              <PurposeGlyph
                level={level}
                count={row.numdevices}
                role="joining"
              />
            }
          />
        </ChoiceCards>
        {purposeProblem ? (
          <p id={purposeErrorId} className={ERROR}>
            {words.problemText(purposeProblem)}
          </p>
        ) : null}
      </div>
    ) : (
      <StatementRow icon={<Icon name="raid-array" size={20} motion="none" />}>
        <Trans
          i18nKey={
            mode === "replace"
              ? failed
                ? "raidAdd.fixed.replaceFailed"
                : "raidAdd.fixed.replace"
              : "raidAdd.fixed.spare"
          }
          values={{ name }}
          components={{ strong: <strong className={STRONG} /> }}
        />
      </StatementRow>
    );

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addStorage.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      <FormSection question={t("raidAdd.question.purpose")}>
        {purposeField}
      </FormSection>
      <FormSection
        question={
          bigger ? t("raidAdd.question.disks") : t("raidAdd.question.disk")
        }
      >
        {disksField}
        {known === null ? null : (
          <CannotUseList
            unusable={known.unusable}
            kinds={kinds}
            defaultOpen={false}
          />
        )}
      </FormSection>
    </div>
  );

  // The array as it will be: the new disks drawn as being added until the run is done.
  const members = membersAfter(
    pictureMembers(report, view.state, shapeOf) ?? [],
    shownPurpose,
    picked.map((c) => ({
      id: shortName(c.disk.canonicaldevicefile),
      shape: kinds.get(c.disk.devicename) ?? "disk",
    })),
    run?.phase.kind !== "done",
  );
  const picture =
    level === null || members.length === 0 ? null : (
      <div className="pt-1 pb-2">
        <ArrayPicture
          level={level}
          members={members}
          words={raidWords.pictureWords(level)}
          scale={1.25}
        />
      </div>
    );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const address = name;
  const cancel = () => {
    void navigate({ to: "/storage/md/$array", params: { array: address } });
  };
  const actionBar = (placement: "rail" | "bar") => (
    <ActionBar
      placement={placement}
      primaryLabel={primary}
      onPrimary={press}
      cancelLabel={t("addStorage.cancel")}
      onCancel={cancel}
      shortcut={SHORTCUT}
      summary={placement === "bar" ? items[0]?.words : undefined}
      reviewLabel={placement === "bar" ? t("addStorage.review") : undefined}
      onReview={
        placement === "bar"
          ? () => {
              setReview(true);
            }
          : undefined
      }
    />
  );

  const rail = (
    <>
      {picture}
      {run === null ? (
        <>
          {wide ? errorSummary : null}
          <h2
            id={railHeadingId}
            tabIndex={-1}
            className="text-section text-foreground outline-hidden"
          >
            {t("addStorage.whatThisDoes")}
          </h2>
          {summary}
          {wide ? actionBar("rail") : null}
        </>
      ) : (
        <RaidRunView
          run={run}
          headingId={railHeadingId}
          onBack={back}
          onAgain={back}
        />
      )}
    </>
  );

  return (
    <>
      <FormLayout
        ref={layoutRef}
        wide={wide}
        busy={run !== null}
        railLabel={t("addStorage.whatThisDoes")}
        questions={questions}
        rail={rail}
        bar={run === null ? actionBar("bar") : undefined}
      />
      <FormReviewSheet
        open={review && run === null}
        onOpenChange={setReview}
        title={t("addStorage.whatThisDoes")}
      >
        {picture}
        {summary}
        <ActionBar
          primaryLabel={primary}
          onPrimary={() => {
            setReview(false);
            press();
          }}
          cancelLabel={t("addStorage.cancel")}
          onCancel={() => {
            setReview(false);
          }}
        />
      </FormReviewSheet>
      {picked.length > 0 ? (
        <EraseDisksDialog
          open={confirm && run === null}
          onOpenChange={setConfirm}
          words={words.eraseWords(picked, kinds, primary)}
          cancelLabel={t("addStorage.cancel")}
          listLabel={t("addStorage.erase.listLabel")}
          onConfirm={start}
        />
      ) : null}
    </>
  );
}

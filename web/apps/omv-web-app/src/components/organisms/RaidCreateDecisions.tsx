// SPDX-License-Identifier: GPL-3.0-or-later
// Create a RAID array as one form (docs/design/redesign-raid.md 4; phase 5 RAID design 3, where 4
// keeps it): the questions on the left, the outcome rail on the right (the picture with the level's
// blocks, "What this does" with the loss first, the action bar), and on a narrow page the bar with
// Review. The primary opens Add storage's erase confirmation for every chosen disk, each device name
// typed (UI-8); the run then happens in place, the questions read only and the rail showing its steps,
// its decisions and its end (RaidRunView).
//
// What is offered is the stricter of the plugin's list and the disk-use model, and nothing when any
// read fails (raidChoices, 0.7). The level follows the disks until the person chooses one; Stripe is
// never chosen for them (P3), not even from a draft. Nothing is chosen from the address. One RAID run
// at a time per session (raidRun).
import {
  ActionBar,
  Button,
  ConsequenceList,
  EmptyState,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  useFormLayoutWide,
} from "@omv-webui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useKeptDriveKinds } from "../../hooks/useKeptDriveKinds.ts";
import { useRaidApi } from "../../hooks/useRaidApi.ts";
import { useRaidDiskChoices } from "../../hooks/useRaidDiskChoices.ts";
import { useRaidFormWords } from "../../hooks/useRaidFormWords.tsx";
import { glyphDiskCount, levelWidth } from "../../raid/arrayPicture.ts";
import {
  blankCreateForm,
  choicesOfTargets,
  chosenOf,
  createChoicesOf,
  createFormOfDraft,
  createFormOfRun,
  createProblems,
  draftOfCreateForm,
  enoughFor,
  KNOWN_LEVEL,
  levelOf,
  offeredOf,
  type CreateForm,
} from "../../raid/raidForm.ts";
import {
  clearRaidFlow,
  raidFlowStore,
  saveCreateDraft,
  startRaidFlow,
} from "../../raid/raidRun.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { LevelBlocks } from "../atoms/LevelBlocks.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { EraseDisksDialog } from "../molecules/EraseDisksDialog.tsx";
import { StoragePicture } from "../molecules/StoragePicture.tsx";
import { RaidCreateQuestions } from "./RaidCreateQuestions.tsx";
import { RaidRunView } from "./RaidRunView.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

export function RaidCreateDecisions() {
  const { t } = useTranslation();
  const words = useRaidFormWords();
  const fsApi = useFsApi();
  const raidApi = useRaidApi();
  const navigate = useNavigate();
  const store = useMemoryStore(raidFlowStore);
  const run = store.run?.choices.kind === "create" ? store.run : null;
  // A form that opens on a run shows what the run was started with, and looks for disks only when it
  // is used again.
  const [look, setLook] = useState(() => raidFlowStore.getState().run === null);
  const { choices, retry, rescan, rescanning } = useRaidDiskChoices(null, {
    look,
  });
  const disks = useDiskList();
  const kinds = useKeptDriveKinds(disks.data?.data);

  const [form, setForm] = useState<CreateForm>(() => {
    const { run: now, create } = raidFlowStore.getState();
    return now?.choices.kind === "create"
      ? createFormOfRun(now.choices, create)
      : createFormOfDraft(create);
  });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(false);
  const [formatsOpen, setFormatsOpen] = useState(form.hold !== "ext4");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const levelsRef = useRef<HTMLDivElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();
  const diskErrorId = useId();
  const levelErrorId = useId();

  // While a run lasts, the questions show what it was started with, whatever the disks are now.
  const shown =
    run?.choices.kind === "create"
      ? createFormOfRun(run.choices, store.create)
      : form;
  const offered =
    run === null ? choices : choicesOfTargets(run.choices.targets);
  const known = offered.state === "known" ? offered : null;
  const chosen = known === null ? [] : chosenOf(shown.disks, offeredOf(known));
  const count = chosen.length;
  const level = levelOf(shown, count);
  const enough = enoughFor(level, count);
  const problems = attempt > 0 ? createProblems(form, count) : [];
  const primary = words.createPrimary(level, count);
  const items = words.createConsequences(shown, chosen, kinds, primary);

  const change = (patch: Partial<CreateForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    const found = createProblems(form, count);
    if (found.length > 0) {
      // A tag list too long is fixed inside More options: it opens to show the field and its message.
      if (found.some((p) => p.field === "tags")) {
        setOptionsOpen(true);
      }
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const start = () => {
    const next = createChoicesOf(form, chosen);
    if (run !== null || next === null) {
      return;
    }
    saveCreateDraft(draftOfCreateForm(form));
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

  /** "Change choices": the run is forgotten, the disks read again, the choices kept. */
  const back = () => {
    setAttempt(0);
    clearRaidFlow();
    setLook(true);
    retry();
  };

  /** "Start again", "Create another array": a fresh form. */
  const again = () => {
    setForm(blankCreateForm());
    setFormatsOpen(false);
    setOptionsOpen(false);
    setAttempt(0);
    clearRaidFlow();
    setLook(true);
    retry();
  };

  const goTo = (id: string) => {
    if (id === "tags") {
      setOptionsOpen(true);
      requestAnimationFrame(() => {
        tagsRef.current?.focus();
      });
      return;
    }
    const root = id === "level" ? levelsRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  if (run === null && known !== null && offeredOf(known).length < 2) {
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
          {t("raidCreate.notEnough")}
        </EmptyState>
        <CannotUseList unusable={known.unusable} kinds={kinds} defaultOpen />
      </div>
    );
  }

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

  const shownLevel = KNOWN_LEVEL[level ?? "mirror"];
  const glyphDisks = glyphDiskCount(shownLevel, count);
  const pictureWords = words.createPictureWords(shown, chosen);
  const picture = (
    <StoragePicture
      several
      devices={words.pictureDevices(chosen, kinds)}
      blocks={{
        width: levelWidth(glyphDisks),
        node: <LevelBlocks level={shownLevel} disks={glyphDisks} />,
      }}
      ready={enough}
      live={run?.phase.kind === "done"}
      end={shown.hold === "empty" ? "array" : "folders"}
      words={{
        ...pictureWords,
        band: (
          <Trans
            i18nKey="addStorage.picture.bandSeveral"
            components={{
              erased: <tspan className="fill-warning-label font-semibold" />,
            }}
          />
        ),
      }}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/md" });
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
          onAgain={again}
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
        questions={
          <div className="flex flex-col">
            <a
              href={`#${railHeadingId}`}
              className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
            >
              {t("addStorage.skipToSummary")}
            </a>
            {wide ? null : errorSummary}
            <RaidCreateQuestions
              form={shown}
              onChange={change}
              choices={offered}
              kinds={kinds}
              problems={problems}
              attempt={attempt}
              ids={{ disks: diskErrorId, level: levelErrorId }}
              disksRef={disksRef}
              levelsRef={levelsRef}
              tagsRef={tagsRef}
              formatsOpen={formatsOpen}
              onFormatsOpen={() => {
                setFormatsOpen(true);
              }}
              optionsOpen={optionsOpen}
              onOptionsOpen={setOptionsOpen}
              onRetry={retry}
            />
          </div>
        }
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
      {chosen.length > 0 ? (
        <EraseDisksDialog
          open={confirm && run === null}
          onOpenChange={setConfirm}
          words={words.eraseWords(chosen, kinds, primary)}
          cancelLabel={t("addStorage.cancel")}
          listLabel={t("addStorage.erase.listLabel")}
          onConfirm={start}
        />
      ) : null}
    </>
  );
}

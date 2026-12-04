// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage as one form (docs/design/redesign-add-storage.md 1; phase 5 file-systems design 6, 7):
// the questions on the left, the outcome rail on the right (the picture, "What this does" with the
// loss first, the action bar), and on a narrow page the bar with Review. The primary opens the erase
// confirmation, which names every disk exactly and asks for every device name to be typed (6.5, 7.2,
// UI-8); it replaces the old summary step. The run then happens in place: the questions stay, read
// only, and the rail shows its steps, its decisions and its end (AddStorageRun).
//
// What is offered is the stricter of the server's list and the disk-use model, and nothing when any
// read fails (storageChoices). Nothing is chosen from the address; a disk handed over from its page
// is chosen only while it is still offered. One run at a time per session (flowRun).
import {
  ActionBar,
  ConsequenceList,
  ErasedDisks,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  TypeToConfirmDialog,
  useFormLayoutWide,
} from "@omv-webui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  choicesOfRun,
  chosenOf,
  draftsOf,
  formOfRun,
  initialForm,
  newSizeBytes,
  storageProblems,
  switchMode,
  toFlowChoices,
  type StorageForm,
} from "../../filesystems/addStorageForm.ts";
import {
  clearFlow,
  flowStore,
  saveDraft,
  startFlow,
  type FlowKind,
} from "../../filesystems/flowRun.ts";
import { fsSession, takeHandoff } from "../../filesystems/fsSession.ts";
import { allChoices } from "../../filesystems/storageChoices.ts";
import { useAddStorageWords } from "../../hooks/useAddStorageWords.tsx";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useDriveKinds } from "../../hooks/useDriveKinds.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useRaidPlugin } from "../../hooks/useRaidReads.ts";
import { useStorageChoices } from "../../hooks/useStorageChoices.ts";
import { useZfsPlugin } from "../../hooks/useZfsReads.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { StoragePicture } from "../molecules/StoragePicture.tsx";
import { AddStorageQuestions, NothingToUse } from "./AddStorageQuestions.tsx";
import { AddStorageRun } from "./AddStorageRun.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

export function AddStorageDecisions({
  requested,
  onModeChange,
}: {
  /** The mode the address asked for: `add` opens with one disk, `add-multi` with several. */
  requested: FlowKind;
  /** The mode shown, so the page's title follows it. */
  onModeChange: (mode: FlowKind) => void;
}) {
  const { t } = useTranslation();
  const words = useAddStorageWords();
  const api = useFsApi();
  const navigate = useNavigate();
  const { run, draft } = useMemoryStore(flowStore);
  // A form that opens on a run under way shows what the run was started with, and looks for disks
  // only when it is used again.
  const [openedOnRun] = useState(() => flowStore.getState().run !== null);
  const storage = useStorageChoices({ lookOnOpen: !openedOnRun });
  const disks = useDiskList();
  // Looking for disks reads them, so once it has ended, a disk the list reports awake is read once
  // for its kind, as the dashboard does (journal, 2026-12-04): a disk just plugged in is drawn as what
  // it is. A disk reported asleep is never read for it here, and nothing is read during a run.
  const kinds = useDriveKinds(disks.data?.data, true, {
    read: run === null && storage.choices.state === "known",
  });
  const plugins = {
    raid: useRaidPlugin(true) === "installed",
    zfs: useZfsPlugin(true) === "installed",
  };

  const [form, setForm] = useState<StorageForm>(() => {
    const { run: now, draft: drafts } = flowStore.getState();
    return now === null
      ? initialForm(requested, drafts, fsSession.getState().handoff)
      : formOfRun(now.choices, drafts[now.choices.kind]);
  });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(false);
  const [formatsOpen, setFormatsOpen] = useState(form.format !== "ext4");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();
  const diskErrorId = useId();

  // The handed-over disk is taken once (StrictMode runs the initializer twice, so not in it). A
  // form that opens on a run leaves it for when the form opens without one.
  useEffect(() => {
    if (!openedOnRun) {
      takeHandoff();
    }
  }, [openedOnRun]);

  // While a run lasts, the questions show what it was started with, whatever the disks are now.
  const shown =
    run === null ? form : formOfRun(run.choices, draft[run.choices.kind]);
  const offered = run === null ? storage.choices : choicesOfRun(run.choices);
  const known = offered.state === "known" ? offered : null;
  const chosen = known === null ? [] : chosenOf(shown, known);
  const made = newSizeBytes(shown, chosen);
  const problems = attempt > 0 ? storageProblems(form, chosen) : [];
  const primary = words.primaryLabel(shown, chosen);
  const items = words.consequences(shown, chosen, kinds, made, primary);
  const dialog = words.eraseDialog(shown, chosen, kinds);

  useEffect(() => {
    onModeChange(shown.mode);
  }, [shown.mode, onModeChange]);

  const change = (patch: Partial<StorageForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };
  const changeMode = (mode: FlowKind) => {
    setForm((f) => switchMode(f, mode, known));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    const found = storageProblems(form, chosen);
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
    if (run !== null || chosen.length === 0) {
      return;
    }
    const drafts = draftsOf(form);
    saveDraft("single", drafts.single);
    saveDraft("multi", drafts.multi);
    setConfirm(false);
    setReview(false);
    startFlow(
      api,
      {
        candidates: t("addStorage.task.candidates"),
        erase: (device) => t("addStorage.task.erase", { device }),
        create: (device) => t("addStorage.task.create", { device }),
        apply: t("pending.applyTask"),
        undo: t("pending.undoTask"),
      },
      toFlowChoices(form, chosen),
    );
  };

  /** "Choose another disk", "Choose again": the device is no longer chosen, and the disks are read again. */
  const back = () => {
    setForm((f) =>
      f.mode === "multi" ? { ...f, several: [] } : { ...f, one: null },
    );
    setAttempt(0);
    clearFlow();
    storage.retry();
  };

  /** "Add more storage", "Start again": a fresh form, in the same mode. */
  const again = () => {
    const handoff = fsSession.getState().handoff;
    takeHandoff();
    setForm((f) =>
      initialForm(handoff === null ? f.mode : "single", {}, handoff),
    );
    setFormatsOpen(false);
    setOptionsOpen(false);
    setAttempt(0);
    clearFlow();
    storage.retry();
  };

  const goTo = (id: string) => {
    if (id === "tags") {
      setOptionsOpen(true);
      requestAnimationFrame(() => {
        tagsRef.current?.focus();
      });
      return;
    }
    const control = disksRef.current?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  if (
    run === null &&
    storage.choices.state === "known" &&
    allChoices(storage.choices).length === 0
  ) {
    return (
      <NothingToUse
        choices={storage.choices}
        kinds={kinds}
        onRescan={() => void storage.rescan()}
        rescanning={storage.rescanning}
      />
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

  const picture = (
    <StoragePicture
      several={shown.mode === "multi"}
      devices={words.pictureDevices(chosen, kinds)}
      way={shown.profile}
      ready={made !== null}
      live={run?.phase.kind === "done"}
      words={words.pictureWords(shown, chosen, kinds, made)}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/filesystems" });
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
        <AddStorageRun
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
            <AddStorageQuestions
              form={shown}
              onChange={change}
              onMode={changeMode}
              storage={offered}
              kinds={kinds}
              problems={problems}
              attempt={attempt}
              diskErrorId={diskErrorId}
              disksRef={disksRef}
              tagsRef={tagsRef}
              formatsOpen={formatsOpen}
              onFormatsOpen={() => {
                setFormatsOpen(true);
              }}
              optionsOpen={optionsOpen}
              onOptionsOpen={setOptionsOpen}
              onRetry={storage.retry}
              plugins={plugins}
              frozen={run !== null}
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
      <TypeToConfirmDialog
        open={confirm && run === null && chosen.length > 0}
        onOpenChange={setConfirm}
        title={dialog.title}
        description={dialog.description}
        confirmText={dialog.confirmText}
        prompt={dialog.prompt}
        confirmLabel={dialog.confirmLabel}
        cancelLabel={t("addStorage.cancel")}
        onConfirm={start}
      >
        <ErasedDisks
          disks={dialog.disks}
          listLabel={t("addStorage.erase.listLabel")}
        />
      </TypeToConfirmDialog>
    </>
  );
}

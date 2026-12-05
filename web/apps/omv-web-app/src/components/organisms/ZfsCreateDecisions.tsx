// SPDX-License-Identifier: GPL-3.0-or-later
// Create a ZFS pool as one form (docs/design/redesign-zfs.md 4; phase 5 ZFS design 3, where 4 keeps
// it): the questions on the left, the outcome rail on the right (the picture with the layout's blocks,
// the pool and the file system it makes, "What this does" with the loss first, the action bar), and on
// a narrow page the bar with Review. The primary opens Add storage's erase confirmation for every
// chosen disk, each device name typed (UI-8), with "This pool has no protection" above the typed
// field for a stripe (P4); the run then happens in place, the questions read only and the rail showing
// its steps, its decisions and its end (ZfsRunView).
//
// What is offered is the stricter of the plugin's list and the disk-use model, and nothing when any
// read fails, the pools' list included (zfsChoices, 0.8). The layout follows the disks until the
// person chooses one; Stripe is never chosen for them (P3), not even from a draft (P4). The pool's
// name is the first free one until they type another (9.1). Nothing is chosen from the address. One
// ZFS run at a time per session (zfsRun).
import {
  ActionBar,
  Button,
  ConsequenceList,
  EmptyState,
  ErrorSummary,
  FormLayout,
  FormReviewSheet,
  InlineAlert,
  useFormLayoutWide,
} from "@omv-webui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useKeptDriveKinds } from "../../hooks/useKeptDriveKinds.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsDiskChoices } from "../../hooks/useZfsDiskChoices.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import { useZfsList } from "../../hooks/useZfsReads.ts";
import { levelWidth } from "../../raid/arrayPicture.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { layoutBlocks, layoutGlyphDisks } from "../../zfs/poolPicture.ts";
import type { ZfsChoices } from "../../zfs/zfsChoices.ts";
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
  inDeviceOrder,
  layoutOf,
  offeredOf,
  poolNameOf,
  type CreateForm,
} from "../../zfs/zfsForm.ts";
import { layoutOfCreate, pools } from "../../zfs/zfsModel.ts";
import {
  clearZfsFlow,
  saveCreateDraft,
  startZfsFlow,
  zfsFlowStore,
} from "../../zfs/zfsRun.ts";
import { LevelBlocks } from "../atoms/LevelBlocks.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { EraseDisksDialog } from "../molecules/EraseDisksDialog.tsx";
import { StoragePicture } from "../molecules/StoragePicture.tsx";
import { ZfsCreateQuestions } from "./ZfsCreateQuestions.tsx";
import { ZfsRunView } from "./ZfsRunView.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

export function ZfsCreateDecisions() {
  const { t } = useTranslation();
  const words = useZfsFormWords();
  const fsApi = useFsApi();
  const zfsApi = useZfsApi();
  const navigate = useNavigate();
  const store = useMemoryStore(zfsFlowStore);
  const run = store.run?.choices.kind === "create" ? store.run : null;
  const live = useZfsDiskChoices();
  const list = useZfsList();
  const disks = useDiskList();
  const kinds = useKeptDriveKinds(disks.data?.data);

  const [form, setForm] = useState<CreateForm>(() => {
    const { run: now, create } = zfsFlowStore.getState();
    return now?.choices.kind === "create"
      ? createFormOfRun(now.choices, create)
      : createFormOfDraft(create);
  });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(false);
  const [holdOpen, setHoldOpen] = useState(form.hold !== "fs");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const disksRef = useRef<HTMLDivElement>(null);
  const layoutsRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const fsNameRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();
  const diskErrorId = useId();
  const layoutErrorId = useId();

  // The pools' names are part of what the form must know before anything is offered: the name's
  // default and its check. A failed read offers nothing (fail closed).
  const offeredNow: ZfsChoices = list.isError
    ? { state: "failed", error: list.error }
    : list.data === undefined && live.choices.state !== "failed"
      ? { state: "loading" }
      : live.choices;
  const taken = pools(list.data?.data ?? []).map((r) => r.path);

  // While a run lasts, the questions show what it was started with, whatever the disks are now.
  const shown =
    run?.choices.kind === "create"
      ? createFormOfRun(run.choices, store.create)
      : form;
  const offered =
    run?.choices.kind === "create"
      ? choicesOfTargets(run.choices.targets)
      : offeredNow;
  const known = offered.state === "known" ? offered : null;
  const chosen = known === null ? [] : chosenOf(shown.disks, offeredOf(known));
  const ordered = inDeviceOrder(chosen);
  const count = chosen.length;
  const layout = layoutOf(shown, count);
  const enough = enoughFor(layout, count);
  const poolName =
    run?.choices.kind === "create" ? run.choices.name : poolNameOf(form, taken);
  const problems = attempt > 0 ? createProblems(form, count, taken) : [];
  const primary = words.createPrimary(layout, count);
  const items = words.createConsequences({
    chosen: ordered,
    layout,
    name: poolName,
    hold: shown.hold,
    fsName: shown.fsName,
    kinds,
    primary,
  });

  const change = (patch: Partial<CreateForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    if (createProblems(form, count, taken).length > 0) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const start = () => {
    const next = createChoicesOf(form, chosen, taken);
    if (run !== null || next === null) {
      return;
    }
    saveCreateDraft(draftOfCreateForm(form));
    setConfirm(false);
    setReview(false);
    startZfsFlow(
      fsApi,
      zfsApi,
      {
        erase: (device) => t("addStorage.task.erase", { device }),
        apply: t("pending.applyTask"),
      },
      next,
    );
  };

  /**
   * "Change choices": the run is forgotten, the disks and the pools read again, the choices kept.
   * Stripe is never brought back (P4): the layout follows the disks again.
   */
  const back = () => {
    setAttempt(0);
    setForm((f) => (f.layout === "basic" ? { ...f, layout: null } : f));
    clearZfsFlow();
    live.retry();
    void list.refetch();
  };

  /** "Start again", "Create another pool": a fresh form. */
  const again = () => {
    setForm(blankCreateForm());
    setHoldOpen(false);
    setOptionsOpen(false);
    setAttempt(0);
    clearZfsFlow();
    live.retry();
    void list.refetch();
  };

  const retry = () => {
    live.retry();
    void list.refetch();
  };

  const goTo = (id: string) => {
    if (id === "name" || id === "fsName") {
      if (id === "fsName") {
        setHoldOpen(true);
      }
      requestAnimationFrame(() => {
        const input = id === "name" ? nameRef.current : fsNameRef.current;
        input?.focus();
        input?.scrollIntoView?.({ block: "nearest" });
      });
      return;
    }
    const root = id === "layout" ? layoutsRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  if (run === null && known !== null && offeredOf(known).length === 0) {
    return (
      <div className="flex max-w-160 flex-col gap-5">
        <EmptyState
          action={
            <Button
              variant="neutral"
              loading={live.rescanning}
              onClick={live.rescanning ? undefined : () => void live.rescan()}
            >
              {live.rescanning
                ? t("addStorage.rescanning")
                : t("addStorage.rescan")}
            </Button>
          }
        >
          {t("zfsCreate.notEnough")}
        </EmptyState>
        <CannotUseList
          unusable={known.unusable}
          kinds={kinds}
          defaultOpen
          zfs
        />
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

  // One disk chosen alone (Stripe) is drawn as Add storage draws one disk: erased, then made a pool.
  const stripe = layout === "basic";
  const alone = count === 1 && stripe;
  const shownKey = layoutOfCreate(layout ?? "mirror", Math.max(1, count));
  const glyphDisks = layoutGlyphDisks(shownKey, count);
  const picture = (
    <StoragePicture
      several={!alone}
      devices={words.pictureDevices(ordered, kinds)}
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
      live={run?.phase.kind === "done"}
      end={shown.hold === "empty" ? "array" : "folders"}
      nodes={{ storage: "zfs-pool", end: "file-system", endMade: true }}
      words={words.createPictureWords({
        chosen: ordered,
        layout,
        name: poolName,
        fsName: shown.fsName,
        alone,
      })}
    />
  );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/zfs" });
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
        <ZfsRunView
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
            <ZfsCreateQuestions
              form={shown}
              onChange={change}
              choices={offered}
              kinds={kinds}
              poolName={poolName}
              problems={problems}
              attempt={attempt}
              ids={{ disks: diskErrorId, layout: layoutErrorId }}
              refs={{
                disks: disksRef,
                layouts: layoutsRef,
                name: nameRef,
                fsName: fsNameRef,
              }}
              holdOpen={holdOpen}
              onHoldOpen={() => {
                setHoldOpen(true);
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
      {ordered.length > 0 ? (
        <EraseDisksDialog
          open={confirm && run === null}
          onOpenChange={setConfirm}
          words={words.eraseWords(ordered, kinds, primary)}
          cancelLabel={t("addStorage.cancel")}
          listLabel={t("addStorage.erase.listLabel")}
          onConfirm={start}
          notice={
            stripe ? (
              <InlineAlert
                tone="neutral"
                icon="warning"
                role="note"
                title={t("zfsCreate.sum.noProtectTitle")}
              >
                <p>
                  {count === 1
                    ? t("zfsCreate.sum.noProtectOne")
                    : t("zfsCreate.sum.noProtectMany", { count })}
                </p>
              </InlineAlert>
            ) : undefined
          }
        />
      ) : null}
    </>
  );
}

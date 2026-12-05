// SPDX-License-Identifier: GPL-3.0-or-later
// Add a file system to a pool as one short form (docs/design/redesign-zfs.md 6; phase 5 ZFS design 0.7
// and 4.2 where 6 does not change them): what it is called (its folder under the field as they type),
// and how large it may grow (No limit, or Up to with the size under its card). The rail draws the
// pool's space with the new file system as a dashed part over the free space or the limit's width,
// and says what pressing the button does. Nothing is erased, so there is no typed confirmation: the
// button runs 4.2's steps in the rail (ZfsRunView). Refused while the pool is Unknown, cannot be used
// or is full, or is being changed by this session.
import type { ZfsObject } from "@omv-webui/react-api-omv/generated";
import {
  ActionBar,
  ChoiceCard,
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
  SizeField,
  useFormLayoutWide,
} from "@omv-webui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import {
  addFsChoicesOf,
  addFsFormOfRun,
  addFsProblems,
  blankAddFsForm,
  limitBytesOf,
  type AddFsForm,
  type Limit,
} from "../../zfs/zfsForm.ts";
import { poolSpace } from "../../zfs/zfsPages.ts";
import { clearZfsFlow, startZfsFlow, type ZfsRun } from "../../zfs/zfsRun.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { StrongText } from "../atoms/StrongText.tsx";
import { PoolSpaceBar } from "../molecules/PoolSpaceBar.tsx";
import { ZfsRunView } from "./ZfsRunView.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;

export function ZfsFsAddDecisions({
  view,
  rows,
  run,
}: {
  view: PoolView;
  rows: readonly ZfsObject[];
  /** This pool's add-a-file-system run of this session, if there is one. */
  run: ZfsRun | null;
}) {
  const { t } = useTranslation();
  const words = useZfsFormWords();
  const zfsWords = useZfsWords();
  const fsApi = useFsApi();
  const zfsApi = useZfsApi();
  const navigate = useNavigate();
  const pool = view.row.path;
  const [form, setForm] = useState<AddFsForm>(blankAddFsForm);
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const railHeadingId = useId();

  // While a run lasts, the questions show what it was started with.
  const shown =
    run?.choices.kind === "addFs" ? addFsFormOfRun(run.choices) : form;
  const name = shown.name;
  const limited = shown.limit === "upTo";
  const limit = limitBytesOf(shown);
  const space = poolSpace(rows, view.row);
  const free = space?.free ?? view.root?.available ?? 0;
  const problems = attempt > 0 ? addFsProblems(form, rows, pool) : [];
  const nameProblem = problems.find((p) => p.field === "name");
  const limitProblem = problems.find((p) => p.field === "limit");
  const compression =
    view.root === undefined
      ? ""
      : zfsWords.compressionPlain(view.root.compression);
  const primary = t("zfsFsAdd.confirm");
  const items = words.addFsConsequences({
    pool,
    name,
    limit: limited ? limit : null,
    free,
    compression,
    primary,
  });

  const set = (patch: Partial<AddFsForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const press = () => {
    if (run !== null) {
      return;
    }
    const next = addFsChoicesOf(form, rows, pool);
    if (next === null) {
      setAttempt((a) => a + 1);
      return;
    }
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

  /** "Change choices", "Start again": the run is forgotten, the form kept, the pool read again. */
  const back = () => {
    if (run?.choices.kind === "addFs") {
      setForm(addFsFormOfRun(run.choices));
    }
    setAttempt(0);
    clearZfsFlow();
  };

  const goTo = (id: string) => {
    const input = id === "limit" ? amountRef.current : nameRef.current;
    input?.focus();
    input?.scrollIntoView?.({ block: "nearest" });
  };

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

  const path = `/${pool}/${name}`;
  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addStorage.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      <FormSection question={t("zfsFsAdd.question.name")}>
        <Field
          invalid={nameProblem === undefined ? undefined : true}
          className="max-w-[40rem]"
        >
          <FieldLabel>{t("zfsFsAdd.name")}</FieldLabel>
          <FieldControl
            ref={nameRef}
            width="name"
            className="font-mono"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t("zfsFsAdd.namePlaceholder")}
            value={shown.name}
            onChange={(event) => {
              set({ name: event.target.value });
            }}
          />
          {nameProblem ? (
            <FieldError key={attempt} match>
              {words.problemText(nameProblem)}
            </FieldError>
          ) : name === "" ? (
            <FieldHint>{t("zfsFsAdd.nameRule")}</FieldHint>
          ) : (
            <FieldHint aria-live="polite">
              <Trans
                i18nKey="zfsFsAdd.folderHint"
                components={{ folder: <IdentifierText value={path} /> }}
              />
            </FieldHint>
          )}
        </Field>
      </FormSection>

      <FormSection question={t("zfsFsAdd.question.limit")}>
        <ChoiceCards<Limit>
          aria-label={t("zfsFsAdd.limitLabel")}
          value={shown.limit}
          onValueChange={(next) => {
            set({ limit: next });
          }}
        >
          <ChoiceCard
            value="none"
            title={t("zfsFsAdd.noLimit")}
            line={t("zfsFsAdd.noLimitLine", { pool, free: formatBytes(free) })}
            recommended={t("addStorage.recommended")}
          />
          <ChoiceCard
            value="upTo"
            title={t("zfsFsAdd.upTo")}
            line={t("zfsFsAdd.upToLine")}
          />
          {limited ? (
            // A card is a label, so the size field stands under it, lined up with its words.
            <div className="flex flex-col gap-2 bg-selected pt-0.5 pr-2.5 pb-4 pl-10 compact:pb-3">
              <SizeField
                label={t("zfsFsAdd.limitAmount")}
                inputRef={amountRef}
                value={shown.amount}
                onValueChange={(amount) => {
                  set({ amount });
                }}
                unit={shown.unit}
                units={[
                  { value: "G", label: t("format.gib") },
                  { value: "T", label: t("format.tib") },
                ]}
                onUnitChange={(unit) => {
                  set({ unit: unit === "T" ? "T" : "G" });
                }}
                unitLabel={t("zfsFsAdd.unit")}
                error={
                  limitProblem === undefined
                    ? undefined
                    : words.problemText(limitProblem)
                }
              />
            </div>
          ) : null}
        </ChoiceCards>
      </FormSection>
    </div>
  );

  const picture =
    space === null ? null : (
      <div className="py-1">
        <p className="mb-2.5 text-sm text-muted-foreground">
          <Trans
            i18nKey="zfsFsAdd.space.caption"
            values={{ size: formatBytes(space.total) }}
            components={{ pool: <StrongText value={pool} /> }}
          />
        </p>
        <PoolSpaceBar
          total={space.total}
          parts={space.parts}
          ownFolder={space.own}
          size="rail"
          format={formatBytes}
          words={words.spaceWords()}
          planned={
            run?.phase.kind === "done"
              ? undefined
              : {
                  name: name === "" ? t("zfsFsAdd.space.newFs") : name,
                  limit: limited ? limit : null,
                }
          }
        />
      </div>
    );
  const summary = (
    <ConsequenceList aria-label={t("addStorage.summaryLabel")} items={items} />
  );
  const cancel = () => {
    void navigate({ to: "/storage/zfs/pools/$pool", params: { pool } });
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
    </>
  );
}

// SPDX-License-Identifier: GPL-3.0-or-later
// Create a ZFS pool's questions (docs/design/redesign-zfs.md 4): which disks (drive cards in 0.8's
// groups, with every disk that cannot be used listed with why), how they protect the files (the
// protected layouts, then Stripe apart under "Not protected"; each card with its glyph for the ticked
// count, the space it leaves and what failing disks do; a layout the count does not allow stays
// visible and unavailable), what the pool is called (the first free name, the folder under it), and
// what it holds (a statement with Change, or the cards with the first file system's name under its
// card), with the settings this page chooses as text. Questions only: the form's state, the summary
// and the run are ZfsCreateDecisions'.
import {
  Button,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  Field,
  FieldControl,
  FieldError,
  FieldHint,
  FieldLabel,
  FormSection,
  Icon,
  Input,
  MoreOptions,
  Skeleton,
  StatementRow,
  type DrivePictureKind,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useId, type Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useAddStorageWords } from "../../hooks/useAddStorageWords.tsx";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { ZfsChoices } from "../../zfs/zfsChoices.ts";
import {
  chosenOf,
  keyOf,
  layoutOf,
  offeredOf,
  recommendedLayout,
  sizesOf,
  type CreateForm,
  type FormProblem,
  type Hold,
} from "../../zfs/zfsForm.ts";
import {
  CREATE_LAYOUTS,
  layoutOfCreate,
  MIN_DISKS,
  usableSize,
  type CreateLayout,
} from "../../zfs/zfsModel.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { LayoutGlyph } from "../atoms/LayoutGlyph.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { DriveCards } from "../molecules/DriveCards.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

const STRONG = "font-semibold text-foreground";
const ERROR = "flex items-center gap-2 text-sm font-medium text-critical-label";
const HELP = "max-w-prose text-sm text-muted-foreground";

/** While the disks are read (3.1): what it does, and the shape of the cards to come. */
function Looking() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <p className="max-w-prose text-muted-foreground">
        {t("zfsCreate.looking")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {["a", "b", "c"].map((row) => (
          <Skeleton key={row} shape="block" className="h-20" />
        ))}
      </div>
    </div>
  );
}

export function ZfsCreateQuestions({
  form,
  onChange,
  choices,
  kinds,
  poolName,
  problems,
  attempt,
  ids,
  refs,
  holdOpen,
  onHoldOpen,
  optionsOpen,
  onOptionsOpen,
  onRetry,
}: {
  form: CreateForm;
  onChange: (patch: Partial<CreateForm>) => void;
  /** What is offered: the run's own disks while it runs. */
  choices: ZfsChoices;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  /** The pool's name as the form shows it: the person's, or the first free one. */
  poolName: string;
  problems: readonly FormProblem[];
  attempt: number;
  ids: { disks: string; layout: string };
  refs: {
    disks: Ref<HTMLDivElement>;
    layouts: Ref<HTMLDivElement>;
    name: Ref<HTMLInputElement>;
    fsName: Ref<HTMLInputElement>;
  };
  holdOpen: boolean;
  onHoldOpen: () => void;
  optionsOpen: boolean;
  onOptionsOpen: (open: boolean) => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const words = useZfsFormWords();
  const addWords = useAddStorageWords();
  const fsLabelId = useId();
  const fsHintId = useId();
  const known = choices.state === "known" ? choices : null;
  const offered = known === null ? [] : offeredOf(known);
  const chosen = chosenOf(form.disks, offered);
  const count = chosen.length;
  const sizes = sizesOf(chosen);
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const smallest = sizes.length === 0 ? 0 : Math.min(...sizes);
  const layout = layoutOf(form, count);
  const recommended = recommendedLayout(count);
  const diskProblem = problems.find((p) => p.field === "disks");
  const layoutProblem = problems.find((p) => p.field === "layout");
  const nameProblem = problems.find((p) => p.field === "name");
  const fsProblem = problems.find((p) => p.field === "fsName");

  let disks;
  if (choices.state === "loading") {
    disks = <Looking />;
  } else if (choices.state === "failed") {
    disks = (
      <ReadFailed error={choices.error} onRetry={onRetry}>
        {t("zfsCreate.checkFailed")}
      </ReadFailed>
    );
  } else {
    disks = (
      <div
        ref={refs.disks}
        // A new press of the primary runs the field's arrival again.
        key={diskProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        {offered.length > 9 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                onChange({ disks: offered.map(keyOf) });
              }}
            >
              {t("addStorage.multi.selectAll")}
            </Button>
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                onChange({ disks: [] });
              }}
            >
              {t("addStorage.multi.selectNone")}
            </Button>
          </div>
        ) : null}
        <DriveCards
          label={t("zfsCreate.disksLabel")}
          multiple
          groups={words.driveGroups(choices, kinds)}
          value={chosen.map(keyOf)}
          invalid={diskProblem !== undefined}
          errorId={diskProblem ? ids.disks : undefined}
          onChange={(value) => {
            onChange({ disks: value });
          }}
        />
        {diskProblem ? (
          <p id={ids.disks} className={ERROR}>
            {words.problemText(diskProblem)}
          </p>
        ) : null}
        {layout !== "basic" && sizes.some((s) => s !== smallest) ? (
          <p className={HELP}>
            {t("zfsCreate.sizesDiffer", { size: formatBytes(smallest) })}
          </p>
        ) : null}
      </div>
    );
  }

  const layoutCard = (l: CreateLayout) => {
    const min = MIN_DISKS[l];
    const short = count > 0 && count < min ? min - count : 0;
    const stripe = l === "basic";
    const fails = words.layoutFails(l, count);
    const glyphCount = Math.max(count, min);
    return (
      <ChoiceCard
        key={l}
        value={l}
        title={words.layoutTitle(l)}
        term={words.layoutTerm(l)}
        line={
          count === 0
            ? t("raidCreate.needs", { count: min })
            : addWords.wayUsable(usableSize(l, sizes), total)
        }
        fact={stripe ? undefined : fails}
        warning={stripe ? fails : undefined}
        recommended={
          l === recommended ? t("addStorage.recommended") : undefined
        }
        unavailable={
          short > 0 ? t("addStorage.way.more", { count: short }) : undefined
        }
        glyph={
          <LayoutGlyph
            layout={layoutOfCreate(l, glyphCount)}
            disks={glyphCount}
          />
        }
      />
    );
  };

  const holdCard = (h: Hold) => (
    <ChoiceCard
      key={h}
      value={h}
      title={h === "fs" ? t("zfsCreate.hold.fs") : t("zfsCreate.hold.empty")}
      line={
        h === "fs" ? t("zfsCreate.hold.fsLine") : t("zfsCreate.hold.emptyLine")
      }
      recommended={h === "fs" ? t("addStorage.recommended") : undefined}
    />
  );

  const fsFolder = `/${poolName}/${form.fsName}`;

  return (
    <>
      <FormSection question={t("zfsCreate.question.disks")}>
        {disks}
        {known === null ? null : (
          <CannotUseList
            unusable={known.unusable}
            kinds={kinds}
            defaultOpen={false}
            zfs
          />
        )}
      </FormSection>

      <FormSection question={t("zfsCreate.question.layout")}>
        <div
          ref={refs.layouts}
          key={layoutProblem ? attempt : undefined}
          className="flex flex-col gap-3"
        >
          {count === 1 && layout === null ? (
            <p className="max-w-prose text-foreground">
              <Trans
                i18nKey="zfsCreate.oneDisk"
                components={{ strong: <strong className={STRONG} /> }}
              />
            </p>
          ) : null}
          <ChoiceCards<CreateLayout>
            aria-label={t("zfsCreate.layoutLabel")}
            aria-describedby={layoutProblem ? ids.layout : undefined}
            invalid={layoutProblem !== undefined}
            value={layout}
            onValueChange={(next) => {
              onChange({ layout: next });
            }}
          >
            <ChoiceCardGroup heading={t("zfsCreate.group.protected")}>
              {CREATE_LAYOUTS.filter((l) => l !== "basic").map(layoutCard)}
            </ChoiceCardGroup>
            <ChoiceCardGroup heading={t("zfsCreate.group.unprotected")}>
              {layoutCard("basic")}
            </ChoiceCardGroup>
          </ChoiceCards>
          {layoutProblem ? (
            <p id={ids.layout} className={ERROR}>
              {words.problemText(layoutProblem)}
            </p>
          ) : null}
        </div>
        {count === 1 ? (
          <p className={HELP}>
            <Trans
              i18nKey="zfsCreate.oneDiskStorage"
              components={{
                // Not "link": that is a void HTML element to the Trans parser.
                go: (
                  <Link
                    to="/storage/filesystems/add"
                    className={routerLinkClass}
                  />
                ),
              }}
            />
          </p>
        ) : null}
        <p className={HELP}>{t("zfsCreate.checksums")}</p>
      </FormSection>

      <FormSection question={t("zfsCreate.question.name")}>
        <Field
          invalid={nameProblem === undefined ? undefined : true}
          className="max-w-[40rem]"
        >
          <FieldLabel>{t("zfsCreate.name")}</FieldLabel>
          <FieldControl
            ref={refs.name}
            width="name"
            className="font-mono"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={poolName}
            onChange={(event) => {
              onChange({ name: event.target.value });
            }}
          />
          {nameProblem ? (
            <FieldError key={attempt} match>
              {words.problemText(nameProblem)}
            </FieldError>
          ) : (
            <FieldHint aria-live="polite">
              <Trans
                i18nKey="zfsCreate.folderHint"
                components={{
                  folder: <IdentifierText value={`/${poolName}`} />,
                }}
              />
            </FieldHint>
          )}
        </Field>
      </FormSection>

      <FormSection question={t("zfsCreate.question.hold")}>
        {holdOpen ? (
          <ChoiceCards<Hold>
            aria-label={t("zfsCreate.hold.label")}
            value={form.hold}
            onValueChange={(hold) => {
              onChange({ hold });
            }}
          >
            {holdCard("fs")}
            {form.hold === "fs" ? (
              // A card is a label, so the name field stands under it, lined up with its words.
              <div className="flex flex-col gap-2 bg-selected pt-0.5 pr-2.5 pb-4 pl-10 compact:pb-3">
                <span id={fsLabelId} className="font-medium">
                  {t("zfsCreate.firstFsName")}
                </span>
                <Input
                  ref={refs.fsName}
                  width="name"
                  className="font-mono"
                  aria-labelledby={fsLabelId}
                  aria-describedby={fsHintId}
                  aria-invalid={fsProblem === undefined ? undefined : true}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.fsName}
                  onChange={(event) => {
                    onChange({ fsName: event.target.value });
                  }}
                />
                <p id={fsHintId} className={fsProblem ? ERROR : HELP}>
                  {fsProblem ? (
                    words.problemText(fsProblem)
                  ) : (
                    <Trans
                      i18nKey="zfsCreate.folderHint"
                      components={{
                        folder: <IdentifierText value={fsFolder} />,
                      }}
                    />
                  )}
                </p>
              </div>
            ) : null}
            {holdCard("empty")}
          </ChoiceCards>
        ) : (
          <StatementRow
            icon={<Icon name="file-system" size={20} motion="none" />}
            action={
              <Button variant="plain" size="sm" onClick={onHoldOpen}>
                {t("addStorage.format.change")}
              </Button>
            }
          >
            <Trans
              i18nKey="zfsCreate.hold.statement"
              components={{
                // The value as an element: Trans keeps a slot's element children, not its text.
                name: (
                  <strong className={STRONG}>
                    <IdentifierText value={form.fsName} />
                  </strong>
                ),
              }}
            />
            {fsProblem ? (
              <span className={`mt-1 ${ERROR}`}>
                {words.problemText(fsProblem)}
              </span>
            ) : null}
          </StatementRow>
        )}
        <MoreOptions
          label={t("zfsCreate.chosen.title")}
          open={optionsOpen}
          onOpenChange={onOptionsOpen}
        >
          <ul className="m-0 flex max-w-prose list-disc flex-col gap-2 py-1 ps-6 text-muted-foreground">
            <li>{t("zfsCreate.chosen.compression")}</li>
            <li>{t("zfsCreate.chosen.ids")}</li>
            <li>{t("zfsCreate.chosen.blocks")}</li>
            <li>{t("zfsCreate.chosen.case")}</li>
            <li>{t("zfsCreate.chosen.later")}</li>
          </ul>
        </MoreOptions>
      </FormSection>
    </>
  );
}

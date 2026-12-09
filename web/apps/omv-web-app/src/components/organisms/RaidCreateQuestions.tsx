// SPDX-License-Identifier: GPL-3.0-or-later
// Create a RAID array's questions (docs/design/redesign-raid.md 4): which disks (drive cards in 0.7's
// groups, with every disk that cannot be used listed with why), how they protect the files (the
// protected levels, then Stripe apart under "Not protected"; each card with its glyph for the ticked
// count, the space it leaves and what failing disks do; a level the count does not allow stays
// visible and unavailable), and what the array holds (a statement with Change, or the formats and
// "Leave it empty"), with More options for tags and the warning level. Questions only: the form's
// state, the summary and the run are RaidCreateDecisions'.
import {
  Button,
  ChoiceCard,
  ChoiceCardGroup,
  ChoiceCards,
  FormSection,
  Icon,
  MoreOptions,
  Skeleton,
  StatementRow,
  type DrivePictureKind,
} from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { Ref } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useAddStorageWords } from "../../hooks/useAddStorageWords.tsx";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useRaidFormWords } from "../../hooks/useRaidFormWords.tsx";
import { glyphDiskCount } from "../../raid/arrayPicture.ts";
import type { RaidChoices } from "../../raid/raidChoices.ts";
import {
  changedCreateOptions,
  chosenOf,
  keyOf,
  KNOWN_LEVEL,
  levelOf,
  offeredOf,
  recommendedLevel,
  sizesOf,
  usableOf,
  type CreateForm,
  type FormProblem,
  type Hold,
} from "../../raid/raidForm.ts";
import {
  CREATE_LEVELS,
  MIN_DISKS,
  type CreateLevel,
} from "../../raid/raidModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { LevelGlyph } from "../atoms/LevelBlocks.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { DriveCards } from "../molecules/DriveCards.tsx";
import { LevelField, TagsField } from "../molecules/FsSettingFields.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

const STRONG = "font-semibold text-foreground";
const HOLDS: readonly Hold[] = ["ext4", "xfs", "btrfs", "empty"];
const ERROR = "flex items-center gap-2 text-sm font-medium text-critical-label";

/** While the disks are read (3.1): what it does, and the shape of the cards to come. */
function Looking() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <p className="max-w-prose text-muted-foreground">
        {t("raidCreate.looking")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {["a", "b", "c"].map((row) => (
          <Skeleton key={row} shape="block" className="h-20" />
        ))}
      </div>
    </div>
  );
}

export function RaidCreateQuestions({
  form,
  onChange,
  choices,
  kinds,
  problems,
  attempt,
  ids,
  disksRef,
  levelsRef,
  tagsRef,
  formatsOpen,
  onFormatsOpen,
  optionsOpen,
  onOptionsOpen,
  onRetry,
}: {
  form: CreateForm;
  onChange: (patch: Partial<CreateForm>) => void;
  /** What is offered: the run's own disks while it runs. */
  choices: RaidChoices;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  problems: readonly FormProblem[];
  attempt: number;
  ids: { disks: string; level: string };
  disksRef: Ref<HTMLDivElement>;
  levelsRef: Ref<HTMLDivElement>;
  tagsRef: Ref<HTMLInputElement>;
  formatsOpen: boolean;
  onFormatsOpen: () => void;
  optionsOpen: boolean;
  onOptionsOpen: (open: boolean) => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const words = useRaidFormWords();
  const addWords = useAddStorageWords();
  const fsWords = useFsWords();
  const known = choices.state === "known" ? choices : null;
  const offered = known === null ? [] : offeredOf(known);
  const chosen = chosenOf(form.disks, offered);
  const count = chosen.length;
  const sizes = sizesOf(chosen);
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const smallest = sizes.length === 0 ? 0 : Math.min(...sizes);
  const level = levelOf(form, count);
  const recommended = recommendedLevel(count);
  const diskProblem = problems.find((p) => p.field === "disks");
  const levelProblem = problems.find((p) => p.field === "level");
  const tagsProblem = problems.some((p) => p.field === "tags");
  const empty = form.hold === "empty";
  const changed = changedCreateOptions(form);

  let disks;
  if (choices.state === "loading") {
    disks = <Looking />;
  } else if (choices.state === "failed") {
    disks = (
      <ReadFailed error={choices.error} onRetry={onRetry}>
        {t("raidCreate.checkFailed")}
      </ReadFailed>
    );
  } else {
    disks = (
      <div
        ref={disksRef}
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
          label={t("raidCreate.disks")}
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
        {sizes.some((s) => s !== smallest) ? (
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("raidCreate.mixedSizes", { size: formatBytes(smallest) })}
          </p>
        ) : null}
      </div>
    );
  }

  const levelCard = (l: CreateLevel) => {
    const key = KNOWN_LEVEL[l];
    const short = count > 0 && count < MIN_DISKS[l] ? MIN_DISKS[l] - count : 0;
    const stripe = l === "stripe";
    const fails = words.levelFails(l, count);
    return (
      <ChoiceCard
        key={l}
        value={l}
        title={words.levelTitle(l)}
        term={words.levelTerm(l)}
        line={
          count === 0
            ? t("raidCreate.needs", { count: MIN_DISKS[l] })
            : addWords.wayUsable(usableOf(l, sizes), total)
        }
        fact={stripe ? undefined : fails}
        warning={stripe ? fails : undefined}
        recommended={
          l === recommended ? t("addStorage.recommended") : undefined
        }
        unavailable={
          short > 0 ? t("addStorage.way.more", { count: short }) : undefined
        }
        glyph={<LevelGlyph level={key} disks={glyphDiskCount(key, count)} />}
      />
    );
  };

  const holdTitle = (h: Hold) =>
    h === "ext4"
      ? t("addStorage.format.standard")
      : h === "empty"
        ? t("raidCreate.hold.empty")
        : fsWords.typeWord(h);

  return (
    <>
      <FormSection question={t("raidCreate.question.disks")}>
        {disks}
        {known === null ? null : (
          <CannotUseList
            unusable={known.unusable}
            kinds={kinds}
            defaultOpen={false}
          />
        )}
      </FormSection>

      <FormSection question={t("raidCreate.question.level")}>
        <div
          ref={levelsRef}
          key={levelProblem ? attempt : undefined}
          className="flex flex-col gap-3"
        >
          <ChoiceCards<CreateLevel>
            aria-label={t("raidCreate.levelLabel")}
            aria-describedby={levelProblem ? ids.level : undefined}
            invalid={levelProblem !== undefined}
            value={level}
            onValueChange={(next) => {
              onChange({ level: next });
            }}
          >
            <ChoiceCardGroup heading={t("raidCreate.group.protected")}>
              {CREATE_LEVELS.filter((l) => l !== "stripe").map(levelCard)}
            </ChoiceCardGroup>
            <ChoiceCardGroup heading={t("raidCreate.group.unprotected")}>
              {levelCard("stripe")}
            </ChoiceCardGroup>
          </ChoiceCards>
          {levelProblem ? (
            <p id={ids.level} className={ERROR}>
              {words.problemText(levelProblem)}
            </p>
          ) : null}
        </div>
        <p className="max-w-prose text-sm text-muted-foreground">
          <Trans
            i18nKey="raidCreate.combineAlt"
            components={{
              // Not "link": that is a void HTML element to the Trans parser, so it would lose its words.
              go: (
                <Link
                  to="/storage/filesystems/add-multi"
                  className={routerLinkClass}
                />
              ),
            }}
          />
        </p>
      </FormSection>

      <FormSection question={t("raidCreate.question.hold")}>
        {formatsOpen ? (
          <ChoiceCards<Hold>
            aria-label={t("raidCreate.hold.label")}
            value={form.hold}
            onValueChange={(hold) => {
              onChange({ hold });
            }}
          >
            {HOLDS.map((h) => (
              <ChoiceCard
                key={h}
                value={h}
                title={holdTitle(h)}
                term={h === "ext4" ? fsWords.typeWord(h) : undefined}
                line={
                  h === "empty"
                    ? t("raidCreate.hold.emptyLine")
                    : t(`addStorage.format.${h}Hint`)
                }
                recommended={
                  h === "ext4" ? t("addStorage.recommended") : undefined
                }
              />
            ))}
          </ChoiceCards>
        ) : (
          <StatementRow
            icon={<Icon name="file-system" size={20} motion="none" />}
            action={
              <Button variant="plain" size="sm" onClick={onFormatsOpen}>
                {t("addStorage.format.change")}
              </Button>
            }
          >
            <Trans
              i18nKey="raidCreate.hold.statement"
              components={{ strong: <strong className={STRONG} /> }}
            />
          </StatementRow>
        )}
        {empty ? null : (
          <MoreOptions
            label={t("addStorage.moreOptions")}
            changed={changed}
            changedLabel={t("addStorage.moreChanged", { count: changed })}
            open={optionsOpen}
            onOpenChange={onOptionsOpen}
          >
            <TagsField
              value={form.tags}
              onChange={(tags) => {
                onChange({ tags });
              }}
              tooLong={tagsProblem}
              placeholder={t("addStorage.tagsPlaceholder")}
              inputRef={tagsRef}
            />
            <LevelField
              value={form.warn}
              onChange={(warn) => {
                onChange({ warn });
              }}
            />
          </MoreOptions>
        )}
      </FormSection>
    </>
  );
}

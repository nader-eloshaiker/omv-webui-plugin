// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's questions (docs/design/redesign-add-storage.md 1.3): how many disks, which (drive
// cards in phase 5 file-systems design 6.3's groups, with every device that cannot be used listed
// with why), how several are combined (7.1's four ways, with the space each leaves), how it keeps
// files (EXT4 unless changed; BTRFS for several), and More options for tags and the warning level
// (6.4 A3, A4). Questions only: the form's state, the summary and the run are AddStorageDecisions'.
import {
  Button,
  ChoiceCard,
  ChoiceCards,
  EmptyState,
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
import {
  changedOptions,
  chosenOf,
  combinable,
  FORMATS,
  offeredFor,
  wayUnavailable,
  type KnownChoices,
  type StorageForm,
  type StorageProblem,
} from "../../filesystems/addStorageForm.ts";
import type { FlowKind } from "../../filesystems/flowRun.ts";
import {
  btrfsUsable,
  choiceKey,
  diskBytes,
  PROFILES,
  type StorageChoices,
} from "../../filesystems/storageChoices.ts";
import { useAddStorageWords } from "../../hooks/useAddStorageWords.tsx";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { CountGlyph } from "../atoms/CountGlyph.tsx";
import { WayGlyph } from "../atoms/WayGlyph.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { DriveCards } from "../molecules/DriveCards.tsx";
import { LevelField, TagsField } from "../molecules/FsSettingFields.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";

/** The plain disk and the strong word of a statement row. */
const STRONG = "font-semibold text-foreground";

/** While the candidate task runs (6.2): what it does, and the shape of the cards to come. */
function Looking() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <p className="max-w-prose text-muted-foreground">
        {t("addStorage.looking")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {["a", "b", "c"].map((row) => (
          <Skeleton key={row} shape="block" className="h-20" />
        ))}
      </div>
    </div>
  );
}

/** Nothing can be used (6.3): why, a fresh look, and every device with its reason, open. */
export function NothingToUse({
  choices,
  kinds,
  onRescan,
  rescanning,
}: {
  choices: KnownChoices;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  onRescan: () => void;
  rescanning: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-160 flex-col gap-5">
      <EmptyState
        action={
          <Button
            variant="neutral"
            loading={rescanning}
            onClick={rescanning ? undefined : onRescan}
          >
            {rescanning ? t("addStorage.rescanning") : t("addStorage.rescan")}
          </Button>
        }
      >
        {t("addStorage.none")}
      </EmptyState>
      <CannotUseList unusable={choices.unusable} kinds={kinds} defaultOpen />
    </div>
  );
}

export function AddStorageQuestions({
  form,
  onChange,
  onMode,
  storage,
  kinds,
  problems,
  attempt,
  diskErrorId,
  disksRef,
  tagsRef,
  formatsOpen,
  onFormatsOpen,
  optionsOpen,
  onOptionsOpen,
  onRetry,
  plugins,
  frozen,
}: {
  form: StorageForm;
  onChange: (patch: Partial<StorageForm>) => void;
  onMode: (mode: FlowKind) => void;
  /** What is offered: the run's own devices while it runs. */
  storage: StorageChoices;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
  problems: readonly StorageProblem[];
  attempt: number;
  diskErrorId: string;
  disksRef: Ref<HTMLDivElement>;
  tagsRef: Ref<HTMLInputElement>;
  formatsOpen: boolean;
  onFormatsOpen: () => void;
  optionsOpen: boolean;
  onOptionsOpen: (open: boolean) => void;
  onRetry: () => void;
  /** The RAID and ZFS plugins, for the other ways to combine disks. */
  plugins: { raid: boolean; zfs: boolean };
  /** A run shows what it was started with: nothing is said about what else could be chosen. */
  frozen: boolean;
}) {
  const { t } = useTranslation();
  const words = useAddStorageWords();
  const fsWords = useFsWords();
  const several = form.mode === "multi";
  const known = storage.state === "known" ? storage : null;
  const offered = known === null ? [] : offeredFor(known, form.mode);
  const pool = known === null ? [] : combinable(known);
  const chosen = known === null ? [] : chosenOf(form, known);
  const chosenKeys = chosen.map(choiceKey);
  const diskProblem = problems.find((p) => p.field === "disk");
  const tagsProblem = problems.some((p) => p.kind === "tagsTooLong");
  const sizes = chosen.map((c) => (c.kind === "disk" ? diskBytes(c.disk) : 0));
  const total = sizes.reduce((sum, s) => sum + s, 0);

  let devices;
  if (storage.state === "loading") {
    devices = <Looking />;
  } else if (storage.state === "failed") {
    devices = (
      <ReadFailed error={storage.error} onRetry={onRetry}>
        {t("addStorage.checkFailed")}
      </ReadFailed>
    );
  } else {
    devices = (
      <div
        ref={disksRef}
        // A new press of the primary runs the field's arrival again.
        key={diskProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        {several && offered.length > 9 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                onChange({ several: offered.map(choiceKey) });
              }}
            >
              {t("addStorage.multi.selectAll")}
            </Button>
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                onChange({ several: [] });
              }}
            >
              {t("addStorage.multi.selectNone")}
            </Button>
          </div>
        ) : null}
        <DriveCards
          label={several ? t("addStorage.multi.disks") : t("addStorage.disk")}
          multiple={several}
          groups={words.driveGroups(storage, form.mode, kinds)}
          value={chosenKeys}
          invalid={diskProblem !== undefined}
          errorId={diskProblem ? diskErrorId : undefined}
          onChange={(value) => {
            onChange(several ? { several: value } : { one: value[0] ?? null });
          }}
        />
        {diskProblem ? (
          <p
            id={diskErrorId}
            className="flex items-center gap-2 text-sm font-medium text-critical-label"
          >
            {words.problemText(diskProblem)}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <FormSection
        question={
          several
            ? t("addStorage.question.disks")
            : t("addStorage.question.disk")
        }
      >
        <ChoiceCards<FlowKind>
          aria-label={t("addStorage.mode.label")}
          value={form.mode}
          onValueChange={onMode}
        >
          <ChoiceCard
            value="single"
            title={t("addStorage.mode.one")}
            line={t("addStorage.mode.oneLine")}
            glyph={<CountGlyph several={false} />}
          />
          <ChoiceCard
            value="multi"
            title={t("addStorage.mode.several")}
            line={t("addStorage.mode.severalLine")}
            glyph={<CountGlyph several />}
            unavailable={
              !frozen && known !== null && pool.length < 2
                ? t("addStorage.way.needs", { count: 2 })
                : undefined
            }
          />
        </ChoiceCards>
        {devices}
        {known === null ? null : (
          <CannotUseList
            unusable={known.unusable}
            kinds={kinds}
            defaultOpen={false}
          />
        )}
      </FormSection>

      {several ? (
        <FormSection question={t("addStorage.question.way")}>
          <ChoiceCards
            aria-label={t("addStorage.multi.way")}
            value={form.profile}
            onValueChange={(profile) => {
              onChange({ profile });
            }}
          >
            {PROFILES.map((way) => {
              // Nothing is said about the disks before they are known.
              const why =
                known === null
                  ? null
                  : wayUnavailable(way, chosen.length, pool.length);
              const loses = way === "raid0" || way === "single";
              return (
                <ChoiceCard
                  key={way}
                  value={way}
                  title={words.wayTitle(way)}
                  term={words.wayTerm(way)}
                  line={
                    known !== null && why === null
                      ? words.wayUsable(btrfsUsable(sizes, way), total)
                      : undefined
                  }
                  fact={loses ? undefined : words.wayFails(way)}
                  warning={loses ? words.wayFails(way) : undefined}
                  recommended={
                    way === "raid1" ? t("addStorage.recommended") : undefined
                  }
                  unavailable={
                    why === null ? undefined : words.wayUnavailableText(why)
                  }
                  glyph={<WayGlyph way={way} disks={chosen.length} />}
                />
              );
            })}
          </ChoiceCards>
          {plugins.raid || plugins.zfs ? (
            <p className="flex max-w-prose flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>{t("addStorage.otherWays")}</span>
              {plugins.raid ? (
                <Link to="/storage/md/create" className={routerLinkClass}>
                  {t("addStorage.combineRaidLink")}
                </Link>
              ) : null}
              {plugins.zfs ? (
                <Link to="/storage/zfs/create" className={routerLinkClass}>
                  {t("addStorage.combineZfsLink")}
                </Link>
              ) : null}
            </p>
          ) : null}
        </FormSection>
      ) : null}

      <FormSection question={t("addStorage.question.format")}>
        {several ? (
          <StatementRow
            icon={<Icon name="file-system" size={20} motion="none" />}
          >
            <Trans
              i18nKey="addStorage.format.combined"
              components={{ strong: <strong className={STRONG} /> }}
            />
          </StatementRow>
        ) : formatsOpen ? (
          <ChoiceCards
            aria-label={t("addStorage.formatLegend")}
            value={form.format}
            onValueChange={(format) => {
              onChange({ format });
            }}
          >
            {FORMATS.map((format) => (
              <ChoiceCard
                key={format}
                value={format}
                title={
                  format === "ext4"
                    ? t("addStorage.format.standard")
                    : fsWords.typeWord(format)
                }
                term={format === "ext4" ? fsWords.typeWord(format) : undefined}
                line={t(`addStorage.format.${format}Hint`)}
                recommended={
                  format === "ext4" ? t("addStorage.recommended") : undefined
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
              i18nKey="addStorage.format.statement"
              components={{
                strong: <strong className={STRONG} />,
                term: (
                  <span className="text-xs font-medium text-tertiary-foreground" />
                ),
              }}
            />
          </StatementRow>
        )}
        <MoreOptions
          label={t("addStorage.moreOptions")}
          changed={changedOptions(form)}
          changedLabel={t("addStorage.moreChanged", {
            count: changedOptions(form),
          })}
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
            value={form.level}
            onChange={(level) => {
              onChange({ level });
            }}
          />
        </MoreOptions>
      </FormSection>
    </>
  );
}

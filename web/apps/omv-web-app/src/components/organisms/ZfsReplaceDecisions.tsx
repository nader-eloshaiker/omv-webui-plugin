// SPDX-License-Identifier: GPL-3.0-or-later
// Replace a disk of a pool as one form (docs/design/redesign-zfs.md 7; phase 5 ZFS design 7.2, Flow F;
// owner, P10): which disk is being replaced (stated, with Change when the pool has more than one that
// 7.1 allows; cards when none was handed over), then which disk takes its place as drive cards in
// 0.8's groups, the only offered disk chosen for the person (old 7.2). The rail draws the pool as it
// will be, the new disk in the old one's place in the action stroke, and says, loss first, what
// pressing the button does. The primary opens Add storage's erase confirmation for the new disk, its
// device name typed (UI-8); the run follows in the rail (ZfsRunView).
//
// What is offered is the stricter of the plugin's list and the disk-use model, at least as large as
// the disk it replaces, with smaller disks listed as too small (0.8); nothing when a read fails. The
// disk to replace comes from the pool's page in memory, never from the address.
import type { DiskDevice } from "@omv-webui/react-api-omv/generated";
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
  Skeleton,
  StatementRow,
  useFormLayoutWide,
  type DrivePictureKind,
} from "@omv-webui/react-ui-components";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { formatBytes } from "../../format/format.ts";
import { useAddStorageWords } from "../../hooks/useAddStorageWords.tsx";
import { useDiskList } from "../../hooks/useDiskReads.ts";
import { useFsApi } from "../../hooks/useFsApi.ts";
import { useKeptDriveKinds } from "../../hooks/useKeptDriveKinds.ts";
import { useZfsApi } from "../../hooks/useZfsApi.ts";
import { useZfsDiskChoices } from "../../hooks/useZfsDiskChoices.ts";
import { useZfsFormWords } from "../../hooks/useZfsFormWords.tsx";
import type { PoolView } from "../../hooks/useZfsView.ts";
import { useZfsWords } from "../../hooks/useZfsWords.tsx";
import { bytesOf, diskOf } from "../../raid/raidChoices.ts";
import { deviceOf, minSizeFor } from "../../zfs/zfsChoices.ts";
import {
  choicesOfTargets,
  keyOf,
  offeredOf,
  pickedOf,
  poolDiskName,
  protectionAfter,
  replacedPicture,
  replaceProblems,
} from "../../zfs/zfsForm.ts";
import {
  dataGroups,
  isBroken,
  isWorking,
  protectionOf,
  type PoolDisk,
  type ReportDisk,
} from "../../zfs/zfsModel.ts";
import { poolPictureOf, reportLabel } from "../../zfs/zfsPages.ts";
import {
  clearZfsFlow,
  startZfsFlow,
  type ReplaceChoices,
  type ZfsRun,
} from "../../zfs/zfsRun.ts";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { CannotUseList } from "../molecules/CannotUseList.tsx";
import { DriveCards } from "../molecules/DriveCards.tsx";
import { EraseDisksDialog } from "../molecules/EraseDisksDialog.tsx";
import { PoolPicture } from "../molecules/PoolPicture.tsx";
import { ReadFailed } from "../molecules/ReadFailed.tsx";
import { ZfsRunView } from "./ZfsRunView.tsx";

const SHORTCUT = { apple: "⌘ Enter", other: "Ctrl Enter" } as const;
const ERROR = "flex items-center gap-2 text-sm font-medium text-critical-label";
const HELP = "max-w-prose text-sm text-muted-foreground";

/** The disk being replaced, stated: device, size and kind, model and serial number, its role. */
function OldDiskWords({
  d,
  disks,
  kinds,
}: {
  d: PoolDisk;
  disks: readonly DiskDevice[] | undefined;
  kinds: ReadonlyMap<string, DrivePictureKind | null>;
}) {
  const { t } = useTranslation();
  const add = useAddStorageWords();
  const zfsWords = useZfsWords();
  const disk = d.role === "missing" ? undefined : diskOf(d.path, disks);
  const tone = isBroken(d.role)
    ? "text-critical-label"
    : d.role === "workingErrors"
      ? "text-warning-label"
      : "text-foreground";
  const role = (
    <span className={`font-semibold ${tone}`}>
      {t("zfsReplace.roleSentence", { role: zfsWords.roleWord(d.role) })}
    </span>
  );
  if (disk === undefined) {
    return (
      <>
        <Trans
          i18nKey="zfsReplace.statementGone"
          components={{
            device: <IdentifierText value={deviceOf(d, disks)} />,
            path: <IdentifierText value={d.disk.was ?? d.path} />,
          }}
        />{" "}
        {role}
      </>
    );
  }
  const serial = disk.serialnumber.trim();
  const values = {
    size: formatBytes(bytesOf(disk.size)),
    kind: add.kindWord(kinds.get(disk.devicename) ?? "disk"),
    model: disk.model.trim() || t("zfsPool.disks.noModel"),
  };
  return (
    <>
      {serial === "" ? (
        <Trans
          i18nKey="zfsReplace.statementNoSerial"
          values={values}
          components={{
            device: <IdentifierText value={disk.canonicaldevicefile} />,
          }}
        />
      ) : (
        <Trans
          i18nKey="zfsReplace.statement"
          values={values}
          components={{
            device: <IdentifierText value={disk.canonicaldevicefile} />,
            serial: <IdentifierText value={serial} />,
          }}
        />
      )}{" "}
      {role}
    </>
  );
}

export function ZfsReplaceDecisions({
  view,
  poolDisks,
  allowed,
  oldPath,
  onOld,
  run,
  onReread,
}: {
  view: PoolView;
  /** The pool's disks with their roles and paths (known). */
  poolDisks: readonly PoolDisk[];
  /** The disks 7.1 allows to be replaced now. */
  allowed: readonly PoolDisk[];
  /** The disk being replaced: handed over from the pool's page, or chosen here; null before. */
  oldPath: string | null;
  onOld: (path: string) => void;
  /** This pool's replace run of this session, if there is one. */
  run: ZfsRun | null;
  /** Read the pool and its disks again ("Change choices"). */
  onReread: () => void;
}) {
  const { t } = useTranslation();
  const words = useZfsFormWords();
  const zfsWords = useZfsWords();
  const fsApi = useFsApi();
  const zfsApi = useZfsApi();
  const navigate = useNavigate();
  const omv = useDiskList();
  const omvDisks = omv.data?.data;
  const kinds = useKeptDriveKinds(omvDisks);
  const pool = view.row.path;

  const fixed = run?.choices.kind === "replace" ? run.choices : null;
  const old =
    fixed?.old ?? allowed.find((d) => d.path === oldPath) ?? undefined;
  const minSize =
    fixed?.minSize ??
    (old === undefined ? null : minSizeFor(old, poolDisks, omvDisks));
  const live = useZfsDiskChoices(minSize);
  const [chosen, setChosen] = useState<string | null>(null);
  const [changingOld, setChangingOld] = useState(old === undefined);
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState(false);
  const layoutRef = useRef<HTMLDivElement>(null);
  const wide = useFormLayoutWide(layoutRef);
  const oldRef = useRef<HTMLDivElement>(null);
  const disksRef = useRef<HTMLDivElement>(null);
  const railHeadingId = useId();
  const oldErrorId = useId();
  const diskErrorId = useId();

  const offered =
    fixed === null ? live.choices : choicesOfTargets([fixed.target]);
  const known = offered.state === "known" ? offered : null;
  const offeredList = known === null ? [] : offeredOf(known);
  const target =
    fixed?.target ??
    (old === undefined ? undefined : pickedOf(chosen, offeredList));
  const oldName = old === undefined ? null : poolDiskName(old, omvDisks);
  const newName = target === undefined ? null : words.nameOf(target);
  const primary = words.replacePrimary(oldName, newName);
  const problems = attempt > 0 ? replaceProblems(old, target) : [];
  const oldProblem = problems.find((p) => p.field === "old");
  const diskProblem = problems.find((p) => p.field === "disks");
  const broken = old !== undefined && !isWorking(old.role);
  const others = old === undefined ? 0 : old.group.entries.length - 1;
  const items = words.replaceConsequences({
    pool,
    old: oldName,
    target,
    kinds,
    others,
    broken,
    after: old === undefined ? null : protectionAfter(old),
    groups: dataGroups(view.report).length,
    meanwhile: zfsWords.protectionText(protectionOf(view.report)),
    primary,
  });

  const next: ReplaceChoices | null =
    fixed ??
    (old === undefined || target === undefined
      ? null
      : {
          kind: "replace",
          pool,
          old,
          oldDisk:
            old.role === "missing"
              ? null
              : (diskOf(old.path, omvDisks) ?? null),
          target,
          minSize,
        });

  const press = () => {
    if (run !== null) {
      return;
    }
    if (replaceProblems(old, target).length > 0) {
      setAttempt((a) => a + 1);
      return;
    }
    setConfirm(true);
  };

  const start = () => {
    if (run !== null || next === null) {
      return;
    }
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

  /** "Change choices", "Start again": the run is forgotten, the pool and the disks read again. */
  const back = () => {
    setAttempt(0);
    clearZfsFlow();
    live.retry();
    onReread();
  };

  const goTo = (id: string) => {
    const root = id === "old" ? oldRef.current : disksRef.current;
    const control = root?.querySelector<HTMLElement>(
      "[data-slot=choice-card-control]:not([data-disabled])",
    );
    control?.focus();
    control?.scrollIntoView?.({ block: "nearest" });
  };

  // ---- The pool, now and as it will be ------------------------------------------------------------
  const pictureWords = words.poolPictureWords();
  const nameOfDisk = (disk: ReportDisk): string => {
    const d = poolDisks.find((x) => x.disk === disk);
    return d === undefined ? reportLabel(disk.name) : poolDiskName(d, omvDisks);
  };
  const shapeOfDisk = (disk: ReportDisk) => {
    const d = poolDisks.find((x) => x.disk === disk);
    const own = d === undefined ? undefined : diskOf(d.path, omvDisks);
    return own === undefined ? "disk" : (kinds.get(own.devicename) ?? "disk");
  };
  const now = poolPictureOf(view.report, {
    nameOf: nameOfDisk,
    shapeOf: shapeOfDisk,
    rebuilt: null,
    was: (device) => t("zfsReplace.picture.was", { device }),
    classLabel: (cls) => t(`zfsReplace.picture.classes.${cls}`),
  });
  const after =
    now === null
      ? null
      : replacedPicture(
          now,
          view.report,
          old,
          target === undefined || oldName === null
            ? null
            : {
                id: words.nameOf(target),
                role: run?.phase.kind === "done" ? "rebuilding" : "joining",
                shape: kinds.get(target.disk.devicename) ?? "disk",
                note: t("zfsReplace.picture.inPlace", { device: oldName }),
                ...(run?.phase.kind === "done" ? { progress: 0 } : {}),
              },
        );
  const picture =
    after === null || after.groups.length === 0 ? null : (
      <div className="pt-1 pb-2">
        <PoolPicture
          groups={after.groups}
          spares={after.spares}
          classes={after.classes}
          words={pictureWords}
          scale={1.25}
        />
      </div>
    );

  // ---- The questions ------------------------------------------------------------------------------
  const oldField =
    old !== undefined && (!changingOld || fixed !== null) ? (
      <StatementRow
        icon={
          now === null ? undefined : (
            <span className="block pt-0.5">
              <PoolPicture
                size="small"
                groups={now.groups}
                spares={now.spares}
              />
            </span>
          )
        }
        action={
          allowed.length > 1 && fixed === null ? (
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                setChangingOld(true);
              }}
            >
              {t("addStorage.format.change")}
            </Button>
          ) : undefined
        }
      >
        <OldDiskWords d={old} disks={omvDisks} kinds={kinds} />
      </StatementRow>
    ) : (
      <div
        ref={oldRef}
        key={oldProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        <ChoiceCards<string>
          aria-label={t("zfsReplace.oldLabel")}
          aria-describedby={oldProblem ? oldErrorId : undefined}
          invalid={oldProblem !== undefined}
          value={old?.path ?? null}
          onValueChange={(path) => {
            onOld(path);
            setChosen(null);
            setChangingOld(false);
          }}
        >
          {allowed.map((d) => (
            <ChoiceCard
              key={d.path}
              value={d.path}
              title={poolDiskName(d, omvDisks)}
              line={<OldDiskWords d={d} disks={omvDisks} kinds={kinds} />}
            />
          ))}
        </ChoiceCards>
        {oldProblem ? (
          <p id={oldErrorId} className={ERROR}>
            {words.problemText(oldProblem)}
          </p>
        ) : null}
      </div>
    );

  let disksField;
  if (old === undefined) {
    disksField = <p className={HELP}>{t("zfsReplace.chooseHint")}</p>;
  } else if (offered.state === "loading") {
    disksField = (
      <div role="status" aria-busy="true" className="flex flex-col gap-3">
        <p className="max-w-prose text-muted-foreground">
          {t("zfsCreate.looking")}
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
      <ReadFailed error={offered.error} onRetry={live.retry}>
        {t("zfsCreate.checkFailed")}
      </ReadFailed>
    );
  } else if (offeredList.length === 0) {
    disksField = (
      <EmptyState
        action={
          <Button
            variant="neutral"
            loading={live.rescanning}
            onClick={live.rescanning ? undefined : () => void live.rescan()}
          >
            {live.rescanning
              ? t("addStorage.rescanning")
              : t("zfsReplace.rescan")}
          </Button>
        }
      >
        {minSize === null
          ? t("zfsReplace.noneNoSize")
          : t("zfsReplace.none", { size: formatBytes(minSize) })}
      </EmptyState>
    );
  } else {
    disksField = (
      <div
        ref={disksRef}
        key={diskProblem ? attempt : undefined}
        className="flex flex-col gap-3"
      >
        <DriveCards
          label={t("zfsReplace.newLabel")}
          multiple={false}
          groups={words.driveGroups(offered, kinds)}
          value={target === undefined ? [] : [keyOf(target)]}
          invalid={diskProblem !== undefined}
          errorId={diskProblem ? diskErrorId : undefined}
          onChange={([value]) => {
            setChosen(value ?? null);
          }}
        />
        {diskProblem ? (
          <p id={diskErrorId} className={ERROR}>
            {words.problemText(diskProblem)}
          </p>
        ) : null}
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

  const questions = (
    <div className="flex flex-col">
      <a
        href={`#${railHeadingId}`}
        className="sr-only rounded-control focus:not-sr-only focus:mb-4 focus:self-start focus:px-2 focus:py-1 focus:underline"
      >
        {t("addStorage.skipToSummary")}
      </a>
      {wide ? null : errorSummary}
      <FormSection question={t("zfsReplace.question.old")}>
        {oldField}
      </FormSection>
      <FormSection question={t("zfsReplace.question.new")}>
        {disksField}
        {old === undefined ? null : (
          <p className={HELP}>
            {broken ? (
              <Trans
                i18nKey="zfsReplace.whileFailed"
                values={{
                  protection: zfsWords.protectionText(
                    protectionOf(view.report),
                  ),
                }}
                components={{
                  old: <IdentifierText value={oldName ?? ""} />,
                }}
              />
            ) : (
              <Trans
                i18nKey="zfsReplace.whileWorking"
                components={{
                  old: <IdentifierText value={oldName ?? ""} />,
                }}
              />
            )}
          </p>
        )}
        {known === null || old === undefined ? null : (
          <CannotUseList
            unusable={known.unusable}
            kinds={kinds}
            defaultOpen={offeredList.length === 0}
            zfs
          />
        )}
      </FormSection>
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
      {target === undefined ? null : (
        <EraseDisksDialog
          open={confirm && run === null}
          onOpenChange={setConfirm}
          words={words.eraseWords([target], kinds, primary)}
          cancelLabel={t("addStorage.cancel")}
          listLabel={t("addStorage.erase.listLabel")}
          onConfirm={start}
        />
      )}
    </>
  );
}

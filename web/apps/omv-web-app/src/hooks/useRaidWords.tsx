// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID slice's words (phase 5 RAID design 0.1 to 0.4): an array's name (device only, never a host
// part), its level, its state's reason with the progress, what it can lose, and the disk counts. Server
// values sit in our sentences as text, each isolated (Slotted, UI-2).
import type { MdArray } from "@atrium-ui/react-api-omv/generated";
import { Identifier } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Slotted } from "../components/atoms/Slotted.tsx";
import type { ArrayPictureWords } from "../components/molecules/ArrayPicture.tsx";
import { formatBytes, parseByteCount } from "../format/format.ts";
import { useFormat } from "../format/useFormat.ts";
import {
  busyWhat,
  levelKey,
  protection,
  type ArrayState,
  type BusyWhat,
  type KnownLevel,
  type LevelKey,
  type Progress,
  type Protection,
  type Report,
  type Role,
} from "../raid/raidModel.ts";

/** A device as these pages show it: "sdb", not "/dev/sdb". */
const shortName = (devicefile: string): string =>
  devicefile.replace(/^\/dev\//, "");

export function useRaidWords() {
  const { t } = useTranslation();
  const format = useFormat();

  /** 0.1: a level's word; anything else as received. */
  const levelWord = (level: string): string => {
    const key: LevelKey = levelKey(level);
    return key === "other" ? level : t(`raidLevel.${key}`);
  };

  /** "RAID /dev/md0", the device in the mono face. */
  const arrayName = (devicefile: string): ReactNode => (
    <Slotted
      sentence={(tokens) => t("raid.name", tokens)}
      values={{ device: <Identifier>{devicefile}</Identifier> }}
    />
  );
  const arrayNameText = (devicefile: string): string =>
    t("raid.name", { device: devicefile });

  /** Whole percent: the bar shows the fraction, the words a number a person repeats. */
  const percentOf = (progress: Progress) =>
    `${String(Math.floor(progress.percent))}%`;
  const leftOf = (progress: Progress) =>
    progress.minutesLeft === null
      ? null
      : format.duration(Math.max(60, progress.minutesLeft * 60));

  /** An array's page: "45% done, about 2 hours left". */
  const progressText = (progress: Progress | null): string => {
    if (progress === null) {
      return t("raidState.progressUnknown");
    }
    const left = leftOf(progress);
    return left === null
      ? t("raidState.progressNoTime", { percent: percentOf(progress) })
      : t("raidState.progress", { percent: percentOf(progress), left });
  };

  /** The list's row: "45%, about 2 hours left". */
  const progressShort = (progress: Progress | null): string => {
    if (progress === null) {
      return t("raidState.progressUnknown");
    }
    const left = leftOf(progress);
    return left === null
      ? percentOf(progress)
      : t("raidState.progressShort", { percent: percentOf(progress), left });
  };

  /** "Mirror, RAID1": the plain word, then the RAID number (redesign-raid 2); else as received. */
  const levelLine = (level: string): string => {
    const key = levelKey(level);
    return key === "other" ? level : t(`raid.level.${key}`);
  };

  /** The array picture's words: the level's name over the bracket, each role under its disk. */
  const pictureWords = (level: KnownLevel): ArrayPictureWords => ({
    level: t(`raidPicture.level.${level}`),
    roles: {
      working: t("raidPicture.role.working"),
      rebuilding: t("raidPicture.role.rebuilding"),
      spare: t("raidPicture.role.spare"),
      failed: t("raidPicture.role.failed"),
      missing: t("raidPicture.role.missing"),
      joining: t("raidPicture.role.joining"),
    },
  });

  /** 0.4's sentence. */
  const protectionText = (p: Protection | null): string =>
    p === null
      ? ""
      : p.key === "mirror"
        ? t("raidProtect.mirror", { count: p.count })
        : t(`raidProtect.${p.key}`);

  /** The array as it is now: its level less the disks short. */
  const protectionNow = (
    row: Pick<MdArray, "level" | "numdevices">,
    state: ArrayState,
  ): string =>
    protectionText(
      protection(levelKey(row.level), row.numdevices, state.short ?? 0),
    );

  /**
   * 0.2: the reason under the status word; null when the state needs none (OK). The figures of work
   * under way are on its progress bar, not in the sentence (redesign-raid 2).
   */
  const stateReason = (
    row: Pick<MdArray, "level" | "numdevices">,
    state: ArrayState,
  ): ReactNode => {
    const key = levelKey(row.level);
    // RAID6 with one disk short can lose one more (0.2).
    const oneLeft = key === "raid6" && state.short !== null && state.short <= 1;
    switch (state.kind) {
      case "unread":
        return t("raidState.unread");
      case "inactive":
        return t("raidState.inactive");
      case "failed":
        return t("raidState.failed");
      case "rebuilding":
        return state.rebuildingOnto === null ? (
          t("raidState.rebuildingNoDisk")
        ) : (
          <Slotted
            sentence={(tokens) =>
              t(
                oneLeft
                  ? "raidState.rebuildingOneLeft"
                  : "raidState.rebuilding",
                tokens,
              )
            }
            values={{
              disk: <Identifier>{shortName(state.rebuildingOnto)}</Identifier>,
            }}
          />
        );
      case "degraded":
        return oneLeft
          ? t("raidState.degradedOneLeft")
          : t("raidState.degraded");
      case "reshaping":
        return t("raidState.reshaping");
      case "resyncPending":
        return t("raidState.resyncPending");
      case "resyncDelayed":
        return t("raidState.resyncDelayed");
      case "resyncing":
        return t("raidState.resyncing");
      case "checking":
        return t("raidState.checking");
      case "repairing":
        return t("raidState.repairing");
      case "ok":
        return null;
      case "unrecognised":
        return (
          <Slotted
            sentence={(tokens) => t("raidState.unrecognised", tokens)}
            values={{ state: <span dir="auto">{state.text}</span> }}
          />
        );
    }
  };

  /** The pill's word, the fixed status words. */
  const statusWord = (state: ArrayState): string => t(`health.${state.status}`);

  /**
   * The disks in words (redesign-raid 2): "2 of 2 working, 1 spare", "1 of 2 working, 1 failed";
   * "2 disks" when the report could not be read.
   */
  const disksText = (
    row: Pick<MdArray, "numdevices">,
    report: Report | null,
  ): string => {
    if (report === null || !report.known) {
      return t("raid.disksCount", { count: row.numdevices });
    }
    const parts = [
      t("raid.disks.working", {
        working: report.working,
        total: row.numdevices,
      }),
    ];
    if (report.rebuilding > 0) {
      parts.push(t("raid.disks.rebuilding", { count: report.rebuilding }));
    }
    if (report.failed > 0) {
      parts.push(t("raid.disks.failed", { count: report.failed }));
    }
    if (report.missing > 0) {
      parts.push(t("raid.disks.missing", { count: report.missing }));
    }
    if (report.spares > 0) {
      parts.push(t("raid.disks.spare", { count: report.spares }));
    }
    return parts.join(t("raid.disks.separator"));
  };

  /**
   * The answer on an array's page (redesign-raid 3.1): what is true now and what it means for the
   * files, as whole sentences. The figures of work under way are on the bar under it.
   */
  const answerText = (
    row: Pick<MdArray, "level" | "numdevices">,
    state: ArrayState,
    report: Report | null,
  ): ReactNode => {
    const known = report !== null && report.known ? report : null;
    const now = protectionNow(row, state);
    const key = levelKey(row.level);
    switch (state.kind) {
      case "ok": {
        const lead =
          known === null ? t("array.answer.ok") : t("array.answer.allWorking");
        const spare =
          known !== null && known.spares > 0 ? t("array.answer.spare") : "";
        return [lead, now, spare].filter((s) => s !== "").join(" ");
      }
      case "degraded": {
        if (known === null) {
          return stateReason(row, state);
        }
        const lead =
          known.failed > 0
            ? t("array.answer.failed", { count: known.failed })
            : t("array.answer.missing", {
                count: Math.max(1, known.missing, state.short ?? 1),
              });
        return [lead, t("array.answer.stillHas"), now].join(" ");
      }
      case "rebuilding": {
        const oneLeft =
          key === "raid6" && state.short !== null && state.short <= 1;
        const until = oneLeft
          ? t("array.answer.untilOneLeft")
          : t("array.answer.until");
        if (state.rebuildingOnto === null) {
          return `${t("array.answer.rebuildingNoDisk")} ${until}`;
        }
        return (
          <>
            <Slotted
              sentence={(tokens) =>
                t(
                  known !== null && known.failed > 0
                    ? "array.answer.rebuildingFailed"
                    : "array.answer.rebuilding",
                  tokens,
                )
              }
              values={{
                disk: (
                  <Identifier>{shortName(state.rebuildingOnto)}</Identifier>
                ),
              }}
            />{" "}
            {until}
          </>
        );
      }
      case "reshaping":
        return (
          <>
            {stateReason(row, state)} {t("array.answer.growing")}
          </>
        );
      default:
        return stateReason(row, state);
    }
  };

  /** "Rebuilding RAID /dev/md0": the name of the bar under the answer or in a row. */
  const workLabel = (state: ArrayState, devicefile: string): string => {
    const what = busyWhat(state.kind);
    return what === null
      ? ""
      : t(`raidState.work.${what}`, { device: devicefile });
  };

  const roleWord = (role: Role, words: string): string =>
    role === "other" ? words : t(`raidRole.${role}`);

  const busyWord = (what: BusyWhat): string => t(`raidAdd.busy.${what}`);

  const sizeText = (size: string): string => {
    const bytes = parseByteCount(size);
    return bytes === null ? "" : formatBytes(bytes);
  };

  return {
    levelWord,
    levelLine,
    pictureWords,
    arrayName,
    arrayNameText,
    progressText,
    progressShort,
    protectionText,
    protectionNow,
    stateReason,
    statusWord,
    disksText,
    answerText,
    workLabel,
    roleWord,
    busyWord,
    sizeText,
  };
}

// SPDX-License-Identifier: GPL-3.0-or-later
// The words of the ZFS list, a pool's page and a file system's page (docs/design/redesign-zfs.md 1 to
// 3, 5): the pictures' words, the disks' counts, the space line, and a pool's answer. Server values
// sit in our sentences as text, each in its own slot (UI-2). The slice's shared words (a layout, a
// state's reason, the last check) stay in useZfsWords.
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { IdentifierText } from "../components/atoms/IdentifierText.tsx";
import type { PoolPictureWords } from "../components/molecules/PoolPicture.tsx";
import type { PoolSpaceBarWords } from "../components/molecules/PoolSpaceBar.tsx";
import type { SnapshotLineWords } from "../components/molecules/SnapshotLine.tsx";
import { formatBytes } from "../format/format.ts";
import type { GroupClass } from "../zfs/zfsModel.ts";
import {
  fullLevel,
  protectionOf,
  type PoolReport,
  type PoolState,
} from "../zfs/zfsModel.ts";
import type { DiskCounts, PoolSpace } from "../zfs/zfsPages.ts";
import { diskLabel, useZfsWords } from "./useZfsWords.tsx";

export function useZfsPageWords() {
  const { t } = useTranslation();
  const words = useZfsWords();

  const pictureWords: PoolPictureWords = {
    layouts: {
      mirror: t("zfs.pages.picture.layouts.mirror"),
      raidz1: t("zfs.pages.picture.layouts.raidz1"),
      raidz2: t("zfs.pages.picture.layouts.raidz2"),
      raidz3: t("zfs.pages.picture.layouts.raidz3"),
      single: t("zfs.pages.picture.layouts.single"),
      stripe: t("zfs.pages.picture.layouts.stripe"),
      draid: t("zfs.pages.picture.layouts.draid"),
    },
    roles: {
      working: t("zfs.pages.picture.roles.working"),
      workingErrors: t("zfs.pages.picture.roles.workingErrors"),
      rebuilding: t("zfs.pages.picture.roles.rebuilding"),
      failing: t("zfs.pages.picture.roles.failing"),
      failed: t("zfs.pages.picture.roles.failed"),
      missing: t("zfs.pages.picture.roles.missing"),
      removed: t("zfs.pages.picture.roles.removed"),
      offline: t("zfs.pages.picture.roles.offline"),
      spare: t("zfs.pages.picture.roles.spare"),
      standingIn: t("zfs.pages.picture.roles.standingIn"),
      other: t("zfs.pages.picture.roles.other"),
      joining: t("zfs.pages.picture.roles.joining"),
    },
    spareNote: t("zfs.pages.picture.spareNote"),
  };

  const classLabel = (cls: Exclude<GroupClass, "data" | "spares">) =>
    t(`zfs.pages.picture.classes.${cls}`);

  const was = (device: string) => t("zfs.pages.picture.was", { device });

  /** The space bar's legend; `highlight` for a file system's page, where the rest is "the others". */
  const spaceWords = (highlight = false): PoolSpaceBarWords => ({
    part: (name, used, limit) => (
      <>
        <strong dir="auto">{name}</strong>{" "}
        {limit === null ? used : t("zfs.pages.bar.ofLimit", { used, limit })}
      </>
    ),
    others: (count, used) => (
      <>
        <strong>
          {highlight
            ? t("zfs.pages.bar.theOthers")
            : t("zfs.pages.bar.others", { count })}
        </strong>{" "}
        {used}
      </>
    ),
    ownFolder: (used) => (
      <>
        <strong>{t("zfs.pages.bar.ownFolder")}</strong> {used}
      </>
    ),
    free: (free) => (
      <>
        <strong>{t("zfs.pages.bar.free")}</strong> {free}
      </>
    ),
  });

  const snapshotWords: SnapshotLineWords = {
    now: t("zfs.pages.line.now"),
    newest: t("zfs.pages.line.newest"),
    lost: t("zfs.pages.line.lost"),
    older: (count) => t("zfs.pages.line.older", { count }),
  };

  /** "2 of 2 working, 1 spare"; "3 of 4 working, 1 missing". */
  const disksText = (counts: DiskCounts | null): string => {
    if (counts === null || counts.places === 0) {
      return t("zfs.pages.disks.unknown");
    }
    const parts = [
      t("zfs.pages.disks.working", {
        working: counts.working,
        total: counts.places,
      }),
    ];
    for (const key of ["missing", "failed", "offline", "rebuilding"] as const) {
      if (counts[key] > 0) {
        parts.push(t(`zfs.pages.disks.${key}`, { count: counts[key] }));
      }
    }
    if (counts.spares > 0) {
      parts.push(t("zfs.pages.disks.spare", { count: counts.spares }));
    }
    return parts.join(", ");
  };

  /** "17% full, 6.8 TiB free". */
  const spaceLine = (space: PoolSpace | null): string =>
    space === null
      ? t("zfs.pages.space.unknown")
      : t("zfs.pages.space.line", {
          percent: `${String(Math.floor(space.percent))}%`,
          free: formatBytes(space.free),
        });

  /**
   * A pool's answer (redesign-zfs 3.1): what its state means for the files, as one sentence after
   * its status word. A check's or rebuild's figures are on the bar under it, not in the sentence.
   */
  const poolAnswer = (
    state: PoolState,
    report: PoolReport,
    capacity: number | undefined,
  ): ReactNode => {
    const protection = words.protectionText(protectionOf(report));
    const disk = (
      <IdentifierText
        value={state.disk === null ? "" : diskLabel(state.disk)}
      />
    );
    let main: ReactNode;
    switch (state.kind) {
      case "ok":
        main = `${t("zfs.pages.pool.answer.ok")} ${protection}`;
        break;
      case "checking":
        main = t("zfs.pages.pool.answer.checking");
        break;
      case "checkPaused":
        main = t("zfs.pages.pool.answer.checkPaused", {
          percent:
            state.scan?.percent == null
              ? ""
              : words.percentText(state.scan.percent),
        });
        break;
      case "copying":
        main = (
          <Trans
            i18nKey="zfs.pages.pool.answer.copying"
            components={{ disk }}
          />
        );
        break;
      case "degradedRebuilding":
        main = (
          <Trans
            i18nKey="zfs.pages.pool.answer.degradedRebuilding"
            values={{ protection }}
            components={{ disk }}
          />
        );
        break;
      default:
        main = words.stateReason(state, report);
    }
    const full = fullLevel(capacity);
    return full === "ok" ? (
      main
    ) : (
      <>
        {main}{" "}
        {full === "critical"
          ? t("zfsState.fullCritical")
          : t("zfsState.fullWarning")}
      </>
    );
  };

  return {
    pictureWords,
    classLabel,
    was,
    spaceWords,
    snapshotWords,
    disksText,
    spaceLine,
    poolAnswer,
  };
}

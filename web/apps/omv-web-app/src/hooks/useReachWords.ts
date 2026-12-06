// SPDX-License-Identifier: GPL-3.0-or-later
// The reach picture's words on a shared folder's page (redesign-shares 1), from the locale: the
// library's ReachPicture carries no words of its own.
import { useTranslation } from "react-i18next";
import type { ReachWords } from "../sharedFolders/folderReach.ts";

type ReachKey =
  | "freeUnknown"
  | "noComputer"
  | "smb"
  | "nfs"
  | "notShared"
  | "notApplied"
  | "offForNas1"
  | "offForNas2"
  | "notRunning1"
  | "notRunning2"
  | "notMounted1"
  | "notMounted2"
  | "gone1"
  | "gone2"
  | "missing1"
  | "missing2"
  | "file1"
  | "file2"
  | "anyone"
  | "nobodyYet"
  | "nobody"
  | "onYourNetwork"
  | "andAnyone";

/** The reach picture's words, from the locale. */
export function useReachWords(): ReachWords {
  const { t } = useTranslation();
  const r = (key: ReachKey) => t(`sharedFolder.page.reach.${key}`);
  return {
    free: (free) => t("sharedFolder.page.reach.free", { free }),
    freeUnknown: r("freeUnknown"),
    noComputer: r("noComputer"),
    smb: r("smb"),
    nfs: r("nfs"),
    notShared: r("notShared"),
    notApplied: r("notApplied"),
    offForNas: [r("offForNas1"), r("offForNas2")],
    notRunning: [r("notRunning1"), r("notRunning2")],
    breaks: {
      notMounted: [r("notMounted1"), r("notMounted2")],
      gone: [r("gone1"), r("gone2")],
      missing: [r("missing1"), r("missing2")],
      file: [r("file1"), r("file2")],
    },
    people: (count) => t("sharedFolder.page.reach.people", { count }),
    peopleLine: (change, read) =>
      [
        change > 0
          ? t("sharedFolder.page.reach.change", { count: change })
          : "",
        read > 0 ? t("sharedFolder.page.reach.read", { count: read }) : "",
      ]
        .filter(Boolean)
        .join(", "),
    anyone: r("anyone"),
    nobodyYet: r("nobodyYet"),
    nobody: r("nobody"),
    onYourNetwork: r("onYourNetwork"),
    andAnyone: r("andAnyone"),
  };
}

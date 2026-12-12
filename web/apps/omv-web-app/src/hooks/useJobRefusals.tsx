// SPDX-License-Identifier: GPL-3.0-or-later
// A copy job's refusals (phase 5 services design 0.10, 5.3) in words, for the error summary of Add a
// job and of a job's save bar, and for each side's question: where each refusal belongs ("from", "to"
// or the note) and what it says. Folder names are text (UI-2).
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { FolderNameText } from "../components/atoms/FolderNameText.tsx";
import type {
  JobChoices,
  JobRefusal,
  RemoteField,
} from "../services/jobModel.ts";

/** What a side's question shows as refused, after a save was pressed. */
export interface SideErrors {
  /** The side's folder or its choice, in words. */
  folder?: ReactNode;
  /** The other computer's fields that fail 5.3's rules. */
  remote?: ReadonlySet<RemoteField>;
  /** The stored address does not fit and must be entered again. */
  classic?: boolean;
}

/** Where a refusal belongs on the form. */
export type RefusalPlace = "from" | "to" | "note";

export function refusalPlace(
  refusal: JobRefusal,
  choices: Pick<JobChoices, "from" | "to">,
): RefusalPlace {
  switch (refusal.kind) {
    case "missing":
    case "folder":
      return refusal.side;
    case "same":
    case "inside":
    case "bothRemote":
      return "to";
    case "remote":
    case "classicAddress":
      return choices.from.kind === "remote" ? "from" : "to";
    case "note":
      return "note";
  }
}

export function useJobRefusals(folders: readonly SharedFolder[] | undefined) {
  const { t } = useTranslation();
  const name = (uuid: string) =>
    folders?.find((f) => f.uuid === uuid)?.name ?? "";

  const message = (refusal: JobRefusal): ReactNode => {
    switch (refusal.kind) {
      case "missing":
        return t(`addJob.err.missing.${refusal.side}`);
      case "folder":
        return refusal.reason === "gone"
          ? t("addJob.err.gone")
          : t(`addJob.folderReason.${refusal.reason}`);
      case "same":
        return t("addJob.err.same");
      case "inside":
        return (
          <Trans
            i18nKey="addJob.err.folderInside"
            components={{
              inner: <FolderNameText value={name(refusal.inner)} />,
              outer: <FolderNameText value={name(refusal.outer)} />,
            }}
          />
        );
      case "bothRemote":
        return t("addJob.side.oneRemote");
      case "remote":
        return t(`addJob.err.${refusal.field}`);
      case "classicAddress":
        return t("addJob.err.classicAddress");
      case "note":
        return t("addJob.err.note");
    }
  };

  /** What one side's question shows as refused. */
  const sideErrors = (
    refusals: readonly JobRefusal[],
    which: "from" | "to",
    choices: Pick<JobChoices, "from" | "to">,
  ): SideErrors => {
    const mine = refusals.filter((r) => refusalPlace(r, choices) === which);
    const folder = mine.find(
      (r) =>
        r.kind === "missing" ||
        r.kind === "folder" ||
        r.kind === "same" ||
        r.kind === "inside" ||
        r.kind === "bothRemote",
    );
    return {
      folder: folder === undefined ? undefined : message(folder),
      remote: new Set<RemoteField>(
        mine.flatMap((r) => (r.kind === "remote" ? [r.field] : [])),
      ),
      classic: mine.some((r) => r.kind === "classicAddress"),
    };
  };

  return { message, sideErrors };
}

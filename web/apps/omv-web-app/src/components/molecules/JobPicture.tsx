// SPDX-License-Identifier: GPL-3.0-or-later
// A copy job's large picture (redesign-services 1.2) from its sides, on a job's page, in the add
// form's rail and in the delete dialog: each side's short name (a shared folder's name, or the other
// computer's host), "This NAS" under this NAS's side when the other is another computer, a side that
// cannot be reached cut with its word, the schedule under the line, and what happens to files only
// at the destination. A side not chosen yet stands with its placeholder. Every name is text (UI-2).
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import {
  CopyPicture,
  type CopyPictureState,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { remoteWords, type Side } from "../../services/jobModel.ts";

export interface PictureSide {
  /** The side, or null while it is not chosen. */
  side: Side | null;
  /** What an unchosen side is: a folder on this NAS (the default) or another computer. */
  kind?: "folder" | "computer";
  /** The name stored with the job, for a folder the list no longer holds. */
  stored?: string;
}

export function JobPicture({
  from,
  to,
  folders,
  unreachable = [],
  state = "on",
  when,
  deletes,
  onlyThereLabel,
  className,
}: {
  from: PictureSide;
  to: PictureSide;
  folders: readonly SharedFolder[] | undefined;
  /** The job's shared folders that cannot be reached, by UUID. */
  unreachable?: readonly string[];
  state?: CopyPictureState;
  when?: ReactNode;
  deletes: boolean;
  /** The words for files only at the destination, in place of "Files only there: kept / deleted". */
  onlyThereLabel?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  const short = (s: PictureSide, which: "from" | "to"): string => {
    const side = s.side;
    if (side === null) {
      return t(`addJob.pic.${which}`);
    }
    if (side.kind === "folder") {
      return (
        folders?.find((f) => f.uuid === side.uuid)?.name ??
        (s.stored === undefined || s.stored === ""
          ? t("job.folderGone")
          : s.stored)
      );
    }
    return remoteWords(side.uri)?.host ?? side.uri;
  };
  const kind = (s: PictureSide) =>
    s.side === null
      ? (s.kind ?? "folder")
      : s.side.kind === "remote"
        ? "computer"
        : "folder";
  const broken = (s: PictureSide) =>
    s.side?.kind === "folder" && unreachable.includes(s.side.uuid);
  const fromName = short(from, "from");
  const toName = short(to, "to");
  const remote = kind(from) === "computer" || kind(to) === "computer";
  return (
    <CopyPicture
      size="large"
      className={className}
      state={state}
      from={{
        kind: kind(from),
        name: inertBidi(fromName),
        broken: broken(from),
      }}
      to={{
        kind: kind(to),
        name: inertBidi(toName),
        broken: broken(to),
      }}
      label={t("jobs.picture", {
        from: inertBidi(fromName),
        to: inertBidi(toName),
      })}
      when={when}
      brokenLabel={t("job.pic.broken")}
      nasLabel={remote ? t("job.pic.thisNas") : undefined}
      onlyThere={{
        files: deletes ? "deleted" : "kept",
        label:
          onlyThereLabel ?? t(deletes ? "job.pic.deleted" : "job.pic.kept"),
      }}
    />
  );
}

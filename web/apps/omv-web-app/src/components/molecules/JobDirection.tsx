// SPDX-License-Identifier: GPL-3.0-or-later
// A copy job's sides in words (phase 5 services design 0.6, 18.2): each side for a sentence or a row,
// and 0.6's sentence with "from" and "to". Every name is text (UI-2): a shared folder's name isolated
// with `dir="auto"`, another computer's folder and name in Identifier.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import {
  copiesFolderItself,
  remoteWords,
  type JobSides,
  type Side,
} from "../../services/jobModel.ts";
import { FolderLink } from "../atoms/FolderLink.tsx";
import { FolderNameText } from "../atoms/FolderNameText.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";

/**
 * Our own words for a slot of a Trans sentence ("the destination"). A Trans slot replaces an
 * element's children with the slot's own, which are empty, so the text comes in as a prop.
 */
export function SlotText({ value }: { value: string }) {
  return <span>{value}</span>;
}

/** A side for a sentence or a table cell: the folder's name (linked when asked), or "path on host". */
export function JobSideView({
  side,
  folders,
  link = false,
  name,
}: {
  side: Side;
  folders: readonly SharedFolder[] | undefined;
  link?: boolean;
  /** The list row's own name for the side (Rsync.getList), used when the folder list has no row. */
  name?: string;
}) {
  const { t } = useTranslation();
  if (side.kind === "folder") {
    const folder = folders?.find((f) => f.uuid === side.uuid);
    if (folder === undefined) {
      return name !== undefined && name !== "" ? (
        <FolderNameText value={name} />
      ) : (
        <span>{t("job.folderGone")}</span>
      );
    }
    return link ? (
      <FolderLink uuid={folder.uuid} name={folder.name} />
    ) : (
      <FolderNameText value={folder.name} />
    );
  }
  const words = remoteWords(side.uri);
  if (words === null) {
    return <IdentifierText value={inertBidi(side.uri)} />;
  }
  return (
    <Trans
      i18nKey="jobs.remote"
      components={{
        path: <IdentifierText value={inertBidi(words.path)} />,
        host: <IdentifierText value={inertBidi(words.host)} />,
      }}
    />
  );
}

/** 0.6's sentence for the two sides. */
export function JobSentence({
  sides,
  folders,
}: {
  sides: JobSides;
  folders: readonly SharedFolder[] | undefined;
}) {
  const src = <JobSideView side={sides.from} folders={folders} />;
  const dest = <JobSideView side={sides.to} folders={folders} />;
  const remote = sides.direction === "push" ? sides.to : sides.from;
  const words = remote.kind === "remote" ? remoteWords(remote.uri) : null;
  const path = (
    <IdentifierText
      value={inertBidi(
        words?.path ?? (remote.kind === "remote" ? remote.uri : ""),
      )}
    />
  );
  const host = <IdentifierText value={inertBidi(words?.host ?? "")} />;
  if (copiesFolderItself(sides)) {
    return (
      <Trans
        i18nKey="job.sentence.folderItself"
        components={{ name: path, dest }}
      />
    );
  }
  return (
    <Trans
      i18nKey={`job.sentence.${sides.direction}`}
      components={{ src, dest, path, host }}
    />
  );
}

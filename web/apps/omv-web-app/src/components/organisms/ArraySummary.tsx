// SPDX-License-Identifier: GPL-3.0-or-later
// The top of an array's page (redesign-raid 3.1), composed as a disk's page: the answer first (the
// status's icon and word, and what it means for the files as one sentence), the work's progress under
// it with when it was read, jump links to the sections, and the array drawn beside it: its disks side
// by side, each as its kind and wearing its role, under the level's bracket. When the report gives no
// roles the disks are drawn as outlines that claim nothing.
import type { MdArray } from "@omv-webui/react-api-omv/generated";
import {
  panelClass,
  ProgressBar,
  StatusIcon,
} from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import type { ArrayView } from "../../hooks/useRaidView.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import {
  busyWhat,
  type KnownLevel,
  type StateStatus,
} from "../../raid/raidModel.ts";
import { isWorking } from "../../raid/raidPages.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ArrayPicture } from "../molecules/ArrayPicture.tsx";
import { RaidReadAt } from "../molecules/RaidReadAt.tsx";

const INK: Record<StateStatus, string> = {
  ok: "text-ok-label",
  warning: "text-warning-label",
  critical: "text-critical-label",
  unknown: "text-unknown-label",
};

/** The answer (3.1): the status's icon and word leading one sentence; a work's bar; when read. */
export function ArrayAnswer({
  view,
  at,
  pollFailed,
  polling,
  onRetry,
}: {
  view: ArrayView;
  /** When the array was read (dataUpdatedAt). */
  at: number;
  pollFailed: boolean;
  polling: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const words = useRaidWords();
  const { row, state, report } = view;
  const what = busyWhat(state.kind);
  return (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      {/* Polite: a poll that changes the state is heard once; the moving figures are on the bar. */}
      <p role="status" className="text-lg text-foreground">
        <span
          className={`me-1 inline-flex items-center gap-1.5 align-top font-semibold ${INK[state.status]}`}
        >
          <StatusIcon status={state.status} className="size-5 self-center" />
          {words.statusWord(state)}
          <span className="sr-only">.</span>
        </span>{" "}
        {words.answerText(row, state, report)}
      </p>
      {isWorking(state) ? (
        <ProgressBar
          aria-label={words.workLabel(state, row.devicefile)}
          value={state.progress?.percent ?? null}
          valueText={words.progressText(state.progress)}
          className="mt-line w-full max-w-96"
        />
      ) : null}
      <RaidReadAt
        at={at}
        pollFailed={pollFailed}
        polling={polling}
        pollingText={what === null ? undefined : t(`array.polling.${what}`)}
        onRetry={onRetry}
      />
    </div>
  );
}

/** The array drawn (1), large, on its plate beside the answer. */
export function ArrayAside({
  row,
  level,
  members,
}: {
  row: Pick<MdArray, "devices">;
  level: KnownLevel;
  /** Null when the report gives no roles: outlines only. */
  members: PictureMember[] | null;
}) {
  const words = useRaidWords();
  const ghosts = row.devices.map((device): PictureMember => ({
    id: device,
    role: "working",
    shape: "disk",
  }));
  return (
    <div
      className={panelClass({
        ground: "plate",
        className: "flex justify-center px-7 pt-5 pb-4",
      })}
    >
      {members === null ? (
        <ArrayPicture level={level} members={ghosts} ghost scale={1.3} />
      ) : (
        <ArrayPicture
          level={level}
          members={members}
          words={words.pictureWords(level)}
          scale={1.3}
        />
      )}
    </div>
  );
}

/** Jump links to the sections, as a disk's page has. */
export function ArrayOnThisPage({ check }: { check: boolean }) {
  const { t } = useTranslation();
  const items = [
    ["array-holds", t("array.holds.title")],
    ["array-disks", t("array.disks.title")],
    ["array-add", t("raidAdd.section")],
    ...(check ? [["array-check", t("array.jump.check")] as const] : []),
    ["array-details", t("array.details.title")],
    ["array-delete", t("array.jump.delete")],
  ] as const;
  return (
    <nav aria-label={t("array.onThisPage")}>
      <ul className="flex flex-wrap gap-x-5 gap-y-pair text-sm">
        {items.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className={routerLinkClass}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

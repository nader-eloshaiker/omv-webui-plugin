// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a shared folder's page (redesign-shares 3.1), composed as the pool's and the array's: the
// answer first (the worse of the folder's and its drive's state as its icon and word, and one sentence
// from 3.1's table), the pending line when this session saved and did not apply, the two addresses to
// copy when Windows and Mac computers can open it now, "Read at" with Refresh, and the jump links.
// Beside it at 1024px and wider (under it below that), the reach picture on its plate: storage, the
// folder, its two ways in and who comes through them (section 1). The picture claims nothing the
// sentence does not say, so it is hidden from assistive technology. Server text as text (UI-2).
import type {
  ConfiguredFilesystem,
  SharedFolder,
} from "@omv-webui/react-api-omv/generated";
import {
  CopyButton,
  HelpPopover,
  Identifier,
  panelClass,
  ReachPicture,
  StatusIcon,
} from "@omv-webui/react-ui-components";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi } from "../../format/isolate.ts";
import { useReachWords } from "../../hooks/useReachWords.ts";
import { FOLDER_SECTIONS } from "../../sharedFolders/folderPage.ts";
import {
  answerStatus,
  reachProps,
  type FolderAnswer,
  type LinuxReach,
  type ReachModel,
} from "../../sharedFolders/folderReach.ts";
import { shareAddresses } from "../../sharedFolders/smbModel.ts";
import { FsNameSlot } from "../atoms/FsNameSlot.tsx";
import { IdentifierText } from "../atoms/IdentifierText.tsx";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";
import { OnThisPage } from "./ZfsPoolTop.tsx";

const INK = {
  ok: "text-ok-label",
  warning: "text-warning-label",
  critical: "text-critical-label",
  unknown: "text-unknown-label",
} as const;

function LinuxWords({
  linux,
  group,
}: {
  linux: LinuxReach;
  group: "linuxToo" | "linuxOnly";
}) {
  const client =
    linux.kind === "network" || linux.kind === "one" ? (
      <IdentifierText value={inertBidi(linux.value)} />
    ) : (
      <span />
    );
  return (
    <Trans
      i18nKey={`sharedFolder.page.answer.${group}.${linux.kind}`}
      components={{ client }}
    />
  );
}

/** 3.1's sentence for the folder's case. */
function AnswerSentence({
  answer,
  folder,
  fs,
}: {
  answer: FolderAnswer;
  folder: SharedFolder;
  fs: ConfiguredFilesystem | undefined;
}) {
  const { t } = useTranslation();
  const fsSlot = { fs: <FsNameSlot fs={fs} fallback={folder.device} /> };
  switch (answer.kind) {
    case "broken":
      return (
        <Trans
          i18nKey={`sharedFolder.page.answer.broken.${answer.cause}`}
          components={fsSlot}
        />
      );
    case "unknown":
      return (
        <Trans
          i18nKey="sharedFolder.page.answer.unknown"
          components={{
            code: <IdentifierText value={inertBidi(answer.code)} />,
          }}
        />
      );
    case "smbDown":
      return <>{t("sharedFolder.page.answer.smbDown")}</>;
    case "smbOff":
      return (
        <>
          {t("sharedFolder.page.answer.smbOff")}
          {answer.linux === null ? null : (
            <>
              {" "}
              <LinuxWords linux={answer.linux} group="linuxOnly" />
            </>
          )}
        </>
      );
    case "guests":
      return (
        <>
          {t("sharedFolder.page.answer.guests")}
          {answer.linux === null ? null : (
            <>
              {" "}
              <LinuxWords linux={answer.linux} group="linuxToo" />
            </>
          )}
        </>
      );
    case "nobody":
      return <>{t("sharedFolder.page.answer.nobody")}</>;
    case "shared": {
      const who = answer.who;
      const count = who === null ? 0 : who.change + who.read;
      return (
        <>
          {t("sharedFolder.page.answer.shared")}
          {who === null || count === 0 ? null : (
            <>
              {" "}
              {who.read === 0
                ? t("sharedFolder.page.answer.allChange", { count })
                : who.change === 0
                  ? t("sharedFolder.page.answer.allRead", { count })
                  : t("sharedFolder.page.answer.mixed", {
                      count,
                      change: who.change,
                      read: who.read,
                    })}
            </>
          )}
          {answer.linux === null ? null : (
            <>
              {" "}
              <LinuxWords linux={answer.linux} group="linuxToo" />
            </>
          )}
        </>
      );
    }
    case "linuxOnly":
      return <LinuxWords linux={answer.linux} group="linuxOnly" />;
    case "notShared":
      return (
        <Trans
          i18nKey="sharedFolder.page.answer.notShared"
          components={fsSlot}
        />
      );
  }
}

/** The two addresses, each with its copy button, on one line (two on a narrow screen). */
function Addresses({ hostname, folder }: { hostname: string; folder: string }) {
  const { t } = useTranslation();
  const addresses = shareAddresses(hostname, folder);
  const rows = [
    {
      id: "windows",
      label: t("sharedFolder.fact.addressWindows"),
      text: addresses.windows,
      copy: t("sharedFolder.copyWindows", { folder: inertBidi(folder) }),
    },
    {
      id: "mac",
      label: t("sharedFolder.fact.addressMac"),
      text: addresses.mac,
      copy: t("sharedFolder.copyMac", { folder: inertBidi(folder) }),
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
      <ul className="contents">
        {rows.map((row) => (
          <li key={row.id} className="flex min-w-0 items-center gap-2">
            <span className="text-sm text-muted-foreground">{row.label}</span>
            <Identifier dir="ltr" className="[overflow-wrap:anywhere]">
              {inertBidi(row.text)}
            </Identifier>
            <CopyButton
              text={row.text}
              label={row.copy}
              copiedLabel={t("common.copied")}
              selectedLabel={t("common.copySelected")}
              size="icon-sm"
            />
          </li>
        ))}
      </ul>
      <HelpPopover label={t("sharedFolder.page.addressHelp")}>
        {t("sharedFolder.fact.addressHint", { host: inertBidi(hostname) })}
      </HelpPopover>
    </div>
  );
}

export function SharedFolderAnswer({
  answer,
  folder,
  fs,
  pending,
  hostname,
  readAt,
  onRefresh,
  refreshing,
}: {
  answer: FolderAnswer;
  folder: SharedFolder;
  fs: ConfiguredFilesystem | undefined;
  /** Something on this page was saved this session and is not applied (3.1's last row). */
  pending: boolean;
  /** The NAS's name, when known: the addresses need it. */
  hostname: string | undefined;
  readAt: number;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { t } = useTranslation();
  const status = answerStatus(answer);
  const word =
    answer.kind === "smbOff"
      ? t("sharedFolder.page.status.off")
      : t(`sharedFolder.page.status.${status}`);
  const reachable =
    answer.kind === "shared" ||
    answer.kind === "guests" ||
    answer.kind === "nobody";
  return (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      {/* Polite: a Refresh that changes the answer is heard once. */}
      <div role="status" className="flex flex-col gap-1">
        <p className="text-lg text-foreground">
          <span
            className={`me-1 inline-flex items-center gap-1.5 align-top font-semibold ${INK[status]}`}
          >
            <StatusIcon status={status} className="size-5 self-center" />
            {word}
            <span className="sr-only">.</span>
          </span>{" "}
          <AnswerSentence answer={answer} folder={folder} fs={fs} />
        </p>
        {pending ? (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-pending-label">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-pending"
            />
            {t("sharedFolder.page.answer.pending")}
          </p>
        ) : null}
      </div>
      {reachable && hostname !== undefined ? (
        <Addresses hostname={hostname} folder={folder.name} />
      ) : null}
      <ZfsReadAt
        at={readAt}
        pollFailed={false}
        polling={false}
        onRetry={onRefresh}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
    </div>
  );
}

/** The jump links to the page's sections. */
export function SharedFolderOnThisPage() {
  const { t } = useTranslation();
  const items = [
    [FOLDER_SECTIONS.who, t("sharedFolder.page.jump.who")],
    [FOLDER_SECTIONS.smb, t("sharedFolder.page.jump.smb")],
    [FOLDER_SECTIONS.nfs, t("sharedFolder.page.jump.nfs")],
    [FOLDER_SECTIONS.details, t("sharedFolder.page.jump.details")],
    [FOLDER_SECTIONS.gone, t("sharedFolder.page.jump.gone")],
  ] as const;
  return <OnThisPage items={items} />;
}

/** The reach picture, large, on its plate beside the answer. */
export function SharedFolderAside({ model }: { model: ReachModel }) {
  const words = useReachWords();
  return (
    <div
      className={panelClass({
        ground: "plate",
        className:
          "flex w-full max-w-full min-w-0 justify-center px-4 pt-5 pb-3 lg:w-[31rem]",
      })}
    >
      <ReachPicture {...reachProps(model, words)} size="large" />
    </div>
  );
}

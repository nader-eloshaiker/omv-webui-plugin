// SPDX-License-Identifier: GPL-3.0-or-later
// "What it holds" on an array's page (redesign-raid 3.3; phase 5 RAID design 0.11, 2.6): each file
// system OMV has set up on it, linked, with its type, the space used on it and how many shared folders
// are on it; a file system found on it but not set up; other storage this page cannot name; or nothing,
// with "Add storage on this array" handing the array to Flow A in memory (never in the address, D22),
// unless the array is short of a disk or its state is not known, when the button is unavailable with
// why beside it. After this session made the array bigger, the link to grow the file system on it.
import type { ConfiguredFilesystem } from "@atrium-ui/react-api-omv/generated";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import {
  Button,
  ExternalLink,
  Icon,
  InlineAlert,
  PageSection,
  ServerMessage,
} from "@atrium-ui/react-ui-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { fsAddress, fsUsage, usedBy } from "../../filesystems/fsModel.ts";
import { handOffDisk } from "../../filesystems/fsSession.ts";
import { useAllShares } from "../../hooks/useFsReads.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import type { ArrayView } from "../../hooks/useRaidView.ts";
import { CLASSIC } from "../../navigation/navigation.ts";
import { raidSession } from "../../raid/raidSession.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { useMemoryStore } from "../../shell/memoryStore.ts";
import { FsTypeView } from "../atoms/FsNameView.tsx";
import { FsUsageView } from "../molecules/FsStatus.tsx";

/** One file system on the array: its name and type, the space used, the shared folders on it. */
function FsOnArray({ fs }: { fs: ConfiguredFilesystem }) {
  const { t } = useTranslation();
  const words = useFsWords();
  // The read the file systems list makes: no disk is touched by it.
  const shares = useAllShares();
  const address = fsAddress(fs);
  const name = words.nameText(fs);
  const used = usedBy(fs, undefined, {
    data: shares.data?.data,
    failed: shares.isError,
    error: shares.error,
  });
  return (
    <div className="flex flex-col items-start gap-pair">
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-lg">
        <Icon
          name="file-system"
          size={20}
          className="shrink-0 text-muted-foreground"
        />
        {address === null ? (
          <span dir="auto">{name}</span>
        ) : (
          <Link
            to="/storage/filesystems/$fs"
            params={{ fs: address }}
            aria-label={t("array.holds.openFs", { name })}
            className={routerLinkClass}
          >
            <span dir="auto">{name}</span>
          </Link>
        )}
        <span className="text-sm text-muted-foreground">
          <FsTypeView type={fs.type} />
        </span>
      </span>
      <FsUsageView
        row={fs}
        usage={fsUsage(fs)}
        label={t("array.holds.space", { name })}
      />
      {used.kind === "shares" ? (
        <p className="text-muted-foreground">
          {t("array.holds.folders", { count: used.folders.length })}
        </p>
      ) : used.kind === "none" ? (
        <p className="text-muted-foreground">{t("array.holds.noFolders")}</p>
      ) : null}
    </div>
  );
}

export function ArrayUsedBy({
  view,
  onRetry,
}: {
  view: ArrayView;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const words = useFsWords();
  const navigate = useNavigate();
  const reasonId = useId();
  const memory = useMemoryStore(raidSession);
  const { row, state, used } = view;
  const grown = memory.grown.includes(row.uuid);

  let content;
  if (used.kind === "loading") {
    content = (
      <p role="status" aria-busy="true" className="text-muted-foreground">
        {t("array.holds.checking")}
      </p>
    );
  } else if (used.kind === "unchecked") {
    content = (
      <InlineAlert tone="critical" title={t("array.holds.failed")}>
        {isRpcError(used.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {used.error.message}
          </ServerMessage>
        ) : null}
        <p>
          <Button variant="neutral" size="sm" onClick={onRetry}>
            {t("common.tryAgain")}
          </Button>
        </p>
      </InlineAlert>
    );
  } else {
    // 9.3: no storage on an array short of a disk, or whose state is not known.
    const refused = state.status === "critical" || state.status === "unknown";
    const nothing =
      used.configured.length === 0 &&
      used.found.length === 0 &&
      !used.other &&
      !used.creating;
    const growable = grown
      ? used.configured.find((fs) => fsAddress(fs) !== null)
      : undefined;
    content = (
      <>
        {used.configured.map((fs) => (
          <FsOnArray key={`${fs.uuid}:${fs.devicefile}`} fs={fs} />
        ))}
        {used.found.map((fs) => (
          <p key={`found:${fs.uuid}:${fs.devicefile}`} className="max-w-prose">
            {t("array.holds.found", {
              name: words.nameText(fs),
              type: words.typeWord(fs.type),
            })}{" "}
            <Link to="/storage/filesystems" className={routerLinkClass}>
              {t("array.holds.openList")}
            </Link>
          </p>
        ))}
        {used.other || used.creating ? (
          <p className="max-w-prose">
            {used.creating
              ? t("raidDelete.blocked.creating")
              : t("array.holds.other")}{" "}
            <ExternalLink href={CLASSIC.raid} newTabLabel={t("app.newTab")}>
              {t("raid.classicLink")}
            </ExternalLink>
          </p>
        ) : null}
        {nothing ? (
          <>
            <p>{t("array.holds.none")}</p>
            {refused ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-pair">
                <Button
                  variant="neutral"
                  disabled
                  focusableWhenDisabled
                  aria-describedby={reasonId}
                >
                  {t("array.holds.addStorage")}
                </Button>
                <p id={reasonId} className="text-muted-foreground">
                  {state.status === "unknown"
                    ? t("raidState.unknownBlocks")
                    : t("array.holds.addRefused")}
                </p>
              </div>
            ) : (
              <div>
                <Button
                  variant="primary"
                  onClick={() => {
                    handOffDisk(row.devicefile);
                    void navigate({ to: "/storage/filesystems/add" });
                  }}
                >
                  {t("array.holds.addStorage")}
                </Button>
              </div>
            )}
          </>
        ) : null}
        {growable === undefined ? null : (
          <p className="text-sm">
            {t("array.holds.growFs")}{" "}
            <Link
              to="/storage/filesystems/$fs"
              params={{ fs: fsAddress(growable) ?? "" }}
              className={routerLinkClass}
            >
              {t("array.holds.growFsLink", {
                name: words.nameText(growable),
              })}
            </Link>
          </p>
        )}
      </>
    );
  }

  return (
    <PageSection id="array-holds" heading={t("array.holds.title")}>
      {content}
    </PageSection>
  );
}
